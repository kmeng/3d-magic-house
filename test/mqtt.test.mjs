/**
 * End-to-end check for the plugin's MQTT client against a local TLS "printer".
 *
 * Run: node test/mqtt.test.mjs   (or `npm test`)
 *
 * The fake printer speaks real MQTT 3.1.1 over TLS, so this exercises the
 * transport the real P2S uses (port 8883, user bblp, access code): handshake,
 * subscribe, publish delivery, chunked reassembly, a rejected access code and a
 * close. It cannot prove anything about the real printer's payloads.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tls from 'node:tls'

const dir = process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url))
const openssl = process.env.OPENSSL ?? (existsSync('/usr/bin/openssl') ? '/usr/bin/openssl' : 'openssl')
const { buildConnect, buildSubscribe, buildPublish, parsePackets, encodeVarint, decodeVarint, createMqttClient } =
  await import(`${dir}/lib/mqtt-lite.js`)

// ── codec reference bytes ─────────────────────────────────────────────────
const connect = buildConnect({ clientId: 'kid', username: 'bblp', password: '12345678', keepAliveSeconds: 60 })
const expected = '101f00044d51545404c2003c00036b6964000462626c7000083132333435363738'
if (connect.toString('hex') !== expected) {
  throw new Error(`CONNECT bytes differ\n  got ${connect.toString('hex')}\n  want ${expected}`)
}
const subscribe = buildSubscribe({ packetId: 1, topic: 'device/SERIAL/report' })
if (subscribe[0] !== 0x82 || subscribe[1] !== 0x19) throw new Error('SUBSCRIBE header is wrong')
if (!subscribe.toString('utf8').includes('device/SERIAL/report')) throw new Error('SUBSCRIBE topic is missing')
if (encodeVarint(321).toString('hex') !== 'c102') throw new Error('varint encode is wrong')
if (decodeVarint(Buffer.from('c102', 'hex')).value !== 321) throw new Error('varint decode is wrong')
const split = parsePackets(Buffer.concat([buildPublish({ topic: 'a', payload: '{}' }).subarray(0, 3), Buffer.from([0x30])]))
if (split.packets.length !== 0 || split.rest.length !== 4) throw new Error('partial packet was consumed')
console.log('PASS codec: CONNECT/SUBSCRIBE bytes, varint, partial packets')

// ── TLS fixture ───────────────────────────────────────────────────────────
const certDir = '/tmp/p2s-tls'
mkdirSync(certDir, { recursive: true })
if (!existsSync(`${certDir}/cert.pem`)) {
  execFileSync(openssl, [
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
    '-subj', '/CN=127.0.0.1',
    '-keyout', `${certDir}/key.pem`, '-out', `${certDir}/cert.pem`,
  ], { stdio: 'ignore' })
}

let saw = { connect: null, subscribe: null, packets: 0, closed: false }
let serverSocket = null
let mode = 'ok'

const server = tls.createServer({
  key: (await import('node:fs')).readFileSync(`${certDir}/key.pem`),
  cert: (await import('node:fs')).readFileSync(`${certDir}/cert.pem`),
}, (socket) => {
  serverSocket = socket
  let buffered = Buffer.alloc(0)
  socket.on('data', (chunk) => {
    buffered = Buffer.concat([buffered, chunk])
    const { packets, rest } = parsePackets(buffered)
    buffered = rest
    for (const item of packets) {
      saw.packets += 1
      if (item.type === 1) {
        const body = item.body
        saw.connect = {
          protocol: body.subarray(2, 6).toString(),
          level: body[6],
          flags: body[7],
          keepAlive: body.readUInt16BE(8),
        }
        const clientIdLength = body.readUInt16BE(10)
        let at = 12 + clientIdLength
        const userLength = body.readUInt16BE(at)
        const username = body.subarray(at + 2, at + 2 + userLength).toString()
        at = at + 2 + userLength
        const codeLength = body.readUInt16BE(at)
        const password = body.subarray(at + 2, at + 2 + codeLength).toString()
        Object.assign(saw.connect, { clientId: body.subarray(12, at).toString().slice(0, clientIdLength), username, password })
        if (mode === 'bad-code') {
          socket.write(Buffer.from([0x20, 0x02, 0x00, 0x05]))
          return
        }
        socket.write(Buffer.from([0x20, 0x02, 0x00, 0x00]))
      } else if (item.type === 8) {
        const packetId = item.body.readUInt16BE(0)
        const topicLength = item.body.readUInt16BE(2)
        saw.subscribe = { packetId, topic: item.body.subarray(4, 4 + topicLength).toString() }
        socket.write(Buffer.from([0x90, 0x03, (packetId >> 8) & 0xff, packetId & 0xff, 0x00]))
        // Push one report in three chunks to exercise reassembly.
        const report = buildPublish({
          topic: saw.subscribe.topic,
          payload: JSON.stringify({ print: { gcode_state: 'RUNNING', mc_percent: 42, mc_remaining_time: 37, nozzle_temper: 219.4, nozzle_target_temper: 220, bed_temper: 60.1, bed_target_temper: 60, layer_num: 21, total_layer_num: 50, subtask_name: '乌龟存钱罐', wifi_signal: '-52dBm' } }),
        })
        const third = Math.ceil(report.length / 3)
        socket.write(report.subarray(0, third))
        setTimeout(() => socket.write(report.subarray(third, third * 2)), 30)
        setTimeout(() => socket.write(report.subarray(third * 2)), 60)
      } else if (item.type === 12) {
        socket.write(Buffer.from([0xd0, 0x00]))
      }
    }
  })
  socket.on('close', () => { saw.closed = true })
})

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port

function waitFor(check, label, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const started = Date.now()
    const tick = () => {
      const value = check()
      if (value) return resolve(value)
      if (Date.now() - started > timeoutMs) return reject(new Error(`timeout waiting for ${label}`))
      setTimeout(tick, 25)
    }
    tick()
  })
}

// ── happy path ────────────────────────────────────────────────────────────
const states = []
let payloads = []
const client = createMqttClient({
  host: '127.0.0.1',
  port,
  clientId: 'dsh-p2s-kid',
  username: 'bblp',
  password: '12345678',
  topic: 'device/SERIAL/report',
  onMessage: (payload, topic) => payloads.push({ payload, topic }),
  onStatus: (status) => states.push(status),
})
client.start()
await waitFor(() => states.some(s => s.state === 'connected'), 'connected')
await waitFor(() => payloads.length === 1, 'the report payload')
const report = JSON.parse(payloads[0].payload)
if (report.print.mc_percent !== 42) throw new Error('the reassembled report is wrong')
if (saw.connect.username !== 'bblp' || saw.connect.password !== '12345678') throw new Error('the client sent the wrong credentials')
if (saw.connect.protocol !== 'MQTT' || saw.connect.level !== 4) throw new Error('the client is not speaking MQTT 3.1.1')
if (saw.connect.flags !== 0xc2) throw new Error('the CONNECT flags are wrong: ' + saw.connect.flags)
if (saw.subscribe?.topic !== 'device/SERIAL/report') throw new Error('the client subscribed to the wrong topic')
if (!payloads[0].topic.endsWith('/report')) throw new Error('the publish topic was not surfaced')
console.log('PASS handshake, subscribe, chunked report delivery, credentials')

client.stop()
await waitFor(() => saw.closed, 'the server seeing the close')
console.log('PASS stop closes the socket')

// ── a rejected access code ────────────────────────────────────────────────
mode = 'bad-code'
const rejectStates = []
const rejected = createMqttClient({
  host: '127.0.0.1', port, clientId: 'dsh-p2s-kid-2', username: 'bblp', password: '00000000',
  topic: 'device/SERIAL/report', onStatus: (status) => rejectStates.push(status),
})
rejected.start()
const refusal = await waitFor(
  () => rejectStates.find(s => s.state === 'retrying' && typeof s.detail === 'string' && s.detail.includes('拒绝连接')),
  'a refusal message',
)
if (!refusal.detail.includes('访问码')) throw new Error('the refusal does not tell the user what to check: ' + refusal.detail)
rejected.stop()
console.log('PASS rejected access code produces an actionable message:', refusal.detail.slice(0, 40) + '…')

// ── an unreachable printer ────────────────────────────────────────────────
const deadStates = []
const dead = createMqttClient({
  host: '127.0.0.1', port: 1, clientId: 'dsh-p2s-kid-3', username: 'bblp', password: 'x',
  topic: 'device/SERIAL/report', onStatus: (status) => deadStates.push(status),
})
dead.start()
const unreachable = await waitFor(
  () => deadStates.find(s => s.state === 'retrying'),
  'a retry after a refused socket',
)
dead.stop()
console.log('PASS unreachable printer retries with:', (unreachable.detail ?? '').slice(0, 44) + '…')

server.close()
if (serverSocket !== null) serverSocket.destroy()
console.log('ALL MQTT CHECKS PASSED')

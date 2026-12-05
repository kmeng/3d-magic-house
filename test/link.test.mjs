/**
 * Checks for lib/printer-link.js: config validation, report merging, payload
 * splitting, and a full save → connect → report → describe cycle against the
 * same local TLS "printer" the MQTT test uses.
 *
 * Run: node test/link.test.mjs   (or `npm test`)
 */
import { readFile, stat, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import tls from 'node:tls'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const dir = process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url))
void existsSync
const { createPrinterLink, normalizeConfig, mergePrint, splitDocuments, printerAnnouncement } =
  await import(`${dir}/lib/printer-link.js`)
const { buildPublish, parsePackets } = await import(`${dir}/lib/mqtt-lite.js`)

// ── config validation ─────────────────────────────────────────────────────
const good = normalizeConfig({ host: ' 192.168.1.42 ', serial: '01s00c123456789', accessCode: ' 12345678 ' })
if (good.host !== '192.168.1.42') throw new Error('host was not normalized: ' + good.host)
if (good.serial !== '01S00C123456789') throw new Error('serial was not upper-cased: ' + good.serial)
if (good.accessCode !== '12345678') throw new Error('access code was not trimmed')
const stripped = normalizeConfig({ host: 'mqtts://printer.local:8883/', serial: 'ABCD1234', accessCode: '1234' })
if (stripped.host !== 'printer.local') throw new Error('scheme and port were not stripped: ' + stripped.host)
const rejections = [
  [{ host: '', serial: 'ABCD1234', accessCode: '1234' }, 'invalid-host'],
  [{ host: 'printer:notaport', serial: 'ABCD1234', accessCode: '1234' }, 'invalid-host'],
  [{ host: '   ', serial: 'ABCD1234', accessCode: '1234' }, 'invalid-host'],
  [{ host: '1.2.3.4', serial: 'ab', accessCode: '1234' }, 'invalid-serial'],
  [{ host: '1.2.3.4', serial: 'ABCD1234', accessCode: '12' }, 'invalid-code'],
]
for (const [input, code] of rejections) {
  let caught = null
  try { normalizeConfig(input) } catch (error) { caught = error.code }
  if (caught !== code) throw new Error(`expected ${code}, got ${caught} for ${JSON.stringify(input)}`)
}
console.log('PASS config validation (host normalization, serial case, four rejections)')

// ── mergePrint keeps earlier fields across partial reports ────────────────
let snapshot = mergePrint(null, { gcode_state: 'RUNNING', mc_percent: 12, nozzle_temper: 218.44, nozzle_diameter: '0.4', bed_temper: 60 })
if (snapshot.state !== 'running' || snapshot.progress !== 12) throw new Error('the first report was not applied')
if (snapshot.nozzle !== 218.4) throw new Error('nozzle was not rounded: ' + snapshot.nozzle)
snapshot = mergePrint(snapshot, { mc_percent: 40, spd_mag: 166, spd_lvl: 3 })
if (snapshot.progress !== 40) throw new Error('a delta did not update progress')
if (snapshot.state !== 'running') throw new Error('a delta erased the state')
if (snapshot.nozzle !== 218.4) throw new Error('a delta erased the temperature')
snapshot = mergePrint(snapshot, { subtask_name: '乌龟存钱罐', total_layer_num: 88, layer_num: 31 })
if (snapshot.job !== '乌龟存钱罐' || snapshot.layers !== 88) throw new Error('job/layers missing')
if (snapshot.remainingMinutes !== null) throw new Error('an absent field should stay null')
if (snapshot.speedMagnitude !== 166) throw new Error('the speed magnitude was not read: ' + snapshot.speedMagnitude)
if (snapshot.speedLevel !== 3) throw new Error('the speed level was not read')
console.log('PASS report merge (deltas keep prior fields, strings and numbers coerced)')

// ── payload splitting ─────────────────────────────────────────────────────
const announcement = [
  'NOTIFY * HTTP/1.1', 'NT: urn:bambulab-com:device:3dprinter', 'NTS: ssdp:alive',
  'USN: 01S00C123456789', 'Location: 127.0.0.1'
].join('\r\n')
const discovered = printerAnnouncement(announcement, '127.0.0.1')
assert.deepEqual(discovered, { host: '127.0.0.1', serial: good.serial })
assert.equal(printerAnnouncement(announcement, '127.0.0.2'), null)
assert.equal(printerAnnouncement(announcement.replace('ssdp:alive', 'ssdp:byebye'), '127.0.0.1'), null)
assert.equal(snapshot.nozzleDiameter, 0.4)
assert.equal(mergePrint(snapshot, { nozzle_diameter: 'unknown' }).nozzleDiameter, 0.4)
assert.equal(mergePrint(snapshot, { nozzle_diameter: 0.6 }).nozzleDiameter, 0.6)
console.log('PASS printer announcement validation and nozzle diameter deltas')

const joined = '{"print":{"gcode_state":"IDLE"}}\u0000{"print":{"mc_percent":5}}'
const parts = splitDocuments(joined)
if (parts.length !== 2) throw new Error('NUL-separated documents were not split: ' + parts.length)
const tricky = '{"print":{"subtask_name":"a } b { c","mc_percent":7}}'
if (splitDocuments(tricky).length !== 1) throw new Error('braces inside a string broke the split')
if (splitDocuments('{"print":{').length !== 0) throw new Error('an incomplete document was emitted')
console.log('PASS payload splitting (NUL separated, braces in strings, incomplete tail)')

// ── end to end against a local TLS printer ────────────────────────────────
const certDir = '/tmp/p2s-tls'
const server = tls.createServer({
  key: readFileSync(`${certDir}/key.pem`),
  cert: readFileSync(`${certDir}/cert.pem`),
}, (socket) => {
  let buffered = Buffer.alloc(0)
  socket.on('data', (chunk) => {
    buffered = Buffer.concat([buffered, chunk])
    const { packets, rest } = parsePackets(buffered)
    buffered = rest
    for (const item of packets) {
      if (item.type === 1) socket.write(Buffer.from([0x20, 0x02, 0x00, 0x00]))
      else if (item.type === 8) {
        const topicLength = item.body.readUInt16BE(2)
        const topic = item.body.subarray(4, 4 + topicLength).toString()
        socket.write(Buffer.from([0x90, 0x03, 0x00, 0x01, 0x00]))
        socket.write(buildPublish({
          topic,
          payload: JSON.stringify({ print: { gcode_state: 'RUNNING', mc_percent: 63, mc_remaining_time: 12, nozzle_temper: 220, nozzle_diameter: '0.4', bed_temper: 60, layer_num: 30, total_layer_num: 48, subtask_name: '夜光灯罩' } }),
        }))
      }
    }
  })
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port

const workdir = await mkdtemp(join(tmpdir(), 'p2s-link-'))
const file = join(workdir, 'printer.json')
let announce
const link = createPrinterLink({ file, port, log: { warn: () => {} }, listen(listener) {
  announce = listener
  return () => { announce = null }
} })
await link.load()
if (link.status().link.state !== 'unconfigured') throw new Error('a missing config should read as unconfigured')

await link.save({ host: '127.0.0.2', serial: '01S00C123456789', accessCode: '87654321' })
announce({ ...discovered, serial: 'OTHER' })
assert.equal(link.status().config.host, '127.0.0.2')
announce(discovered)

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

await waitFor(() => link.status().link.state === 'connected', 'the link to connect')
await waitFor(() => link.status().print !== null, 'a rendered report')
assert.equal(link.status().config.host, discovered.host)
assert.equal(link.status().print.nozzleDiameter, 0.4)
console.log('PASS matching printer announcement reconnects to the new address')

const view = link.status()
if (JSON.stringify(view).includes('87654321')) throw new Error('the access code leaked through status()')
if (!view.config || view.config.host !== '127.0.0.1' || view.config.hasCode !== true) throw new Error('config projection is wrong')
if (view.print.progress !== 63 || view.print.job !== '夜光灯罩') throw new Error('the report did not reach the snapshot')
if (view.print.layer !== 30 || view.print.layers !== 48) throw new Error('layer counts are missing')

const summary = link.describe()
for (const needle of ['已连接', '打印中', '夜光灯罩', '63%', '12 分钟', '30/48', '喷嘴 220℃', '热床 60℃']) {
  if (!summary.includes(needle)) throw new Error(`describe() is missing ${needle}:\n${summary}`)
}
console.log('PASS live cycle: save → connect → report → snapshot → describe()')

// The code is on disk, with owner-only permissions, and never in status().
const saved = JSON.parse(await readFile(file, 'utf8'))
if (saved.accessCode !== '87654321') throw new Error('the access code was not persisted')
const mode = (await stat(file)).mode & 0o777
if (mode !== 0o600) throw new Error('printer.json should be 0600, is ' + mode.toString(8))
console.log('PASS credentials: persisted with mode 0600, absent from the panel status')

await assert.rejects(link.save({ host: '127.0.0.1', serial: 'OTHER' }), { code: 'invalid-code' })
await link.save({ host: '127.0.0.1' })
assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), saved)
console.log('PASS IP-only update preserves saved credentials for the same printer')

// Reconnect: a fresh load must reuse the stored configuration.
link.stop()
const reloaded = createPrinterLink({ file, port, log: { warn: () => {} } })
await reloaded.load()
if (reloaded.status().config?.host !== '127.0.0.1') throw new Error('a saved config was not reloaded')
reloaded.start()
await waitFor(() => reloaded.status().link.state === 'connected', 'the reloaded link to connect')
reloaded.stop()
console.log('PASS reload reuses the stored configuration')

server.close()
console.log('ALL PRINTER-LINK CHECKS PASSED')

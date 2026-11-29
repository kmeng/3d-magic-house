/**
 * mqtt-lite — a dependency-free MQTT 3.1.1 client, enough for a Bambu Lab P2S
 * on the local network: TLS connect, subscribe, receive publishes, keepalive.
 *
 * It deliberately implements only what a read-only status link needs. There is
 * no QoS 1/2 flow, no retained-message handling and no packet-id tracking
 * beyond the subscribe: the printer's reports arrive at QoS 0.
 *
 * Wire format reference: MQTT 3.1.1 (OASIS), sections 2.2-3.9.
 */

const TYPE_CONNECT = 1
const TYPE_CONNACK = 2
const TYPE_PUBLISH = 3
const TYPE_SUBSCRIBE = 8
const TYPE_SUBACK = 9
const TYPE_PINGREQ = 12
const TYPE_PINGRESP = 13
const TYPE_DISCONNECT = 14

/** Encode the remaining-length varint (1-4 bytes). */
export function encodeVarint(value) {
  const bytes = []
  let rest = value
  do {
    let byte = rest % 128
    rest = Math.floor(rest / 128)
    if (rest > 0) byte |= 0x80
    bytes.push(byte)
  } while (rest > 0)
  if (bytes.length > 4) throw new Error('mqtt: remaining length exceeds 4 bytes')
  return Buffer.from(bytes)
}

/**
 * Decode a remaining-length varint.
 * @returns the value and its byte length, or undefined when the buffer is short.
 */
export function decodeVarint(buffer, offset = 0) {
  let multiplier = 1
  let value = 0
  for (let index = 0; index < 4; index += 1) {
    const at = offset + index
    if (at >= buffer.length) return undefined
    const byte = buffer[at]
    value += (byte & 0x7f) * multiplier
    if ((byte & 0x80) === 0) return { value, bytes: index + 1 }
    multiplier *= 128
  }
  throw new Error('mqtt: malformed remaining length')
}

/** Length-prefixed UTF-8 string (MQTT "UTF-8 encoded string"). */
export function utf8Field(value) {
  const text = Buffer.from(String(value), 'utf8')
  if (text.length > 0xffff) throw new Error('mqtt: string field is too long')
  const size = Buffer.alloc(2)
  size.writeUInt16BE(text.length, 0)
  return Buffer.concat([size, text])
}

function packet(type, body, flags = 0) {
  return Buffer.concat([Buffer.from([(type << 4) | flags]), encodeVarint(body.length), body])
}

/** CONNECT with clean session, username and password. */
export function buildConnect({ clientId, username, password, keepAliveSeconds = 60 }) {
  const variable = Buffer.concat([
    utf8Field('MQTT'),
    Buffer.from([4, 0xc2]), // protocol level 4; username|password|cleanSession
    Buffer.from([(keepAliveSeconds >> 8) & 0xff, keepAliveSeconds & 0xff]),
  ])
  const payload = Buffer.concat([utf8Field(clientId), utf8Field(username), utf8Field(password)])
  return packet(TYPE_CONNECT, Buffer.concat([variable, payload]))
}

/** SUBSCRIBE one topic at QoS 0. */
export function buildSubscribe({ packetId, topic, qos = 0 }) {
  const body = Buffer.concat([
    Buffer.from([(packetId >> 8) & 0xff, packetId & 0xff]),
    utf8Field(topic),
    Buffer.from([qos & 0x03]),
  ])
  return packet(TYPE_SUBSCRIBE, body, 0x02)
}

/** PUBLISH one QoS 0 message. */
export function buildPublish({ topic, payload }) {
  const body = Buffer.concat([utf8Field(topic), Buffer.from(payload, 'utf8')])
  return packet(TYPE_PUBLISH, body, 0x00)
}

export function buildPingreq() {
  return packet(TYPE_PINGREQ, Buffer.alloc(0))
}

export function buildDisconnect() {
  return packet(TYPE_DISCONNECT, Buffer.alloc(0))
}

/**
 * Split a byte stream into whole packets, keeping the unfinished tail.
 * @returns parsed packets plus the bytes that belong to an incomplete packet.
 */
export function parsePackets(buffer) {
  const packets = []
  let offset = 0
  for (;;) {
    if (buffer.length - offset < 2) break
    const header = buffer[offset]
    const length = decodeVarint(buffer, offset + 1)
    if (length === undefined) break
    const start = offset + 1 + length.bytes
    const end = start + length.value
    if (buffer.length < end) break
    packets.push({
      type: header >> 4,
      flags: header & 0x0f,
      body: buffer.subarray(start, end),
    })
    offset = end
  }
  return { packets, rest: buffer.subarray(offset) }
}

/** Read the topic and payload of a PUBLISH body, skipping a QoS packet id. */
export function readPublish(body, qos = 0) {
  if (body.length < 2) throw new Error('mqtt: publish body is truncated')
  const topicLength = body.readUInt16BE(0)
  const topicEnd = 2 + topicLength
  const payloadStart = qos > 0 ? topicEnd + 2 : topicEnd
  if (body.length < payloadStart) throw new Error('mqtt: publish topic is truncated')
  const topic = body.subarray(2, topicEnd).toString('utf8')
  return { topic, payload: body.subarray(payloadStart) }
}

const RETRY_DELAYS = [1000, 2000, 5000, 10000, 20000, 30000]

/**
 * One MQTT connection with automatic reconnect.
 *
 * @param options.host printer address
 * @param options.port MQTT over TLS port (8883)
 * @param options.clientId arbitrary client id
 * @param options.username MQTT user (Bambu uses `bblp`)
 * @param options.password printer access code
 * @param options.topic the report topic to subscribe
 * @param options.onMessage (payload: string, topic: string) => void
 * @param options.onStatus (status) => void — 'connecting' | 'connected' | 'retrying' | 'stopped' | 'failed'
 * @param options.connect injectable transport, defaults to node:tls connect
 */
export function createMqttClient(options) {
  const {
    host,
    port = 8883,
    clientId,
    username,
    password,
    topic,
    keepAliveSeconds = 60,
    connectTimeoutMs = 9000,
    onMessage = () => {},
    onStatus = () => {},
    log = console,
    connect = null,
  } = options

  let socket = null
  let buffered = Buffer.alloc(0)
  let attempt = 0
  let stopped = false
  let status = 'idle'
  let retryTimer = null
  let heartbeat = null
  let connectTimer = null
  let lastActivity = 0

  function setStatus(next, detail) {
    status = next
    try {
      onStatus({ state: next, detail })
    } catch (error) {
      log.warn?.(`[mqtt] status listener failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  function clearTimers() {
    if (connectTimer !== null) {
      clearTimeout(connectTimer)
      connectTimer = null
    }
    if (retryTimer !== null) {
      clearTimeout(retryTimer)
      retryTimer = null
    }
    if (heartbeat !== null) {
      clearInterval(heartbeat)
      heartbeat = null
    }
  }

  function teardown() {
    clearTimers()
    const current = socket
    socket = null
    buffered = Buffer.alloc(0)
    if (current !== null) {
      try {
        current.destroy()
      } catch {
        // A socket that is already gone needs no cleanup.
      }
    }
  }

  function scheduleRetry(reason) {
    if (stopped) return
    // An error is followed by a close; one retry per failure is enough.
    if (retryTimer !== null) return
    teardown()
    const delay = RETRY_DELAYS[Math.min(attempt, RETRY_DELAYS.length - 1)]
    attempt += 1
    setStatus('retrying', reason)
    retryTimer = setTimeout(() => {
      retryTimer = null
      open()
    }, delay)
    if (typeof retryTimer.unref === 'function') retryTimer.unref()
  }

  function send(bytes) {
    if (socket === null) return false
    try {
      socket.write(bytes)
      return true
    } catch (error) {
      scheduleRetry(`写入失败：${error instanceof Error ? error.message : String(error)}`)
      return false
    }
  }

  function startHeartbeat() {
    clearInterval(heartbeat)
    const every = Math.max(5, Math.round(keepAliveSeconds * 0.75))
    heartbeat = setInterval(() => {
      if (Date.now() - lastActivity > keepAliveSeconds * 2000) {
        scheduleRetry('打印机长时间没有响应')
        return
      }
      send(buildPingreq())
    }, every * 1000)
    if (typeof heartbeat.unref === 'function') heartbeat.unref()
  }

  function handlePacket(packetValue) {
    lastActivity = Date.now()
    switch (packetValue.type) {
      case TYPE_CONNACK: {
        const code = packetValue.body.length > 1 ? packetValue.body[1] : 0xff
        if (code !== 0) {
          scheduleRetry(`打印机拒绝连接（返回码 ${code}）。访问码不对，或当前固件要求先开启局域网模式。`)
          return
        }
        if (connectTimer !== null) {
          clearTimeout(connectTimer)
          connectTimer = null
        }
        send(buildSubscribe({ packetId: 1, topic }))
        startHeartbeat()
        attempt = 0
        setStatus('connected')
        return
      }
      case TYPE_SUBACK: {
        // Subscribed: ask for one full report; newer firmware may ignore this,
        // in which case the periodic reports still arrive.
        onSubscribed?.()
        return
      }
      case TYPE_PUBLISH: {
        try {
          const { topic: receivedTopic, payload } = readPublish(packetValue.body, (packetValue.flags >> 1) & 0x03)
          onMessage(payload.toString('utf8'), receivedTopic)
        } catch (error) {
          log.warn?.(`[mqtt] ${error instanceof Error ? error.message : String(error)}`)
        }
        return
      }
      case TYPE_PINGRESP:
      case TYPE_PINGREQ:
      default:
        return
    }
  }

  let onSubscribed = null

  function open() {
    if (stopped) return
    setStatus('connecting')
    const factory = connect ?? (async (settings) => {
      const { connect: tlsConnect } = await import('node:tls')
      return tlsConnect(settings)
    })
    Promise.resolve()
      .then(() => factory({
        host,
        port,
        rejectUnauthorized: false,
        // SNI must be a hostname: a printer addressed by IP would warn and be ignored.
        ...(/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(':') ? {} : { servername: host }),
        timeout: connectTimeoutMs,
      }))
      .then((next) => {
        if (stopped) {
          next.destroy()
          return
        }
        socket = next
        lastActivity = Date.now()
        socket.setNoDelay?.(true)
        socket.on('secureConnect', () => {
          send(buildConnect({ clientId, username, password, keepAliveSeconds }))
        })
        socket.on('data', (chunk) => {
          buffered = Buffer.concat([buffered, chunk])
          const { packets, rest } = parsePackets(buffered)
          buffered = rest
          for (const item of packets) handlePacket(item)
        })
        socket.on('error', (error) => {
          scheduleRetry(error?.code === 'ECONNREFUSED'
            ? '连不上：检查 IP 和电源，打印机要在这个网络里'
            : `连接出错：${error instanceof Error ? error.message : String(error)}`)
        })
        socket.on('close', () => {
          if (!stopped && status !== 'retrying') scheduleRetry('连接被关闭')
        })
        // One-shot handshake deadline: `socket.setTimeout` would stay armed and
        // kill an idle but healthy connection between reports.
        connectTimer = setTimeout(() => {
          connectTimer = null
          if (status !== 'connected') scheduleRetry('连接超时：检查 IP 是否正确、打印机是否开机')
        }, connectTimeoutMs)
        if (typeof connectTimer.unref === 'function') connectTimer.unref()
      })
      .catch((error) => {
        scheduleRetry(`无法建立连接：${error instanceof Error ? error.message : String(error)}`)
      })
  }

  return {
    /** Begin connecting; safe to call after stop() to reconnect. */
    start() {
      stopped = false
      attempt = 0
      teardown()
      open()
    },
    /** One request for a full report; best effort on newer firmware. */
    requestFullStatus(payload) {
      send(buildPublish({ topic: topic.replace(/\/report$/, '/request'), payload }))
    },
    onSubscribed(listener) {
      onSubscribed = listener
    },
    stop(state = 'stopped') {
      stopped = true
      clearTimers()
      if (socket !== null) send(buildDisconnect())
      teardown()
      setStatus(state)
    },
    getState() {
      return status
    },
  }
}

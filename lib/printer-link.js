/**
 * printer-link — one Bambu Lab P2S on the local network.
 *
 * Read-only by design: it subscribes to the printer's report topic and never
 * publishes a control command. The only message it sends besides the handshake
 * is a `pushall` status request, which a printer may simply ignore.
 *
 * Credentials: the LAN access code is kept in `data/printer.json` with 0600
 * permissions. It is never returned by a route and never printed by a tool.
 */
import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { createSocket } from 'node:dgram'
import { isIPv4 } from 'node:net'

import { createMqttClient } from './mqtt-lite.js'

const MQTT_PORT = 8883
const ACCESS_CODE_MIN = 4
const ACCESS_CODE_MAX = 32

const DISCOVERY_GROUP = '239.255.255.250'

export function printerAnnouncement(message, address) {
  const [line, ...headers] = String(message).split(/\r?\n/)
  if (line !== 'NOTIFY * HTTP/1.1' || !isIPv4(address)) return null
  const fields = new Map()
  for (const header of headers) {
    const separator = header.indexOf(':')
    if (separator > 0) fields.set(header.slice(0, separator).toLowerCase(), header.slice(separator + 1).trim())
  }
  if (!/^urn:bambulab-com:device:/i.test(fields.get('nt') ?? '') ||
      fields.get('nts')?.toLowerCase() !== 'ssdp:alive' ||
      fields.get('location') !== address) return null
  const serial = fields.get('usn')?.toUpperCase()
  return /^[A-Z0-9]{4,32}$/.test(serial ?? '') ? { host: address, serial } : null
}

function listenForPrinters(onPrinter, log) {
  const sockets = [2021, 1990].map(port => {
    const socket = createSocket({ type: 'udp4', reuseAddr: true })
    socket.on('error', error => log.warn?.(`[p2s-kid] printer discovery UDP ${port}: ${error.message}`))
    socket.on('message', (message, info) => {
      const printer = printerAnnouncement(message, info.address)
      if (printer) onPrinter(printer)
    })
    socket.bind(port, () => {
      try {
        socket.addMembership(DISCOVERY_GROUP)
      } catch (error) {
        log.warn?.(`[p2s-kid] printer discovery multicast: ${error.message}`)
      }
    })
    socket.unref()
    return socket
  })
  return () => sockets.forEach(socket => socket.close())
}

function coded(code, message) {
  return Object.assign(new Error(message), { code })
}

function clean(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/**
 * Validate a panel-supplied printer configuration.
 * @throws code `invalid-host` | `invalid-serial` | `invalid-code`
 */
export function normalizeConfig(input) {
  const source = input !== null && typeof input === 'object' ? input : {}
  const host = clean(source.host, 253)
    .replace(/^[a-z]+:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d{1,5}$/, '')
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/.test(host) || host.includes('..')) {
    throw coded('invalid-host', '打印机地址只填 IP 或主机名，例如 192.168.1.42')
  }
  const serial = clean(source.serial, 32).toUpperCase()
  if (!/^[A-Z0-9]{4,32}$/.test(serial)) {
    throw coded('invalid-serial', '序列号是打印机屏幕上的一串大写字母数字，例如 01S00C123456789')
  }
  const accessCode = clean(source.accessCode, ACCESS_CODE_MAX)
  if (accessCode.length < ACCESS_CODE_MIN) {
    throw coded('invalid-code', '访问码是打印机网络设置里显示的那串字符（通常 8 位）')
  }
  return { host, serial, accessCode }
}

function integer(value, fallback = null) {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10)
  return Number.isFinite(parsed) ? parsed : fallback
}

function decimal(value, fallback = null) {
  const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value ?? ''))
  return Number.isFinite(parsed) ? Math.round(parsed * 10) / 10 : fallback
}

/** Printer states Bambu reports on `print.gcode_state`. */
const STATE_LABELS = {
  idle: '空闲',
  prepare: '准备中',
  running: '打印中',
  pause: '已暂停',
  finish: '打印完成',
  failed: '打印失败',
}

/** Map one report's `print` object onto the panel's snapshot, keeping earlier fields. */
export function mergePrint(previous, print, at = new Date().toISOString()) {
  const base = previous ?? {
    state: 'unknown', progress: null, remainingMinutes: null, layer: null, layers: null,
    nozzle: null, nozzleDiameter: null, nozzleTarget: null, bed: null, bedTarget: null, chamber: null,
    job: '', wifi: '', error: 0, speedLevel: null, speedMagnitude: null, updatedAt: null,
  }
  if (print === null || typeof print !== 'object') return base
  const next = { ...base }
  const gcodeState = typeof print.gcode_state === 'string' ? print.gcode_state.toUpperCase() : ''
  if (gcodeState !== '') next.state = gcodeState.toLowerCase()
  if (print.mc_percent !== undefined) next.progress = integer(print.mc_percent, next.progress)
  if (print.mc_remaining_time !== undefined) next.remainingMinutes = integer(print.mc_remaining_time, next.remainingMinutes)
  if (print.layer_num !== undefined) next.layer = integer(print.layer_num, next.layer)
  if (print.total_layer_num !== undefined) next.layers = integer(print.total_layer_num, next.layers)
  const diameter = print.nozzle_diameter
  if ((typeof diameter === 'number' || typeof diameter === 'string') &&
      [0.2, 0.4, 0.6, 0.8].includes(Number(diameter))) next.nozzleDiameter = Number(diameter)
  if (print.nozzle_temper !== undefined) next.nozzle = decimal(print.nozzle_temper, next.nozzle)
  if (print.nozzle_target_temper !== undefined) next.nozzleTarget = decimal(print.nozzle_target_temper, next.nozzleTarget)
  if (print.bed_temper !== undefined) next.bed = decimal(print.bed_temper, next.bed)
  if (print.bed_target_temper !== undefined) next.bedTarget = decimal(print.bed_target_temper, next.bedTarget)
  if (print.chamber_temper !== undefined) next.chamber = decimal(print.chamber_temper, next.chamber)
  if (print.print_error !== undefined) next.error = integer(print.print_error, next.error) ?? 0
  if (typeof print.wifi_signal === 'string') next.wifi = print.wifi_signal
  // Speed mode the printer reports: silent 50, standard 100, sport 124/166.
  if (print.spd_lvl !== undefined) next.speedLevel = integer(print.spd_lvl, next.speedLevel)
  if (print.spd_mag !== undefined) next.speedMagnitude = integer(print.spd_mag, next.speedMagnitude)
  const job = typeof print.subtask_name === 'string' && print.subtask_name !== ''
    ? print.subtask_name
    : typeof print.gcode_file === 'string' ? print.gcode_file : ''
  if (job !== '') next.job = job.slice(0, 120)
  next.updatedAt = at
  return next
}

/**
 * Split a printer payload into JSON documents.
 * Bambu keeps large reports under the 16 KB MQTT limit by sending several
 * objects back to back (sometimes NUL-separated), so brace counting is the only
 * reliable split.
 */
export function splitDocuments(text) {
  const documents = []
  let depth = 0
  let start = -1
  let inString = false
  let escaped = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
      continue
    }
    if (char === '{') {
      if (depth === 0) start = index
      depth += 1
      continue
    }
    if (char === '}') {
      depth -= 1
      if (depth === 0 && start >= 0) {
        documents.push(text.slice(start, index + 1))
        start = -1
      }
      if (depth < 0) depth = 0
    }
  }
  return documents
}

/**
 * Create the printer link for one profile.
 * @param options.file where the configuration JSON lives.
 * @param options.log logger used for warnings.
 */
export function createPrinterLink({ file, log = console, port = MQTT_PORT, listen = listenForPrinters }) {
  let config = null
  let client = null
  let link = { state: 'unconfigured', detail: '', since: null }
  let print = null
  let reports = 0
  let lastReportAt = null
  let closeDiscovery = null
  let configWrites = Promise.resolve()

  function queueConfigWrite(operation) {
    const result = configWrites.then(operation)
    configWrites = result.catch(() => {})
    return result
  }

  function rediscover({ host, serial }) {
    const listening = closeDiscovery
    const current = config
    if (!listening || current?.serial !== serial || host === current.host || link.state === 'connected') return
    void queueConfigWrite(async () => {
      if (closeDiscovery !== listening || config !== current || link.state === 'connected') return
      const next = { ...current, host }
      await persist(next)
      config = next
      if (closeDiscovery === listening) connect()
    }).catch(error => log.warn?.(`[p2s-kid] updating printer address: ${error.message}`))
  }

  function setLink(state, detail = '') {
    link = { state, detail, since: new Date().toISOString() }
  }

  async function load() {
    try {
      const parsed = JSON.parse(await readFile(file, 'utf8'))
      config = normalizeConfig(parsed)
      setLink('idle', '已保存打印机信息，等待连接')
    } catch (error) {
      if (error?.code !== 'ENOENT') log.warn?.(`[p2s-kid] printer config: ${error.message}`)
      config = null
      setLink('unconfigured')
    }
    return config
  }

  async function readBody(payload) {
    reports += 1
    lastReportAt = new Date().toISOString()
    for (const document of splitDocuments(payload)) {
      let parsed
      try {
        parsed = JSON.parse(document)
      } catch {
        continue
      }
      if (parsed !== null && typeof parsed === 'object' && parsed.print !== undefined) {
        print = mergePrint(print, parsed.print)
      }
    }
  }

  function stopClient() {
    if (client !== null) {
      client.stop('stopped')
      client = null
    }
  }

  function stop() {
    stopClient()
    closeDiscovery?.()
    closeDiscovery = null
  }

  function start() {
    if (config !== null && !closeDiscovery) closeDiscovery = listen(rediscover, log)
    connect()
  }

  function connect() {
    stopClient()
    if (config === null) {
      setLink('unconfigured')
      return
    }
    print = null
    reports = 0
    lastReportAt = null
    setLink('connecting', `正在连接 ${config.host}…`)
    client = createMqttClient({
      host: config.host,
      port,
      clientId: `dsh-p2s-${Math.random().toString(16).slice(2, 8)}`,
      username: 'bblp',
      password: config.accessCode,
      topic: `device/${config.serial}/report`,
      onStatus: ({ state, detail }) => {
        if (state === 'connected') {
          setLink('connected', `已连上 ${config.host}`)
          return
        }
        if (state === 'retrying') {
          print = null
          setLink('retrying', detail ?? '')
        }
        else if (state === 'failed') setLink('failed', detail ?? '')
        else if (state === 'stopped') setLink('stopped', '已断开')
      },
      onMessage: (payload) => { void readBody(payload) },
      log,
    })
    client.onSubscribed(() => {
      client?.requestFullStatus(JSON.stringify({ pushing: { sequence_id: '1', command: 'pushall' } }))
    })
    client.start()
  }

  async function persist(next) {
    await mkdir(dirname(file), { recursive: true })
    const temp = `${file}.${process.pid}.tmp`
    await writeFile(temp, `${JSON.stringify(next, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
    await rename(temp, file)
    await chmod(file, 0o600)
  }

  function save(input) {
    return queueConfigWrite(async () => {
      const serial = clean(input?.serial, 32).toUpperCase() || config?.serial
      const accessCode = clean(input?.accessCode, ACCESS_CODE_MAX) ||
        (serial === config?.serial ? config?.accessCode : undefined)
      const next = normalizeConfig({ host: input?.host, serial, accessCode })
      await persist(next)
      config = next
      start()
      return status()
    })
  }

  /** Everything the panel may see; the access code is reduced to a boolean. */
  function status() {
    return {
      config: config === null ? null : { host: config.host, serial: config.serial, hasCode: true },
      link,
      print,
      reports,
      lastReportAt,
      accessCodeConfigured: config !== null,
    }
  }

  function label(snapshot) {
    return STATE_LABELS[snapshot?.state] ?? (snapshot?.state ?? '未知')
  }

  /** Human-readable summary for the agent, without secrets. */
  function describe() {
    if (config === null) return '打印机还没配置：在面板的「打印机」里填地址、序列号和访问码。'
    const lines = [`连接：${link.state === 'connected' ? '已连接' : link.state}${link.detail === '' ? '' : `（${link.detail}）`}`]
    if (print === null) {
      lines.push('还没收到状态推送。检查：打印机是否在局域网模式、地址是否写对。')
    } else {
      lines.push(`状态：${label(print)}`)
      if (print.job !== '') lines.push(`作品：${print.job}`)
      if (print.progress !== null) lines.push(`进度：${print.progress}%${print.remainingMinutes === null ? '' : `，大约还要 ${print.remainingMinutes} 分钟`}`)
      if (print.layer !== null && print.layers !== null) lines.push(`层数：${print.layer}/${print.layers}`)
      const temperatures = []
      if (print.nozzle !== null) temperatures.push(`喷嘴 ${print.nozzle}℃${print.nozzleTarget ? `→${print.nozzleTarget}℃` : ''}`)
      if (print.bed !== null) temperatures.push(`热床 ${print.bed}℃${print.bedTarget ? `→${print.bedTarget}℃` : ''}`)
      if (print.chamber !== null) temperatures.push(`腔温 ${print.chamber}℃`)
      if (temperatures.length > 0) lines.push(temperatures.join(' · '))
      if (print.nozzleDiameter != null) lines.push(`喷嘴直径：${print.nozzleDiameter} mm`)
      if (print.speedMagnitude !== null) lines.push(`速度档位：${print.speedMagnitude}%`)
      if (print.error > 0) lines.push(`报错码：${print.error}`)
    }
    lines.push(`推送条数：${reports}`)
    return lines.join('\n')
  }

  return {
    load,
    start,
    stop,
    save,
    status,
    describe,
    /** For tests: inject a payload without a printer. */
    handlePayload: readBody,
  }
}

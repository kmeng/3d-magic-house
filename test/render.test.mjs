/**
 * Render harness for the p2s-kid client half.
 *
 * The panel is a plain-JS React module. No browser is attached to this session,
 * so this script supplies a minimal React implementation (h + useState +
 * useEffect + useRef with one persistent hook cell per tree position), stubs
 * `window.__ModuleLoader__`, runs `apply(ctx)`, then renders the registered
 * panel and asserts that real board content reaches the tree.
 *
 * Run: node test/render.test.mjs   (or `npm test`)
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import { adjustFor, normalizeSpec } from '../lib/design.js'
import { compileGeometry } from '../lib/geometry.js'

const pluginDir = process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url))
const file = join(pluginDir, 'client.js')

// ── minimal React ─────────────────────────────────────────────────────────
const instances = new Map()
const hosts = []
const canvasDraw = { ops: [], byId: {} }
function record(id, kind, style) {
  canvasDraw.ops.push({ id, kind, style })
  canvasDraw.byId[id] = (canvasDraw.byId[id] || 0) + 1
}

let lastCanvasNode = null
function node() { return lastCanvasNode }
function makeNode(type) {
  if (type !== 'canvas') return { style: {}, width: 0, height: 0 }
  const context = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', shadowColor: '', shadowBlur: 0,
    drawImage(image, x, y) { record('magic-pet', 'sprite', [x, y, this.transform]) },
    setTransform(...transform) { this.transform = transform }, clearRect() {},
    beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {}, fillRect() {},
    save() {}, restore() {}, translate() {}, rotate() {}, fillText() {},
    createRadialGradient() { return { addColorStop() {} } },
    createLinearGradient() { return { addColorStop() {} } },
    fill() { record(node().testid || 'canvas', 'fill', this.fillStyle) },
    stroke() { record(node().testid || 'canvas', 'stroke', this.strokeStyle) },
  }
  const canvasElement = {
    width: 0, height: 0, style: {}, testid: undefined,
    parentElement: { clientWidth: 720 },
    getContext: () => context,
    addEventListener() {}, removeEventListener() {},
    setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 240, height: 176 }),
  }
  lastCanvasNode = canvasElement
  return canvasElement
}
let currentPass = null
let dirtyFlag = false

function createElement(type, props, ...children) {
  const nextProps = { ...(props || {}) }
  // Keep null/false slots: dropping them shifts every later sibling's path when
  // a conditional child turns on, which re-keys hook cells in this crude tree.
  const flat = children.flat(Infinity)
  if (flat.length === 1) nextProps.children = flat[0]
  else if (flat.length > 1) nextProps.children = flat
  return { type, props: nextProps }
}

// Cells are keyed by component identity + tree position, so a page swap that
// reuses the same position for a different component does not cross its state.
function cellsFor(key) {
  if (!instances.has(key)) instances.set(key, { cells: [], index: 0 })
  return instances.get(key)
}

function nextCell(path, init) {
  const instance = cellsFor(path)
  const at = instance.index
  instance.index += 1
  if (instance.cells[at] === undefined) instance.cells[at] = init()
  return instance.cells[at]
}

const pending = { effects: [] }

function useState(initial) {
  const path = currentPass.key
  const at = cellsFor(path).index
  const cell = nextCell(path, () => ({
    value: typeof initial === 'function' ? initial() : initial,
  }))
  cell.set = (value) => {
    const next = typeof value === 'function' ? value(cell.value) : value
    if (Object.is(next, cell.value)) return
    cell.value = next
    dirtyFlag = true
  }
  void at
  return [cell.value, cell.set]
}

function useRef(initial) {
  return nextCell(currentPass.key, () => ({ current: initial }))
}

function useEffect(run, deps) {
  const path = currentPass.key
  const cell = nextCell(path, () => ({ ran: false, deps: undefined, cleanup: undefined }))
  const changed = !cell.ran || deps === undefined || !sameDeps(cell.deps, deps)
  if (!changed) return
  cell.ran = true
  cell.deps = deps
  pending.effects.push(() => {
    if (typeof cell.cleanup === 'function') cell.cleanup()
    cell.cleanup = run()
  })
}

function sameDeps(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
  return a.every((value, index) => Object.is(value, b[index]))
}

// ── rendering ─────────────────────────────────────────────────────────────
function renderNode(node, path, out) {
  if (node === null || node === undefined || node === false || node === true) return
  if (typeof node === 'string' || typeof node === 'number') {
    out.push(String(node))
    return
  }
  if (Array.isArray(node)) {
    node.forEach((child, index) => renderNode(child, path + '.' + index, out))
    return
  }
  const { type, props } = node
  if (typeof type === 'function') {
    const key = (type.name || 'anonymous') + '@' + path
    const instance = cellsFor(key)
    instance.index = 0
    const previous = currentPass
    currentPass = { path, key, dirty: previous ? previous.dirty : false }
    let rendered
    try {
      rendered = type(props)
    } finally {
      currentPass = previous
    }
    renderNode(rendered, path + '<', out)
    return
  }
  hosts.push({ type, props })
  if (typeof props?.ref === 'function') props.ref(makeNode(type))
  if (props && props.ref && typeof props.ref === 'object') {
    props.ref.current = makeNode(type)
    if (props['data-testid']) props.ref.current.testid = props['data-testid']
  }
  if (props && props.children !== undefined) renderNode(props.children, path + '>', out)
}

async function renderTree(root, out) {
  for (let pass = 0; pass < 12; pass += 1) {
    currentPass = { path: 'root' }
    dirtyFlag = false
    out.length = 0
    hosts.length = 0
    for (const instance of instances.values()) instance.index = 0
    renderNode(root, 'root', out)
    const effects = pending.effects.splice(0)
    for (const effect of effects) effect()
    currentPass = null
    // Let fetch chains and their setState calls settle before deciding.
    let settled = false
    for (let tick = 0; tick < 6; tick += 1) {
      if (!dirtyFlag && tick > 0) { settled = true; break }
      await new Promise(resolve => setTimeout(resolve, 0))
    }
    if (!dirtyFlag) {
      if (!settled) await new Promise(resolve => setTimeout(resolve, 5))
      if (!dirtyFlag) return
    }
  }
}

// ── module loading ────────────────────────────────────────────────────────
const board = { version: 1, stars: 3, projects: [], checks: {}, updatedAt: null }
const ideas = JSON.parse(await readFile(join(pluginDir, 'data/ideas.json'), 'utf8'))
board.projects = [
  { id: 'p1', title: '会发光的恐龙', emoji: '🦕', note: '放在床头', status: 'design', createdAt: '', doneAt: null },
  { id: 'p2', title: '乌龟存钱罐', emoji: '🐢', note: '已经在打了', status: 'done', createdAt: '', doneAt: '' }
]
board.checks = { plate: true, filament: false, temperature: false, firstLayer: false, tools: false, adult: true }
board.activeId = 'p1'

const calls = []
const posts = []
const offline = process.env.P2S_404 === '1'
const printerView = {
  config: { host: '192.168.1.42', serial: '01S00C123456789', hasCode: true },
  link: { state: 'connected', detail: '已连上 192.168.1.42', since: '' },
  print: {
    state: 'running', progress: 63, remainingMinutes: 12, layer: 30, layers: 48,
    nozzle: 219.4, nozzleDiameter: 0.4, nozzleTarget: 220, bed: 60.1, bedTarget: 60, chamber: 31,
    job: '乌龟存钱罐', wifi: '-52dBm', error: 0, speedMagnitude: 166, speedLevel: 3, updatedAt: '',
  },
  reports: 7,
  lastReportAt: '',
  accessCodeConfigured: true,
}
const keychainInstruction = '把凸字从 FDE 换成 NOVA，挂孔直径改为 7 mm，四角改为 R4 mm。'
const adjustmentHost = {
  get(key) {
    if (key === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'fixture', model: 'fixture' }) }
    if (key === 'llm') return {
      async *stream(request) {
        assert.ok(request.messages[0].content[0].text.includes(keychainInstruction))
        yield { type: 'text-delta', text: '{"label":"NOVA","holeDiameter":7,"cornerRadius":4}' }
      },
    }
  },
}
const trayPath = 'community-models/examples/desk-tray/desk-tray.stl'
const tray = await readFile(join(pluginDir, trayPath))
const fakeFetch = async (url, init) => {
  const method = init && init.method ? init.method : 'GET'
  calls.push([url, method])
  if (method === 'POST' && !url.endsWith('/geometry')) posts.push(JSON.parse(init.body))
  if (offline) return { ok: false, status: 404, text: async () => 'not found' }
  let body
  if (url.endsWith('/pet-art')) body = { src: 'data:image/webp;base64,fixture' }
  else if (url.endsWith('/geometry')) body = await compileGeometry(JSON.parse(init.body).parts)
  else if (url.endsWith('/community')) body = method === 'POST' ? { data: tray.toString('base64') }
    : { models: [{ id: 'tray', name: 'desk-tray', path: trayPath }] }
  else if (url.endsWith('/adjust')) body = await adjustFor(adjustmentHost, JSON.parse(init.body))
  else if (url.includes('/design')) body = {
    spec: {
      name: '抖动小灯罩',
      tagline: '底座 + 灯身 + 顶盖',
      material: 'PLA',
      parts: [
        { id: 'a', shape: 'cylinder', w: 70, d: 70, h: 8, x: 0, y: 0, z: 0, color: '#E07B39' },
        { id: 'b', shape: 'cylinder', w: 62, d: 62, h: 80, x: 0, y: 0, z: 8, color: '#F2C14E' },
      ],
    },
    source: 'model',
  }
  else if (url.includes('/ideas')) body = ideas
  else if (url.includes('/printer')) body = printerView
  else body = method === 'POST' ? { state: JSON.parse(init.body).state } : { state: board }
  return { ok: true, status: 200, text: async () => JSON.stringify(body) }
}

let captured = null
const downloads = []
class FakeBlob {
  constructor(parts, options) {
    this.parts = parts
    this.size = parts.reduce((total, part) => total + (part.byteLength || part.length || 0), 0)
    this.type = options && options.type ? options.type : ''
  }
}
let animationId = 0
const animationFrames = new Map()
const sandbox = {
  requestAnimationFrame(callback) {
    animationFrames.set(++animationId, callback)
    return animationId
  },
  cancelAnimationFrame(id) { animationFrames.delete(id) },
  console,
  Image: class {
    naturalWidth = 3072
    naturalHeight = 1024
    set src(value) {
      assert.ok(value.startsWith('data:image/webp;base64,'))
      this.onload()
    }
  },
  Blob: FakeBlob,
  atob, TextDecoder, TextEncoder,
  URL: {
    createObjectURL: (blob) => { sandbox.__lastBlob = blob; return 'blob:fake' },
    revokeObjectURL: () => {},
  },
  document: {
    body: { appendChild() {}, removeChild() {} },
    createElement: () => ({
      href: '', download: '',
      click() { this.blob = sandbox.__lastBlob; this.blobSize = this.blob?.size; downloads.push(this) },
      remove() {},
    }),
  },
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  fetch: fakeFetch,
  navigator: { clipboard: { writeText: async () => {} } },
  window: { __ModuleLoader__: { load: (mod) => { captured = mod } } },
}
sandbox.globalThis = sandbox
sandbox.window.setTimeout = setTimeout
vm.createContext(sandbox)
vm.runInContext(await readFile(file, 'utf8'), sandbox, { filename: file })

if (!captured) throw new Error('the module did not call window.__ModuleLoader__.load')
if (captured.id !== 'dsh-3d-magic-house') throw new Error('unexpected module id: ' + captured.id)

const React = { createElement, useState, useEffect, useRef }
const factory = captured.factory
console.log('MARK: module loaded')
const plugin = factory((name) => {
  if (name === 'react') return React
  throw new Error('unexpected require: ' + name)
})

const registrations = []
let startSessionArgs = null
const ctx = {
  effect(fn) { return fn() },
  get(key) {
    if (key === 'slots') return slots
    if (key === 'locale') return locale
    if (key === 'uiWorkspace') return { startSession: (...args) => { startSessionArgs = args } }
    return null
  },
  inject(names, fn) { fn(this) },
}
const locale = {
  getLocale: () => ({ active: 'zh', locales: [], revision: 1 }),
  register: () => () => {},
  bind: () => (key) => key,
  subscribe: () => () => {},
}
const slots = {
  inject(owner, callback) { registrations.push(owner); callback() },
  register(options, component) {
    registrations.push({ owner: options.name, id: options.id || options.key, component, options })
    return () => {}
  },
}

console.log('MARK: about to apply')
plugin.apply(ctx)
console.log('MARK: applied')

const sidebar = registrations.find(entry => entry.owner === 'sidebar.panellist' && entry.id === 'magic-house')
const panel = registrations.find(entry => entry.owner === 'main' && entry.id === 'magic-house')
if (!sidebar) throw new Error('no sidebar.panellist registration for magic-house')
if (!panel) throw new Error('no main panel registration for magic-house')
if (typeof sidebar.component !== 'function') throw new Error('sidebar icon is not a component')

// The icon must render at the size the sidebar asks for.
const iconOut = []
await renderTree({ type: sidebar.component, props: { size: 16, active: true } }, iconOut)

console.log('MARK: rendering')
const out = []
await renderTree({ type: panel.component, props: { t: (key) => key } }, out)
const text = out.join('\n')
const root = { type: panel.component, props: { t: (key) => key } }

function textOf(node) {
  if (node === null || node === undefined || node === false) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  return node.props ? textOf(node.props.children) : ''
}

function buttons(label, filter) {
  return hosts.filter(entry => entry.type === 'button'
    && textOf(entry).includes(label)
    && typeof entry.props.onClick === 'function'
    && (!filter || filter(entry)))
}

async function goTab(page) {
  const tab = hosts.find(entry => entry.type === 'button' && entry.props.role === 'tab' && textOf(entry).includes(page))
  if (!tab) throw new Error('no tab named ' + page + ' in ' + JSON.stringify(hosts.filter(e => e.props.role === 'tab').map(e => textOf(e))))
  tab.props.onClick()
  await renderTree(root, out)
  return out.join('\n')
}

function expectAll(view, list, where) {
  const missing = list.filter(([label, needle]) => !view.includes(needle)).map(([label]) => label)
  if (missing.length > 0) {
    throw new Error(`${where} is missing: ${missing.join(', ')}\n--- rendered ---\n` + view.slice(0, 2200))
  }
}

// ── the page shell and the overview page ─────────────────────────────────
expectAll(text, [
  ['panel title', '3D造梦工场'],
  ['nav tabs', '总览'],
  ['nav ideas tab', '灵感'],
  ['nav design tab', '设计'],
  ['nav projects tab', '作品'],
  ['nav printer tab', '打印机'],
  ['overview hero', '现在在做'],
  ['overview stats', '星星'],
  ['next step card', '下一步'],
  ['device mini', '设备'],
], 'the overview page')

if (offline) {
  expectAll(text, [['route failure banner', 'HTTP 404']], 'the offline overview')
  const ideas = await goTab('灵感')
  expectAll(ideas, [['idea fallback', '暂时没有灵感卡'], ['spinner still there', '创意转盘']], 'the offline ideas page')
  const design = await goTab('设计')
  expectAll(design, [['viewport chrome', '视口'], ['build volume label', '256 × 256 × 256 mm']], 'the offline design page')
  if ((canvasDraw.byId['magic-canvas'] || 0) < 6) throw new Error('the 3D canvas did not paint the default solid')
  const projectsPage = await goTab('作品')
  expectAll(projectsPage, [['board heading', '我的清单'], ['checklist', '打印前检查'], ['safety', '安全四条']], 'the offline projects page')
  const printer = await goTab('打印机')
  expectAll(printer, [['console', '设备控制台'], ['setup form', '保存并连接'], ['offline state', '未配置']], 'the offline printer page')
  if (posts.length !== 0) throw new Error('an unreachable board must not post')
  console.log('PASS offline: banner shows the status, every page still renders, no phantom save')
  process.exit(0)
}

let view = ''
expectAll(text, [
  ['active project in hero', '会发光的恐龙'],
  ['device connected', '已连接'],
  ['live progress ring', '63'],
  ['live state caption', '打印中'],
  ['star badge', '3'],
  ['pet name', '跳跳'],
  ['pet dancing caption', '跟着打印的节奏在抖'],
  ['pet speed mode', '狂飙'],
], 'the live overview page')
if ((canvasDraw.byId['magic-pet'] || 0) < 5) throw new Error('the pet never painted: ' + JSON.stringify(canvasDraw.byId))
if ((canvasDraw.byId['magic-canvas'] || 0) !== 0) throw new Error('the overview page must not paint the 3D canvas')
assert.ok(canvasDraw.ops.some(op => op.kind === 'sprite' && op.style[0] === 0 && op.style[1] === 256))
console.log('PASS overlay: five tabs, hero with the dancing pet, stats, device mini with a live ring')

const firstDanceFrame = canvasDraw.ops.length
for (let now = 0; now < 31000; now += 50) {
  const callbacks = [...animationFrames.values()]
  animationFrames.clear()
  for (const draw of callbacks) draw(now)
}
const poses = canvasDraw.ops.slice(firstDanceFrame).filter(op => op.kind === 'sprite').map(op => op.style[2])
assert.ok(poses.some(pose => pose[0] < 0), 'the spin must turn past edge-on')
assert.ok(poses.some(pose => Math.abs(pose[1]) > 0.05), 'some moves must tilt')
assert.ok(new Set(poses.map(pose => Math.round(pose[4]))).size > 10, 'some moves must step sideways')
assert.ok(new Set(poses.map(pose => Math.round(pose[5]))).size > 10, 'some moves must lift off the ground')
console.log('PASS Jumpy changes choreography over multiple phrases at print speed')

// ── design page ──────────────────────────────────────────────────────────
const beforeDrawing = canvasDraw.byId['magic-canvas'] || 0
view = await goTab('设计')
if ((canvasDraw.byId['magic-canvas'] || 0) <= beforeDrawing) throw new Error('the design page never painted the 3D canvas')
expectAll(view, [
  ['viewport label', '视口'],
  ['default volume', '192.0 cm³'],
  ['solid grams', '238 g'],
  ['fits', '装得下'],
  ['context strip', '会发光的恐龙'],
], 'the design page')

const lengthInput = hosts.find(entry => entry.type === 'input' && entry.props.type === 'number' && entry.props['aria-label'] === '长')
if (!lengthInput) throw new Error('the design page has no length input')
lengthInput.props.onChange({ target: { value: '300' } })
await renderTree(root, out)
view = out.join('\n')
expectAll(view, [['oversized volume', '720.0 cm³'], ['oversize warning', '超出打印范围'], ['oversize amount', '+44 mm']], 'the oversized design')

const invalidApply = buttons('用这个尺寸')[0]
if (!invalidApply?.props.disabled) throw new Error('oversized dimensions can still be applied')
if (!buttons('让 AI 帮我建模')[0]?.props.disabled) throw new Error('oversized dimensions can reach AI modelling')
const beforeInvalidSave = posts.length
invalidApply.props.onClick()
await renderTree(root, out)
if (posts.length !== beforeInvalidSave) throw new Error('oversized dimensions were saved')
lengthInput.props.onChange({ target: { value: '' } })
await renderTree(root, out)
if (!buttons('用这个尺寸')[0]?.props.disabled) throw new Error('an empty dimension can still be applied')
lengthInput.props.onChange({ target: { value: '256' } })
await renderTree(root, out)

const sphereButton = hosts.find(entry => entry.type === 'button' && textOf(entry) === '球')
if (!sphereButton) throw new Error('no sphere shape button')
sphereButton.props.onClick()
await renderTree(root, out)
view = out.join('\n')

expectAll(view, [['sphere volume', '323.4 cm³']], 'the sphere design')
console.log('PASS design: viewport paints, 300 mm flags 超出打印范围 +44 mm, the sphere recomputes 323.4 cm³')

const applySize = buttons('用这个尺寸')[0]
if (!applySize) throw new Error('the design page offers no 用这个尺寸 action for the active project')
applySize.props.onClick()
await renderTree(root, out)
const sized = posts.at(-1).state
const stored = (sized.projects || []).find(project => project.size)
if (!stored || stored.size.shape !== 'sphere' || stored.size.w !== 256) throw new Error('the size did not land on the active project')
if (stored.status !== 'design') throw new Error('applying a size should move an idea to design, got ' + stored.status)
console.log('PASS design: the size is stored on the active project and the stage advances')

// ── ideas page ───────────────────────────────────────────────────────────
view = await goTab('灵感')
expectAll(view, [
  ['spinner', '创意转盘'],
  ['first card', '名字钥匙扣'],
  ['tenth card', '夜光灯罩'],
  ['difficulty filter', '难度'],
], 'the ideas page')

const ask = buttons('让 AI 帮我建模')
if (ask.length < 2) throw new Error('the ideas page renders no per-card AI button')
ask[1].props.onClick()
for (let tick = 0; tick < 6; tick += 1) await new Promise(resolve => setTimeout(resolve, 0))
await renderTree(root, out)
view = out.join('\n')
if (startSessionArgs !== null) throw new Error('the AI button must stay in the panel, not open a chat')
const designCall = calls.find(([url]) => url.includes('/api/magic-house/design'))
if (!designCall) throw new Error('the AI button never asked the host to design')
const aiAt = view.indexOf('AI 设计好了')
if (process.env.P2S_DEBUG === '1') console.log('DEBUG_AI', JSON.stringify(view.slice(aiAt - 40, aiAt + 260)))
expectAll(view, [
  ['AI result panel', 'AI 设计好了'],
  ['model name', '抖动小灯罩'],
  ['material chips', 'PETG'],
  ['source badge', 'AI 生成'],
  ['parts list', '圆柱'],
], 'the design page after an AI run')
const withSpec = posts.map(entry => entry.state).find(state => state && (state.projects || []).some(project => project.spec))
if (!withSpec) throw new Error('the AI spec never reached the board')
const specProject = withSpec.projects.find(project => project.spec)
if (specProject.spec.parts.length !== 2) throw new Error('the stored spec lost its parts')
if (specProject.spec.parts[0].color !== '#E07B39') throw new Error('the stored spec lost its colours')

// Recolour the selected part, then switch material.
const blue = hosts.find(entry => entry.type === 'button' && entry.props.style && entry.props.style.background === '#4D6BFE')
if (!blue) throw new Error('no palette swatch rendered')
blue.props.onClick()
await renderTree(root, out)
const recoloured = posts.at(-1).state.projects.find(project => project.spec)
if (recoloured.spec.parts[0].color !== '#4D6BFE') throw new Error('recolouring did not reach the stored spec')

const petg = hosts.find(entry => entry.type === 'button' && textOf(entry) === 'PETG')
if (!petg) throw new Error('no material chip rendered')
petg.props.onClick()
await renderTree(root, out)
if (posts.at(-1).state.projects.find(project => project.spec).spec.material !== 'PETG') {
  throw new Error('switching material did not reach the stored spec')
}

function readModel3mf(download) {
  assert.match(download.download, /\.3mf$/)
  assert.equal(download.blob.type, 'model/3mf')
  const zip = Buffer.concat(download.blob.parts.map(part => Buffer.from(part)))
  const files = new Map()
  let offset = 0
  while (zip.readUInt32LE(offset) === 0x04034b50) {
    const length = zip.readUInt32LE(offset + 18)
    const nameLength = zip.readUInt16LE(offset + 26)
    const name = zip.toString('utf8', offset + 30, offset + 30 + nameLength)
    offset += 30 + nameLength
    files.set(name, zip.toString('utf8', offset, offset + length))
    offset += length
  }
  assert.deepEqual([...files.keys()], ['[Content_Types].xml', '_rels/.rels', '3D/3dmodel.model'])
  return files.get('3D/3dmodel.model')
}

const download3mf = buttons('下载 3MF')[0]
assert.ok(download3mf && !download3mf.props.disabled && download3mf.props['data-variant'] === 'primary')
download3mf.props.onClick()
const model = readModel3mf(downloads.at(-1))
assert.match(model, /unit="millimeter"/)
assert.match(model, /<triangle v1="\d+" v2="\d+" v3="\d+"\/>/)
assert.match(out.join('\n'), /喷嘴直径 Ø 0.4 mm/)
console.log('PASS geometry-only 3MF is the primary export and shows the reported 0.4 mm nozzle')

// Export: the STL must be a well-formed binary mesh.
const download = buttons('下载 STL')[0]
if (!download || download.props.disabled) throw new Error('no validated STL download button')
download.props.onClick()
const stlFile = downloads.at(-1)
if (!stlFile || !/\.stl$/.test(stlFile.download)) throw new Error('the STL download never started')
const stlSize = stlFile.blobSize
if (stlSize === undefined || (stlSize - 84) % 50 !== 0 || stlSize < 500) throw new Error('the STL byte length is wrong: ' + stlSize)
const stl = new DataView(stlFile.blob.parts[0])
if (84 + 50 * stl.getUint32(80, true) !== stlSize) throw new Error('the STL header has the wrong facet count')
const edges = new Map()
for (let offset = 84; offset < stlSize; offset += 50) {
  const vertices = [0, 1, 2].map(i => [0, 1, 2].map(axis => stl.getFloat32(offset + 12 + 12 * i + 4 * axis, true)).join(','))
  for (let i = 0; i < 3; i += 1) {
    const key = [vertices[i], vertices[(i + 1) % 3]].sort().join('|')
    edges.set(key, (edges.get(key) ?? 0) + 1)
  }
}
if ([...edges.values()].some(count => count !== 2)) throw new Error('the exported STL surface is not closed')
console.log('PASS ideas: the AI models in place, recolours, switches material and exports a closed STL')

// "Another take" must work on a stored model, and must reuse its project.
const projectsBefore = posts.at(-1).state.projects.length
const rerollButton = buttons('让 AI 再改一版')[0]
if (!rerollButton) throw new Error('no reroll button on a stored model')
const designCallsBefore = calls.filter(([url]) => url.includes('/design')).length
rerollButton.props.onClick()
for (let tick = 0; tick < 6; tick += 1) await new Promise(resolve => setTimeout(resolve, 0))
await renderTree(root, out)
const designCallsAfter = calls.filter(([url]) => url.includes('/design')).length
if (designCallsAfter !== designCallsBefore + 1) throw new Error('the reroll did not ask the host again')
if (posts.at(-1).state.projects.length !== projectsBefore) throw new Error('the reroll must reuse the open project, not add one')
console.log('PASS ideas: "another take" re-asks the host and reuses the open project')

// ── projects page ────────────────────────────────────────────────────────
view = await goTab('作品')
expectAll(view, [
  ['board heading', '我的清单'],
  ['saved project', '会发光的恐龙'],
  ['stage buttons', '建模'],
  ['checklist', '打印前检查'],
  ['checked copy', 'PEI 打印板装好了'],
  ['safety', '安全四条'],
  ['size on the row', '球 256×60×40 mm'],
], 'the projects page')

assert.ok(view.includes('60 × 40 × 16 mm'))
assert.ok(canvasDraw.byId['community-preview'] >= 28)
buttons('保存 3MF')[0].props.onClick()
const trayModel = readModel3mf(downloads.at(-1))
assert.match(trayModel, /<vertex x="-?\d[^"]*" y="-?\d[^"]*" z="-?\d[^"]*"\/>/)
buttons('保存 STL')[0].props.onClick()
assert.deepEqual(Buffer.from(downloads.at(-1).blob.parts[0]), tray)
buttons('投稿说明')[0].props.onClick()
await renderTree(root, out)
assert.ok(out.join('').includes('模型投稿尚未开放'))
assert.ok(!hosts.some(entry => entry.props?.href?.includes('github.com')))
buttons('返回社区模型')[0].props.onClick()
await renderTree(root, out)
assert.ok(buttons('旋转视角')[0])
console.log('PASS community STL is previewed on Projects, saves original bytes, and submissions stay in-panel')

const titleInput = hosts.find(entry => entry.type === 'input' && entry.props.type === 'text')
if (!titleInput) throw new Error('the board has no title input')
titleInput.props.onChange({ target: { value: '火星探测器' } })
await renderTree(root, out)
buttons('加进清单').at(-1).props.onClick({})
await renderTree(root, out)
view = out.join('\n')
if (!view.includes('火星探测器')) throw new Error('the typed project did not reach the board')
if (!JSON.stringify(posts.at(-1)).includes('火星探测器')) throw new Error('the posted body lacks the new project')

buttons('完成')[0].props.onClick()
await renderTree(root, out)
view = out.join('\n')
if (!view.includes('4 颗星星')) throw new Error('reaching Done did not add a star')
buttons('完成')[0].props.onClick()
await renderTree(root, out)
if (!out.join('\n').includes('4 颗星星')) throw new Error('re-clicking Done added a second star')
console.log('PASS projects: add, stage advance, exactly one star per finished print')

const activate = hosts.filter(entry => entry.type === 'button' && textOf(entry) === '做这个' && entry.props.disabled !== true)
if (activate.length === 0) throw new Error('no enabled 做这个 button')
activate[0].props.onClick()
await renderTree(root, out)
if (typeof posts.at(-1).state.activeId !== 'string') throw new Error('做这个 did not post an activeId')
console.log('PASS projects: 做这个 switches the active project')

const boxes = hosts.filter(entry => entry.type === 'input' && entry.props.type === 'checkbox')
if (boxes.length !== 6) throw new Error('expected 6 checklist boxes, saw ' + boxes.length)
const postsBefore = posts.length
boxes[1].props.onChange()
await renderTree(root, out)
if (posts.length === postsBefore) throw new Error('ticking a checklist box did not post the board')
if (posts.at(-1).state.checks.filament !== true) throw new Error('the checklist change was not posted')
console.log('PASS projects: checklist writes through')

// ── printer page ─────────────────────────────────────────────────────────
view = await goTab('打印机')
expectAll(view, [
  ['console title', '设备控制台'],
  ['online pill', '已连接'],
  ['job name', '乌龟存钱罐'],
  ['ring progress', '63'],
  ['nozzle readout', '219'],
  ['layer readout', '30/48'],
  ['read-only note', '局域网 MQTT · 只读'],
], 'the printer page')

const disconnect = buttons('断开')[0]
if (!disconnect) throw new Error('no disconnect button on a configured printer')
disconnect.props.onClick()
await renderTree(root, out)
if (JSON.stringify(posts.at(-1)) !== JSON.stringify({ action: 'disconnect' })) {
  throw new Error('disconnect posted the wrong body: ' + JSON.stringify(posts.at(-1)))
}
console.log('PASS printer: console shows job, ring, temperatures and layers; disconnect posts no secret')

buttons('修改')[0].props.onClick()
await renderTree(root, out)
const hostField = hosts.find(entry => entry.type === 'input' && entry.props.value === printerView.config.host)
assert.ok(hostField)
assert.ok(hosts.some(entry => entry.type === 'input' && entry.props.value === printerView.config.serial))
assert.ok(hosts.some(entry => entry.type === 'input' && entry.props.type === 'password' &&
  entry.props.value === '' && entry.props.placeholder.includes('留空')))
hostField.props.onChange({ target: { value: '192.168.1.55' } })
await renderTree(root, out)
buttons('保存并连接')[0].props.onClick()
await renderTree(root, out)
assert.equal(JSON.stringify(posts.at(-1)), JSON.stringify({
  host: '192.168.1.55', serial: printerView.config.serial, accessCode: ''
}))
console.log('PASS printer address can be changed without re-entering the serial or access code')

// ── idea card → design bridge ────────────────────────────────────────────
view = await goTab('灵感')
const startCard = buttons('开始做这个')[0]
if (!startCard) throw new Error('idea cards offer no start action')
startCard.props.onClick()
await renderTree(root, out)
view = out.join('\n')
expectAll(view, [
  ['landed on the design page', '视口'],
  ['idea brief', '来自灵感卡'],
  ['seeded size', '4.4 cm³'],
], 'the design page after starting an idea')

const bridged = posts.at(-1).state
const created = bridged.projects[bridged.projects.length - 1]
if (created.ideaId !== 'keychain') throw new Error('the project lost its idea link: ' + created.ideaId)
if (!created.size || created.size.shape !== 'box' || created.size.w !== 50) throw new Error('the suggested size was not carried over')
if (created.status !== 'design') throw new Error('a card with a size should start in design, got ' + created.status)
if (bridged.activeId !== created.id) throw new Error('the new project is not the active one')
console.log('PASS bridge: an idea card seeds the project size, becomes active and opens Design')
const cardModel = buttons('让 AI 帮我建模')[0]
assert.ok(cardModel)
assert.ok(view.indexOf('让 AI 帮我建模') < view.indexOf('视口'))
assert.ok(view.indexOf('用这个尺寸') < view.indexOf('视口'))
cardModel.props.onClick()
await renderTree(root, out)
assert.ok(out.join('\n').includes('来自灵感卡'))
const cardRequest = posts.findLast(post => post.idea)
assert.equal(cardRequest.idea.id, 'keychain')
assert.ok(cardRequest.idea.steps.length > 0)
const modelledBoard = posts.findLast(post => post.state).state
assert.equal(modelledBoard.activeId, created.id)
assert.equal(modelledBoard.projects.length, bridged.projects.length)
assert.equal(modelledBoard.projects.find(project => project.id === created.id).ideaId, 'keychain')


// Reopen the panel on a pre-parameter keychain, as a user upgrading the plugin would.
const oldPart = { id: 'plate', shape: 'keychain', label: 'FDE', color: '#4D6BFE',
  w: 50, d: 22, h: 4.8, x: 0, y: 0, z: 0 }
board.projects = [{ ...created, spec: { name: '名字钥匙扣', material: 'PETG', parts: [oldPart] } }]
board.activeId = created.id

async function reopenKeychain() {
  instances.clear()
  await renderTree(root, out)
  return goTab('设计')
}

function exportKeychain() {
  const button = buttons('下载 STL')[0]
  assert.ok(button && !button.props.disabled)
  const count = downloads.length
  button.props.onClick()
  assert.equal(downloads.length, count + 1)
  return Buffer.from(downloads.at(-1).blob.parts[0])
}

let keyView = await reopenKeychain()
assert.ok(keyView.includes('Ø 5 mm · R 0 mm'))
assert.ok(keyView.includes('4.4 cm³'))
const beforeEdit = exportKeychain()
hosts.find(e => e.props.className === 'mh-adjustField')
  .props.onKeyDown({ key: 'Enter', target: { value: '改成圆角' } })
await renderTree(root, out)
assert.ok(out.includes('已按你的要求修改'))
assert.ok(out.includes('Ø 5 mm · R 3 mm'))
const roundedEdit = exportKeychain()
assert.deepEqual(posts.at(-1).state.projects.find(item => item.id === created.id).spec.parts,
  [{ ...oldPart, holeDiameter: 5, cornerRadius: 3 }])
hosts.find(e => e.props.className === 'mh-adjustField')
  .props.onKeyDown({ key: 'Enter', target: { value: keychainInstruction } })
await renderTree(root, out)
assert.ok(out.includes('已按你的要求修改'))
const afterEdit = exportKeychain()
const saved = posts.at(-1).state
assert.equal(saved.activeId, created.id)
const project = saved.projects.find(item => item.id === created.id)
assert.equal(project.spec.material, 'PETG')
assert.deepEqual(project.spec.parts, [{ ...oldPart, label: 'NOVA', holeDiameter: 7, cornerRadius: 4 }])
board.projects = [{ ...project, spec: normalizeSpec(JSON.parse(JSON.stringify(project.spec))) }]
keyView = await reopenKeychain()
assert.ok(keyView.includes('Ø 7 mm · R 4 mm'))
assert.ok(keyView.includes('4.3 cm³'))
assert.ok(hosts.some(e => e.type === 'input' && e.props.defaultValue === 'NOVA'))
assert.deepEqual(exportKeychain(), afterEdit)
console.log('PASS saved keychain edit updates the preview and reopens with byte-identical STL')

// Inspect the downloaded STL independently of the compiler's own bounds and volume.
function checkPlate(bytes, diameter, radius, glyphs) {
  const bottom = []
  const tops = []
  assert.equal(bytes.length, 84 + 50 * bytes.readUInt32LE(80))
  for (let pos = 84; pos < bytes.length; pos += 50) {
    const face = [0, 1, 2].map(i => [0, 1, 2].map(axis => bytes.readFloatLE(pos + 12 + 12*i + 4*axis)))
    bottom.push(...face.filter(p => p[2] === 0))
    if (face.every(p => Math.abs(p[2] - 4.8) < 1e-5)) tops.push(face)
  }
  const rim = bottom.filter(([x,y]) => Math.hypot(x+19, y) < 5)
  assert.ok(rim.length >= 32)
  for (const [x,y] of rim) assert.ok(Math.abs(Math.hypot(x+19, y) - diameter/2) < 1e-4)
  for (const sx of [-1,1]) for (const sy of [-1,1]) {
    const quadrant = bottom.map(([x,y]) => [sx*x,sy*y]).filter(([x,y]) => x > 15 && y > 5)
    assert.equal(Math.max(...quadrant.filter(([x]) => x === 25).map(([,y]) => y)), 11-radius)
    assert.equal(Math.max(...quadrant.filter(([,y]) => y === 11).map(([x]) => x)), 25-radius)
    if (radius) {
      const arc = quadrant.filter(([x,y]) => x >= 25-radius && y >= 11-radius)
      assert.ok(new Set(arc.map(([x]) => x)).size > 4)
      for (const [x,y] of arc) assert.ok(Math.abs(Math.hypot(x-25+radius,y-11+radius)-radius) < 1e-4)
    }
  }
  // Sample the top surface at each letter pixel; a changed label in JSON alone cannot pass.
  for (const [i, rows] of glyphs.entries()) {
    for (const [row,bits] of rows.entries()) for (let col=0; col<3; col++) {
      const x = 4 + (4*i + col - (4*glyphs.length-2)/2)*2 + 0.07
      const y = (2-row)*2 + 0.11
      const raised = tops.some(face => face.every(([ax,ay], j) => {
        const [bx,by] = face[(j+1)%3]
        return (bx-ax)*(y-ay) - (by-ay)*(x-ax) >= -1e-6
      }))
      assert.equal(raised, bits[col] === '1', `glyph ${i}, row ${row}, column ${col}`)
    }
  }
}
checkPlate(beforeEdit, 5, 0, [
  ['111','100','110','100','100'], ['110','101','101','101','110'], ['111','100','110','100','111'],
])
checkPlate(roundedEdit, 5, 3, [
  ['111','100','110','100','100'], ['110','101','101','101','110'], ['111','100','110','100','111'],
])
console.log('PASS 改成圆角 adds four R3 arcs without changing the hole or lettering')
checkPlate(afterEdit, 7, 4, [
  ['101','111','111','111','101'], ['010','101','101','101','010'],
  ['101','101','101','101','010'], ['010','101','111','101','101'],
])
console.log('PASS downloaded STL contains FDE then NOVA relief, a 5 then 7 mm hole and four R4 arcs')

await goTab('灵感')
assert.ok(!out.includes('社区模型'))
const description = '做一个有两个凹槽的长方形笔架'
assert.equal(buttons('按描述建模')[0].props.disabled, true)
hosts.find(entry => entry.type === 'textarea' && entry.props.id === 'mh-description')
  .props.onChange({ target: { value: description } })
await renderTree(root, out)
buttons('按描述建模')[0].props.onClick()
await renderTree(root, out)
assert.ok(posts.some(body => body.idea?.id === 'freeform' && body.idea.tag === description))
const latest = posts.filter(body => body.state).at(-1).state
const custom = latest.projects.find(item => item.id === latest.activeId)
assert.equal(custom.note, description)
assert.equal(custom.ideaId, 'freeform')
assert.equal(custom.specSource, 'model')
console.log('PASS a typed description creates a new model project')

// Advance the panel's own animation clock. The source rectangle must change
// even if no print report arrives and the user never touches the pet.
const frames = new Map()
let frameId = 0
sandbox.requestAnimationFrame = callback => { frames.set(++frameId, callback); return frameId }
sandbox.cancelAnimationFrame = id => frames.delete(id)
for (const [state, row, count] of [['idle',0,12], ['finish',2,12], ['running',1,12], ['pause',3,4]]) {
  printerView.print.state = state
  frames.clear()
  instances.clear()
  await renderTree(root, out)
  await goTab('总览')
  const start = canvasDraw.ops.length
  for (let time = 0; time <= 3500; time += 40) {
    const callbacks = [...frames.values()]
    frames.clear()
    for (const callback of callbacks) callback(time)
  }
  const sprites = canvasDraw.ops.slice(start).filter(op => op.kind === 'sprite')
  assert.deepEqual([...new Set(sprites.map(op => op.style[1]))], [row * 256])
  assert.equal(new Set(sprites.map(op => op.style[0])).size, count, state + ' must play its painted sequence')
}
console.log('PASS idle and celebration animate the character itself without new printer reports')

console.log('PASS all pages:', ['总览', '灵感', '设计', '作品', '打印机'].join(' → '))
process.exit(0)

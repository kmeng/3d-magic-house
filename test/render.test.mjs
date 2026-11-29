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
    setTransform() {}, clearRect() {},
    beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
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
    nozzle: 219.4, nozzleTarget: 220, bed: 60.1, bedTarget: 60, chamber: 31,
    job: '乌龟存钱罐', wifi: '-52dBm', error: 0, updatedAt: '',
  },
  reports: 7,
  lastReportAt: '',
  accessCodeConfigured: true,
}
const fakeFetch = async (url, init) => {
  const method = init && init.method ? init.method : 'GET'
  calls.push([url, method])
  if (method === 'POST') posts.push(JSON.parse(init.body))
  if (offline) return { ok: false, status: 404, text: async () => 'not found' }
  let body
  if (url.includes('/ideas')) body = ideas
  else if (url.includes('/printer')) body = printerView
  else body = method === 'POST' ? { state: JSON.parse(init.body).state } : { state: board }
  return { ok: true, status: 200, text: async () => JSON.stringify(body) }
}

let captured = null
const sandbox = {
  console,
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

expectAll(text, [
  ['active project in hero', '会发光的恐龙'],
  ['device connected', '已连接'],
  ['live progress ring', '63'],
  ['live state caption', '打印中'],
  ['star badge', '3'],
  ['pet name', '抖抖'],
  ['pet dancing caption', '跟着打印的节奏在抖'],
], 'the live overview page')
if ((canvasDraw.byId['magic-pet'] || 0) < 5) throw new Error('the pet never painted: ' + JSON.stringify(canvasDraw.byId))
if ((canvasDraw.byId['magic-canvas'] || 0) !== 0) throw new Error('the overview page must not paint the 3D canvas')
console.log('PASS overlay: five tabs, hero with the dancing pet, stats, device mini with a live ring')

// ── ideas page ───────────────────────────────────────────────────────────
let view = await goTab('灵感')
expectAll(view, [
  ['spinner', '创意转盘'],
  ['first card', '名字钥匙扣'],
  ['tenth card', '夜光灯罩'],
  ['difficulty filter', '难度'],
], 'the ideas page')

const ask = buttons('让 AI 帮我想')
if (ask.length < 2) throw new Error('the ideas page renders no per-card AI button')
ask[1].props.onClick()
if (startSessionArgs === null) throw new Error('the AI button never called uiWorkspace.startSession')
const [, options] = startSessionArgs
if (!options.prompt || !options.prompt.includes('名字钥匙扣')) throw new Error('the AI prompt lost the idea')
if (options.whenDraftExists !== 'append') throw new Error('the AI handoff does not append to a draft')
console.log('PASS ideas: cards render, the AI handoff carries the card into a new session')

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

const sphereButton = hosts.find(entry => entry.type === 'button' && textOf(entry) === '球')
if (!sphereButton) throw new Error('no sphere shape button')
sphereButton.props.onClick()
await renderTree(root, out)
view = out.join('\n')
expectAll(view, [['sphere volume', '377.0 cm³']], 'the sphere design')
console.log('PASS design: viewport paints, 300 mm flags 超出打印范围 +44 mm, the sphere recomputes 377.0 cm³')

const applySize = buttons('用这个尺寸')[0]
if (!applySize) throw new Error('the design page offers no 用这个尺寸 action for the active project')
applySize.props.onClick()
await renderTree(root, out)
const sized = posts.at(-1).state
const stored = (sized.projects || []).find(project => project.size)
if (!stored || stored.size.shape !== 'sphere' || stored.size.w !== 300) throw new Error('the size did not land on the active project')
if (stored.status !== 'design') throw new Error('applying a size should move an idea to design, got ' + stored.status)
console.log('PASS design: the size is stored on the active project and the stage advances')

// ── projects page ────────────────────────────────────────────────────────
view = await goTab('作品')
expectAll(view, [
  ['board heading', '我的清单'],
  ['saved project', '会发光的恐龙'],
  ['stage buttons', '建模'],
  ['checklist', '打印前检查'],
  ['checked copy', 'PEI 打印板装好了'],
  ['safety', '安全四条'],
  ['size on the row', '球 300×60×40 mm'],
], 'the projects page')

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

console.log('PASS all pages:', ['总览', '灵感', '设计', '作品', '打印机'].join(' → '))
process.exit(0)

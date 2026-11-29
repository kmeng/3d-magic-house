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
const canvasDraw = { moveTo: 0, lineTo: 0, fill: 0, stroke: 0, clearRect: 0, fills: [] }

function makeNode(type) {
  if (type !== 'canvas') return { style: {}, width: 0, height: 0 }
  const context = {
    fillStyle: '', strokeStyle: '', lineWidth: 0,
    setTransform() {}, clearRect() { canvasDraw.clearRect += 1 },
    beginPath() {}, closePath() {},
    moveTo() { canvasDraw.moveTo += 1 },
    lineTo() { canvasDraw.lineTo += 1 },
    fill() { canvasDraw.fill += 1; canvasDraw.fills.push(this.fillStyle) },
    stroke() { canvasDraw.stroke += 1 },
  }
  return {
    width: 0, height: 0, style: {},
    parentElement: { clientWidth: 720 },
    getContext: () => context,
    addEventListener() {}, removeEventListener() {},
    setPointerCapture() {},
  }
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

function cellsFor(path) {
  if (!instances.has(path)) instances.set(path, { cells: [], index: 0 })
  return instances.get(path)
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
  const path = currentPass.path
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
  return nextCell(currentPass.path, () => ({ current: initial }))
}

function useEffect(run, deps) {
  const path = currentPass.path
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
    const instance = cellsFor(path)
    if (process.env.P2S_PATHS === '1' && /Model3D|PrinterCard|Section/.test(type.name || '')) {
      console.log('PATH', type.name, JSON.stringify(path), 'cells=', instance.cells.length)
    }
    instance.index = 0
    const previous = currentPass
    currentPass = { path, dirty: previous ? previous.dirty : false }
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
  if (props && props.ref && typeof props.ref === 'object') props.ref.current = makeNode(type)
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
console.log('MARK: rendered', text.length)

const expectationsLive = [
  ['flow rail step 1', '找灵感'],
  ['flow rail step 3', '排好队'],
  ['flow rail step 5', '收星星'],
  ['active banner', '现在在做'],
  ['3D volume', '192.0 cm³'],
  ['3D solid grams', '238 g'],
  ['3D fits', '装得下'],
  ['3D hint', '拖动旋转'],
  ['printer pill', '已连接'],
  ['printer live state', '打印中'],
  ['printer progress', '63%'],
  ['printer job', '乌龟存钱罐'],
  ['printer temps', '219.4℃'],
  ['progress sketch label', '进度示意'],
  ['panel title', '3D魔法屋'],
  ['star count from the board', '3'],
  ['spinner heading', '创意转盘'],
  ['a shipped idea card', '名字钥匙扣'],
  ['all ten cards', '夜光灯罩'],
  ['board heading', '我的清单'],
  ['a saved project', '会发光的恐龙'],
  ['stage buttons', '建模'],
  ['checklist item', '打印前检查'],
  ['checked item copy', 'PEI 打印板装好了'],
  ['safety block', '安全四条'],
  ['offline disclaimer', '不会发送任何打印任务'],
  ['done step renders', '完成的作品'],
]

const expectationsOffline = [
  ['readable route failure', 'HTTP 404'],
  ['retry affordance', '再试一次'],
  ['idea fallback copy', '暂时没有灵感卡'],
  ['panel still renders', '创意转盘'],
  ['safety still renders', '安全四条'],
  ['printer step still renders', '开打'],
  ['printer setup form survives', '保存并连接'],
  ['3D view still renders', '拖动旋转'],
]
const missing = (offline ? expectationsOffline : expectationsLive)
  .filter(([, needle]) => !text.includes(needle))
  .map(([label]) => label)
if (process.env.P2S_DEBUG === '1') {
  const at = text.indexOf('体积')
  console.log('DEBUG_HUD', JSON.stringify(text.slice(Math.max(0, at - 120), at + 200)))
  console.log('DEBUG_CANVAS', JSON.stringify(canvasDraw))
}
if (missing.length > 0) {
  throw new Error('panel output is missing: ' + missing.join(', ') + '\n--- rendered ---\n' + text.slice(0, 3000))
}
if (!calls.some(([url]) => url.includes('/api/magic-house/state'))) throw new Error('the panel never read the board route')
if (!calls.some(([url]) => url.includes('/api/magic-house/ideas'))) throw new Error('the panel never read the ideas route')
if (!offline && !calls.some(([url]) => url.includes('/api/magic-house/printer'))) throw new Error('the panel never read the printer route')

if (!offline) {
  if (canvasDraw.moveTo === 0 || canvasDraw.lineTo === 0) throw new Error('the 3D canvas never drew a line')
  if (canvasDraw.fill < 6) throw new Error('the 3D canvas painted too few faces: ' + canvasDraw.fill)
  console.log('PASS 3D canvas drew', canvasDraw.moveTo, 'moves,', canvasDraw.lineTo, 'lines,', canvasDraw.fill, 'fills')
}


// ── interactions ──────────────────────────────────────────────────────────
function textOf(node) {
  if (node === null || node === undefined || node === false) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  return node.props ? textOf(node.props.children) : ''
}

function buttons(label) {
  return hosts.filter(entry => entry.type === 'button' && textOf(entry) === label && typeof entry.props.onClick === 'function')
}

const root = { type: panel.component, props: { t: (key) => key } }

if (offline) {
  if (posts.length !== 0) throw new Error('an unreachable board must not post')
  console.log('PASS 404 route: banner shows the status, panel stays on screen, no phantom save')
  console.log('PASS banner text:', JSON.stringify(out.join(' ').match(/HTTP 404[^。]*/)?.[0] ?? 'n/a'))
  process.exit(0)
}

// 1) Type a title into the board and press Add.
const input = hosts.find(entry => entry.type === 'input' && entry.props.type === 'text')
if (!input) throw new Error('the board has no title input')
input.props.onChange({ target: { value: '火星探测器' } })
await renderTree(root, out)
if (buttons('加进清单').length === 0) throw new Error('no Add button rendered')
buttons('加进清单').at(-1).props.onClick({})
await renderTree(root, out)
let now = out.join('\n')
if (!now.includes('火星探测器')) throw new Error('the typed project did not reach the board')
if (posts.length === 0) throw new Error('the panel never posted the board')
if (!JSON.stringify(posts.at(-1)).includes('火星探测器')) throw new Error('the posted body lacks the new project')

// 2) Advance the newest project to Done: one more star.
if (buttons('完成').length === 0) throw new Error('no stage button rendered')
buttons('完成')[0].props.onClick()
await renderTree(root, out)
now = out.join('\n')
if (!now.includes('4 颗星星')) throw new Error('reaching Done did not add a star, saw: ' + now.slice(now.indexOf('⭐') - 40, now.indexOf('⭐') + 20))

// 3) A stage that is already Done must not add another star.
buttons('完成')[0].props.onClick()
await renderTree(root, out)
now = out.join('\n')
if (!now.includes('4 颗星星')) throw new Error('re-clicking Done added a second star')

// 4) Hand an idea card to the AI.
const ask = buttons('让 AI 帮我想')
if (ask.length < 2) throw new Error('idea cards render no AI button')
ask[1].props.onClick()
if (startSessionArgs === null) throw new Error('the AI button never called uiWorkspace.startSession')
const [workspaceArg, options] = startSessionArgs
if (workspaceArg !== undefined) throw new Error('startSession should fall back to the active workspace')
if (!options || !options.prompt || !options.prompt.includes('名字钥匙扣')) {
  throw new Error('the AI prompt does not carry the idea: ' + JSON.stringify(options).slice(0, 200))
}
if (options.whenDraftExists !== 'append') throw new Error('the AI handoff does not append to an existing draft')

// 5) Toggle a checklist box and confirm it is persisted.
const boxes = hosts.filter(entry => entry.type === 'input' && entry.props.type === 'checkbox')
if (boxes.length !== 6) throw new Error('expected 6 checklist boxes, saw ' + boxes.length)
const before = posts.length
boxes[1].props.onChange()
await renderTree(root, out)
if (posts.length === before) throw new Error('ticking a checklist box did not post the board')
if (posts.at(-1).state.checks.filament !== true) throw new Error('the checklist change was not posted')

// ── 3D interactions ──────────────────────────────────────────────────────
const lengthInput = hosts.find(entry => entry.type === 'input' && entry.props.type === 'number' && entry.props['aria-label'] === '长')
if (!lengthInput) throw new Error('the 3D card has no length input')
lengthInput.props.onChange({ target: { value: '300' } })
await renderTree(root, out)
now = out.join('\n')
if (!now.includes('720.0 cm³')) throw new Error('the box volume did not follow the new length')
if (!now.includes('超出打印范围')) throw new Error('an oversized design was not flagged')
if (!now.includes('+44 mm')) throw new Error('the oversize amount is not stated')
console.log('PASS 3D: 300 mm length flags 超出打印范围 +44 mm and recomputes 720.0 cm³')

const sphereButton = hosts.find(entry => entry.type === 'button' && textOf(entry) === '球')
if (!sphereButton) throw new Error('no sphere shape button')
sphereButton.props.onClick()
await renderTree(root, out)
now = out.join('\n')
if (!now.includes('377.0 cm³')) throw new Error('the sphere volume is wrong: ' + (now.match(/[\d.]+ cm³/) || [])[0])
console.log('PASS 3D: switching to a sphere recomputes 377.0 cm³')

const addSize = hosts.find(entry => entry.type === 'button' && textOf(entry) === '用这个尺寸')
if (!addSize) throw new Error('no apply-size button (the active project should offer 用这个尺寸)')
addSize.props.onClick()
await renderTree(root, out)
const sized = posts.at(-1)
const storedSize = (sized.state.projects || []).find(project => project.size)
if (!storedSize) throw new Error('the applied size did not land on any project')
if (storedSize.size.shape !== 'sphere' || storedSize.size.w !== 300) throw new Error('stored size is wrong: ' + JSON.stringify(storedSize.size))
// The fixture's active project was already marked Done above; applying a size
// must never pull a project back a stage.
if (storedSize.status !== 'done') throw new Error('applying a size regressed the stage: ' + storedSize.status)
if (!out.join('\n').includes('球 300×60×40 mm')) throw new Error('the board row does not show the stored size')
console.log('PASS 3D: the size lands on the active project and shows as 球 300×60×40 mm')

// Picking another project becomes the flow's active one.
const activate = hosts.filter(entry => entry.type === 'button' && textOf(entry) === '做这个' && entry.props.disabled !== true)
if (activate.length === 0) throw new Error('no enabled 做这个 button')
activate[0].props.onClick()
await renderTree(root, out)
const activated = posts.at(-1).state
if (typeof activated.activeId !== 'string' || activated.activeId === '') throw new Error('做这个 did not post an activeId')
now = out.join('\n')
if (!now.includes('乌龟存钱罐')) throw new Error('the banner does not name the newly active project')
console.log('PASS flow: 做这个 switches the active project and the header follows')

// ── printer control ──────────────────────────────────────────────────────
const disconnect = hosts.find(entry => entry.type === 'button' && textOf(entry) === '断开')
if (!disconnect) throw new Error('no disconnect button on a configured printer')
disconnect.props.onClick()
await renderTree(root, out)
if (JSON.stringify(posts.at(-1)) !== JSON.stringify({ action: 'disconnect' })) {
  throw new Error('disconnect posted the wrong body: ' + JSON.stringify(posts.at(-1)))
}
console.log('PASS printer: disconnect posts the action and never the access code')

const plan = text.replace(/\s+/g, ' ')
console.log('PASS add project from the input -> board and POST body')
console.log('PASS Done stage awards exactly one star (', 4, ')')
console.log('PASS AI handoff prompt:', JSON.stringify(options.prompt.split('\n')[1]).slice(0, 90))
console.log('PASS checklist write-through ( posts =', posts.length, ')')
console.log('PASS sample:', plan.slice(plan.indexOf('创意转盘'), plan.indexOf('创意转盘') + 200))
process.exit(0)

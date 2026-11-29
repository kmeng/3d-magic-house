/**
 * P2S kid workshop — Host half.
 *
 * Serves the panel's same-origin routes and one agent tool, so the board a child
 * builds in the left-sidebar panel can be read and changed from chat too:
 *
 *   GET  /api/magic-house/state   → the saved board (projects, stars, checklist)
 *   GET  /api/magic-house/ideas   → the shipped idea cards and spin words
 *   POST /api/magic-house/state   → replace the board with a validated body
 *   POST /api/magic-house/geometry → compile a printable solid for preview and STL
 *   POST /api/magic-house/adjust  → adjust an existing spec by natural-language instruction
 *
 * The board is one small JSON file next to this package (`data/state.json`), so
 * it survives a restart and stays readable without the panel.
 */
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { communityLibrary } from './lib/community.js'
import { createPrinterLink } from './lib/printer-link.js'
import { adjustFor, designFor, normalizeSpec } from './lib/design.js'
import { compileGeometry, GeometryError } from './lib/geometry.js'

export const name = 'magic-house'

const ROUTES = {
  state: '/api/magic-house/state',
  ideas: '/api/magic-house/ideas',
  petArt: '/api/magic-house/pet-art',
  printer: '/api/magic-house/printer',
  design: '/api/magic-house/design',
  geometry: '/api/magic-house/geometry',
  adjust: '/api/magic-house/adjust',
}

const STATE_FILE = fileURLToPath(new URL('./data/state.json', import.meta.url))
const IDEAS_FILE = fileURLToPath(new URL('./data/ideas.json', import.meta.url))
const PRINTER_FILE = fileURLToPath(new URL('./data/printer.json', import.meta.url))

/** Project lifecycle a child can click through in the panel. */
const ACTIONS = ['read', 'ideas', 'printer', 'design', 'add', 'status', 'remove']
const STATUSES = ['idea', 'design', 'printing', 'done']
const SHAPES = ['box', 'cylinder', 'sphere', 'cone', 'ring']
const CHECK_KEYS = ['plate', 'filament', 'temperature', 'firstLayer', 'tools', 'adult']
const MAX_PROJECTS = 200
const MAX_BODY_BYTES = 256 * 1024

function coded(code, message) {
  return Object.assign(new Error(message), { code })
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function failure(error) {
  const code = typeof error?.code === 'string' ? error.code : 'internal'
  const status = code === 'invalid-body' ? 400
    : code === 'request-too-large' ? 413
      : 500
  return json({ error: { code, message: error instanceof Error ? error.message : String(error) } }, status)
}

function string(value, max) {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function emptyState() {
  return { version: 1, stars: 0, projects: [], checks: {}, activeId: null, updatedAt: null }
}

/** A size the child set in the 3D view, kept on the project so step 2 can reopen it. */
function normalizeSize(value) {
  if (value === null || typeof value !== 'object') return null
  const size = {}
  for (const key of ['w', 'd', 'h']) {
    const parsed = Number(value[key])
    if (!Number.isFinite(parsed)) return null
    size[key] = Math.max(1, Math.min(400, Math.round(parsed)))
  }
  return {
    shape: SHAPES.includes(value.shape) ? value.shape : 'box',
    w: size.w,
    d: size.d,
    h: size.h,
  }
}

/**
 * Coerce anything a panel or a model sent into the board's shape. Storage and
 * the tool both go through it, so a malformed body can never reach the file.
 * @param input candidate board.
 * @returns a fresh board object with only known fields.
 */
export function normalizeState(input) {
  const source = input !== null && typeof input === 'object' ? input : {}
  const projects = []
  const seen = new Set()
  for (const raw of Array.isArray(source.projects) ? source.projects.slice(0, MAX_PROJECTS) : []) {
    if (raw === null || typeof raw !== 'object') continue
    const id = string(raw.id, 64) || randomUUID()
    if (seen.has(id)) continue
    seen.add(id)
    const status = STATUSES.includes(raw.status) ? raw.status : 'idea'
    const spec = normalizeSpec(raw.spec)
    projects.push({
      id,
      title: string(raw.title, 120) || '未命名作品',
      emoji: string(raw.emoji, 8) || '🧩',
      note: string(raw.note, 400),
      size: normalizeSize(raw.size),
      ideaId: string(raw.ideaId, 64) || null,
      spec,
      specSource: spec && raw.specSource === 'model' ? 'model' : null,
      status,
      createdAt: string(raw.createdAt, 40) || new Date().toISOString(),
      doneAt: string(raw.doneAt, 40) || null,
    })
  }
  const checks = {}
  const sourceChecks = source.checks !== null && typeof source.checks === 'object' ? source.checks : {}
  for (const key of CHECK_KEYS) checks[key] = sourceChecks[key] === true
  const stars = Number.isSafeInteger(source.stars) && source.stars >= 0 ? Math.min(source.stars, 100000) : 0
  const activeId = typeof source.activeId === 'string' && projects.some(project => project.id === source.activeId)
    ? source.activeId
    : null
  return {
    ...emptyState(),
    stars,
    projects,
    checks,
    activeId,
    updatedAt: string(source.updatedAt, 40) || null,
  }
}

async function readState() {
  try {
    return normalizeState(JSON.parse(await readFile(STATE_FILE, 'utf8')))
  } catch (error) {
    // A missing or unreadable board is a cold start, not a failure: the child sees an empty workshop.
    if (error?.code !== 'ENOENT') console.warn(`[magic-house] ${error.message}`)
    return emptyState()
  }
}

async function writeState(state) {
  const next = { ...normalizeState(state), updatedAt: new Date().toISOString() }
  await mkdir(dirname(STATE_FILE), { recursive: true })
  const temp = `${STATE_FILE}.${randomUUID()}.tmp`
  try {
    await writeFile(temp, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
    await rename(temp, STATE_FILE)
  } catch (error) {
    await rm(temp, { force: true }).catch(() => {})
    throw error
  }
  return next
}

let ideasCache

async function readIdeas() {
  if (ideasCache !== undefined) return ideasCache
  ideasCache = JSON.parse(await readFile(IDEAS_FILE, 'utf8'))
  return ideasCache
}

async function readJson(request) {
  const type = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() ?? ''
  if (!/^application\/(?:[a-z0-9!#$&^_.+-]+\+)?json$/.test(type)) throw coded('invalid-body', 'Expected a JSON body')
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) {
    throw coded('request-too-large', 'The board body is too large')
  }
  const text = await request.text()
  if (text.length > MAX_BODY_BYTES) throw coded('request-too-large', 'The board body is too large')
  try {
    return JSON.parse(text)
  } catch {
    throw coded('invalid-body', 'The body is not valid JSON')
  }
}

function stageLabel(status) {
  return { idea: '想法', design: '建模中', printing: '打印中', done: '完成' }[status] ?? status
}

/** Model-facing summary of the board. */
function summary(state) {
  const open = state.projects.filter(project => project.status !== 'done')
  const done = state.projects.filter(project => project.status === 'done')
  const lines = [
    `星星：${state.stars}`,
    `作品：共 ${state.projects.length} 个（未完成 ${open.length}，已完成 ${done.length}）`,
  ]
  const active = state.activeId === null ? undefined : state.projects.find(project => project.id === state.activeId)
  if (active !== undefined) lines.push(`正在做：${active.title}`)
  if (state.projects.length > 0) {
    lines.push('清单：')
    for (const project of state.projects.slice(0, 40)) {
      const note = project.note === '' ? '' : ` —— ${project.note}`
      lines.push(`- [${project.id}] ${project.emoji} ${project.title}（${stageLabel(project.status)}）${note}`)
    }
  }
  if (state.projects.length > 40) lines.push(`（另有 ${state.projects.length - 40} 个未列出）`)
  if (routeNotes.failed.length > 0) {
    lines.push('', `注意：面板的数据路由没有注册成功 —— ${routeNotes.failed.join('；')}。面板此刻读不到清单。`)
  }
  return lines.join('\n')
}

/** Which panel routes this process managed to mount; surfaced by the tool when empty. */
const routeNotes = { registered: [], failed: [] }

function registerRoutes(ctx, link) {
  // `connection.fetch` is the same-origin HTTP carrier; without it the panel
  // still renders, it just cannot read or save.
  ctx.inject(['connection'], (scoped) => {
    const connection = scoped.get('connection')
    if (!connection?.fetch || typeof connection.fetch.register !== 'function') {
      routeNotes.failed.push('connection.fetch 不可用')
      return
    }
    const route = (path, methods, fetch) => {
      try {
        scoped.effect(
          // Buffered: the board is a few KB, and a streamed GET body is not a
          // valid Request, so one body mode serves both methods.
          () => connection.fetch.register({ path, methods, requestBody: 'buffered', fetch }),
          `magic-house: ${path}`,
        )
        routeNotes.registered.push(path)
      } catch (error) {
        routeNotes.failed.push(`${path}: ${error instanceof Error ? error.message : String(error)}`)
        console.warn(`[magic-house] route ${path} failed: ${error instanceof Error ? error.message : String(error)}`)
      }
    }

    // Exactly one registration per path: the connection registry rejects a
    // second one for the same path, and that throw would also dispose the
    // effect that owns the first. Methods share a path, so they share a route.
    route(ROUTES.state, ['GET', 'POST'], async (request) => {
      if (request.method !== 'POST') return json({ state: await readState() })
      try {
        const body = await readJson(request)
        return json({ state: await writeState(body?.state) })
      } catch (error) {
        return failure(error)
      }
    })
    const community = communityLibrary()
    route('/api/magic-house/community', ['GET', 'POST'], async request => {
      try {
        if (request.method === 'GET') return json(await community.list())
        const { id } = await readJson(request)
        const bytes = await community.model(id)
        return json({ data: bytes.toString('base64') })
      } catch {
        return json({ error: { message: 'Community model unavailable' } }, 503)
      }
    })
    route(ROUTES.petArt, ['GET'], async () => {
      try {
        const image = await readFile(new URL('./assets/jumpy-frames.webp', import.meta.url))
        return json({ src: 'data:image/webp;base64,' + image.toString('base64') })
      } catch (error) {
        return failure(error)
      }
    })
    route(ROUTES.ideas, ['GET'], async () => {
      try {
        return json(await readIdeas())
      } catch (error) {
        return failure(error)
      }
    })
    route(ROUTES.design, ['POST'], async (request) => {
      try {
        const body = await readJson(request)
        return json(await designFor(ctx, body))
      } catch (error) {
        return failure(error)
      }
    })
    route(ROUTES.geometry, ['POST'], async (request) => {
      try {
        const body = await readJson(request)
        return json(await compileGeometry(body?.parts))
      } catch (error) {
        if (error instanceof GeometryError) return json({ error: { code: error.code, message: error.message } }, 422)
        return failure(error)
      }
    })
    route(ROUTES.adjust, ['POST'], async (request) => {
      try {
        const body = await readJson(request)
        return json(await adjustFor(ctx, body))
      } catch (error) {
        return failure(error)
      }
    })
    route(ROUTES.printer, ['GET', 'POST'], async (request) => {
      if (request.method !== 'POST') return json(link.status())
      try {
        const body = await readJson(request)
        if (body?.action === 'disconnect') {
          link.stop()
          return json(link.status())
        }
        if (body?.action === 'reconnect') {
          link.start()
          return json(link.status())
        }
        // Saving a configuration: the panel always sends all three fields.
        return json(await link.save({
          host: body?.host,
          serial: body?.serial,
          accessCode: body?.accessCode,
        }))
      } catch (error) {
        return failure(error)
      }
    })
  })
}

/**
 * Build the raw ToolDefinition (plain JSON Schema, no shipped-package import,
 * so the bundle still activates from a plain directory).
 * @param link the printer link whose read-only status this tool exposes.
 * @returns the `magic_house` tool definition.
 */
function createTool(ctx, link) {
  return {
    name: 'magic_house',
    description: [
      '家里拓竹 P2S 打印机的「3D造梦工场」清单：孩子正在准备的打印作品、它们处在哪个阶段、正在做哪一件、完成作品攒下的星星。',
      '孩子问「接下来做什么」时先用 action="ideas" 读内置灵感卡；',
      '孩子说「帮我记下这个」「这个做完了」时用 add / status / remove 改同一份清单，左侧「3D造梦工场」面板会跟着变。',
      'action="design" 根据标题和描述生成并校验参数化实体；',
      'action="printer" 读打印机的实时状态（进度、剩余时间、温度、当前作品）；它需要先在面板里填过一次地址和访问码。',
      '打印机地址和访问码只能在面板里填，不要通过这个工具传。',
      '清单和打印机身份都只在本机；这个工具读状态，但从不下达打印指令。',
      'add 需要 title；status 需要 id 和 status；remove 需要 id；id 从 read 的结果里取。',
    ].join(''),
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ACTIONS,
          description: 'read=读清单（默认）；ideas=读 10 张灵感卡；printer=读打印机实时状态（进度、剩余时间、喷嘴/热床温度、当前作品）；add=加一个作品；status=改阶段；remove=移除作品；design=生成并校验 3D 设计。',
        },
        title: {
          type: 'string',
          description: 'add 用：作品名字，一句话，比如「会发光的恐龙」；design 用：想做的作品名。',
        },
        note: {
          type: 'string',
          description: '一句话背景：尺寸、想法，或者打出来什么效果。',
        },
        status: {
          type: 'string',
          enum: STATUSES,
          description: '阶段：idea=只是想法；design=在建模型；printing=正在打；done=完成了（会 +1 颗星）。',
        },
        id: {
          type: 'string',
          description: '作品 id，来自 read；status 和 remove 必填。',
        },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: String(value) }],
    },
    async execute(args) {
      const input = args !== null && typeof args === 'object' ? args : {}
      const action = typeof input.action === 'string' ? input.action.trim().toLowerCase() : 'read'
      try {
        if (action === 'ideas') {
          const ideas = await readIdeas()
          const rows = ideas.cards.map(card => (
            `${card.emoji} ${card.zh.title} / ${card.en.title} · 难度 ${card.level}/3 · 约 ${card.minutes} 分钟 · 约 ${card.grams} g\n  ${card.zh.tag}`
          ))
          return ['灵感卡（可以直接讲给孩子听）：', ...rows].join('\n')
        }
        const state = await readState()
        if (action === 'printer') return link.describe()
        if (action === 'design') {
          const answer = await designFor(ctx, {
            idea: { title: string(input.title, 80) || '小家伙', tag: string(input.note, 160), steps: [] },
            size: null,
          })
          if (!answer.spec) {
            return [
              `没有设计出来：${answer.error ?? '未知原因'}`,
              answer.finishReason ? `finish: ${answer.finishReason}` : '',
              answer.effort !== undefined ? `reasoningEffort: ${answer.effort ?? '未设置'}` : '',
              answer.reasoningTokens !== undefined && answer.reasoningTokens !== null ? `reasoningTokens: ${answer.reasoningTokens}` : '',
              answer.chunkTypes ? `chunks: ${answer.chunkTypes.join(', ')}` : '',
            ].filter(Boolean).join('\n')
          }
          const lines = [
            `来源：${answer.source === 'model' ? `模型 ${answer.model}` : '本地拼装'}`,
            `作品：${answer.spec.name}`,
            answer.spec.tagline === '' ? '' : `说明：${answer.spec.tagline}`,
            `材料：${answer.spec.material}`,
            '零件：',
            ...answer.spec.parts.map((part, index) => (
              `  ${index + 1}. ${part.operation === 'subtract' ? '挖去 ' : ''}${part.shape} ${part.w}×${part.d}×${part.h} mm @ (${part.x}, ${part.y}, ${part.z}) ${part.color}`
            )),
          ].filter(line => line !== '')
          return lines.join('\n')
        }
        if (action === 'read') return summary(state)
        if (action === 'add') {
          const title = string(input.title, 120).trim()
          if (title === '') return '没有给出作品名字，没有添加。请先用 title 说明要做什么。'
          const status = STATUSES.includes(input.status) ? input.status : 'idea'
          const now = new Date().toISOString()
          const project = {
            id: randomUUID(),
            title,
            emoji: '🧩',
            note: string(input.note, 400),
            status,
            createdAt: now,
            doneAt: status === 'done' ? now : null,
          }
          const next = await writeState({
            ...state,
            activeId: state.activeId ?? project.id,
            projects: [...state.projects, project],
            stars: state.stars + (status === 'done' ? 1 : 0),
          })
          return `已加入清单：${project.title}（${stageLabel(project.status)}）\n\n${summary(next)}`
        }
        if (action === 'status') {
          const id = string(input.id, 64)
          if (!STATUSES.includes(input.status)) return 'status 必须是 idea、design、printing 或 done 之一。'
          const target = state.projects.find(project => project.id === id)
          if (target === undefined) return `没有找到 id 为 ${id || '(空)'} 的作品，先用 action="read" 看清单。`
          const becameDone = input.status === 'done' && target.status !== 'done'
          const next = await writeState({
            ...state,
            stars: state.stars + (becameDone ? 1 : 0),
            projects: state.projects.map(project => (project.id === id
              ? { ...project, status: input.status, doneAt: becameDone ? new Date().toISOString() : project.doneAt }
              : project)),
          })
          return `已更新：${target.title} → ${stageLabel(input.status)}${becameDone ? '，+1 颗星' : ''}\n\n${summary(next)}`
        }
        if (action === 'remove') {
          const id = string(input.id, 64)
          const target = state.projects.find(project => project.id === id)
          if (target === undefined) return `没有找到 id 为 ${id || '(空)'} 的作品，先用 action="read" 看清单。`
          const next = await writeState({
            ...state,
            projects: state.projects.filter(project => project.id !== id),
          })
          return `已移除：${target.title}\n\n${summary(next)}`
        }
        return `未知 action：${action || '(空)'}。可用：${ACTIONS.join('、')}。`
      } catch (error) {
        return `操作失败：${error instanceof Error ? error.message : String(error)}`
      }
    },
  }
}

function registerTool(ctx, link) {
  ctx.inject(['tools'], (scoped) => {
    const tools = scoped.get('tools')
    if (!tools || typeof tools.register !== 'function') return
    scoped.effect(() => tools.register(createTool(ctx, link)), 'magic-house: magic_house tool')
  })
}

export function apply(ctx) {
  const link = createPrinterLink({ file: PRINTER_FILE, log: console })
  ctx.effect(() => () => link.stop(), 'magic-house: printer link')
  // A saved printer reconnects on load; a missing one leaves the panel showing
  // the (empty) setup form.
  void link.load()
    .then(() => {
      if (link.status().config !== null) link.start()
    })
    .catch((error) => console.warn(`[magic-house] printer load failed: ${error instanceof Error ? error.message : String(error)}`))
  registerRoutes(ctx, link)
  registerTool(ctx, link)
}

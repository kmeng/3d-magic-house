/**
 * The design generator: turn a child's idea into a small parametric model the
 * panel can build, colour, and export as STL.
 *
 * One model call produces a JSON spec; when no model route is available, or the
 * call fails, a local composer builds a spec from the idea's keywords so the
 * flow never dead-ends. Both paths return the same shape, so the panel does not
 * care which one ran — it only reports it.
 */
import { randomUUID } from 'node:crypto'

/** Parts the renderer and the STL writer both understand. */
export const SHAPES = ['box', 'cylinder', 'sphere', 'cone', 'ring']
export const MATERIALS = ['PLA', 'PETG', 'TPU', 'ABS']
export const MAX_PARTS = 4

/** A tiny palette a child can pick from, in Bambu-ish colours. */
export const PALETTE = [
  '#E07B39', '#F2C14E', '#4FB06D', '#3DDBC4',
  '#4D6BFE', '#B57BFF', '#FF6F91', '#E8EAED',
]

const LIMITS = { min: 4, max: 240 }

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function number(value, fallback) {
  const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value ?? ''))
  return Number.isFinite(parsed) ? parsed : fallback
}

function colour(value, fallback) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim().toUpperCase() : fallback
}

/** The idea as the model and the local composer both see it. */
export function normalizeIdea(input) {
  const source = input !== null && typeof input === 'object' ? input : {}
  const steps = Array.isArray(source.steps)
    ? source.steps.filter(step => typeof step === 'string').slice(0, 4).map(step => step.slice(0, 200))
    : []
  return {
    id: typeof source.id === 'string' ? source.id.slice(0, 64) : '',
    title: typeof source.title === 'string' ? source.title.slice(0, 80) : '小家伙',
    tag: typeof source.tag === 'string' ? source.tag.slice(0, 160) : '',
    steps,
  }
}

/** A size hint from the idea card, if the card has one. */
export function normalizeHint(input) {
  if (input === null || typeof input !== 'object') return null
  const shape = SHAPES.includes(input.shape) ? input.shape : 'box'
  return {
    shape,
    w: clamp(number(input.w, 60), LIMITS.min, LIMITS.max),
    d: clamp(number(input.d, 60), LIMITS.min, LIMITS.max),
    h: clamp(number(input.h, 60), LIMITS.min, LIMITS.max),
  }
}

/**
 * Validate one model answer into a spec the renderer accepts.
 * Anything out of range is clamped rather than rejected, because a child seeing
 * a slightly oversized part is better than seeing an error.
 * @returns the spec, or null when the answer carried no usable parts.
 */
export function normalizeSpec(input, fallbackName = '小家伙') {
  const source = input !== null && typeof input === 'object' ? input : {}
  const rawParts = Array.isArray(source.parts) ? source.parts.slice(0, MAX_PARTS) : []
  const parts = []
  for (const raw of rawParts) {
    if (raw === null || typeof raw !== 'object') continue
    const shape = SHAPES.includes(raw.shape) ? raw.shape : 'box'
    const part = {
      id: randomUUID().slice(0, 8),
      shape,
      w: clamp(number(raw.w, 60), LIMITS.min, LIMITS.max),
      d: clamp(number(raw.d, 60), LIMITS.min, LIMITS.max),
      h: clamp(number(raw.h, 60), LIMITS.min, LIMITS.max),
      x: clamp(number(raw.x, 0), -110, 110),
      y: clamp(number(raw.y, 0), -110, 110),
      z: clamp(number(raw.z, 0), 0, 220),
      color: colour(raw.color, PALETTE[parts.length % PALETTE.length]),
    }
    // Keep the whole part inside the build volume.
    part.x = clamp(part.x, -128 + part.w / 2, 128 - part.w / 2)
    part.y = clamp(part.y, -128 + part.d / 2, 128 - part.d / 2)
    part.z = clamp(part.z, 0, Math.max(0, 240 - part.h))
    parts.push(part)
  }
  if (parts.length === 0) return null
  return {
    name: typeof source.name === 'string' && source.name.trim() !== '' ? source.name.trim().slice(0, 40) : fallbackName,
    tagline: typeof source.tagline === 'string' ? source.tagline.trim().slice(0, 120) : '',
    material: MATERIALS.includes(String(source.material).toUpperCase()) ? String(source.material).toUpperCase() : 'PLA',
    parts,
  }
}

/** Pull the first JSON object out of a model answer (fenced or bare). */
export function extractJson(text) {
  if (typeof text !== 'string') return null
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = fenced === null ? text : fenced[1]
  const start = body.indexOf('{')
  if (start < 0) return null
  let depth = 0
  let inString = false
  let escaped = false
  for (let index = start; index < body.length; index += 1) {
    const char = body[index]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') { inString = true; continue }
    if (char === '{') depth += 1
    else if (char === '}') {
      depth -= 1
      if (depth === 0) {
        try {
          return JSON.parse(body.slice(start, index + 1))
        } catch {
          return null
        }
      }
    }
  }
  return null
}

const SYSTEM_PROMPT = [
  '你是儿童 3D 打印的建模助手。把一个孩子想做的作品拆成 1-4 个基础几何体，拼成一个能直接打印的模型。',
  '只输出一个 JSON 对象，不要解释、不要 Markdown 代码块之外的任何文字。',
  'JSON 结构：{"name":"作品名","tagline":"一句话说明","material":"PLA","parts":[{"shape":"box|cylinder|sphere|cone|ring","w":数字,"d":数字,"h":数字,"x":数字,"y":数字,"z":数字,"color":"#RRGGBB"}]}',
  '规则：',
  '- 尺寸单位毫米，w/d/h 在 10-200 之间；零件要互相接触或重叠，不能悬空（z 是零件底面高度）。',
  '- 整体必须放进 256×256×256 的打印空间，x/y 是零件中心偏移，范围 -110 到 110。',
  '- 颜色用十六进制，整件作品 1-3 种颜色，适合儿童。',
  '- material 只能是 PLA、PETG、TPU、ABS 之一，默认 PLA。',
  '- 零件越少越好：2-3 个通常就够；形状要能打印（不要细长的悬空结构）。',
].join('\n')

function localDesign(idea, hint) {
  const title = idea.title || '小家伙'
  const text = `${title} ${idea.tag}`.toLowerCase()
  const size = hint || { shape: 'box', w: 70, d: 70, h: 60 }
  const has = (...words) => words.some(word => text.includes(word))

  if (has('灯', 'lamp', '罩')) {
    const w = Math.max(40, Math.min(120, size.w))
    const h = Math.max(40, Math.min(160, size.h))
    return {
      name: title.includes('灯') ? title : `${title}·灯罩`,
      tagline: '一个会发光的圆柱灯罩，顶上收口。',
      material: 'PLA',
      parts: [
        { shape: 'cylinder', w: w, d: w, h: 8, x: 0, y: 0, z: 0, color: '#E07B39' },
        { shape: 'cylinder', w: w - 8, d: w - 8, h: h, x: 0, y: 0, z: 8, color: '#F2C14E' },
        { shape: 'cone', w: w - 16, d: w - 16, h: 26, x: 0, y: 0, z: 8 + h, color: '#E07B39' },
      ],
    }
  }
  if (has('钥匙', '扣', 'key')) {
    return {
      name: title,
      tagline: '一块小牌子，一端留着挂环。',
      material: 'PLA',
      parts: [
        { shape: 'box', w: 54, d: 22, h: 4, x: 0, y: 0, z: 0, color: '#4D6BFE' },
        { shape: 'ring', w: 16, d: 16, h: 4, x: -30, y: 0, z: 0, color: '#E8EAED' },
      ],
    }
  }
  if (has('存钱', '罐', '乌龟', 'bank')) {
    return {
      name: title,
      tagline: '一个圆滚滚的存钱罐，顶上有投币口。',
      material: 'PLA',
      parts: [
        { shape: 'box', w: 90, d: 70, h: 46, x: 0, y: 0, z: 0, color: '#4FB06D' },
        { shape: 'sphere', w: 46, d: 46, h: 40, x: 34, y: 0, z: 30, color: '#4FB06D' },
        { shape: 'cylinder', w: 14, d: 14, h: 14, x: -34, y: 0, z: 40, color: '#F2C14E' },
      ],
    }
  }
  if (has('迷宫', 'maze', '滚珠')) {
    return {
      name: title,
      tagline: '一块带围墙的底盘，可以在上面滚珠子。',
      material: 'PLA',
      parts: [
        { shape: 'box', w: 110, d: 110, h: 6, x: 0, y: 0, z: 0, color: '#3DDBC4' },
        { shape: 'box', w: 110, d: 6, h: 14, x: 0, y: 52, z: 6, color: '#4D6BFE' },
        { shape: 'box', w: 6, d: 110, h: 14, x: 52, y: 0, z: 6, color: '#4D6BFE' },
      ],
    }
  }
  const w = Math.max(20, Math.min(120, size.w))
  const d = Math.max(20, Math.min(120, size.d))
  const h = Math.max(20, Math.min(160, size.h))
  return {
    name: title,
    tagline: '用底座、身体和头顶拼出来的小塑像。',
    material: 'PLA',
    parts: [
      { shape: 'cylinder', w: w, d: d, h: 10, x: 0, y: 0, z: 0, color: '#E07B39' },
      { shape: 'box', w: w - 12, d: d - 12, h: h, x: 0, y: 0, z: 10, color: '#F2C14E' },
      { shape: 'sphere', w: w - 24, d: d - 24, h: w - 24, x: 0, y: 0, z: 10 + h, color: '#4FB6D8' },
    ],
  }
}

/** Collect one streamed answer into text, keeping what arrived for diagnostics. */
async function collectAnswer(stream, signal) {
  let text = ''
  const seen = []
  let finish = null
  let usage = null
  for await (const chunk of stream) {
    if (signal?.aborted) break
    if (seen.length < 12 && seen[seen.length - 1] !== chunk.type) seen.push(chunk.type)
    if (chunk.type === 'text-delta') text += chunk.text
    if (chunk.type === 'usage') usage = chunk.usage
    if (chunk.type === 'finish') { finish = chunk; break }
  }
  return { text, seen, finish, usage }
}

/**
 * Build one design.
 * @param hostCtx the plugin context, used to reach the model.
 * @param body the panel's request: { idea, size }.
 * @returns { spec, source: 'model' | 'local', model?: string, error?: string }.
 */
export async function designFor(hostCtx, body) {
  const idea = normalizeIdea(body?.idea)
  const hint = normalizeHint(body?.size)
  const fallback = () => ({ spec: normalizeSpec(localDesign(idea, hint), idea.title), source: 'local' })

  const llm = typeof hostCtx.get === 'function' ? hostCtx.get('llm') : null
  const selection = typeof hostCtx.get === 'function' ? hostCtx.get('agentDefaultModel')?.currentSelection?.() : null
  if (!llm || typeof llm.stream !== 'function' || !selection?.provider || !selection?.model) return fallback()

  const request = [
    `作品：${idea.title}`,
    idea.tag === '' ? '' : `说明：${idea.tag}`,
    idea.steps.length === 0 ? '' : `孩子看到的做法：${idea.steps.join('；')}`,
    hint === null ? '' : `参考尺寸：${hint.w} × ${hint.d} × ${hint.h} mm`,
    '请直接给出 JSON。',
  ].filter(Boolean).join('\n')

  /**
   * Pick the model's *least* reasoning effort. The chat default can be high, and
   * a small JSON spec does not need it: with a high effort the model spends the
   * whole output budget thinking, the stream finishes with `max-tokens` and not
   * one visible token arrives.
   */
  let effort
  let outputCap = 0
  try {
    if (typeof llm.resolveModelInfo === 'function') {
      const info = await llm.resolveModelInfo(selection.provider, selection.model)
      effort = info?.reasoning?.efforts?.[0]?.id
      outputCap = info?.defaultMaxTokens ?? 0
    }
  } catch {
    effort = undefined
  }

  const attempt = async (maxTokens, signal) => {
    const stream = llm.stream({
      provider: selection.provider,
      model: selection.model,
      ...(effort ? { reasoningEffort: effort } : {}),
      temperature: 0.4,
      maxTokens: Math.max(maxTokens, outputCap),
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: [{ type: 'text', text: request }] }],
      signal,
    })
    return collectAnswer(await stream, signal)
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 25000)
  try {
    let collected = await attempt(1600, controller.signal)
    if (collected.text.trim() === '') {
      // Still no visible text: the reasoning block ate the budget. Give it room.
      collected = await attempt(4000, controller.signal)
    }
    const spec = normalizeSpec(extractJson(collected.text), idea.title)
    if (spec === null) {
      const reason = collected.finish && collected.finish.reason ? collected.finish.reason.kind : 'unknown'
      const message = collected.text.trim() === '' && reason === 'max-tokens'
        ? '模型的输出被思考用光了（max-tokens），已用本地拼装'
        : '模型没有返回可用的零件，已用本地拼装'
      return {
        ...fallback(),
        error: message,
        chunkTypes: collected.seen,
        finishReason: reason,
        effort: effort ?? null,
        reasoningTokens: collected.usage?.reasoningTokens ?? null,
      }
    }
    return { spec, source: 'model', model: `${selection.provider}/${selection.model}` }
  } catch (error) {
    return { ...fallback(), error: error instanceof Error ? error.message : String(error) }
  } finally {
    clearTimeout(timer)
  }
}

import { cards } from './card-models.js'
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
import { BED_SIZE, compileGeometry, GeometryError, MAX_PARTS, SHAPES } from './geometry.js'
import { buildTemplate, templateFor } from './design-templates.js'

export { MAX_PARTS, SHAPES }

/** Parts the renderer and the STL writer both understand. */
export const MATERIALS = ['PLA', 'PETG', 'TPU', 'ABS']

/** A tiny palette a child can pick from, in Bambu-ish colours. */
export const PALETTE = [
  '#E07B39', '#F2C14E', '#4FB06D', '#3DDBC4',
  '#4D6BFE', '#B57BFF', '#FF6F91', '#E8EAED',
]

const LIMITS = { min: 4, max: BED_SIZE }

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
    tag: typeof source.tag === 'string' ? source.tag.slice(0, 400) : '',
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
    const shape = (SHAPES.includes(raw.shape) || Object.hasOwn(cards, raw.shape)) ? raw.shape : 'box'
    const subtract = raw.operation === 'subtract'
    const part = {
      id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 64) : randomUUID().slice(0, 8),
      ...(subtract ? { operation: 'subtract' } : {}),
      shape,
      ...(shape === 'keychain' ? {label: typeof raw.label === 'string' && /^[a-z]{1,6}$/i.test(raw.label) ? raw.label.toUpperCase() : 'MIA',
        holeDiameter: clamp(number(raw.holeDiameter, 5), 4, 8),
        cornerRadius: clamp(number(raw.cornerRadius, 0), 0, 8)} : {}),
      w: clamp(number(raw.w, 60), LIMITS.min, LIMITS.max),
      d: clamp(number(raw.d, 60), LIMITS.min, LIMITS.max),
      h: clamp(number(raw.h, 60), LIMITS.min, LIMITS.max + (subtract ? 2 : 0)),
      x: clamp(number(raw.x, 0), -110, 110),
      y: clamp(number(raw.y, 0), -110, 110),
      z: number(raw.z, 0),
      color: colour(raw.color, PALETTE[parts.length % PALETTE.length]),
    }
    // Keep the whole part inside the build volume.
    part.x = clamp(part.x, -128 + part.w / 2, 128 - part.w / 2)
    part.y = clamp(part.y, -128 + part.d / 2, 128 - part.d / 2)
    part.z = subtract ? clamp(part.z, -2, BED_SIZE) : clamp(part.z, 0, BED_SIZE - part.h)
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
  '你是儿童 3D 打印的建模助手。只返回 JSON，尺寸单位为毫米。',
  '如果指定模板，返回 {"name":"作品名","material":"PLA","color":"#RRGGBB","template":"指定模板","parameters":{"width":52,"depth":24,"height":4,"hole":5,"wall":3,"floor":4}}。只填写模板需要的参数。',
  'keychain 使用 label（1–6 个大写拉丁字母）；cup 使用 width/height/wall/floor；shade 使用 width/height/wall。',
  '没有指定模板时，可用模板或返回 {"name":"作品名","tagline":"简短说明","material":"PLA","parts":[{"shape":"box|cylinder|sphere|cone|ring","operation":"add|subtract","w":40,"d":40,"h":20,"x":0,"y":0,"z":0,"color":"#RRGGBB"}]}。',
  '最多 4 个几何体，按顺序执行并集或差集。先添加实体，添加的零件需要有体积重叠，第一层必须有平底。',
  'x/y 是中心偏移，z 是底面高度。差集工具允许从 z=-1 穿过底面。留足壁厚和底厚，避免长悬垂和细小特征。',
  '结果需是一个连续实体，落在打印平面上，外形和用户要求相符。材料限 PLA、PETG、TPU、ABS。',
].join('\n')

function localDesign(idea, hint, template) {
  const plan = buildTemplate(template, {}, hint ?? {})
  if (plan) return { ...plan, name: idea.title, material: 'PLA' }
  const { shape = 'box', w = 50, d = 40, h = 12 } = hint ?? {}
  return {
    name: idea.title,
    tagline: '这是可切片的基础形状，可以作为继续建模的起点。',
    material: 'PLA',
    parts: [{ shape, w, d, h, x: 0, y: 0, z: 0 }],
  }
}

function modelSpec(answer, idea, hint, template) {
  if (!answer || typeof answer !== 'object') return null
  if (template && answer.template !== template) return null
  if (answer.template) {
    const plan = buildTemplate(answer.template, answer.parameters ?? {}, hint ?? {})
    if (!plan) return null
    plan.parts[0].color = answer.color
    return normalizeSpec({ ...answer, ...plan }, idea.title)
  }
  if (!Array.isArray(answer.parts) || answer.parts.length > MAX_PARTS || !answer.parts.every(part =>
    part && SHAPES.includes(part.shape) && [undefined, 'add', 'subtract'].includes(part.operation)
    && [part.w, part.d, part.h].every(size => Number.isFinite(size) && size >= 4 && size <= BED_SIZE)
    && [part.x ?? 0, part.y ?? 0, part.z ?? 0].every(Number.isFinite))) return null
  const normalized = normalizeSpec(answer, idea.title)
  // Keep positional relationships intact. A shifted part can change the result of a cut.
  if (normalized?.parts.some((part, index) =>
    ['x', 'y', 'z'].some(axis => part[axis] !== (answer.parts[index][axis] ?? 0)))) return null
  return normalized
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
const ADJUST_PROMPT = [
  '你是儿童 3D 打印的建模助手。用户已经有一个模型，想用自然语言修改它。',
  '只返回 JSON，尺寸单位为毫米。',
  '当前模型的 parts 数组如下（每个零件有 shape/w/d/h/x/y/z/color/operation）：',
  '{{CURRENT_PARTS}}',
  '当前作品信息：{{CURRENT_METADATA}}',
  '',
  '根据用户的修改指令，返回修改后的完整 JSON：',
  '{"name":"作品名","tagline":"简短说明","material":"PLA","parts":[...]}',
  '',
  '规则：',
  '- 保留所有未要求修改的字段（包括 name、tagline、material 及各零件的 id、shape、位置和颜色）。',
  '- 最多 4 个零件。先添加实体再差集挖空。添加的零件需要有体积重叠。第一层必须有平底。',
  '- shape 只能是 box|cylinder|sphere|cone|ring 之一。operation 只能是 add|subtract。',
  '- w/d/h 在 4-256 mm 之间。x/y 范围 -110 到 110。z ≥ 0（差集允许 z=-1）。',
  '- 颜色用 #RRGGBB。材料限 PLA/PETG/TPU/ABS。',
  '- 如果用户要求改名字，更新 name；如果要求改颜色，只改对应零件的 color。',
  '- 如果用户要求"大一点""小一点"，按比例缩放所有零件的 w/d/h 和 x/y/z。',
  '- 如果用户要求加一个零件，在 parts 末尾追加；如果要求删一个，移除对应零件。',
  '- 结果需是一个连续实体，落在打印平面上。',
].join('\n')

/**
 * Adjust an existing spec by a natural-language instruction.
 * @param hostCtx the plugin context, used to reach the model.
 * @param body { spec, instruction } — the current spec and what to change.
 * @returns { spec, source: 'model' | 'local', error? }.
 */
export async function adjustFor(hostCtx, body) {
  const currentSpec = normalizeSpec(body?.spec)
  if (!currentSpec) return { spec: null, source: 'local', error: '没有可修改的模型' }
  const instruction = typeof body?.instruction === 'string' ? body.instruction.trim().slice(0, 500) : ''
  if (instruction === '') return { spec: currentSpec, source: 'local', error: '请输入修改指令' }

  // Upgrade older magnet designs that were saved as a plain box.
  const [blank] = currentSpec.parts
  if (currentSpec.parts.length === 1 && blank.shape === 'box' && !blank.operation &&
      templateFor({ title: currentSpec.name }) === 'magnet' &&
      /图案|表情|头像|pattern|face/i.test(instruction) &&
      /磁铁|磁石|magnet/i.test(instruction)) {
    const template = buildTemplate('magnet')
    const spec = normalizeSpec({
      ...currentSpec,
      ...template,
      parts: [{ ...template.parts[0], id: blank.id, color: blank.color }],
    })
    await compileGeometry(spec.parts)
    return { spec, source: 'local' }
  }

  if (currentSpec.parts.length === 1 && blank.shape === 'keychain' &&
      /^(?:请)?(?:(?:把)?(?:姓名牌|名字钥匙扣|钥匙扣|四个角|四角|边角|外角|角)(?:都)?\s*)?(?:改成|改为|做成|换成)\s*圆角[。！!．.]?$/.test(instruction)) {
    const spec = { ...currentSpec, parts: [{ ...blank, cornerRadius: blank.cornerRadius || 3 }] }
    try {
      await compileGeometry(spec.parts)
    } catch (error) {
      if (!(error instanceof GeometryError)) throw error
      return { spec: currentSpec, source: 'local', error: `修改未通过几何检查（${error.code}），模型未变` }
    }
    return { spec, source: 'local' }
  }

  const llm = typeof hostCtx.get === 'function' ? hostCtx.get('llm') : null
  const selection = typeof hostCtx.get === 'function' ? hostCtx.get('agentDefaultModel')?.currentSelection?.() : null
  if (!llm || typeof llm.stream !== 'function' || !selection?.provider || !selection?.model) {
    return { spec: currentSpec, source: 'local', error: '没有可用的模型，无法修改' }
  }

  const cardPart = currentSpec.parts.length === 1 && Object.hasOwn(cards, currentSpec.parts[0].shape)
    ? currentSpec.parts[0] : null
  const systemPrompt = cardPart ? [
    '当前作品采用固定几何模板。根据指令只输出需要变更的字段，JSON 对象支持 name、material、color，以及姓名牌的 label。',
    'material 只能为 PLA、PETG、TPU、ABS。color 为 #RRGGBB。label 为 1–6 个大写拉丁字母。',
    cardPart.shape === 'keychain' ? '姓名牌允许修改 holeDiameter（挂孔直径 4–8 mm）、cornerRadius（四个外角半径 0–8 mm）。只要求改成圆角、未指定半径时，保留已有的非零半径，直角则用 3 mm。这些字段和 label 可以同时返回。' : '',
    '若请求超出上述字段能力，返回 {"unsupported":true}。',
    JSON.stringify(currentSpec),
  ].join('\n') : ADJUST_PROMPT
    .replace('{{CURRENT_PARTS}}', () => JSON.stringify(currentSpec.parts.map(p => ({
      id: p.id, shape: p.shape, operation: p.operation || 'add',
      w: p.w, d: p.d, h: p.h, x: p.x, y: p.y, z: p.z, color: p.color,
      ...(p.label ? { label: p.label } : {}),
    }))))
    .replace('{{CURRENT_METADATA}}', () => JSON.stringify({
      name: currentSpec.name, tagline: currentSpec.tagline, material: currentSpec.material,
    }))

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

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 25000)
  const attempt = async maxTokens => {
    const stream = llm.stream({
      provider: selection.provider,
      model: selection.model,
      ...(effort ? { reasoningEffort: effort } : {}),
      temperature: 0.3,
      maxTokens: Math.max(maxTokens, outputCap),
      system: systemPrompt,
      messages: [{ role: 'user', content: [{ type: 'text', text: `修改指令：${instruction}\n请按照系统要求返回 JSON。` }] }],
      signal: controller.signal,
    })
    return collectAnswer(await stream, controller.signal)
  }
  const failure = error => ({ spec: currentSpec, source: 'local', error })
  try {
    let collected = await attempt(1600)
    let answer = extractJson(collected.text)
    if (!controller.signal.aborted && !answer &&
        (collected.finish?.reason?.kind === 'max-tokens' || collected.text.trim() === '')) {
      collected = await attempt(Math.max(4000, outputCap * 2))
      answer = extractJson(collected.text)
    }
    if (controller.signal.aborted) return failure('AI 修改超时，请重试')
    if (!answer) {
      return failure(collected.finish?.reason?.kind === 'max-tokens'
        ? 'AI 返回的修改方案被截断，请重试或缩短修改指令'
        : 'AI 未返回可读取的修改方案，请重试')
    }
    if (cardPart && answer.unsupported === true) {
      return failure(cardPart.shape === 'keychain'
        ? '姓名牌支持修改作品名、材料、颜色、字母、挂孔直径和圆角半径'
        : '这个固定模板支持修改作品名、材料和颜色')
    }
    let spec
    if (cardPart) {
      if (Object.keys(answer).length && Object.entries(answer).every(([key, value]) => {
        if (key === 'name') return typeof value === 'string' && value.trim()
        if (key === 'material') return MATERIALS.includes(value)
        if (key === 'color') return /^#[0-9a-f]{6}$/i.test(value)
        if (cardPart.shape === 'keychain' && key === 'holeDiameter') return Number.isFinite(value) && value >= 4 && value <= 8
        if (cardPart.shape === 'keychain' && key === 'cornerRadius') return Number.isFinite(value) && value >= 0 && value <= 8
        return key === 'label' && cardPart.shape === 'keychain' && typeof value === 'string' && /^[A-Z]{1,6}$/.test(value)
      })) {
        spec = normalizeSpec({ ...currentSpec, name: answer.name ?? currentSpec.name,
          material: answer.material ?? currentSpec.material, parts: [{ ...cardPart,
            holeDiameter: answer.holeDiameter ?? cardPart.holeDiameter, cornerRadius: answer.cornerRadius ?? cardPart.cornerRadius,
            color: answer.color ?? cardPart.color, label: answer.label ?? cardPart.label }] })
      }
    } else {
      spec = modelSpec(answer, { title: currentSpec.name, tag: '', steps: [] }, null, null)
    }
    if (spec) {
      try {
        await compileGeometry(spec.parts)
      } catch (error) {
        if (!(error instanceof GeometryError)) throw error
        return { spec: currentSpec, source: 'local', error: `修改未通过几何检查（${error.code}），模型未变` }
      }
    }
    if (!spec) {
      return failure('AI 返回的修改参数不符合建模要求，请试着指定要改的部件和目标尺寸或颜色')
    }
    return { spec, source: 'model' }
  } catch (error) {
    return failure(controller.signal.aborted ? 'AI 修改超时，请重试' : error instanceof Error ? error.message : String(error))
  } finally {
    clearTimeout(timer)
  }
}

export async function designFor(hostCtx, body) {
  const idea = normalizeIdea(body?.idea)
  const hint = normalizeHint(body?.size)
  const freeform = idea.id === 'freeform'
  const template = freeform ? null : templateFor(idea)
  const fallback = () => ({ spec: normalizeSpec(localDesign(idea, hint, template), idea.title), source: 'local' })

  const llm = typeof hostCtx.get === 'function' ? hostCtx.get('llm') : null
  const selection = typeof hostCtx.get === 'function' ? hostCtx.get('agentDefaultModel')?.currentSelection?.() : null
  if (!llm || typeof llm.stream !== 'function' || !selection?.provider || !selection?.model) {
    return freeform ? { error: '请先在 DeepSeek Harness 选择可用的模型，然后重试。' } : fallback()
  }

  const request = [
    `作品：${idea.title}`,
    idea.tag === '' ? '' : `说明：${idea.tag}`,
    idea.steps.length === 0 ? '' : `孩子看到的做法：${idea.steps.join('；')}`,
    hint === null ? '' : `参考尺寸：${hint.w} × ${hint.d} × ${hint.h} mm`,
    freeform ? '按说明组合几何体并返回 parts，不使用预设模板。' : '',
    template === null ? '' : `指定模板：${template}`,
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
    const answer = extractJson(collected.text)
    let spec = freeform && answer?.template ? null : modelSpec(answer, idea, hint, template)
    let geometryError
    if (spec) {
      try {
        await compileGeometry(spec.parts)
      } catch (error) {
        if (!(error instanceof GeometryError)) throw error
        geometryError = error.code
        spec = null
      }
    }
    if (spec === null) {
      const reason = collected.finish && collected.finish.reason ? collected.finish.reason.kind : 'unknown'
      if (freeform) return { error: '未生成可用的模型（' + (geometryError || reason) + '），请重试或调整描述。' }
      const message = collected.text.trim() === '' && reason === 'max-tokens'
        ? '模型的输出被思考用光了（max-tokens），已用本地拼装'
        : geometryError ? `模型未通过几何检查（${geometryError}），已用本地方案`
          : '模型没有返回可用的方案，已用本地方案'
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
    const message = error instanceof Error ? error.message : String(error)
    return freeform ? { error: message } : { ...fallback(), error: message }
  } finally {
    clearTimeout(timer)
  }
}

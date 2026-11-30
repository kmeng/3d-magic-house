/**
 * Checks for lib/design.js: spec validation, JSON extraction, and the design run
 * with and without a model.
 *
 * Run: node test/design.test.mjs   (or `npm test`)
 */
const { adjustFor, designFor, normalizeSpec, normalizeIdea, normalizeHint, extractJson } = await import(
  new URL('../lib/design.js', import.meta.url).href
)

// ── validation ────────────────────────────────────────────────────────────
const spec = normalizeSpec({
  name: '  小灯  ',
  tagline: '底座 + 灯身',
  material: 'petg',
  parts: [
    { shape: 'cylinder', w: 400, d: 70, h: 90, x: 300, y: 0, z: 999, color: 'red' },
    { shape: 'nope', w: 10, d: 10, h: 10 },
    null,
    { shape: 'box', w: 30, d: 30, h: 30 },
    { shape: 'box', w: 30, d: 30, h: 30 },
  ],
}, '兜底')
if (spec.name !== '小灯') throw new Error('name was not trimmed: ' + spec.name)
if (spec.material !== 'PETG') throw new Error('material was not upper-cased')
if (spec.parts.length !== 3) throw new Error('invalid entries must be dropped, got ' + spec.parts.length)
const sixParts = normalizeSpec({ parts: Array.from({ length: 6 }, () => ({ shape: 'box', w: 20, d: 20, h: 20 })) })
if (sixParts.parts.length !== 4) throw new Error('a spec must cap at 4 parts, got ' + sixParts.parts.length)
if (spec.parts[0].w > 256) throw new Error('oversized width was not clamped: ' + spec.parts[0].w)
if (spec.parts[0].z + spec.parts[0].h > 256) throw new Error('z was not clamped: ' + spec.parts[0].z)
if (spec.parts[0].x + spec.parts[0].w / 2 > 128.001) throw new Error('part leaves the build volume on x')
if (spec.parts[0].color !== '#E07B39') throw new Error('a bad colour must fall back to the palette')
if (spec.parts[1].shape !== 'box') throw new Error('an unknown shape must fall back to box')
if (normalizeSpec({ parts: [] }) !== null) throw new Error('a spec without parts must be rejected')
if (normalizeSpec(null) !== null) throw new Error('a null answer must be rejected')
console.log('PASS spec validation (clamps, caps, colour and shape fallbacks, empty rejection)')

// ── JSON extraction ───────────────────────────────────────────────────────
const fenced = extractJson('好的：\n```json\n{"name":"灯","parts":[{"shape":"cylinder"}]}\n```\n希望喜欢')
if (!fenced || fenced.name !== '灯') throw new Error('fenced JSON was not extracted')
const braced = extractJson('前言 {"a":{"b":1}} 后记')
if (!braced || braced.a.b !== 1) throw new Error('nested JSON was not extracted')
const broken = extractJson('{"a": ')
if (broken !== null) throw new Error('an incomplete object must not parse')
if (extractJson('没有 JSON') !== null) throw new Error('prose without JSON must yield null')
console.log('PASS json extraction (fenced, nested, incomplete, prose)')

// ── the idea and size hints ───────────────────────────────────────────────
const idea = normalizeIdea({ title: '灯罩', tag: '罩在灯串上', steps: ['a', 'b', 3, 'c', 'd', 'e', 'f'] })
if (idea.steps.length !== 4) throw new Error('steps must cap at 4')
if (normalizeIdea(null).title !== '小家伙') throw new Error('a missing idea needs a default title')
if (normalizeHint({ shape: 'nope', w: 999 }) === null) throw new Error('a hint should survive a bad shape')
if (normalizeHint(null) !== null) throw new Error('a missing hint is null')
console.log('PASS idea and size hints')

// ── no model: the local composer still answers ────────────────────────────
const noModel = { get: () => null }
const magnet = await adjustFor(noModel, {
  spec: { name: '冰箱贴全家福', material: 'PETG', parts: [
    { id: 'blank', shape: 'box', w: 40, d: 40, h: 5, color: '#4D6BFE' },
  ] },
  instruction: '只是一个方块不能算冰箱贴，应该增加一些图案，还应该有可以放磁铁的地方',
})
if (magnet.error || magnet.spec.parts[0].shape !== 'magnet' ||
    magnet.spec.parts[0].color !== '#4D6BFE' || magnet.spec.material !== 'PETG') {
  throw new Error('a saved magnet blank should upgrade to the patterned template with a magnet pocket')
}
console.log('PASS saved magnet blank upgrades to four patterned magnets')

const local = await designFor(noModel, { idea: { title: '夜光灯罩', tag: '罩在小灯串上' }, size: { shape: 'cylinder', w: 70, d: 70, h: 90 } })
if (local.source !== 'local') throw new Error('without a model the source must be local')
if (!local.spec || local.spec.parts.length < 1) throw new Error('the local composer produced nothing')
if (!local.spec.parts.some(part => part.shape === 'lamp')) throw new Error('a lamp should be built from cylinders')
if (local.spec.material !== 'PLA') throw new Error('the local composer should default to PLA')
console.log('PASS local fallback (lamp idea → cylinders, PLA)')

const localKeychain = await designFor(noModel, { idea: { title: '名字钥匙扣', tag: '挂在书包上' } })
if (!localKeychain.spec.parts.some(part => part.shape === 'keychain')) throw new Error('a keychain should have a through-hole cut')
console.log('PASS local fallback builds a cut for a keychain')

// ── with a model: the answer is parsed ───────────────────────────────────
function fakeHost(answer) {
  return {
    get: (key) => {
      if (key === 'llm') {
        return {
          stream: () => (async function* () {
            yield { type: 'text-delta', text: answer.slice(0, 20) }
            yield { type: 'text-delta', text: answer.slice(20) }
            yield { type: 'finish' }
          })(),
        }
      }
      if (key === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'fake', model: 'demo' }) }
      return null
    },
  }
}

const modelled = await designFor(fakeHost('```json\n{"name":"AI 小灯","material":"PETG","template":"shade","parameters":{"width":40,"height":30}}\n```'), {
  idea: { title: '灯罩' },
})
if (modelled.source !== 'model') throw new Error('a working model must be reported as such')
if (modelled.model !== 'fake/demo') throw new Error('the model route was not reported')
if (modelled.spec.name !== 'AI 小灯' || modelled.spec.parts[1].operation !== 'subtract') throw new Error('the model answer was not used')
console.log('PASS model path (streamed JSON, model route reported)')

// ── a broken model answer falls back without throwing ─────────────────────
const brokenAnswer = await designFor(fakeHost('我不太确定你想要什么'), { idea: { title: '乌龟存钱罐' } })
if (brokenAnswer.source !== 'local') throw new Error('an unusable answer must fall back to local')
if (!brokenAnswer.error) throw new Error('the fallback should explain itself')
console.log('PASS a garbled answer falls back to the local composer')

const floating = await designFor(fakeHost('{"parts":[{"shape":"box","w":20,"d":20,"h":20,"z":10}]}'), {
  idea: { title: '样例方块' },
})
if (floating.source !== 'local' || !floating.error.includes('no-flat-base')) {
  throw new Error('a parseable but floating model must fall back with the geometry error')
}
console.log('PASS a parseable but floating model is rejected before saving')

// ── a stream that throws ──────────────────────────────────────────────────
const throwing = {
  get: (key) => {
    if (key === 'llm') {
      return {
        stream: () => ({
          [Symbol.asyncIterator]() {
            return { next: async () => { throw new Error('network down') } }
          },
        }),
      }
    }
    if (key === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'fake', model: 'demo' }) }
    return null
  },
}
const failed = await designFor(throwing, { idea: { title: '口袋迷宫' } })
if (failed.source !== 'local') throw new Error('a throwing stream must fall back')
if (!String(failed.error).includes('network down')) throw new Error('the failure reason was lost')
console.log('PASS a failing stream falls back and keeps the reason')

// ── the reasoning budget trap ────────────────────────────────────────────
// A high reasoning effort can spend the entire output budget and finish with
// max-tokens before one visible token: the run must retry, not fall back.
function budgetedHost() {
  const calls = []
  let call = 0
  return {
    calls,
    get: (key) => {
      if (key === 'llm') {
        return {
          resolveModelInfo: async () => ({ reasoning: { efforts: [{ id: 'low' }, { id: 'high' }], defaultEffort: 'high' }, defaultMaxTokens: 1200 }),
          stream: (options) => {
            calls.push(options)
            call += 1
            const attemptNumber = call
            return (async function* () {
              yield { type: 'block-start', index: 0, blockType: 'reasoning' }
              yield { type: 'reasoning-delta', index: 0, text: '想一想…' }
              yield { type: 'block-end', index: 0, block: { type: 'reasoning', text: '想想' } }
              yield { type: 'usage', usage: { inputTokens: 10, outputTokens: options.maxTokens, reasoningTokens: options.maxTokens } }
              if (attemptNumber === 1) {
                yield { type: 'finish', reason: { kind: 'max-tokens' } }
                return
              }
              yield { type: 'block-start', index: 1, blockType: 'text' }
              yield { type: 'text-delta', index: 1, text: '{"name":"第二次","parts":[{"shape":"cone","w":30,"d":30,"h":20}]}' }
              yield { type: 'block-end', index: 1, block: { type: 'text', text: '' } }
              yield { type: 'finish', reason: { kind: 'stop' } }
            })()
          },
        }
      }
      if (key === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'fake', model: 'demo', reasoningEffort: 'high' }) }
      return null
    },
  }
}

const budgeted = budgetedHost()
const rescued = await designFor(budgeted, { idea: { title: '小圆锥' } })
if (budgeted.calls.length !== 2) throw new Error('a max-tokens answer with no text must be retried once, got ' + budgeted.calls.length)
if (rescued.source !== 'model') throw new Error('the retry should have produced a model spec')
if (rescued.spec.name !== '第二次') throw new Error('the retry answer was not used')
if (budgeted.calls[0].reasoningEffort !== 'low') {
  throw new Error('the least reasoning effort must be used, got ' + budgeted.calls[0].reasoningEffort)
}
if (!(budgeted.calls[1].maxTokens > budgeted.calls[0].maxTokens)) throw new Error('the retry must raise the output budget')
console.log('PASS a reasoning-budget exhaustion is retried with a larger cap and the least effort')

// ── when even the retry produces nothing, the fallback explains why ──────
const hopeless = {
  get: (key) => {
    if (key === 'llm') {
      return {
        resolveModelInfo: async () => ({ reasoning: { efforts: [{ id: 'low' }] } }),
        stream: () => (async function* () {
          yield { type: 'reasoning-delta', index: 0, text: '……' }
          yield { type: 'finish', reason: { kind: 'max-tokens' } }
        })(),
      }
    }
    if (key === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'fake', model: 'demo' }) }
    return null
  },
}
const exhausted = await designFor(hopeless, { idea: { title: '乌龟存钱罐' } })
if (exhausted.source !== 'local') throw new Error('a hopeless model must fall back')
if (!String(exhausted.error).includes('max-tokens')) throw new Error('the fallback must name the cause: ' + exhausted.error)
console.log('PASS an exhausted budget falls back naming max-tokens')

const freeform = { idea: { id: 'freeform', title: '方形笔筒', tag: '做一个方形笔筒，壁厚 4 mm' } }
const parts = [
  { shape: 'box', w: 40, d: 40, h: 50 },
  { shape: 'box', operation: 'subtract', w: 32, d: 32, h: 47, z: 4 },
]
const custom = await designFor(fakeHost(JSON.stringify({ parts })), freeform)
if (custom.source !== 'model' || custom.spec.parts[0].shape !== 'box') throw new Error('freeform matched the cup template')
for (const host of [noModel, fakeHost('{"template":"cup"}'), throwing]) {
  const result = await designFor(host, freeform)
  if (result.spec || !result.error) throw new Error('failed freeform must preserve the error without a substitute solid')
}
console.log('PASS freeform supports custom geometry even for card keywords and reports generation failures')

console.log('\nALL DESIGN CHECKS PASSED')

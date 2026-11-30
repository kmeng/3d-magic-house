import { cards } from './card-models.js'
const clamp = (value, low, high) => Math.min(high, Math.max(low, value))
const dimension = (value, fallback, low, high) => clamp(Number.isFinite(value) ? value : fallback, low, high)

export function templateFor(idea) {
  if (Object.hasOwn(cards, idea.id)) return idea.id
  const titles = { '名字钥匙扣':'keychain', '冰箱贴全家福':'magnet', 'Family fridge magnets':'magnet', '多肉小花园':'pot', '乌龟存钱罐':'turtle-bank',
    '口袋迷宫':'maze', '齿轮陀螺':'spinner', '会动的小龙':'dragon', '我的印章':'stamp', '笔筒城堡':'pencil-castle', '夜光灯罩':'lamp' }
  if (Object.hasOwn(titles, idea.title)) return titles[idea.title]
  const text = `${idea.id} ${idea.title} ${idea.tag}`
  if (/keychain|钥匙扣|挂件/i.test(text)) return 'keychain'
  if (/pencil-castle|\bpot\b|pencil (cup|holder)|笔筒|花盆|多肉/i.test(text)) return 'cup'
  if (/\blamp\b|灯罩|lampshade/i.test(text)) return 'shade'
  return null
}

/** Offsets and cuts are derived from the functional dimensions, never guessed by the model. */
export function buildTemplate(template, parameters = {}, hint = {}) {
  if (Object.hasOwn(cards, template)) {
    const [w,d,h,,tagline] = cards[template]
    return { tagline, parts: [{ shape: template, w,d,h,x:0,y:0,z:0, ...(template === 'keychain' ? {label: parameters.label || 'MIA'} : {}) }] }
  }
  const part = (shape, w, d, h, x = 0, z = 0) => ({ shape, w, d, h, x, y: 0, z })
  const cut = (shape, w, d, h, x, z) => ({ ...part(shape, w, d, h, x, z), operation: 'subtract' })
  if (template === 'cup' || template === 'shade') {
    const diameter = dimension(parameters.width, hint.w ?? 70, 36, 120)
    const h = dimension(parameters.height, hint.h ?? 75, 25, 160)
    const wall = dimension(parameters.wall, 3, 2.4, 6)
    const floor = template === 'cup' ? dimension(parameters.floor, 4, 4, 10) : -1
    const inner = diameter - 2 * wall
    return {
      tagline: template === 'cup' ? '开口的圆筒，有内腔和实底。' : '上下贯通的空心圆筒。',
      parts: [
        part('cylinder', diameter, diameter, h),
        cut('cylinder', inner, inner, h - floor + 1, 0, floor),
      ],
    }
  }
  return null
}

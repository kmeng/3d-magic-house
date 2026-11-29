import { cards, cardSolid } from './card-models.js'
import Module from 'manifold-3d'

export const BED_SIZE = 256
export const SHAPES = ['box', 'cylinder', 'sphere', 'cone', 'ring']
export const MAX_PARTS = 4

const SEGMENTS = 48
let engine
function geometryEngine() {
  engine ??= Module().then(module => {
    module.setup()
    return module.Manifold
  }).catch(error => {
    engine = undefined
    throw error
  })
  return engine
}

export class GeometryError extends Error {
  constructor(code) {
    super(code)
    this.code = code
  }
}

function primitive(Manifold, keep, part) {
  const { shape, w, d, h, x, y, z } = part
  if (Object.hasOwn(cards, shape)) return keep(cardSolid(shape, Manifold, keep, part.label, part.holeDiameter, part.cornerRadius).translate([x,y,z]))
  let solid
  switch (shape) {
    case 'box':
      solid = keep(Manifold.cube([w, d, h]))
      return keep(solid.translate([x - w / 2, y - d / 2, z]))
    case 'sphere': {
      solid = keep(Manifold.sphere(1, 24))
      // Trim the lower pole to give the rounded shape a flat first layer.
      const aboveBed = keep(Manifold.cube([2, 2, 1.9]))
      solid = keep(solid.intersect(keep(aboveBed.translate([-1, -1, -0.9]))))
      solid = keep(solid.scale([w / 2, d / 2, h / 1.9]))
      return keep(solid.translate([x, y, z + 0.9 * h / 1.9]))
    }
    case 'ring': {
      const outer = keep(Manifold.cylinder(h, 1, 1, SEGMENTS))
      const inner = keep(Manifold.cylinder(h + 2, 0.55, 0.55, SEGMENTS))
      solid = keep(outer.subtract(keep(inner.translate([0, 0, -1]))))
      break
    }
    case 'cone':
    case 'cylinder':
      solid = keep(Manifold.cylinder(h, 1, shape === 'cone' ? 0 : 1, SEGMENTS))
      break
  }
  solid = keep(solid.scale([w / 2, d / 2, 1]))
  return keep(solid.translate([x, y, z]))
}

/** STL stores float32 triangle positions without indices. Check the topology it will retain. */
function validateStlSurface(vertices, indices) {
  const positions = new Map()
  const vertexIds = []
  for (let offset = 0; offset < vertices.length; offset += 3) {
    const x = vertices[offset]
    const y = vertices[offset + 1]
    const z = vertices[offset + 2]
    if (![x, y, z].every(Number.isFinite)) throw new GeometryError('invalid-surface')
    const key = `${x},${y},${z}`
    if (!positions.has(key)) positions.set(key, positions.size)
    vertexIds.push(positions.get(key))
  }

  const directedEdges = new Set()
  for (let offset = 0; offset < indices.length; offset += 3) {
    const a = indices[offset] * 3
    const b = indices[offset + 1] * 3
    const c = indices[offset + 2] * 3
    const ux = vertices[b] - vertices[a]
    const uy = vertices[b + 1] - vertices[a + 1]
    const uz = vertices[b + 2] - vertices[a + 2]
    const vx = vertices[c] - vertices[a]
    const vy = vertices[c + 1] - vertices[a + 1]
    const vz = vertices[c + 2] - vertices[a + 2]
    if (!(Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) > 0)) {
      throw new GeometryError('invalid-surface')
    }
    for (let i = 0; i < 3; i += 1) {
      const start = vertexIds[indices[offset + i]]
      const end = vertexIds[indices[offset + (i + 1) % 3]]
      const edge = start * positions.size + end
      if (directedEdges.has(edge)) throw new GeometryError('invalid-surface')
      directedEdges.add(edge)
    }
  }
  for (const edge of directedEdges) {
    const start = Math.floor(edge / positions.size)
    const end = edge % positions.size
    if (!directedEdges.has(end * positions.size + start)) throw new GeometryError('invalid-surface')
  }
}

/** Compile a bounded plan into the indexed surface used for preview and STL. */
export async function compileGeometry(parts) {
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > MAX_PARTS) {
    throw new GeometryError('invalid-plan')
  }
  for (const part of parts) {
    if (!part || (!SHAPES.includes(part.shape) && !Object.hasOwn(cards, part.shape)) || ![undefined, 'add', 'subtract'].includes(part.operation)
      || ![part.w, part.d, part.h].every(size => Number.isFinite(size) && size >= 4 && size <= BED_SIZE + 2)
      || ![part.x, part.y, part.z].every(value => Number.isFinite(value) && Math.abs(value) <= BED_SIZE + 2)) {
      throw new GeometryError('invalid-plan')
    }
  }
  if (parts[0].operation === 'subtract') throw new GeometryError('invalid-plan')

  const Manifold = await geometryEngine()
  const allocated = []
  const keep = solid => { allocated.push(solid); return solid }
  try {
    const owners = new Map()
    let result
    for (const [index, part] of parts.entries()) {
      const solid = keep(primitive(Manifold, keep, part).asOriginal())
      owners.set(solid.originalID(), index)
      if (!result) result = solid
      else if (part.operation === 'subtract') result = keep(result.subtract(solid))
      else result = keep(result.add(solid))
    }
    if (result.status() !== 'NoError' || result.isEmpty() || result.volume() <= 0) {
      throw new GeometryError('empty-solid')
    }
    const pieces = result.decompose().map(keep)
    const expected = parts.length === 1 && Object.hasOwn(cards, parts[0].shape) ? cards[parts[0].shape][3] : 1
    if (pieces.length !== expected) throw new GeometryError('disconnected-solid')

    const bounds = result.boundingBox()
    const [minX, minY, minZ] = bounds.min
    const [maxX, maxY, maxZ] = bounds.max
    const edge = BED_SIZE / 2 + 0.00001
    if (minX < -edge || minY < -edge || maxX > edge || maxY > edge || maxZ > BED_SIZE + 0.00001) {
      throw new GeometryError('outside-bed')
    }
    if (Math.abs(minZ) > 0.00001 || keep(result.slice(minZ + 0.00001)).area() < 1) {
      throw new GeometryError('no-flat-base')
    }

    const mesh = result.getMesh()
    const vertices = []
    for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) {
      vertices.push(...mesh.vertProperties.subarray(i, i + 3))
    }
    validateStlSurface(vertices, mesh.triVerts)
    const surfaces = Array.from(mesh.runOriginalID, (id, index) => ({
      part: owners.get(id) ?? 0,
      end: mesh.runIndex[index + 1],
    })).filter((surface, index) => surface.end > mesh.runIndex[index])
    return { vertices, indices: Array.from(mesh.triVerts), surfaces, bounds, volume: result.volume() }
  } finally {
    for (const solid of allocated.reverse()) solid.delete()
  }
}

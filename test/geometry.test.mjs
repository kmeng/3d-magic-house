import assert from 'node:assert/strict'
import { compileGeometry, SHAPES } from '../lib/geometry.js'
import { designFor, normalizeSpec } from '../lib/design.js'

const box = { shape: 'box', w: 20, d: 20, h: 10, x: 0, y: 0, z: 0 }

function point(mesh, index) {
  return mesh.vertices.slice(3 * index, 3 * index + 3)
}

function assertClosed(mesh) {
  const edges = new Map()
  const { indices } = mesh
  for (let i = 0; i < indices.length; i += 3) {
    const vertices = indices.slice(i, i + 3).map(index => point(mesh, index).join(','))
    assert.equal(new Set(vertices).size, 3)
    for (let j = 0; j < 3; j += 1) {
      const u = vertices[j]
      const v = vertices[(j + 1) % 3]
      const edge = [u, v].sort().join('|')
      const [count, direction] = edges.get(edge) ?? [0, 0]
      edges.set(edge, [count + 1, direction + (u < v ? 1 : -1)])
    }
  }
  assert.ok([...edges.values()].every(([count, direction]) => count === 2 && direction === 0))
  assert.equal(mesh.surfaces.at(-1).end, indices.length)
}

function verticalHits(mesh, x, y) {
  const hits = []
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const [a, b, c] = mesh.indices.slice(i, i + 3).map(index => point(mesh, index))
    const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if (Math.abs(det) < 1e-9) continue
    const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det
    const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det
    const w = 1 - u - v
    if (u >= 0 && v >= 0 && w >= 0) hits.push(Math.round(u * a[2] + v * b[2] + w * c[2]))
  }
  return [...new Set(hits)].sort((a, b) => a - b)
}

for (const shape of SHAPES) {
  const mesh = await compileGeometry([{ ...box, shape, w: 16, d: 16, h: 4 }])
  assertClosed(mesh)
  assert.ok(Math.abs(mesh.bounds.min[2]) < 1e-6)
  assert.ok(Math.abs(mesh.bounds.max[2] - 4) < 1e-6)
}
console.log('PASS every primitive is closed, grounded and respects its height')

const union = await compileGeometry([box, { ...box, x: 10 }])
assertClosed(union)
assert.equal(union.volume, 6000)
await assert.rejects(compileGeometry([box, { ...box, x: 30 }]), { code: 'disconnected-solid' })
await assert.rejects(compileGeometry([{ ...box, z: 20 }]), { code: 'no-flat-base' })
await assert.rejects(compileGeometry([{ ...box, x: 120 }]), { code: 'outside-bed' })
await assert.rejects(compileGeometry([box, { ...box, operation: 'subtract' }]), { code: 'empty-solid' })
console.log('PASS overlapping parts fuse and disconnected, floating, oversized and empty solids are rejected')

const keychain = await designFor({}, { idea: { id: 'keychain' } })
const holeX = -19
const keyMesh = await compileGeometry(keychain.spec.parts)
assertClosed(keyMesh)
assert.deepEqual(verticalHits(keyMesh, holeX + 0.2, 0.31), [])
assert.deepEqual(verticalHits(keyMesh, 0.2, 8.31), [0, 4])
console.log('PASS the keychain hole goes through the full thickness')

const cup = await designFor({}, { idea: { id: 'pencil-castle' } })
const stored = normalizeSpec(JSON.parse(JSON.stringify(cup.spec)))
assert.deepEqual(stored, cup.spec)
const cupMesh = await compileGeometry(stored.parts)
assertClosed(cupMesh)
assert.deepEqual(verticalHits(cupMesh, 0.2, 0.31), [0, 4])
assert.deepEqual(verticalHits(cupMesh, 30, 0.31), [0, 65])
console.log('PASS the saved cup reopens with a 4 mm floor, a wall and an open cavity')

const shade = await designFor({}, { idea: { id: 'lamp' } })
const shadeMesh = await compileGeometry(shade.spec.parts)
assertClosed(shadeMesh)
assert.deepEqual(verticalHits(shadeMesh, 0.2, 0.31), [60, 62])
assert.deepEqual(verticalHits(shadeMesh, 31.5, 0.31), [0, 34])
console.log('PASS the shade has a continuous wall and an open underside and a pitched roof')

const cardData = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../data/ideas.json', import.meta.url)))
for (const card of cardData.cards) {
  const {spec} = await designFor({}, { idea: { id: card.id, ...card.zh }, size: card.size })
  assert.equal(spec.parts[0].shape, card.id)
  const mesh = await compileGeometry(normalizeSpec(spec).parts)
  assertClosed(mesh)
  assert.equal(mesh.bounds.min[2], 0)
  if (card.id === 'pot') {
    assert.deepEqual(verticalHits(mesh, 10.2, 0.1), [])
    assert.deepEqual(verticalHits(mesh, -9.8, 0.1), [])
    assert.deepEqual(verticalHits(mesh, 0.2, 0.1), [0,3])
  }
  if (card.id === 'magnet') assert.deepEqual(verticalHits(mesh, 23.1, 23.2), [2,5])
}
console.log('PASS every idea card produces its functional template across a save round trip')

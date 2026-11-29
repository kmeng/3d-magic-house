import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { communityLibrary } from '../lib/community.js'

const directory = await mkdtemp(join(tmpdir(), 'magic-community-'))
const bytes = Buffer.from('solid test\nendsolid test\n')
const id = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex')
const entry = { type: 'blob', mode: '100644', path: 'community-models/member/test.stl', size: bytes.length, sha: id }
const unavailable = async () => { throw new Error('offline') }
let corrupt = false
try {
  const library = communityLibrary(directory, async url => Response.json(url.endsWith('recursive=1')
    ? { tree: [entry, { ...entry, path: 'irrelevant/test.stl' }] }
    : { encoding: 'base64', size: bytes.length, content: (corrupt ? Buffer.alloc(bytes.length) : bytes).toString('base64') }))
  assert.deepEqual((await library.list()).models.map(item => item.id), [id])
  assert.deepEqual(await library.model(id), bytes)
  const local = communityLibrary(directory, unavailable)
  assert.equal((await local.list()).offline, true)
  assert.deepEqual(await local.model(id), bytes)
  console.log('PASS a remote submission downloads once and reopens offline from the disk catalogue and STL')
  await writeFile(join(directory, id + '.stl'), 'partial')
  corrupt = true
  await assert.rejects(library.model(id), /Incomplete model/)
  corrupt = false
  assert.deepEqual(await library.model(id), bytes)
  await assert.rejects(library.model('../anything'))
  console.log('PASS incomplete downloads are rejected and a corrupt cached STL is repaired')
  const fresh = communityLibrary(join(directory, 'fresh'), unavailable)
  const example = (await fresh.list()).models[0]
  assert.equal((await fresh.model(example.id)).readUInt32LE(80), 28)
  console.log('PASS the packaged tray opens on the first offline launch')
} finally {
  await rm(directory, { recursive: true, force: true })
}

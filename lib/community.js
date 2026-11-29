import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'

const api = 'https://api.github.com/repos/kmeng/3d-magic-house/git/'
const examplePath = 'community-models/examples/desk-tray/desk-tray.stl'
const exampleFile = new URL('../' + examplePath, import.meta.url)
const maxBytes = 8 * 1024 * 1024
const blobId = bytes => createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex')

export function communityLibrary(directory = join(homedir(), '.dsh', 'cache', '3d-magic-house', 'community'), request = fetch) {
  let catalog
  let pending
  let expires = 0

  async function save(name, data) {
    await mkdir(directory, { recursive: true })
    const temp = join(directory, randomUUID() + '.tmp')
    try {
      await writeFile(temp, data)
      await rename(temp, join(directory, name))
    } finally {
      await rm(temp, { force: true })
    }
  }

  async function remote(path) {
    const response = await request(api + path, { signal: AbortSignal.timeout(6000) })
    if (!response.ok) throw new Error('Community service unavailable')
    return response.json()
  }

  async function refresh() {
    try {
      const tree = await remote('trees/main?recursive=1')
      if (!Array.isArray(tree.tree) || tree.truncated) throw new Error('Incomplete directory')
      const models = tree.tree.filter(entry => entry.type === 'blob' && entry.mode === '100644'
        && entry.path.startsWith('community-models/') && /\.stl$/i.test(entry.path)
        && /^[a-f0-9]{40}$/.test(entry.sha) && entry.size > 0 && entry.size <= maxBytes)
        .map(entry => ({ id: entry.sha, path: entry.path, name: basename(entry.path).slice(0, -4), size: entry.size }))
      await save('catalog.json', JSON.stringify(models))
      return { models, offline: false }
    } catch {
      try {
        const models = JSON.parse(await readFile(join(directory, 'catalog.json'), 'utf8'))
        if (Array.isArray(models)) return { models, offline: true }
      } catch { /* First offline launch uses the packaged example. */ }
      const bytes = await readFile(exampleFile)
      return { models: [{ id: blobId(bytes), path: examplePath, name: 'desk-tray', size: bytes.length }], offline: true }
    }
  }

  async function list() {
    if (catalog && Date.now() < expires) return catalog
    pending ??= refresh().then(result => {
      catalog = result
      expires = Date.now() + (result.offline ? 15000 : 60000)
      return result
    }).finally(() => { pending = null })
    return pending
  }

  async function model(id) {
    if (typeof id !== 'string' || !/^[a-f0-9]{40}$/.test(id)) throw new Error('Unknown model')
    const entry = (await list()).models.find(item => item.id === id)
    if (!entry) throw new Error('Unknown model')
    const name = id + '.stl'
    const valid = bytes => bytes.length === entry.size && blobId(bytes) === id
    try {
      const bytes = await readFile(join(directory, name))
      if (valid(bytes)) return bytes
    } catch { /* Download a missing or incomplete cache entry. */ }
    let bytes
    if (entry.path === examplePath) bytes = await readFile(exampleFile)
    if (!bytes || !valid(bytes)) {
      const blob = await remote('blobs/' + id)
      if (blob.encoding !== 'base64' || blob.size !== entry.size) throw new Error('Invalid model')
      bytes = Buffer.from(blob.content, 'base64')
      if (!valid(bytes)) throw new Error('Incomplete model')
    }
    await save(name, bytes)
    return bytes
  }
  return { list, model }
}

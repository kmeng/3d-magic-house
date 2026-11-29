/**
 * Run every check: the MQTT client against a local TLS "printer", the printer
 * link, and the panel render harness in both its healthy and its 404 shape.
 *
 * Run: node test/run.mjs   (or `npm test`)
 */
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const suite = [
  { file: 'community.test.mjs', label: 'community library' },
  { file: 'mqtt.test.mjs', label: 'MQTT transport' },
  { file: 'link.test.mjs', label: 'printer link' },
  { file: 'design.test.mjs', label: 'design generator' },
  { file: 'geometry.test.mjs', label: 'solid geometry' },
  { file: 'render.test.mjs', label: 'panel render' },
  { file: 'render.test.mjs', label: 'panel render (routes down)', env: { P2S_404: '1' } },
]

function run(entry) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [fileURLToPath(new URL(entry.file, import.meta.url))], {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
      env: { ...process.env, ...(entry.env ?? {}) },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let output = ''
    child.stdout.on('data', (chunk) => { output += chunk })
    child.stderr.on('data', (chunk) => { output += chunk })
    child.on('close', (code) => resolve({ code, output, label: entry.label }))
  })
}

let failed = 0
for (const entry of suite) {
  const result = await run(entry)
  const passes = result.output.split('\n').filter(line => line.startsWith('PASS')).length
  if (result.code === 0) {
    console.log(`ok   ${result.label} — ${passes} checks`)
    continue
  }
  failed += 1
  console.log(`FAIL ${result.label}`)
  const lines = result.output.trim().split('\n')
  console.log(lines.slice(-14).map(line => `     ${line}`).join('\n'))
}

if (failed > 0) {
  console.error(`\n${failed} suite(s) failed`)
  process.exit(1)
}
console.log('\nall suites passed')

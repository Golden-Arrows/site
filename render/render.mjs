import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const [scene, out, times, w, h, n, q] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const chrome = spawn('google-chrome', ['--headless=new', '--remote-debugging-port=9391', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'ga-'))}`, '--ignore-gpu-blocklist', '--use-angle=gl-egl', '--no-first-run', `file://${import.meta.dirname}/${scene}.html`], { stdio: 'ignore' })
let tab
for (let i = 0; i < 60 && !tab; i++) { await new Promise(r => setTimeout(r, 250)); tab = await fetch('http://127.0.0.1:9391/json').then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => null) }
const ws = new WebSocket(tab.webSocketDebuggerUrl)
await new Promise(r => { ws.onopen = r })
let id = 0
const waits = {}
ws.onmessage = m => { const d = JSON.parse(m.data); waits[d.id]?.(d.result) }
const run = expression => new Promise(r => { waits[++id] = r; ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })) })
await new Promise(r => setTimeout(r, 1500))
console.log((await run("typeof shot+' '+gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)")).result.value)
const list = times.includes(',') || !times.startsWith('n') ? times.split(',').map(Number) : Array.from({ length: +times.slice(1) }, (_, i) => i / (+times.slice(1) - 1))
for (const [i, t] of list.entries()) {
  const t0 = Date.now()
  const r = await run(`shot(${t},${w},${h},${n},${q})`)
  if (r.exceptionDetails) { console.log(r.exceptionDetails.exception.description); break }
  const b = Buffer.from(r.result.value.split(',')[1], 'base64')
  writeFileSync(join(out, `${String(i).padStart(2, '0')}.webp`), b)
  if (list.length < 9 || i % 10 === 0) console.log(i, t, b.length, `${Date.now() - t0}ms`)
}
ws.close()
chrome.kill()

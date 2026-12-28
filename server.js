import { createServer } from 'node:http'
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'

const root = import.meta.dirname
const envFile = join(root, '.env')
const dataFile = process.env.DATA_FILE || join(root, 'data/content.json')
const publishedFile = process.env.DATA_FILE ? `${process.env.DATA_FILE}.published` : join(root, 'published.json')
const port = Number(process.env.PORT) || 4560
const host = process.env.HOST || '127.0.0.1'
const readOnly = Boolean(process.env.VERCEL)
const sessionMs = 12 * 60 * 60 * 1000

if (!process.env.ADMIN_PASSWORD && !readOnly) {
  if (!existsSync(envFile)) {
    writeFileSync(envFile, `ADMIN_PASSWORD=${randomBytes(9).toString('base64url')}\nSESSION_SECRET=${randomBytes(32).toString('hex')}\n`, { mode: 0o600 })
    console.log('Made an admin password. It is in the .env file.')
  }
  process.loadEnvFile(envFile)
}
const password = process.env.ADMIN_PASSWORD
if (!password && !readOnly) throw new Error('ADMIN_PASSWORD is empty. Set it in .env')
const sessionKey = createHash('sha256').update(`${password}|${process.env.SESSION_SECRET || randomUUID()}`).digest()

const fields = {
  writeups: { title: 120, event: 120, category: 40, difficulty: 20, points: 20, link: 'url', author: 80, date: 'date', body: 200000, draft: 'boolean' },
  members: { handle: 60, plays: 120, url: 'url' },
  results: { event: 120, place: 60, date: 'date', url: 'url' },
  site: { headline: 80, intro: 240, contact: 'url', contactLabel: 40 }
}
const needed = { writeups: 'title', members: 'handle', results: 'event', site: 'headline' }

const seed = JSON.parse(readFileSync(new URL('./published.json', import.meta.url), 'utf8'))
if (!readOnly) mkdirSync(dirname(dataFile), { recursive: true })
let db = !readOnly && existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, 'utf8')) : seed

const published = content => JSON.stringify({ ...content, writeups: content.writeups.filter(w => !w.draft) }, null, 2) + '\n'
if (!readOnly) writeFileSync(publishedFile, published(db))

let queue = Promise.resolve()
function commit(change) {
  const job = queue.then(async () => {
    const next = structuredClone(db)
    const result = change(next)
    await writeFile(`${dataFile}.tmp`, JSON.stringify(next, null, 2))
    await rename(`${dataFile}.tmp`, dataFile)
    db = next
    await writeFile(publishedFile, published(next))
    return result
  })
  queue = job.catch(() => {})
  return job
}

class Refusal extends Error {
  constructor(code, message) { super(message); this.code = code }
}

const same = (a, b) => timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest())
const sign = expires => `${expires}.${createHmac('sha256', sessionKey).update(String(expires)).digest('hex')}`

function signedIn(req) {
  const token = /(?:^|;\s*)ga_admin=([^;]+)/.exec(req.headers.cookie || '')?.[1]
  if (!token) return false
  const expires = Number(token.split('.')[0])
  return expires > Date.now() && same(token, sign(expires))
}

function cookie(req, token, seconds) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''
  return `ga_admin=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secure}`
}

const misses = new Map()
function login(req, attempt) {
  if (readOnly) throw new Refusal(503, 'Editing is off on this host because it has no storage.')
  const who = req.socket.remoteAddress
  const recent = (misses.get(who) || []).filter(t => t > Date.now() - 15 * 60 * 1000)
  if (recent.length >= 10) throw new Refusal(429, 'Too many wrong passwords. Try again in 15 minutes.')
  if (!same(attempt, password)) {
    misses.set(who, [...recent, Date.now()])
    throw new Refusal(401, 'Wrong password.')
  }
  misses.delete(who)
  return sign(Date.now() + sessionMs)
}

function clean(kind, input) {
  const out = {}
  for (const [name, rule] of Object.entries(fields[kind])) {
    const value = input[name]
    if (rule === 'boolean') { out[name] = value === true; continue }
    const text = typeof value === 'string' ? value.trim() : ''
    if (rule === 'date' && text && !/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new Refusal(400, 'That date is not valid.')
    if (rule === 'url' && text && !/^(https?:\/\/|mailto:)\S+$/i.test(text)) throw new Refusal(400, 'Links must start with https:// or mailto:')
    if (text.length > (typeof rule === 'number' ? rule : 500)) throw new Refusal(400, `The ${name} is too long.`)
    out[name] = text
  }
  if (!out[needed[kind]]) throw new Refusal(400, `Add a ${needed[kind]} first.`)
  return out
}

function slugFor(title, taken) {
  const base = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'writeup'
  let slug = base
  for (let n = 2; taken.includes(slug); n++) slug = `${base}-${n}`
  return slug
}

const newest = list => [...list].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
function team() {
  const listed = readFileSync(new URL('./team.txt', import.meta.url), 'utf8').split(/\r?\n/).filter(line => line.trim() && !line.trim().startsWith('#')).map(line => {
    const [handle = '', url = '', plays = ''] = line.split('|').map(part => part.trim())
    return { handle: handle.slice(0, 60), url: /^https?:\/\/\S+$/i.test(url) ? url : '', plays: plays.slice(0, 120) }
  }).filter(member => member.handle)
  const names = new Set(listed.map(member => member.handle.toLowerCase()))
  return [...listed, ...db.members.filter(member => !names.has(member.handle.toLowerCase()))]
}

const visible = () => ({
  site: db.site,
  writeups: newest(db.writeups.filter(w => !w.draft)).map(({ body, draft, ...rest }) => rest),
  members: team(),
  results: newest(db.results)
})

async function readBody(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new Refusal(415, 'Send JSON.')
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 1_000_000) throw new Refusal(413, 'That is too big.')
    chunks.push(chunk)
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (value && typeof value === 'object') return value
  } catch {}
  throw new Refusal(400, 'That is not valid JSON.')
}

async function api(req, path) {
  const { method } = req
  if (method === 'GET' && path === '/api/content') return visible()
  if (method === 'GET' && path.startsWith('/api/writeups/')) {
    const entry = db.writeups.find(w => w.slug === path.slice(14))
    if (!entry || (entry.draft && !signedIn(req))) throw new Refusal(404, 'No such writeup.')
    return entry
  }
  if (method === 'POST' && path === '/api/login') {
    const token = login(req, (await readBody(req)).password)
    return { cookie: cookie(req, token, sessionMs / 1000) }
  }
  if (!path.startsWith('/api/admin')) throw new Refusal(404, 'Not found.')
  if (!signedIn(req)) throw new Refusal(401, 'Sign in first.')
  if (method === 'GET' && path === '/api/admin') return { ...db, writeups: newest(db.writeups), results: newest(db.results) }
  if (method === 'POST' && path === '/api/admin/logout') return { cookie: cookie(req, '', 0) }

  const [, kind, id, action] = /^\/api\/admin\/(\w+)(?:\/([\w-]+))?(?:\/(up))?$/.exec(path) || []
  if (!Object.hasOwn(fields, kind || '')) throw new Refusal(404, 'Not found.')

  if (kind === 'site') {
    if (method !== 'PUT') throw new Refusal(405, 'Not allowed.')
    const site = clean('site', await readBody(req))
    return commit(next => (next.site = site))
  }
  if (method === 'POST' && !id) {
    const item = { id: randomUUID(), ...clean(kind, await readBody(req)) }
    return commit(next => {
      if (kind === 'writeups') item.slug = slugFor(item.title, next.writeups.map(w => w.slug))
      next[kind].push(item)
      return item
    })
  }
  const change = method === 'PUT' && id && !action ? clean(kind, await readBody(req)) : null
  return commit(next => {
    const list = next[kind]
    const at = list.findIndex(x => x.id === id)
    if (at < 0) throw new Refusal(404, 'That was already deleted.')
    if (change) return Object.assign(list[at], change)
    if (method === 'DELETE' && !action) return list.splice(at, 1)[0]
    if (method === 'POST' && action === 'up') {
      if (at > 0) list.splice(at - 1, 0, list.splice(at, 1)[0])
      return list
    }
    throw new Refusal(405, 'Not allowed.')
  })
}

const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' }
const pages = { '/': 'index.html', '/admin': 'admin.html' }
// Vercel only packs files that are named in full here.
const html = {
  'index.html': readFileSync(new URL('./public/index.html', import.meta.url)),
  'admin.html': readFileSync(new URL('./public/admin.html', import.meta.url)),
  'writeup.html': readFileSync(new URL('./public/writeup.html', import.meta.url))
}

async function page(path) {
  const name = pages[path] || (/^\/writeups\/[\w-]+$/.test(path) ? 'writeup.html' : /^\/[\w-]+\.(css|js|svg)$/.test(path) ? path.slice(1) : path === '/logo.webp' || path === '/be-a-real-hacker.png' ? path.slice(1) : /^\/flight\/\d\d\.webp$/.test(path) ? path.slice(1) : null)
  if (!name) return null
  const body = (readOnly && html[name]) || await readFile(join(root, 'public', name)).catch(() => null)
  return body && { body, type: types[extname(name)] }
}

const headers = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' https:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cache-Control': 'no-cache'
}

createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  const send = (code, type, body, extra) => {
    res.writeHead(code, { ...headers, 'Content-Type': type, ...extra })
    res.end(req.method === 'HEAD' ? undefined : body)
  }
  const json = (code, value, extra) => send(code, 'application/json', JSON.stringify(value), { 'Cache-Control': 'no-store', ...extra })
  try {
    if (path.startsWith('/api/')) {
      const result = await api(req, path)
      return result.cookie ? json(200, { ok: true }, { 'Set-Cookie': result.cookie }) : json(200, result)
    }
    if (!['GET', 'HEAD'].includes(req.method)) return send(405, 'text/plain', 'Not allowed.')
    const found = await page(path)
    if (found) return send(200, found.type, found.body, found.type === 'image/webp' ? { 'Cache-Control': 'public, max-age=86400' } : {})
    send(404, types['.html'], '<!doctype html><title>Not found</title><link rel="stylesheet" href="/style.css"><main class="container article"><h1>Nothing here.</h1><p><a href="/">Go to the front page</a></p></main>')
  } catch (error) {
    if (error instanceof Refusal) return json(error.code, { error: error.message })
    console.error(error)
    json(500, { error: 'Something broke on the server.' })
  }
}).listen(port, host, () => console.log(`Golden Arrows on http://localhost:${port}`))

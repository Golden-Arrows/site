import { render } from './markdown.js'

const $ = id => document.getElementById(id)
const today = () => new Date().toLocaleDateString('en-CA')

const kindsOf = ['Web', 'Crypto', 'Pwn', 'Reverse', 'Forensics', 'OSINT', 'Network', 'API', 'Cloud', 'Malware', 'Misc']
const starter = `## The challenge

What you were given, and what it asked for.

## What I noticed

The first odd thing you saw.

## Getting in

1. First step
2. Next step

\`\`\`
paste commands or code here
\`\`\`

## The flag

\`flag{...}\`

## What I learned

How it could be fixed.
`

const kinds = {
  writeups: {
    label: 'Writeups', one: 'writeup', name: 'title', detail: w => w.draft ? 'Draft' : w.date,
    fields: [['title', 'Title', 'wide'], ['event', 'CTF'], ['category', 'Category', kindsOf], ['difficulty', 'Difficulty', ['Easy', 'Medium', 'Hard']], ['points', 'Points (optional)'], ['author', 'Author'], ['date', 'Date', 'date'], ['link', 'Challenge link (optional)', 'url'], ['body', 'Writeup', 'body'], ['draft', 'Keep as a draft (hidden from visitors)', 'check']],
    fresh: () => ({ date: today(), draft: true })
  },
  members: {
    label: 'Team', one: 'member', name: 'handle', detail: m => m.plays,
    fields: [['handle', 'Name or handle'], ['role', 'Role (optional)'], ['badge', 'Royal badge (optional)', ['Chief of Staff']], ['plays', 'What they solve', 'skills'], ['url', 'Link (optional, a GitHub profile also gives the picture)', 'url'], ['photo', 'Picture link (optional)', 'url']],
    fresh: () => ({})
  },
  results: {
    label: 'Results', one: 'result', name: 'event', detail: r => r.place,
    fields: [['event', 'CTF'], ['place', 'Place'], ['date', 'Date', 'date'], ['url', 'Link (optional)', 'url']],
    fresh: () => ({ date: today() })
  },
  site: {
    label: 'Front page',
    fields: [['headline', 'Headline', 'wide'], ['intro', 'Intro', 'wide'], ['contactLabel', 'Button text'], ['contact', 'Button link (leave empty to hide it)', 'url']]
  }
}

let data
let kind = 'writeups'
let current = null
let dirty = false

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

async function call(method, path, body) {
  const response = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) })
    .catch(() => { throw new Error('The server is not answering. Nothing was saved.') })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(result.error || 'Something went wrong.'), { status: response.status })
  return result
}

function twoStep(button, question, ready, action) {
  const label = button.textContent
  let timer
  button.addEventListener('click', () => {
    if (!ready() || button.dataset.armed) {
      clearTimeout(timer)
      delete button.dataset.armed
      button.textContent = label
      return action()
    }
    button.dataset.armed = '1'
    button.textContent = question
    timer = setTimeout(() => { delete button.dataset.armed; button.textContent = label }, 4000)
  })
  return button
}

const leaving = (button, action) => twoStep(button, 'Discard unsaved changes?', () => dirty, action)

function open(item) {
  current = item
  dirty = false
  drawSide()
  drawEditor()
}

function choose(next) {
  kind = next
  open(kind === 'site' ? data.site : data[kind][0] || null)
  drawTabs()
}

function drawTabs() {
  $('tabs').replaceChildren(...Object.entries(kinds).map(([key, k]) => {
    const button = el('button', { type: 'button', className: 'plain', textContent: k.label })
    button.setAttribute('aria-current', key === kind)
    return leaving(button, () => choose(key))
  }))
}

function drawSide() {
  const k = kinds[kind]
  $('side').hidden = kind === 'site'
  $('side').parentElement.classList.toggle('single', kind === 'site')
  if (kind === 'site') return
  const add = el('button', { type: 'button', id: 'add', className: 'btn quiet', textContent: `Add a ${k.one}` })
  leaving(add, () => { open(k.fresh()); $('editor').querySelector('input')?.focus() })
  $('add').replaceWith(add)
  $('items').replaceChildren(...data[kind].map(item => {
    const button = el('button', { type: 'button', className: 'plain' }, el('span', { textContent: item[k.name] }), el('small', { textContent: k.detail(item) || '' }))
    button.setAttribute('aria-current', item.id === current?.id)
    button.addEventListener('click', () => {
      if (item.id === current?.id) return
      if (dirty) return say('Save this first, or it will be lost.')
      open(item)
    })
    return el('li', {}, button)
  }))
}

const say = text => { const note = $('note'); if (note) note.textContent = text }

function toolbar(input) {
  const put = (before, after, sample) => {
    const { selectionStart: from, selectionEnd: to, value } = input
    const chosen = value.slice(from, to) || sample
    input.focus()
    input.setRangeText(before + chosen + after, from, to, 'end')
    input.setSelectionRange(from + before.length, from + before.length + chosen.length)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const block = (before, after, sample) => {
    const text = input.value.slice(0, input.selectionStart)
    put((!text || text.endsWith('\n\n') ? '' : text.endsWith('\n') ? '\n' : '\n\n') + before, after, sample)
  }
  const tools = {
    Heading: () => block('## ', '\n\n', 'Heading'),
    Bold: () => put('**', '**', 'bold text'),
    Code: () => put('`', '`', 'code'),
    'Code block': () => block('```\n', '\n```\n\n', 'paste code here'),
    List: () => block('- ', '\n', 'First point'),
    Link: () => put('[', '](https://)', 'link text'),
    Image: () => put('![', '](https://)', 'what the picture shows'),
    'Fill in the outline': () => { if (input.value.trim()) return say('Clear the writeup first, so the outline doesn’t replace your text.'); put('', '', starter) }
  }
  return el('div', { className: 'tools', role: 'group', ariaLabel: 'Formatting' }, ...Object.entries(tools).map(([name, action]) => {
    const button = el('button', { type: 'button', textContent: name })
    button.addEventListener('click', action)
    return button
  }))
}

function field([name, label, type = '']) {
  const id = `f-${name}`
  const value = current[name] ?? ''
  const tag = el('label', { htmlFor: id, textContent: label })
  if (Array.isArray(type)) {
    const match = type.find(option => option.toLowerCase() === String(value).toLowerCase())
    const options = match || !value ? type : [value, ...type]
    const select = el('select', { id, name }, el('option', { value: '', textContent: 'Choose one' }), ...options.map(option => el('option', { value: option, textContent: option })))
    select.value = match || value
    return el('div', { className: 'field' }, tag, select)
  }
  if (type === 'check') return el('div', { className: 'field check' }, el('input', { id, name, type: 'checkbox', checked: Boolean(value) }), tag)
  if (type === 'body') {
    const input = el('textarea', { id, name, value, spellcheck: true })
    const preview = el('article', { className: 'preview', tabIndex: 0 })
    const draw = () => { preview.innerHTML = render(input.value) || '<p>Type on the left. Use ## for headings and ``` around code.</p>' }
    input.addEventListener('input', draw)
    draw()
    return el('div', { className: 'write' }, toolbar(input), el('div', { className: 'field' }, tag, input), el('div', { className: 'field' }, el('strong', { textContent: 'Preview' }), preview))
  }
  const input = el('input', { id, name, type: type.includes('date') ? 'date' : 'text', value })
  if (type.includes('url')) input.placeholder = 'https://'
  if (type.includes('skills')) input.placeholder = 'web, crypto, pwn, reverse, forensics, misc'
  return el('div', { className: `field ${type.includes('wide') ? 'wide' : ''}` }, tag, input)
}

function drawEditor() {
  const k = kinds[kind]
  const form = $('editor')
  if (!current) return form.replaceChildren(el('h1', { textContent: `No ${kind === 'members' ? 'members' : kind} yet` }), el('p', { textContent: `Use “Add a ${k.one}” to make the first one.` }))
  const actions = el('div', { className: 'actions' }, el('button', { type: 'submit', className: 'btn', textContent: 'Save' }))
  if (current.id) {
    if (kind === 'writeups') actions.append(el('a', { href: `/writeups/${current.slug}`, target: '_blank', textContent: 'Open page' }))
    if (kind === 'members') {
      const up = el('button', { type: 'button', className: 'plain', textContent: 'Move up', disabled: data.members[0]?.id === current.id })
      up.addEventListener('click', () => attempt(async () => {
        if (dirty) return say('Save your changes before moving.')
        await call('POST', `/api/admin/members/${current.id}/up`)
        await reload(current.id)
        say('Moved up.')
      }))
      actions.append(up)
    }
    const remove = el('button', { type: 'button', className: 'plain', textContent: 'Delete' })
    actions.append(twoStep(remove, 'Click again to delete', () => true, () => attempt(async () => {
      await call('DELETE', `/api/admin/${kind}/${current.id}`)
      await reload()
      say('Deleted.')
    })))
  }
  actions.append(el('p', { id: 'note', className: 'note', role: 'status' }))
  form.replaceChildren(el('h1', { textContent: kind === 'site' ? 'Front page' : current.id ? current[k.name] : `New ${k.one}` }), ...k.fields.map(field), actions)
}

async function reload(id) {
  data = await call('GET', '/api/admin')
  open(kind === 'site' ? data.site : data[kind].find(x => x.id === id) || data[kind][0] || null)
}

async function attempt(action) {
  try { await action() } catch (error) {
    say(error.status === 401 ? 'You were signed out. Copy your text, then refresh to sign in.' : error.message)
  }
}

$('editor').addEventListener('input', () => { dirty = true; say('') })
$('editor').addEventListener('submit', event => {
  event.preventDefault()
  const save = event.target.querySelector('[type="submit"]')
  const values = Object.fromEntries(kinds[kind].fields.map(([name, , type]) => {
    const input = $(`f-${name}`)
    return [name, type === 'check' ? input.checked : input.value]
  }))
  attempt(async () => {
    save.disabled = true
    try {
      const saved = kind === 'site' ? await call('PUT', '/api/admin/site', values)
        : current.id ? await call('PUT', `/api/admin/${kind}/${current.id}`, values)
        : await call('POST', `/api/admin/${kind}`, values)
      await reload(saved.id)
      say(saved.draft ? 'Saved as a draft.' : 'Saved. Run “npm run live” to put it on the live site.')
    } finally { save.disabled = false }
  })
})

addEventListener('beforeunload', event => { if (dirty) event.preventDefault() })

$('login').addEventListener('submit', async event => {
  event.preventDefault()
  $('login-note').textContent = ''
  try {
    await call('POST', '/api/login', { password: $('password').value })
    $('password').value = ''
    await start()
  } catch (error) { $('login-note').textContent = error.message.replace(' Nothing was saved.', '') }
})

$('logout').addEventListener('click', () => attempt(async () => {
  if (dirty) return say('Save this first, or it will be lost.')
  await call('POST', '/api/admin/logout')
  location.reload()
}))

async function start() {
  try { data = await call('GET', '/api/admin') } catch (error) {
    $('login').hidden = false
    if (error.status !== 401) $('login-note').textContent = error.message
    return $('password').focus()
  }
  $('login').hidden = true
  $('desk').hidden = false
  $('logout').hidden = false
  choose('writeups')
}

start()

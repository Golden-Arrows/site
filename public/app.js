const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

const fill = (id, items, empty, build) => {
  const nodes = items.map(item => {
    const node = el('li')
    node.append(build(item))
    return node
  })
  document.getElementById(id).append(...(nodes.length ? nodes : [el('li', 'empty', empty)]))
}

const nice = date => date ? new Date(`${date}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''

const box = (url, className, ...parts) => {
  const node = el(url ? 'a' : 'div', className)
  if (url) node.href = url
  node.append(...parts)
  return node
}

const trades = [
  ['web', /\bweb/i], ['api', /\bapi/i], ['crypto', /crypt/i], ['network', /\bnet/i], ['reverse', /revers|\brev\b/i],
  ['pwn', /pwn|binary/i], ['osint', /osint/i], ['forensics', /forensic|stego/i], ['cloud', /cloud/i], ['malware', /malware/i], ['misc', /misc/i]
]

const ribbons = text => {
  const rack = el('span', 'rack')
  rack.setAttribute('aria-hidden', 'true')
  const found = trades.filter(([, match]) => match.test(text || ''))
  rack.append(...(found.length ? found : [['misc']]).map(([name]) => el('i', `ribbon ${name}`)))
  return rack
}

const medal = place => {
  const node = el('span', 'medal')
  node.append(el('b', place.length > 5 ? 'long' : '', place))
  return node
}

const writeup = w => box(`/writeups/${w.slug}`, 'tile', ribbons(w.category), el('small', '', list(w.category, w.difficulty && w.difficulty.toLowerCase())), el('strong', '', w.title), el('span', 'from', list(w.event, w.points && `${w.points} points`, w.author && `by ${w.author}`)), el('span', 'when', nice(w.date)))
const person = m => box(m.url, 'person', ribbons(m.plays), el('strong', '', m.handle), el('span', '', m.plays))
const score = r => box(r.url, 'score', medal(r.place || '?'), el('span', '', r.event), el('small', '', nice(r.date)))

const list = (...parts) => parts.filter(Boolean).join(', ')

const group = w => (w.category || 'Misc').trim().toLowerCase()

function filters(writeups) {
  const names = [...new Set(writeups.map(group))].sort()
  const bar = document.getElementById('filters')
  bar.hidden = names.length < 2
  const buttons = ['all', ...names].map(name => {
    const button = el('button', '', name[0].toUpperCase() + name.slice(1))
    button.type = 'button'
    button.setAttribute('aria-pressed', name === 'all')
    button.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', other === button)
      document.getElementById('writeup-list').replaceChildren()
      fill('writeup-list', writeups.filter(w => name === 'all' || group(w) === name), '', writeup)
    })
    return button
  })
  bar.replaceChildren(...buttons)
}

async function show() {
  const response = await fetch('/api/content')
  if (!response.ok) throw new Error('unavailable')
  const { site, writeups, members, results } = await response.json()
  document.getElementById('headline').textContent = site.headline
  document.getElementById('intro').textContent = site.intro
  if (site.contact) {
    const link = document.getElementById('contact-link')
    link.href = site.contact
    link.textContent = site.contactLabel || 'Contact us'
    document.getElementById('contact').hidden = false
  }
  fill('writeup-list', writeups, 'No reports yet. The first one is on its way.', writeup)
  filters(writeups)
  document.getElementById('team').hidden = !members.length
  document.getElementById('results').hidden = !results.length
  fill('member-list', members, '', person)
  fill('result-list', results, '', score)
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView()
}

show().catch(() => {
  document.getElementById('writeup-list').replaceChildren(el('li', 'empty', 'This could not be loaded. Refresh to try again.'))
})

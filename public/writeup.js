import { render } from './markdown.js'

const list = (...parts) => parts.filter(Boolean).join(', ')
const body = document.getElementById('body')

async function show() {
  const response = await fetch(`/api/writeups/${location.pathname.split('/').pop()}`)
  if (!response.ok) throw new Error('missing')
  const entry = await response.json()
  document.title = `${entry.title} | Golden Arrows`
  document.getElementById('title').textContent = entry.title
  const kind = entry.category && entry.category[0].toUpperCase() + entry.category.slice(1)
  const from = [kind && list(kind, entry.difficulty && entry.difficulty.toLowerCase()), entry.event && `from ${entry.event}`].filter(Boolean).join(' ')
  document.getElementById('meta').textContent = [entry.draft && 'Draft', from, entry.points && `${entry.points} points`, entry.author && `by ${entry.author}`, entry.date && new Date(`${entry.date}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })].filter(Boolean).join(', ')
  body.innerHTML = render(entry.body)
  if (entry.link) {
    const link = Object.assign(document.createElement('a'), { href: entry.link, textContent: 'See the challenge' })
    document.getElementById('challenge').append(link)
  }
}

show().catch(() => {
  body.innerHTML = '<p>That writeup could not be loaded. <a href="/#writeups">See all writeups</a></p>'
})

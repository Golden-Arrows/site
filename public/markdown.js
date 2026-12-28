const escape = text => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const safe = url => /^(https?:\/\/|\.{0,2}\/|#|mailto:)/.test(url) ? url : '#'

function inline(text) {
  return text.split(/(`[^`]+`)/).map(part => {
    if (/^`[^`]+`$/.test(part)) return `<code>${escape(part.slice(1, -1))}</code>`
    return escape(part)
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => `<img src="${safe(url)}" alt="${alt}">`)
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => `<a href="${safe(url)}">${label}</a>`)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  }).join('')
}

export function render(source) {
  const blocks = source.replace(/\r/g, '').split(/(^```[^\n]*\n[\s\S]*?^```$)/m)
  return blocks.map(block => {
    const code = block.match(/^```[^\n]*\n([\s\S]*?)^```$/m)
    if (code) return `<pre tabindex="0"><code>${escape(code[1].trimEnd())}</code></pre>`
    return block.trim().split(/\n{2,}/).filter(Boolean).map(chunk => {
      const heading = chunk.match(/^(#{2,3}) (.+)$/)
      if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`
      const lines = chunk.split('\n')
      if (lines.every(l => /^- /.test(l))) return `<ul>${lines.map(l => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`
      if (lines.every(l => /^\d+\. /.test(l))) return `<ol>${lines.map(l => `<li>${inline(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`
      return `<p>${inline(lines.join(' '))}</p>`
    }).join('')
  }).join('')
}

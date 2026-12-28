fetch('/api/content').then(r => r.json()).then(content => {
  for (const link of document.querySelectorAll('[data-needs]')) link.hidden = !content[link.dataset.needs].length
}).catch(() => {})

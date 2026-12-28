const COUNT = 32
const LENGTH = 950
const canvas = document.getElementById('arrow')
const ctx = canvas.getContext('2d')
const opening = document.getElementById('opening')
const closing = document.getElementById('closing')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const frames = []
let away = false
let started = 0
let ticking = false

const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b)

function state(gone) {
  away = gone
  opening.classList.toggle('gone', gone)
  opening.inert = gone
  closing.classList.toggle('here', gone)
}

function wipe() {
  ctx.clearRect(0, 0, canvas.width, canvas.height)
}

function fly(now) {
  const at = (now - started) / LENGTH
  wipe()
  if (!away || at >= 1) { ticking = false; return }
  const image = frames[Math.round(clamp(at) * (COUNT - 1))]
  if (image) {
    const scale = Math.max(canvas.width / 1600, canvas.height / 900)
    ctx.drawImage(image, (canvas.width - 1600 * scale) / 2, (canvas.height - 900 * scale) / 2, 1600 * scale, 900 * scale)
  }
  requestAnimationFrame(fly)
}

function follow() {
  if (calm.matches) return
  if (!away && scrollY > 12) {
    state(true)
    if (scrollY > innerHeight || frames.filter(Boolean).length < COUNT) return
    started = performance.now()
    if (!ticking) { ticking = true; requestAnimationFrame(fly) }
  } else if (away && scrollY < 4) state(false)
}

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 1.5)
  canvas.width = Math.round(canvas.clientWidth * ratio)
  canvas.height = Math.round(canvas.clientHeight * ratio)
}

function badge() {
  const COUNT = 32
  const canvas = document.getElementById('wings')
  const ctx = canvas.getContext('2d')
  const set = []
  let last = -1
  const draw = () => {
    const box = canvas.getBoundingClientRect()
    const along = calm.matches ? 0.5 : clamp((innerHeight - box.top) / (innerHeight + box.height))
    const want = Math.round(along * (COUNT - 1))
    let pick = -1
    for (let gap = 0; gap < COUNT && pick < 0; gap++) pick = set[want - gap] ? want - gap : set[want + gap] ? want + gap : -1
    if (pick < 0 || pick === last) return
    last = pick
    ctx.drawImage(set[pick], 0, 0, canvas.width, canvas.height)
  }
  const fetchAll = async () => {
    for (const stride of calm.matches ? [16] : [16, 4, 1]) {
      await Promise.all(Array.from({ length: COUNT }, (_, i) => i).filter(i => i % stride === 0 && !set[i]).map(async i => {
        const image = new Image()
        image.src = `/wings/${String(i).padStart(2, '0')}.webp`
        await image.decode().then(() => { set[i] = image }).catch(() => {})
      }))
      draw()
    }
  }
  canvas.width = 1400
  canvas.height = 700
  new IntersectionObserver((seen, watch) => {
    if (!seen[0].isIntersecting) return
    watch.disconnect()
    fetchAll()
    addEventListener('scroll', draw, { passive: true })
  }, { rootMargin: '150% 0px' }).observe(canvas)
}

badge()
new ResizeObserver(resize).observe(canvas)
addEventListener('scroll', follow, { passive: true })
calm.addEventListener('change', () => { state(false); follow() })
follow()
if (!calm.matches) {
  for (let i = 0; i < COUNT; i++) {
    const image = new Image()
    image.src = `/flight/${String(i).padStart(2, '0')}.webp`
    image.decode().then(() => createImageBitmap(image)).then(bitmap => { frames[i] = bitmap }).catch(() => {})
  }
}

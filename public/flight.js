const COUNT = 60
const canvas = document.getElementById('arrow')
const ctx = canvas.getContext('2d')
const flight = document.getElementById('flight')
const opening = document.getElementById('opening')
const closing = document.getElementById('closing')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const frames = []
let shown = 0
let wanted = 0
let running = false

const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b)

function load(i) {
  if (frames[i]) return frames[i].ready
  const image = new Image()
  image.src = `/frames/${String(i).padStart(2, '0')}.webp`
  frames[i] = image
  image.ready = image.decode().then(() => { image.ok = true }).catch(() => {})
  return image.ready
}

function nearest(i) {
  for (let gap = 0; gap < COUNT; gap++) {
    if (frames[i - gap]?.ok) return frames[i - gap]
    if (frames[i + gap]?.ok) return frames[i + gap]
  }
}

function paint() {
  const image = nearest(Math.round(shown * (COUNT - 1)))
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  if (image) {
    const tall = h > w
    const scale = tall ? Math.max(w / 1600 * 1.16, h * (0.34 + shown * 0.16) / 900) : Math.max(w / 1600, h / 900) * (0.84 + shown * 0.08 + Math.sin(Math.PI * shown) ** 2 * 0.2)
    const drop = h * (tall ? 0.06 : 0.19) * (1 - shown) - h * (tall ? 0.05 : 0.015) * shown
    ctx.drawImage(image, (w - 1600 * scale) / 2, (h - 900 * scale) / 2 + drop, 1600 * scale, 900 * scale)
  }
  opening.style.opacity = clamp(1 - shown / 0.28)
  opening.style.transform = `translateY(${-shown * 120}px)`
  opening.inert = shown > 0.28
  const arrive = clamp((shown - 0.68) / 0.22)
  closing.style.opacity = arrive
  closing.style.transform = `translateY(${(1 - arrive) * 28}px)`
}

function step() {
  const gap = wanted - shown
  shown = Math.abs(gap) < 0.0008 || calm.matches ? wanted : shown + gap * 0.16
  paint()
  running = shown !== wanted
  if (running) requestAnimationFrame(step)
}

function follow() {
  const box = flight.getBoundingClientRect()
  wanted = calm.matches ? 0 : clamp(-box.top / Math.max(box.height - innerHeight, 1))
  if (!running) { running = true; requestAnimationFrame(step) }
}

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2)
  canvas.width = Math.round(canvas.clientWidth * ratio)
  canvas.height = Math.round(canvas.clientHeight * ratio)
  paint()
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
calm.addEventListener('change', follow)
await load(0)
paint()
follow()
if (!calm.matches) {
  for (const stride of [8, 4, 2, 1]) {
    const batch = []
    for (let i = 0; i < COUNT; i += stride) batch.push(load(i))
    batch.push(load(COUNT - 1))
    await Promise.all(batch)
    paint()
  }
}

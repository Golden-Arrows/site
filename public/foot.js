const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const footArt = document.getElementById("footart");
if (footArt) {
  const ctx = footArt.getContext("2d");
  const noise = "..::-=+*#/\\|{}[]<>?!^~";
  const cell = 14;
  let cols = 0, rows = 0, seeds = [];
  const size = () => {
    const r = footArt.getBoundingClientRect();
    const dpr = devicePixelRatio || 1;
    footArt.width = r.width * dpr;
    footArt.height = r.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(r.width / (cell * 0.62));
    rows = Math.ceil(r.height / cell);
    seeds = Array.from({ length: cols * rows }, () => Math.random());
  };
  const draw = t => {
    const w = cols * cell * 0.62;
    ctx.clearRect(0, 0, footArt.width, footArt.height);
    ctx.font = cell + "px VT323, monospace";
    ctx.textBaseline = "top";
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const px = x * cell * 0.62, py = y * cell, sd = seeds[y * cols + x];
        let d = 99;
        for (let k = 0; k < 3; k++) {
          const ph = k * 2.1 + t * 0.00025 * (k % 2 ? -1 : 1);
          const amp = rows * cell * (0.2 + k * 0.06);
          const cy = cell * (4 + k * 7) + amp * (1 - Math.cos((px / w) * Math.PI * (2.4 + k * 0.7) + ph)) * 0.5;
          d = Math.min(d, Math.abs(py - cy) / cell);
        }
        let ch, col;
        if (d < 1.4) { ch = sd < 0.5 ? "\u2593" : "\u2592"; col = sd < 0.2 ? "#ff4d66" : "#b3263c"; }
        else if (d < 2.6) { ch = "o*+=-"[Math.floor(sd * 5)]; col = sd < 0.15 ? "#ec3750" : "#5a5a5a"; }
        else if (d < 3.6 && sd < 0.6) { ch = ".:-=+"[Math.floor(sd * 8) % 5]; col = "#333"; }
        else if (sd < 0.16) { ch = noise[Math.floor(sd * 1000) % noise.length]; col = "#262626"; }
        else continue;
        ctx.fillStyle = col;
        ctx.fillText(ch, px, py);
      }
    }
  };
  size();
  draw(0);
  addEventListener("resize", () => { size(); draw(performance.now()); });
  if (!reduced) {
    let last = 0, visible = false;
    new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(footArt);
    (function loop(t) {
      if (visible && t - last > 80) { last = t; draw(t); }
      requestAnimationFrame(loop);
    })(0);
  }
}

document.fonts.load("14px VT323").then(() => dispatchEvent(new Event("resize"))).catch(() => {});

// The city map, drawn on one canvas from packed data. No map tiles, so it also works offline and inside Streamlit.
import { nearest, summarise } from './core.js';
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const undelta = (a) => { const o = new Float32Array(a.length); let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o[i] = x; o[i + 1] = y; } return o; };
const pathOf = (list, close) => { const p = new Path2D(); for (const r of list) { const q = r instanceof Float32Array ? r : undelta(r); p.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) p.lineTo(q[i], q[i + 1]); if (close) p.closePath(); } return p; };

export class CityMap {
  constructor(canvas, tip, onToggle) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.tip = tip; this.onToggle = onToggle; this.open = new Set(); this.k = 1; this.tx = 0; this.ty = 0; this.t = 1; this.still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    let down = null, moved = 0; const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', (e) => { down = pos(e); moved = 0; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { const p = pos(e); if (down && e.pointerType === 'mouse' && e.buttons) { this.tx += p[0] - down[0]; this.ty += p[1] - down[1]; moved += Math.hypot(p[0] - down[0], p[1] - down[1]); down = p; canvas.classList.add('drag'); this.clamp(); this.draw(); } else this.hover(p); });
    const up = (e) => { const p = pos(e); canvas.classList.remove('drag'); if (down && moved < 5) { const s = this.siteAt(p, e.pointerType === 'mouse' ? 12 : 22); if (s >= 0) onToggle(s); } down = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { down = null; }); canvas.addEventListener('pointerleave', () => { tip.hidden = true; });
    canvas.addEventListener('wheel', (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .003), pos(e)); }, { passive: false });
    canvas.addEventListener('keydown', (e) => { const d = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (d) { this.tx += d[0]; this.ty += d[1]; } else if (e.key === '+' || e.key === '=') this.zoom(1.4); else if (e.key === '-') this.zoom(1 / 1.4); else if (e.key === '0') this.fit(); else return; e.preventDefault(); this.clamp(); this.draw(); });
    new ResizeObserver(() => { this.size(); this.fit(); }).observe(canvas); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => this.draw());
  }
  setCity(c) {
    this.c = c; this.open = new Set(); this.best = new Uint8Array(c.n).fill(255);
    this.p = { outline: pathOf(c.outline, true), parks: pathOf(c.parks, true), lakes: pathOf(c.lakes, true), roads: pathOf(c.roads), water: pathOf(c.water), wards: pathOf(c.wardLines, true) }; this.size(); this.fit();
  }
  size() { const r = this.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); this.W = r.width; this.H = r.height; this.cv.width = Math.round(r.width * d); this.cv.height = Math.round(r.height * d); this.d = d; }
  fit() { if (!this.c || !this.W) return; this.k0 = Math.min(this.W / this.c.w, this.H / this.c.h) * .97; this.k = this.k0; this.tx = (this.W - this.c.w * this.k) / 2; this.ty = (this.H - this.c.h * this.k) / 2; this.draw(); }
  zoom(f, p = [this.W / 2, this.H / 2]) { const k = Math.min(this.k0 * 14, Math.max(this.k0, this.k * f)); this.tx = p[0] - (p[0] - this.tx) * k / this.k; this.ty = p[1] - (p[1] - this.ty) * k / this.k; this.k = k; this.clamp(); this.draw(); }
  clamp() { const m = 80; this.tx = Math.min(this.W - m, Math.max(m - this.c.w * this.k, this.tx)); this.ty = Math.min(this.H - m, Math.max(m - this.c.h * this.k, this.ty)); }
  update(open, metres, animate = true) {
    this.open = new Set(open); this.lim = metres / 5; this.best = nearest(this.c, this.open); cancelAnimationFrame(this.raf);
    if (!animate || this.still) { this.t = 1; this.draw(); } else { const t0 = performance.now(); const step = (now) => { this.t = Math.min(1, (now - t0) / 750); this.draw(); if (this.t < 1) this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step); }
    return summarise(this.c, this.best, metres);
  }
  siteAt([mx, my], rad) { let b = -1, bd = rad; for (let i = 0; i < this.c.sites.n; i++) { const d = Math.hypot(this.c.sites.x[i] * this.k + this.tx - mx, this.c.sites.y[i] * this.k + this.ty - my); if (d < bd) { bd = d; b = i; } } return b; }
  hover(p) {
    if (!this.c) return; const s = this.siteAt(p, 12); this.cv.style.cursor = s >= 0 ? 'pointer' : ''; if (s < 0) { this.tip.hidden = true; return; }
    const kind = this.c.kinds[this.c.sites.kind[s]], nm = this.c.sites.name[s]; this.tip.textContent = `${nm || kind[0].toUpperCase() + kind.slice(1)}${nm ? ', ' + kind : ''}. ${this.open.has(s) ? 'Open' : 'Select to open'}`; this.tip.hidden = false; this.tip.style.left = Math.min(p[0] + 14, this.W - 200) + 'px'; this.tip.style.top = Math.max(6, p[1] - 44) + 'px';
  }
  draw() {
    const { g, c, k, d } = this; if (!c) return; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.W, this.H); g.setTransform(d * k, 0, 0, d * k, d * this.tx, d * this.ty); const px = 1 / k, z = k / this.k0;
    g.fillStyle = css('--page'); g.fill(this.p.outline); g.save(); g.clip(this.p.outline); g.fillStyle = css('--park'); g.fill(this.p.parks, 'nonzero'); g.fillStyle = css('--cool'); g.fill(this.p.lakes); g.strokeStyle = css('--line'); g.lineWidth = px * Math.min(3, .8 + z * .35); g.globalAlpha = .75; g.stroke(this.p.roads); g.globalAlpha = 1; g.restore();
    g.setTransform(d, 0, 0, d, 0, 0); const r = Math.min(4.6, 1.15 + z * .42), hot = css('--hotdot'), cool = css('--shade'), lim = this.lim * this.t; const X = (i) => c.px[i] * k + this.tx, Y = (i) => c.py[i] * k + this.ty;
    const pass = (test, col, rr) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < c.n; i++) { if (!test(i) || c.p65[i] < .3) continue; const x = X(i), y = Y(i); if (x < -5 || y < -5 || x > this.W + 5 || y > this.H + 5) continue; const q = rr * (.62 + Math.min(1, c.p65[i] / 28) * .75); g.moveTo(x + q, y); g.arc(x, y, q, 0, 6.2832); } g.fill(); };
    g.globalAlpha = .82; pass((i) => this.best[i] > lim, hot, r); g.globalAlpha = .3; pass((i) => this.best[i] <= lim, cool, r * 3.1); g.globalAlpha = 1; pass((i) => this.best[i] <= lim, cool, r * 1.12);
    g.setTransform(d * k, 0, 0, d * k, d * this.tx, d * this.ty); g.strokeStyle = css('--quiet'); g.globalAlpha = .5; g.lineWidth = px * .7; g.stroke(this.p.wards); g.globalAlpha = 1; g.strokeStyle = css('--ink'); g.lineWidth = px * 1.6; g.stroke(this.p.outline); g.setTransform(d, 0, 0, d, 0, 0);
    const sm = Math.max(.62, Math.min(1, this.W / 720)), a = Math.min(9, 2.2 + z * .8) * sm, b = Math.min(15, 5.2 + z * 1.1) * sm, ink = css('--ink'), page = css('--page'); g.lineWidth = 1; g.strokeStyle = css('--quiet'); g.fillStyle = page; g.globalAlpha = .85;
    for (let i = 0; i < c.sites.n; i++) if (!this.open.has(i)) { const x = c.sites.x[i] * k + this.tx, y = c.sites.y[i] * k + this.ty; g.fillRect(x - a / 2, y - a / 2, a, a); g.strokeRect(x - a / 2, y - a / 2, a, a); } g.globalAlpha = 1;
    for (const i of this.open) { const x = c.sites.x[i] * k + this.tx, y = c.sites.y[i] * k + this.ty; g.fillStyle = page; g.fillRect(x - b / 2 - 1.5, y - b / 2 - 1.5, b + 3, b + 3); g.fillStyle = ink; g.fillRect(x - b / 2, y - b / 2, b, b); }
    const km = this.k * 100, len = km > 160 ? .5 : km > 70 ? 1 : km > 32 ? 2 : 5; const bx = this.W - 18 - km * len, by = this.H - 18; g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + km * len, by); g.stroke(); g.fillStyle = ink; g.font = '700 14px "Atkinson Hyperlegible Next",Verdana,sans-serif'; g.textAlign = 'center'; g.fillText(len < 1 ? '500 m' : `${len} km`, bx + km * len / 2, by - 8);
  }
}

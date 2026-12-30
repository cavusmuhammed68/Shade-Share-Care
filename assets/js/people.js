// Older residents walking real street routes to the nearest open place, and home again when it closes.
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const mx = (lo) => lo / 360 + .5, my = (la) => .5 - Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / (2 * Math.PI), WALK = 1.5;
export class People {
  constructor(canvas, map) { this.cv = canvas; this.map = map; this.on = false; map.on(() => { if (this.on) this.draw(this.h); }); }
  setRoutes(list) {
    const places = new Map(); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.w = list.map((r) => { let lo = 0, la = 0; const p = []; for (let i = 1; i < r.length; i += 2) { lo += r[i]; la += r[i + 1]; p.push([mx(lo / 1e5), my(la / 1e5)]); } const l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const T = l[l.length - 1] || 1, e = p[p.length - 1], k = e.map((v) => v.toFixed(6)).join(); if (!places.has(k)) places.set(k, { x: e[0], y: e[1], n: 0 }); return { p, l: l.map((v) => v / T), at: places.get(k), out: 9.1 + rnd() ** .8 * 4.6, back: 17 + rnd() * 1.1 - .15 }; }); this.places = [...places.values()];
  }
  /** Share of walkers who are inside a place at hour h, 0 to 1. */
  draw(h) {
    this.h = h; const v = this.map.view(), cv = this.cv; if (!v || !this.w) return 0; const q = Math.min(2, devicePixelRatio || 1), W = Math.round(v.w * q), H = Math.round(v.h * q); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const c = cv.getContext('2d'); c.setTransform(q, 0, 0, q, 0, 0); c.clearRect(0, 0, v.w, v.h);
    const X = (x) => (x - v.x) * v.s + v.w / 2, Y = (y) => (y - v.y) * v.s + v.h / 2, sm = Math.min(1, Math.sqrt(v.w * v.h) / 640), z = Math.max(1, Math.min(3, v.s / 2.6e5 / 1.6)) * sm; const hr = 1.25 * Math.min(1.7, z); let inside = 0; for (const p of this.places) p.n = 0; const blue = css('--shade'), page = css('--page'), trail = new Path2D(), dots = new Path2D(), home = new Path2D();
    for (const w of this.w) {
      const u = h < w.out ? 0 : h < w.out + WALK ? (h - w.out) / WALK : h < w.back ? 1 : h < w.back + WALK ? 1 - (h - w.back) / WALK : 0; if (u >= 1) { inside++; w.at.n++; continue; }
      if (u <= 0) { if (h > w.out) { const x = X(w.p[0][0]), y = Y(w.p[0][1]); home.moveTo(x + hr, y); home.arc(x, y, hr, 0, 6.2832); } continue; }
      let i = 1; while (i < w.l.length - 1 && w.l[i] < u) i++; const f = (u - w.l[i - 1]) / (w.l[i] - w.l[i - 1] || 1), a = w.p[i - 1], b = w.p[i], x = X(a[0] + (b[0] - a[0]) * f), y = Y(a[1] + (b[1] - a[1]) * f); if (x < -20 || y < -20 || x > v.w + 20 || y > v.h + 20) continue;
      trail.moveTo(X(w.p[0][0]), Y(w.p[0][1])); for (let j = 1; j < i; j++) trail.lineTo(X(w.p[j][0]), Y(w.p[j][1])); trail.lineTo(x, y); dots.moveTo(x + 2.7 * z, y); dots.arc(x, y, 2.7 * z, 0, 6.2832);
    }
    c.fillStyle = css('--hot'); c.fill(home); c.strokeStyle = blue; c.globalAlpha = .5; c.lineWidth = 1.4 * z; c.lineJoin = 'round'; c.stroke(trail); c.globalAlpha = 1; c.lineWidth = 1.2; c.strokeStyle = page; c.fillStyle = blue; c.stroke(dots); c.fill(dots);
    const open = h >= 9 && h < 17; for (const p of this.places) { const x = X(p.x), y = Y(p.y), r = 3.2 * sm + Math.sqrt(p.n) * 1.05 * z; if (p.n) { c.globalAlpha = .26; c.beginPath(); c.arc(x, y, r + 5 * sm, 0, 6.2832); c.fillStyle = blue; c.fill(); c.globalAlpha = 1; } c.beginPath(); c.arc(x, y, p.n ? r : 3.6 * sm, 0, 6.2832); c.fillStyle = open || p.n ? blue : page; c.fill(); c.lineWidth = 1.6 * sm; c.strokeStyle = open || p.n ? page : css('--quiet'); c.stroke(); }
    return inside / this.w.length;
  }
  clear() { this.on = false; const c = this.cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); }
}

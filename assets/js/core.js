// Calculations shared by every tool on the page. No drawing here.
export const PACE = { old: 3280 / 60, plan: 4800 / 60 };              // metres per minute
const unb64 = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };

export function unpackCity(d) {
  const p = d.points, q = d.pairs, off = new Uint32Array(d.sites.n + 1);
  q.count.forEach((c, i) => { off[i + 1] = off[i] + c; });
  const c = { ...d, n: p.n, px: unb64(p.x, Uint16Array), py: unb64(p.y, Uint16Array), p65: unb64(p.p65, Float32Array), alone: unb64(p.alone, Float32Array), heat: unb64(p.heat, Float32Array), ward: unb64(p.ward, Uint8Array), off, idx: unb64(q.idx, Uint16Array), dist: unb64(q.dist, Uint8Array) };
  const sum = (a) => a.reduce((s, v) => s + v, 0);
  c.total = { p65: sum(c.p65), alone: sum(c.alone), heat: sum(c.heat) };
  c.wardTotal = new Float64Array(d.wards.length); for (let i = 0; i < c.n; i++) c.wardTotal[c.ward[i]] += c.p65[i];
  return c;
}
/** Shortest walk, in steps of five metres, from every point to an open place (255 = none within 1.2 km). */
export function nearest(c, open) {
  const best = new Uint8Array(c.n).fill(255);
  for (const s of open) for (let k = c.off[s]; k < c.off[s + 1]; k++) if (c.dist[k] < best[c.idx[k]]) best[c.idx[k]] = c.dist[k];
  return best;
}
export function summarise(c, best, metres) {
  const lim = metres / 5; let p = 0, a = 0, h = 0; const w = new Float64Array(c.wards.length);
  for (let i = 0; i < c.n; i++) if (best[i] <= lim) { p += c.p65[i]; a += c.alone[i]; h += c.heat[i]; w[c.ward[i]] += c.p65[i]; }
  let least = 0, below = 0; const share = w.map((v, i) => v / c.wardTotal[i]);
  share.forEach((v, i) => { if (v < share[least]) least = i; if (v < 0.05) below++; });
  return { people: p, share: p / c.total.p65, alone: a / c.total.alone, heat: h / c.total.heat, wardShare: share, least, below };
}
/** Pick places one at a time. floor > 0 first lifts every ward to that share, then adds the most people. */
export function choose(c, count, metres, floor = 0, pool = null) {
  const lim = metres / 5, seen = new Uint8Array(c.n), got = new Float64Array(c.wards.length), out = [], S = pool || [...Array(c.sites.n).keys()], used = new Set();
  while (out.length < count && out.length < S.length) {
    let bs = -1, bg = 1e-6; const short = floor > 0 && got.some((v, i) => v < floor * c.wardTotal[i] - 1e-6);
    for (const s of S) {
      if (used.has(s)) continue; let g = 0;
      if (short) { const add = new Map(); for (let k = c.off[s]; k < c.off[s + 1]; k++) { const i = c.idx[k]; if (c.dist[k] <= lim && !seen[i]) add.set(c.ward[i], (add.get(c.ward[i]) || 0) + c.p65[i]); } for (const [w, v] of add) g += Math.min(v, Math.max(0, floor * c.wardTotal[w] - got[w])) / c.wardTotal[w] + v * 1e-7; }
      else for (let k = c.off[s]; k < c.off[s + 1]; k++) if (c.dist[k] <= lim && !seen[c.idx[k]]) g += c.p65[c.idx[k]];
      if (g > bg) { bg = g; bs = s; }
    }
    if (bs < 0) break; used.add(bs); out.push(bs);
    for (let k = c.off[bs]; k < c.off[bs + 1]; k++) { const i = c.idx[k]; if (c.dist[k] <= lim && !seen[i]) { seen[i] = 1; got[c.ward[i]] += c.p65[i]; } }
  }
  return out;
}
// Trial power: areas per group, people per area, similarity of neighbours, baseline correlation 0.5.
const phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
const tcrit = (df) => { const z = 1.959964, z3 = z ** 3, z5 = z ** 5, z7 = z ** 7; return z + (z3 + z) / (4 * df) + (5 * z5 + 16 * z3 + 3 * z) / (96 * df ** 2) + (3 * z7 + 19 * z5 + 17 * z3 - 15 * z) / (384 * df ** 3); };
const seOf = (k, m, icc, r = 0.5) => Math.sqrt(2 * (icc + (1 - icc) / m) * (1 - r * r) / k * (1 + 2 / (2 * k - 1)));
export const trialPower = (d, k, m, icc) => phi(d / seOf(k, m, icc) - tcrit(2 * k - 4));
export const detectable = (k, m, icc) => (tcrit(2 * k - 4) + 0.841621) * seOf(k, m, icc);
/** Regular users a shared place needs before it costs less per protected person than cooling homes. */
export const breakEven = (placeCost, homeCost, protection) => placeCost / (homeCost * protection);

// Small SVG charts, redrawn at the real width so text never shrinks. Labels come from the current language.
import { t, num, gbp, deg, onLang } from './i18n.js';
const NS = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" font-size="14.5" direction="ltr">${body}</svg>`;
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" fill="${o.c || 'var(--ink)'}" font-size="${o.z || 14.5}" font-weight="${o.b ? 700 : 400}" text-anchor="${o.a || 'start'}"${o.halo ? ` paint-order="stroke" stroke="${o.halo}" stroke-width="5" stroke-linejoin="round"` : ''}>${s}</text>`;
const path = (P) => P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
const line = (P, c, w = 2.5, x = '') => `<path d="${path(P)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" ${x}/>`;
const band = (A, B, c, o = .2) => `<path d="${path(A)}${B.slice().reverse().map((p) => 'L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('')}Z" fill="${c}" opacity="${o}"/>`;
const sc = (a, b, c, d) => (v) => c + (v - a) / (b - a) * (d - c);
export function mount(el, title, draw) {
  el.innerHTML = '<figcaption></figcaption><div></div>'; const [cap, box] = el.children; let w = 0; const go = () => { cap.innerHTML = title(); if (w) box.innerHTML = draw(w); };
  new ResizeObserver(() => requestAnimationFrame(() => { const n = Math.round(box.clientWidth); if (n && n !== w) { w = n; go(); } })).observe(box); onLang(go); return go;
}
export function day(el, F, get) {
  return mount(el, () => `${t('day.chart')}<span>24–26.06.2026</span>`, (w) => {
    const h = 370, i0 = F.time.findIndex((q) => q.startsWith('2026-06-24 00')), n = 72, m = get(), S = F[m], x = sc(0, n, 34, w - 4), y = sc(15, 43, h - 40, 26), P = (a) => a.slice(i0, i0 + n + 1).map((v, i) => [x(i), y(v)]), col = m === 'shade' ? 'var(--shade)' : 'var(--hot)', txt = m === 'shade' ? 'var(--shade)' : 'var(--hottext)'; let o = '';
    for (let q = 0; q < 3; q++) o += `<rect x="${x(q * 24 + 9)}" y="26" width="${x(8) - x(0)}" height="${h - 66}" fill="var(--shade-soft)"/>` + (w > 560 ? T(x(q * 24 + 13), h - 48, t('day.libs'), { a: 'middle', z: 12.5, c: 'var(--quiet)' }) : '') + T(x(q * 24 + 12), h - 14, `${24 + q}.06`, { a: 'middle' });
    [20, 26, 32, 38].forEach((v) => { o += `<path d="M34 ${y(v)}H${w - 4}" stroke="${v === 26 ? 'var(--ink)' : 'var(--line)'}" stroke-width="${v === 26 ? 1.5 : 1}" ${v === 26 ? 'stroke-dasharray="6 5"' : ''}/>` + T(26, y(v) + 5, num(v), { a: 'end', b: v === 26 }); });
    o += band(P(S.lo), P(S.hi), col) + line(P(F.outdoor), 'var(--quiet)', 1.8, 'opacity=".8"') + line(P(S.mid), col, 3.2); const A = S.mid.slice(i0, i0 + n), pk = A.indexOf(Math.max(...A));
    return NS(w, h, o + `<circle cx="${x(pk)}" cy="${y(A[pk])}" r="5" fill="${col}"/>` + T(Math.min(x(pk), w - 74), y(A[pk]) - 12, t('day.peak', { t: deg(A[pk]), h: `${pk % 24}:00` }), { b: 1, a: 'middle', c: txt, halo: 'var(--page)' }) + T(x(1), y(25), t('day.out'), { c: 'var(--quiet)', b: 1, halo: 'var(--page)' }), t('day.chart'));
  });
}
export const climate = (el, H) => mount(el, () => `${t('china.chart')}<span>${t('china.charts')}</span>`, (w) => {
  const h = 320, x = sc(1991, 2026, 48, w - 92), y = (v) => sc(0, Math.log10(3001), h - 34, 12)(Math.log10(v + 1)); let o = [0, 10, 100, 1000].map((v) => `<path d="M48 ${y(v)}H${w - 92}" stroke="var(--line)"/>` + T(40, y(v) + 5, num(v), { a: 'end' })).join('');
  [['Nantong', 'var(--alert)', 'var(--alert)'], ['Birmingham', 'var(--hot)', 'var(--hottext)'], ['Newcastle upon Tyne', 'var(--shade)', 'var(--shade)']].forEach(([c, k, q]) => { const P = H[c].map(([a, b]) => [x(a), y(b)]), l = P[P.length - 1]; o += line(P, k, 2.4, 'class="drawn" pathLength="1"') + `<circle cx="${l[0]}" cy="${l[1]}" r="4.2" fill="${k}"/>` + T(w - 83, l[1], num(H[c][H[c].length - 1][1]), { b: 1, c: q, z: 17 }) + T(w - 83, l[1] + 15, t('city.' + c.split(' ')[0].toLowerCase()).split(' ')[0], { c: q, z: 13.5 }); });
  return NS(w, h, o + [1991, 2000, 2010, 2020].map((v) => T(x(v), h - 8, v, { a: v === 1991 ? 'start' : 'middle' })).join('') + T(x(2026), h - 8, '2026', { a: 'middle' }), t('china.chart'));
});
export const cost = (el, get) => mount(el, () => t('cost.chart'), (w) => {
  const { users, place, home, prot } = get(), a = home, b = place / (users * prot), x = sc(0, Math.max(a, b, 1) * 1.02, 0, w), row = (y, v, c, s) => { const inn = x(v) + 96 > w; return T(0, y, s) + `<rect x="0" y="${y + 9}" width="${Math.max(2, x(v))}" height="36" fill="${c}"/>` + T(inn ? x(v) - 12 : x(v) + 10, y + 34, gbp(v), { b: 1, z: 18, a: inn ? 'end' : 'start', c: inn ? 'var(--on)' : 'var(--ink)' }); };
  return NS(w, 150, row(18, a, 'var(--hotbar)', t('cost.a')) + row(92, b, 'var(--shade)', t('cost.b')), t('cost.chart'));
});

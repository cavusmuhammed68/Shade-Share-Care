/* Built by build.py from assets/js. Edit the files there, not this one. */
(function () {
'use strict';
if (window.CWR_CAN === false) return;
const __core = (() => {
// Calculations shared by every tool on the page. No drawing here.
const PACE = { old: 3280 / 60, plan: 4800 / 60 };              // metres per minute
const unb64 = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };

function unpackCity(d) {
  const p = d.points, q = d.pairs, off = new Uint32Array(d.sites.n + 1);
  q.count.forEach((c, i) => { off[i + 1] = off[i] + c; });
  const c = { ...d, n: p.n, px: unb64(p.x, Uint16Array), py: unb64(p.y, Uint16Array), p65: unb64(p.p65, Float32Array), alone: unb64(p.alone, Float32Array), heat: unb64(p.heat, Float32Array), ward: unb64(p.ward, Uint8Array), off, idx: unb64(q.idx, Uint16Array), dist: unb64(q.dist, Uint8Array) };
  const sum = (a) => a.reduce((s, v) => s + v, 0);
  c.total = { p65: sum(c.p65), alone: sum(c.alone), heat: sum(c.heat) };
  c.wardTotal = new Float64Array(d.wards.length); for (let i = 0; i < c.n; i++) c.wardTotal[c.ward[i]] += c.p65[i];
  return c;
}
/** Shortest walk, in steps of five metres, from every point to an open place (255 = none within 1.2 km). */
function nearest(c, open) {
  const best = new Uint8Array(c.n).fill(255);
  for (const s of open) for (let k = c.off[s]; k < c.off[s + 1]; k++) if (c.dist[k] < best[c.idx[k]]) best[c.idx[k]] = c.dist[k];
  return best;
}
function summarise(c, best, metres) {
  const lim = metres / 5; let p = 0, a = 0, h = 0; const w = new Float64Array(c.wards.length);
  for (let i = 0; i < c.n; i++) if (best[i] <= lim) { p += c.p65[i]; a += c.alone[i]; h += c.heat[i]; w[c.ward[i]] += c.p65[i]; }
  let least = 0, below = 0; const share = w.map((v, i) => v / c.wardTotal[i]);
  share.forEach((v, i) => { if (v < share[least]) least = i; if (v < 0.05) below++; });
  return { people: p, share: p / c.total.p65, alone: a / c.total.alone, heat: h / c.total.heat, wardShare: share, least, below };
}
/** Pick places one at a time. floor > 0 first lifts every ward to that share, then adds the most people. */
function choose(c, count, metres, floor = 0, pool = null) {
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
const trialPower = (d, k, m, icc) => phi(d / seOf(k, m, icc) - tcrit(2 * k - 4));
const detectable = (k, m, icc) => (tcrit(2 * k - 4) + 0.841621) * seOf(k, m, icc);
/** Regular users a shared place needs before it costs less per protected person than cooling homes. */
const breakEven = (placeCost, homeCost, protection) => placeCost / (homeCost * protection);

return { PACE, unpackCity, nearest, summarise, choose, trialPower, detectable, breakEven };
})();
const __i18n = (() => {
// Five languages. Text lives in assets/i18n/*.json; numbers follow each language's own rules.
const LANGS = [['en', 'EN', 'English'], ['tr', 'TR', 'Türkçe'], ['zh', '中文', '简体中文'], ['ar', 'العربية', 'العربية'], ['es', 'ES', 'Español']];
const LOCALE = { en: 'en-GB', tr: 'tr-TR', zh: 'zh-CN', ar: 'ar-EG-u-nu-latn', es: 'es-ES' };
const packs = {}, subs = []; let L = 'en';
const dig = (o, k) => k.split('.').reduce((q, p) => (q == null ? q : q[p]), o);
const lang = () => L;
const t = (k, v) => { let s = dig(packs[L], k) ?? dig(packs.en, k) ?? k; if (v) for (const [a, b] of Object.entries(v)) s = s.split('{' + a + '}').join(b); return s; };
const num = (v, d = 0) => new Intl.NumberFormat(LOCALE[L], { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const pct = (v) => new Intl.NumberFormat(LOCALE[L], { style: 'percent', maximumFractionDigits: 0 }).format(v);
const gbp = (v) => (L === 'ar' ? num(v) + ' £' : new Intl.NumberFormat(LOCALE[L], { style: 'currency', currency: 'GBP', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(v));
const deg = (v, d = 0) => num(v, d) + { en: '°C', tr: '°C', zh: '°C', ar: '°م', es: ' °C' }[L];
const month = (y, m) => new Intl.DateTimeFormat(LOCALE[L], { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(y, m, 15));
const clock = (tz) => new Intl.DateTimeFormat(LOCALE[L], { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz }).format(new Date());
const onLang = (f) => { subs.push(f); };
function apply(root = document) {
  root.querySelectorAll('[data-t]').forEach((e) => { e.textContent = 'short' in e.dataset ? t(e.dataset.t).split(' ')[0] : t(e.dataset.t); });
  root.querySelectorAll('[data-aria]').forEach((e) => { e.setAttribute('aria-label', t(e.dataset.aria)); });
}
function firstLang() {
  const q = (window.CWR_START && window.CWR_START.lang) || new URLSearchParams(location.search).get('lang'), all = LANGS.map((l) => l[0]); if (all.includes(q)) return q;
  for (const n of navigator.languages || [navigator.language || 'en']) { const c = n.slice(0, 2).toLowerCase(); if (all.includes(c)) return c; } return 'en';
}
let want = '';
async function setLang(l, load) {
  want = l;                                                            // if two languages are chosen quickly, the last one wins
  packs.en = packs.en || await load('i18n/en'); packs[l] = packs[l] || await load('i18n/' + l); if (want !== l) return; L = l; const h = document.documentElement; h.lang = l === 'zh' ? 'zh-Hans' : l; h.dir = l === 'ar' ? 'rtl' : 'ltr'; h.dataset.lang = l;
  document.title = 'Cool Within Reach: ' + t('hero.h'); apply(); subs.forEach((f) => f());
  try { const u = new URL(location.href); u.searchParams.set('lang', l); history.replaceState(null, '', u); } catch { /* some hosts block this; the page still works */ }
}

return { LANGS, lang, t, num, pct, gbp, deg, month, clock, onLang, apply, firstLang, setLang };
})();
const __livemap = (() => {
// Our own map is drawn at once, on a plain canvas that every browser supports. The live street map
// (OpenFreeMap through MapLibre) loads in the background and takes over when it is ready. Browsers
// that cannot use the graphics card get live OpenStreetMap images behind our own drawing instead.
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const merc = (lo, la) => [lo / 360 + .5, .5 - Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / (2 * Math.PI)];
const undelta = (a) => { const o = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([x, y]); } return o; };
const LIVE = 'https://tiles.openfreemap.org/styles/positron', NT = [[120.72, 31.88], [121.02, 32.08]];

function geo(c) {                                               // packed city grid to longitude and latitude, once per city
  if (c.geo) return c.geo; const [A, B] = c.lonlat, f = (k, x, y) => k[0] * x + k[1] * y + k[2] + k[3] * x * x + k[4] * x * y + k[5] * y * y, ll = ([x, y]) => [+f(A, x, y).toFixed(5), +f(B, x, y).toFixed(5)], line = (r) => undelta(r).map(ll);
  const ring = (r) => { const q = line(r); q.push(q[0]); return q; }, F = (g, p = {}) => ({ type: 'Feature', geometry: g, properties: p }), FC = (features) => ({ type: 'FeatureCollection', features });
  const pts = []; for (let i = 0; i < c.n; i++) pts.push(F({ type: 'Point', coordinates: ll([c.px[i], c.py[i]]) }, { p: +c.p65[i].toFixed(1), d: 255 }));
  const lon = pts.map((q) => q.geometry.coordinates[0]), lat = pts.map((q) => q.geometry.coordinates[1]), out = c.outline.map(ring), all = out.flat();
  c.geo = { pts: FC(pts.filter((q) => q.properties.p > .3)), keep: pts.map((q, i) => i).filter((i) => c.p65[i] > .3 && +c.p65[i].toFixed(1) > .3), outline: FC(out.map((r) => F({ type: 'Polygon', coordinates: [r] }))), mask: FC([F({ type: 'Polygon', coordinates: [[[-9, 48], [4, 48], [4, 60], [-9, 60], [-9, 48]], ...out] })]),
    heat: FC(c.lsoa.map((l) => F({ type: 'MultiPolygon', coordinates: l.g.map((r) => [ring(r)]) }, { r: l.r }))), parks: FC(c.parks.map((r) => F({ type: 'Polygon', coordinates: [ring(r)] }))), roads: FC(c.roads.map((r) => F({ type: 'LineString', coordinates: line(r) }))), water: FC(c.water.map((r) => F({ type: 'LineString', coordinates: line(r) }))),
    wards: FC(c.wardLines.map((r) => F({ type: 'LineString', coordinates: ring(r) }))), sites: c.sites.x.map((x, i) => ll([x, c.sites.y[i]])), box: [[Math.min(...all.map((q) => q[0])), Math.min(...all.map((q) => q[1]))], [Math.max(...all.map((q) => q[0])), Math.max(...all.map((q) => q[1]))]] };
  return c.geo;
}
let styleP, libP; const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms, null))]);
const liveStyle = () => (styleP = styleP || within(fetch(LIVE).then((r) => (r.ok ? r.json() : null)), 15000).catch(() => null));
const addScript = (src) => new Promise((ok) => { const e = document.createElement('script'); e.src = src; e.onload = () => ok(true); e.onerror = () => ok(false); document.head.append(e); });
const addStyle = (href) => new Promise((ok) => { const e = document.createElement('link'); e.rel = 'stylesheet'; e.href = href; e.onload = e.onerror = () => ok(true); document.head.append(e); });
async function getLibrary() { if (window.maplibregl) return true; await within(addStyle(window.CWR_MAPCSS || 'assets/vendor/maplibre-gl.css'), 8000); for (const u of window.CWR_MAPLIB || ['assets/vendor/maplibre-gl.js']) { if (await within(addScript(u), 20000) && window.maplibregl) return true; } return false; }
const library = () => (libP = libP || getLibrary());
const hasGL = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } }, later = (f) => { let q = 0; return () => { cancelAnimationFrame(q); q = requestAnimationFrame(f); }; }, copy = (o) => (window.structuredClone ? structuredClone(o) : JSON.parse(JSON.stringify(o)));
function brand(style) {                                                // the live style, in our own colours, without borders or road shields
  const s = copy(style), land = css('--map-land'), road = css('--map-road'), set = (l, k, v) => { l.paint = { ...l.paint, [k]: v }; };
  s.layers = s.layers.filter((l) => !/boundary|country|label_state|shield|airport|aeroway|ice_shelf|glacier|ne2/.test(l.id)); delete s.sources.ne2_shaded;
  for (const l of s.layers) {
    if (l.type === 'background') set(l, 'background-color', land); else if (/^water$/.test(l.id)) set(l, 'fill-color', css('--map-water')); else if (/waterway/.test(l.id) && l.type === 'line') set(l, 'line-color', css('--map-water')); else if (/park|wood/.test(l.id)) { set(l, 'fill-color', css('--map-park')); set(l, 'fill-opacity', .9); } else if (/residential/.test(l.id)) set(l, 'fill-color', land); else if (l.id === 'building') { set(l, 'fill-color', css('--map-building')); set(l, 'fill-outline-color', css('--map-building')); } else if (/casing/.test(l.id)) set(l, 'line-color', css('--map-casing')); else if (l.type === 'line') set(l, 'line-color', /rail/.test(l.id) ? css('--map-casing') : road);
    if (l.type === 'symbol') { set(l, 'text-color', css('--quiet')); set(l, 'text-halo-color', land); set(l, 'text-halo-width', 1.4); }
  } return s;
}

class LiveMap {
  constructor(box, { onSite, onBackend } = {}) { this.box = box; this.onSite = onSite; this.onBackend = onBackend; this.subs = []; this.mode = 'people'; this.open = new Set(); this.lim = 0; this.t = 1; this.still = matchMedia('(prefers-reduced-motion:reduce)').matches; }
  on(f) { this.subs.push(f); } emit() { for (const f of this.subs) f(); }
  setCity(c) {
    this.c = c; this.g = c ? geo(c) : null; this.best = c ? new Uint8Array(c.n).fill(255) : null; this.open = new Set();
    if (!this.begun) { this.begun = true; this.startCanvas(); this.upgrade(); } else if (this.ready) { this.layers(); this.fit(false); } else this.fit();
  }
  async upgrade() {
    this.onBackend?.('loading'); const no = (w) => { console.info('Using the simpler street map:', w); this.map = null; return this.images(); }; if (!hasGL()) return no('this browser has no WebGL');
    const [live, lib] = await Promise.all([liveStyle(), library()]); if (!live || !lib) return no('no answer from the map service');
    const M = window.maplibregl, div = document.createElement('div'); div.style.cssText = 'position:absolute;inset:0;opacity:0'; this.box.append(div); let map;
    try { map = new M.Map({ container: div, style: brand(live), bounds: this.g ? this.g.box : NT, fitBoundsOptions: { padding: this.pad() }, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxZoom: 17, minZoom: 8, fadeDuration: 0 }); } catch (e) { div.remove(); return no(e.message); }
    const ok = await within(new Promise((r) => { map.once('load', () => r(true)); }), 30000); if (!ok) { try { map.remove(); } catch (e) { /* already gone */ } div.remove(); return no('it took too long'); }
    map.touchZoomRotate.disableRotation(); map.scrollZoom.disable(); this.map = map; const g0 = this.g; if (g0) map.fitBounds(g0.box, { padding: this.pad(), duration: 0 }); this.layers(); await within(new Promise((r) => { map.once('idle', () => r(true)); }), 9000);     // swap only when our own points are drawn too
    this.ready = true; if (this.g !== g0) { this.layers(); this.fit(false); } else this.sync(); div.style.opacity = 1; this.cv.remove(); this.cv = null; this.v = null;
    this.box.addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); const r = this.box.getBoundingClientRect(); map.zoomTo(map.getZoom() - e.deltaY * .01, { around: map.unproject([e.clientX - r.left, e.clientY - r.top]), duration: 0 }); } }, { passive: false });
    map.on('move', () => this.emit()); map.on('resize', () => this.emit()); if (this.onSite) { map.on('click', (e) => { const s = this.siteAt(e.point.x, e.point.y, 14); if (s >= 0) this.onSite(s); }); map.on('mousemove', (e) => this.hover(e.point.x, e.point.y)); map.on('mouseout', () => this.hoverEnd()); }
    this.onBackend?.('live'); this.emit(); if (innerWidth < 900) setTimeout(() => this.box.querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show'), 6000);
  }
  images() {                                                            // plain map images; their server needs to see which site asks, so not from a file on disk
    if (location.protocol === 'file:' || !this.cv) { this.onBackend?.('own'); return; } this.tiles = new Map(); this.got = false;
    this.credit = document.createElement('p'); this.credit.className = 'credit'; this.credit.hidden = true; this.credit.innerHTML = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'; this.box.append(this.credit);
    this.soon = later(() => this.draw()); this.draw(); setTimeout(() => { if (!this.got) { this.tiles = null; this.onBackend?.('own'); } }, 12000);
  }
  tile(z, x, y) {
    const k = `${z}/${x}/${y}`; let e = this.tiles.get(k); if (!e) { e = new Image(); e.referrerPolicy = 'strict-origin-when-cross-origin'; e.onload = () => { e.ok = true; if (!this.got) { this.got = true; this.credit.hidden = false; this.onBackend?.('live'); } this.soon(); }; e.src = `https://tile.openstreetmap.org/${k}.png`; this.tiles.set(k, e); if (this.tiles.size > 300) this.tiles.delete(this.tiles.keys().next().value); } return e.ok ? e : null;
  }
  streets(c, v) {
    const z = Math.max(2, Math.min(18, Math.round(Math.log2(v.s / 256)))), n = 2 ** z, u = v.s / n, x0 = Math.floor((v.x - v.w / 2 / v.s) * n), x1 = Math.floor((v.x + v.w / 2 / v.s) * n), y0 = Math.max(0, Math.floor((v.y - v.h / 2 / v.s) * n)), y1 = Math.min(n - 1, Math.floor((v.y + v.h / 2 / v.s) * n));
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const e = this.tile(z, ((x % n) + n) % n, y); if (e) c.drawImage(e, (x / n - v.x) * v.s + v.w / 2, (y / n - v.y) * v.s + v.h / 2, u + .6, u + .6); }
    c.globalAlpha = document.documentElement.dataset.theme === 'light' ? .52 : .8; c.fillStyle = css('--map-land'); c.fillRect(0, 0, v.w, v.h); c.globalAlpha = 1;
  }
  pad() { return typeof this.padding === 'function' ? this.padding() : 24; }
  async restyle() { if (this.cv) this.draw(); if (!this.ready) return; const live = await liveStyle(); this.map.setStyle(brand(live), { diff: false }); this.map.once('style.load', () => { this.layers(); this.emit(); }); }
  layers() {
    const m = this.map, g = this.g; for (const l of ['c-mask', 'c-parks', 'c-water', 'c-roads', 'c-heat', 'c-wards', 'c-line', 'c-pool', 'c-pts', 'c-shut', 'c-open']) if (m.getLayer(l)) m.removeLayer(l); for (const s of ['mask', 'parks', 'water', 'roads', 'heat', 'wards', 'line', 'pts', 'sites']) if (m.getSource(s)) m.removeSource(s); if (!g) return; this.marks();
    const S = (id, data) => m.addSource(id, { type: 'geojson', data }), firstLabel = m.getStyle().layers.find((l) => l.type === 'symbol')?.id, A = (id, source, type, paint, under) => m.addLayer({ id, source, type, paint }, under ? firstLabel : undefined);
    S('mask', g.mask); S('heat', g.heat); S('wards', g.wards); S('line', g.outline); S('pts', g.pts); S('sites', this.siteData());
    A('c-heat', 'heat', 'fill', { 'fill-color': ['interpolate', ['linear'], ['get', 'r'], 40, css('--heat0'), 120, css('--heat1'), 210, css('--heat2'), 330, css('--heat3')], 'fill-opacity': 0, 'fill-opacity-transition': { duration: this.still ? 0 : 600 } }, true);
    A('c-mask', 'mask', 'fill', { 'fill-color': css('--map-land'), 'fill-opacity': .62 }, true); A('c-wards', 'wards', 'line', { 'line-color': css('--quiet'), 'line-width': .6, 'line-opacity': 0 }, true); A('c-line', 'line', 'line', { 'line-color': css('--ink'), 'line-width': 1.4 });
    const size = (a, b) => ['interpolate', ['exponential', 1.5], ['zoom'], 8.4, ['*', a * .5, ['+', .7, ['min', .9, ['/', ['get', 'p'], 30]]]], 9.8, ['*', a, ['+', .7, ['min', .9, ['/', ['get', 'p'], 30]]]], 15, ['*', b, ['+', .7, ['min', .9, ['/', ['get', 'p'], 30]]]]];
    A('c-pool', 'pts', 'circle', { 'circle-radius': size(4.6, 34), 'circle-color': css('--shade'), 'circle-opacity': 0, 'circle-blur': .35 }); A('c-pts', 'pts', 'circle', { 'circle-radius': size(1.15, 7), 'circle-color': css('--hot'), 'circle-opacity': 0, 'circle-opacity-transition': { duration: this.still ? 0 : 500 } });
    A('c-shut', 'sites', 'circle', { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 1.8, 15, 7], 'circle-color': css('--page'), 'circle-stroke-color': css('--quiet'), 'circle-stroke-width': 1.1, 'circle-opacity': 0, 'circle-stroke-opacity': 0 }); m.setFilter('c-shut', ['==', ['get', 'o'], 0]);
    A('c-open', 'sites', 'circle', { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 3.3, 15, 11], 'circle-color': css('--ink'), 'circle-stroke-color': css('--page'), 'circle-stroke-width': 1.6 }); m.setFilter('c-open', ['==', ['get', 'o'], 1]); this.paintGL();
  }
  siteData() { return { type: 'FeatureCollection', features: this.g.sites.map((q, i) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: q }, properties: { i, o: this.open.has(i) ? 1 : 0 } })) }; }
  /** mode: deaths, people, reach or walk (dots stay under the moving people). */
  show(mode, { open, best, metres = 0, animate = true, shut = false } = {}) {
    this.mode = mode; this.shut = shut; if (open) this.open = new Set(open); if (best) this.best = best; this.lim = metres / 5; cancelAnimationFrame(this.raf); if (!this.g) return;
    if (this.ready && this.map.getSource('sites')) { if (open) this.map.getSource('sites').setData(this.siteData()); if (best) { this.marks(); this.map.getSource('pts').setData(this.g.pts); } }
    if (mode === 'reach' && animate && !this.still) { const t0 = performance.now(), step = (now) => { this.t = Math.min(1, (now - t0) / 900); this.paint(); if (this.t < 1) this.raf = requestAnimationFrame(step); }; this.t = 0; this.raf = requestAnimationFrame(step); } else { this.t = 1; this.paint(); }
  }
  marks() { this.g.keep.forEach((k, j) => { this.g.pts.features[j].properties.d = this.best[k]; }); }
  sync() { if (!this.g || !this.map.getSource('sites')) return; this.marks(); this.map.getSource('pts').setData(this.g.pts); this.map.getSource('sites').setData(this.siteData()); this.paintGL(); }
  paint() { if (this.ready) this.paintGL(); else this.draw(); }
  paintGL() {
    const m = this.map; if (!m || !this.g || !m.getLayer('c-pts')) return; const P = (l, k, v) => m.setPaintProperty(l, k, v), M = this.mode, near = ['<=', ['get', 'd'], this.lim * this.t];
    P('c-heat', 'fill-opacity', M === 'deaths' ? .8 : 0); P('c-pts', 'circle-opacity', M === 'deaths' ? 0 : .88); P('c-pts', 'circle-color', M === 'reach' ? ['case', near, css('--shade'), css('--hot')] : M === 'people' ? css('--ink') : css('--hot')); P('c-pool', 'circle-opacity', M === 'reach' ? ['case', near, .2, 0] : 0); P('c-wards', 'line-opacity', M === 'reach' ? .45 : 0);
    const s = M === 'reach' || M === 'walk', many = this.open.size > 300; P('c-open', 'circle-radius', ['interpolate', ['linear'], ['zoom'], 8.4, many ? .9 : 1.9, 9.8, many ? 1.7 : 3.4, 12, many ? 3 : 5, 15, 11]); P('c-open', 'circle-stroke-width', ['interpolate', ['linear'], ['zoom'], 8.4, many ? .3 : .8, 9.8, many ? .7 : 1.6]); P('c-open', 'circle-opacity', s ? 1 : 0); P('c-open', 'circle-stroke-opacity', s ? 1 : 0); P('c-shut', 'circle-opacity', s && this.shut ? .95 : 0); P('c-shut', 'circle-stroke-opacity', s && this.shut ? .9 : 0);
  }
  view() { if (this.ready) { const c = this.map.getCenter(), [x, y] = merc(c.lng, c.lat); return { x, y, s: 512 * 2 ** this.map.getZoom(), w: this.box.clientWidth, h: this.box.clientHeight }; } return this.v; }
  fit(slow = true) { if (this.ready) { if (this.g) this.map.fitBounds(this.g.box, { padding: this.pad(), duration: slow && !this.still ? 700 : 0 }); else this.map.fitBounds(NT, { duration: 0 }); } else if (this.cv) { const p = this.pad(), q = typeof p === 'number' ? { top: p, bottom: p, left: p, right: p } : p, B = this.g ? this.g.box : NT, a = merc(...B[0]), b = merc(...B[1]), W = this.box.clientWidth, H = this.box.clientHeight, s = Math.min((W - q.left - q.right) / (b[0] - a[0]), (H - q.top - q.bottom) / (a[1] - b[1])); this.v = { x: (a[0] + b[0]) / 2 + (q.right - q.left) / 2 / s, y: (a[1] + b[1]) / 2 + (q.bottom - q.top) / 2 / s, s, w: W, h: H }; this.s0 = s; this.draw(); this.emit(); } }
  zoom(f) { if (this.ready) this.map.zoomTo(this.map.getZoom() + Math.log2(f), { duration: 250 }); else if (this.v) { this.v.s = Math.max(this.s0 * .7, Math.min(this.s0 * 30, this.v.s * f)); this.draw(); this.emit(); } }
  siteAt(px, py, r) { if (!this.g || !this.view()) return -1; const v = this.view(); let b = -1, bd = r; this.g.sites.forEach((q, i) => { const [x, y] = merc(...q), d = Math.hypot((x - v.x) * v.s + v.w / 2 - px, (y - v.y) * v.s + v.h / 2 - py); if (d < bd) { bd = d; b = i; } }); return b; }
  hover(x, y) { const s = this.mode === 'reach' ? this.siteAt(x, y, 11) : -1; this.box.style.cursor = s >= 0 ? 'pointer' : ''; this.onHover?.(s, x, y); } hoverEnd() { this.onHover?.(-1); }
  startCanvas() {
    const cv = this.cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;touch-action:pan-y'; this.box.append(cv); let d = null, mv = 0; const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', (e) => { d = at(e); mv = 0; }); cv.addEventListener('pointermove', (e) => { const p = at(e); if (d && e.pointerType === 'mouse') { mv += Math.hypot(p[0] - d[0], p[1] - d[1]); this.v.x -= (p[0] - d[0]) / this.v.s; this.v.y -= (p[1] - d[1]) / this.v.s; d = p; this.draw(); this.emit(); } else if (this.onSite) this.hover(...p); });
    addEventListener('pointerup', (e) => { if (this.cv && d && mv < 5 && this.onSite && e.target === cv) { const s = this.siteAt(...at(e), 16); if (s >= 0) this.onSite(s); } d = null; }); new ResizeObserver(later(() => { if (this.cv) this.fit(); })).observe(this.box); this.fit();
  }
  draw() {
    const cv = this.cv, g = this.g, v = this.v; if (!cv || !v || !v.w) return; const q = Math.min(2, devicePixelRatio || 1), c = cv.getContext('2d'); if (cv.width !== Math.round(v.w * q) || cv.height !== Math.round(v.h * q)) { cv.width = Math.round(v.w * q); cv.height = Math.round(v.h * q); } c.setTransform(q, 0, 0, q, 0, 0); c.fillStyle = css('--map-land'); c.fillRect(0, 0, v.w, v.h); if (this.tiles) this.streets(c, v); if (!g) return;
    const pt = (l) => { const [x, y] = l.m || (l.m = merc(l[0], l[1])); return [(x - v.x) * v.s + v.w / 2, (y - v.y) * v.s + v.h / 2]; }, trace = (r) => r.forEach((l, i) => { const [x, y] = pt(l); i ? c.lineTo(x, y) : c.moveTo(x, y); }), fill = (fc, col) => { c.beginPath(); fc.features.forEach((f) => (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.flat() : f.geometry.coordinates).forEach(trace)); c.fillStyle = col; c.fill(); }, stroke = (fc, col, w) => { c.beginPath(); fc.features.forEach((f) => (f.geometry.type === 'Polygon' ? f.geometry.coordinates : [f.geometry.coordinates]).forEach(trace)); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    if (this.got) { c.beginPath(); c.rect(0, 0, v.w, v.h); g.outline.features.forEach((f) => f.geometry.coordinates.forEach(trace)); c.globalAlpha = .5; c.fillStyle = css('--map-land'); c.fill('evenodd'); c.globalAlpha = 1; } else { fill(g.outline, css('--page')); fill(g.parks, css('--map-park')); stroke(g.water, css('--map-water'), 1.6); stroke(g.roads, css('--map-casing'), 1.1); }
    if (this.mode === 'deaths') { const ramp = ['--heat0', '--heat1', '--heat2', '--heat3'].map(css), at = (r) => (r < 90 ? ramp[0] : r < 165 ? ramp[1] : r < 270 ? ramp[2] : ramp[3]); g.heat.features.forEach((f) => fill({ features: [f] }, at(f.properties.r))); }
    else { const z = Math.max(1, v.s / this.s0) ** .7 * Math.min(1, Math.sqrt(v.w * v.h) / 640), lim = this.lim * this.t, dots = (test, col, r, a) => { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); g.pts.features.forEach((f, j) => { if (!test(this.best[g.keep[j]])) return; const [x, y] = pt(f.geometry.coordinates), k = r * z * (.7 + Math.min(.9, f.properties.p / 30)); c.moveTo(x + k, y); c.arc(x, y, k, 0, 6.2832); }); c.fill(); c.globalAlpha = 1; }; const R = this.mode === 'reach'; dots((d) => !R || d > lim, this.mode === 'people' ? css('--ink') : css('--hot'), 1.25, .85); if (R) { dots((d) => d <= lim, css('--shade'), 4.6, .2); dots((d) => d <= lim, css('--shade'), 1.35, 1); } }
    stroke(g.outline, css('--ink'), 1.4); if (this.mode === 'reach' || this.mode === 'walk') g.sites.forEach((s, i) => { const o = this.open.has(i); if (!o && !this.shut) return; const [x, y] = pt(s); c.beginPath(); c.arc(x, y, (o ? (this.open.size > 300 ? 2.2 : 4) : 2.2) * Math.min(1, Math.sqrt(v.w * v.h) / 640), 0, 6.2832); c.fillStyle = o ? css('--ink') : css('--page'); c.fill(); c.lineWidth = o ? 1.6 : 1; c.strokeStyle = o ? css('--page') : css('--quiet'); c.stroke(); });
  }
}

return { geo, LiveMap };
})();
const __people = (() => {
// Older residents walking real street routes to the nearest open place, and home again when it closes.
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const mx = (lo) => lo / 360 + .5, my = (la) => .5 - Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / (2 * Math.PI), WALK = 1.5;
class People {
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

return { People };
})();
const __block = (() => {
// Figure 1: one city block, drawn in isometric view, changing as the method is applied.
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const rgb = (h) => { const m = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16)); }, mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join(',')})`; }, clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const SUN = [.62, -.5], W0 = -4, W1 = 141, D1 = 82, TOP = 42;
const TOWER = { x0: 6, x1: 32, y0: 14, y1: 42, h: 37 }, LOUNGE = { x0: 37, x1: 61, y0: 22, y1: 42, h: 11 }, LIB = { x0: 114, x1: 135, y0: 20, y1: 42, h: 12 }, HOUSES = [0, 1, 2, 3, 4].map((i) => ({ x0: 67 + i * 8.6, x1: 67 + i * 8.6 + 8, y0: 28, y1: 42, h: 7.4 }));
const TREES = [66, 78, 91, 104].map((x) => [x, 53.4]), SAILS = [[36, 47.2], [50, 47.2]], STAY = [[1, 2], [3, 4], [4, 1]];                        // people who cannot leave home: bay, floor

if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };

class Block {
  constructor(cv, labels) { this.cv = cv; this.labels = labels; this.k = { shade: 0, share: 0, care: 0 }; this.step = 0; this.t = 0; this.since = 0; this.still = matchMedia('(prefers-reduced-motion:reduce)').matches; new ResizeObserver(() => requestAnimationFrame(() => { this.size(); this.draw(); })).observe(cv); }
  size() { const w = this.cv.clientWidth, h = this.cv.clientHeight, q = Math.min(2, devicePixelRatio || 1); this.cv.width = Math.round(w * q); this.cv.height = Math.round(h * q); this.q = q; this.S = Math.min(w / ((W1 - W0 + D1) * .866), (h - 14) / ((W1 + D1) * .5 + TOP + 1)); this.ox = (w - (W1 - W0 + D1) * .866 * this.S) / 2 + (D1 - W0) * .866 * this.S; this.oy = TOP * this.S + Math.max(0, (h - 14 - ((W1 + D1) * .5 + TOP + 1) * this.S) / 2) + 4; }
  P(x, y, z = 0) { return [this.ox + (x - y) * .866 * this.S, this.oy + (x + y) * .5 * this.S - z * this.S]; }
  set(step) { this.step = step; this.since = 0; if (this.still) { this.k = { shade: step > 0 ? 1 : 0, share: step > 1 ? 1 : 0, care: step > 2 ? 1 : 0 }; this.since = 7; this.draw(); } }
  tick(dt) { this.t += dt; this.since += dt; for (const [n, s] of [['shade', 1], ['share', 2], ['care', 3]]) this.k[n] += ((this.step >= s ? 1 : 0) - this.k[n]) * Math.min(1, dt * 2.4); this.draw(); }
  poly(p, f, a = 1) { const c = this.c; c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); c.globalAlpha = a; c.fillStyle = f; c.fill(); c.globalAlpha = 1; }
  box(b, L, R, T, z0 = 0) { const { x0, x1, y0, y1, h } = b, P = this.P.bind(this); this.poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, h), P(x0, y1, h)], L); this.poly([P(x1, y1, z0), P(x1, y0, z0), P(x1, y0, h), P(x1, y1, h)], R); this.poly([P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h)], T); }
  shadow(b, a) { const [u, v] = SUN, { x0, x1, y0, y1, h } = b, P = this.P.bind(this), dx = u * h, dy = v * h; this.poly([P(x0, y0), P(x0, y1), P(x1, y1), P(x1 + dx, y1 + dy), P(x1 + dx, y0 + dy), P(x0 + dx, y0 + dy)], this.col.cast, a); }
  man(x, y, colour, { ring = 0, a = 1 } = {}) {
    const c = this.c, [px, py] = this.P(x, y), s = this.S / 5.2 * 1.5; c.globalAlpha = a * .22; c.fillStyle = this.col.ink; c.beginPath(); c.ellipse(px + 3 * s, py, 5.4 * s, 2.2 * s, 0, 0, 7); c.fill(); c.globalAlpha = a;
    if (ring) { c.strokeStyle = this.col.hot; c.lineWidth = 1.7 * s; c.globalAlpha = a * ring * .9; c.beginPath(); c.arc(px, py - 8 * s, (11 + 2 * Math.sin(this.t * 5)) * s, 0, 7); c.stroke(); c.globalAlpha = a; }
    c.fillStyle = this.col.page; c.beginPath(); c.roundRect(px - 4.2 * s, py - 13.2 * s, 8.4 * s, 14 * s, 4.2 * s); c.arc(px, py - 16.6 * s, 4.5 * s, 0, 7); c.fill(); c.fillStyle = colour; c.beginPath(); c.roundRect(px - 3.1 * s, py - 12.2 * s, 6.2 * s, 12.2 * s, 3.1 * s); c.fill(); c.beginPath(); c.arc(px, py - 16.6 * s, 3.3 * s, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  tree(x, y, g) { if (g < .02) return; const c = this.c, [px, py] = this.P(x, y), s = this.S * g; c.strokeStyle = '#7A5C40'; c.lineWidth = 1.1 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - 7 * s); c.stroke(); for (const [a, b, r, f] of [[0, 9.6, 4.9, this.col.leaf2], [-1.5, 10.6, 4, this.col.leaf], [1.2, 12.2, 3.3, this.col.leaf3]]) { c.fillStyle = f; c.beginPath(); c.arc(px + a * s, py - b * s, r * s, 0, 7); c.fill(); } }
  sail(x, y, g) { if (g < .02) return; const P = this.P.bind(this), z = 6.6 * g, c = this.c; c.strokeStyle = this.col.ink; c.lineWidth = Math.max(1, .32 * this.S); for (const [a, b] of [[x, y], [x + 10, y], [x + 10, y + 6], [x, y + 6]]) { c.beginPath(); c.moveTo(...P(a, b)); c.lineTo(...P(a, b, z)); c.stroke(); } this.poly([P(x, y, z), P(x + 10, y, z * .86), P(x + 10, y + 6, z), P(x, y + 6, z * .86)], this.col.shade, .93); this.poly([P(x, y, z), P(x + 10, y, z * .86), P(x + 5, y + 3, z * .8)], '#FFFFFF', .16); }
  draw() {
    if (!this.S) this.size(); if (!this.S) return; const c = this.c = this.cv.getContext('2d'), P = this.P.bind(this), { shade: a, share: b, care: d } = this.k; c.setTransform(this.q, 0, 0, this.q, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height);
    const C = this.col = { ink: css('--ink'), page: css('--page'), shade: css('--blk-shade'), hot: css('--hot'), alert: css('--alert'), cast: css('--blk-cast'), leaf: '#3F9A6A', leaf2: '#2C7A55', leaf3: '#63B788', sunny: css('--blk-sun'), plain: css('--blk-ground'), road: css('--blk-road'), path: css('--blk-path') };
    const R = (x0, y0, x1, y1, f, o) => this.poly([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], f, o);
    this.poly([P(W0, D1), P(W1, D1), P(W1, D1, -2.2), P(W0, D1, -2.2)], C.road); this.poly([P(W1, D1), P(W1, 0), P(W1, 0, -2.2), P(W1, D1, -2.2)], mix2(C.road, .9)); R(W0, 0, W1, D1, C.plain); R(W0, 44, W1, 55, mix(C.sunny, C.path, a * .75)); R(W0, 55, W1, 66, C.road); R(W0, 66, W1, 72, mix(C.sunny, C.path, a * .5)); for (let x = 2; x < W1; x += 11) R(x, 60.2, x + 5.5, 60.9, C.page, .8);
    c.save(); c.beginPath(); [[W0, 0], [W1, 0], [W1, D1], [W0, D1]].forEach(([x, y], i) => { const q = P(x, y); i ? c.lineTo(...q) : c.moveTo(...q); }); c.clip(); for (const q of [TOWER, LOUNGE, ...HOUSES, LIB]) this.shadow(q, .3);
    TREES.forEach(([x, y], i) => { const g = ease(a * 1.35 - i * .07); if (g < .02) return; const [px, py] = P(x + 4.4, y - 3.6); c.globalAlpha = .34 * g; c.fillStyle = C.cast; c.beginPath(); c.ellipse(px, py, 8 * this.S * g, 3.9 * this.S * g, 0, 0, 7); c.fill(); c.globalAlpha = 1; }); SAILS.forEach(([x, y]) => { const g = ease(a * 1.2); if (g > .02) R(x + 2, y - 3, x + 12, y + 4.4, C.cast, .34 * g); }); c.restore();
    // measuring line for the walk
    c.strokeStyle = C.ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(...P(20, 76)); c.lineTo(...P(125, 76)); for (const x of [20, 125]) { c.moveTo(...P(x, 74.6)); c.lineTo(...P(x, 77.4)); } c.stroke();
    const glow = (x, y, r, k) => { if (k < .02) return; const [px, py] = P(x, y), g = c.createRadialGradient(px, py, 0, px, py, r * this.S); g.addColorStop(0, C.shade); g.addColorStop(1, 'transparent'); c.save(); c.globalAlpha = .34 * k; c.translate(px, py); c.scale(1, .52); c.translate(-px, -py); c.fillStyle = g; c.beginPath(); c.arc(px, py, r * this.S, 0, 7); c.fill(); c.restore(); }; glow(49, 45, 22, b); glow(124.5, 45, 22, b);
    { const w = this.cv.clientWidth, sx = w * .085, sy = this.oy * .42, r = 3.3 * this.S; for (const [k, al] of [[1.7, .18], [1.32, .3], [1, 1]]) { c.globalAlpha = al; c.fillStyle = '#F5B324'; c.beginPath(); c.arc(sx, sy, r * k, 0, 7); c.fill(); } c.strokeStyle = '#F5B324'; c.lineWidth = 2.4; c.setLineDash([9, 8]); c.lineDashOffset = this.still ? 0 : -this.t * 26; for (const [x, z] of [[9, 33], [11, 22], [13, 11]]) { const [px, py] = P(x, 42 + 2.2 * a, z), dx = px - sx, dy = py - sy, n = Math.hypot(dx, dy), u = [dx / n, dy / n]; c.globalAlpha = .95 - .45 * a; c.beginPath(); c.moveTo(sx + u[0] * r * 1.9, sy + u[1] * r * 1.9); c.lineTo(px - u[0] * 5, py - u[1] * 5); c.stroke(); } c.setLineDash([]); c.globalAlpha = 1; }
    // tower
    const late = [], st = this.since, warm = ['#FCE9CF', '#F6D7B2', '#D8BDA2']; this.box(TOWER, warm[1], warm[2], warm[0]); const bays = 5, fl = 8, bw = (TOWER.x1 - TOWER.x0) / bays, fh = (TOWER.h - 3) / fl;
    for (let f = 0; f < fl; f++) for (let q = 0; q < bays; q++) {
      const x = TOWER.x0 + q * bw + .9, x2 = x + bw - 1.8, z = 2.2 + f * fh, z2 = z + fh - 1.6, si = STAY.findIndex(([m, n]) => m === q && n === f), leaves = si < 0 && (q * 3 + f * 5) % 4 !== 0, heat = clamp(.62 + .38 * f / fl - a * .5), hot = heat < .5 ? mix('#FFE3A6', '#F29A45', heat * 2) : mix('#F29A45', '#C5283C', (heat - .5) * 2); let col = hot;
      if (leaves) col = mixc(hot, '#EFE7DA', b); const cared = si >= 0 && this.step >= 3 ? ease(clamp((st - 1.9 - si * 1.15) / .7)) : 0; if (cared) col = mixc(hot, C.shade, cared); this.poly([P(x, TOWER.y1, z), P(x2, TOWER.y1, z), P(x2, TOWER.y1, z2), P(x, TOWER.y1, z2)], col);
      if (si >= 0) { const [px, py] = P((x + x2) / 2, TOWER.y1, z), s = this.S / 5.2 * 1.12; c.fillStyle = cared > .5 ? '#FFFFFF' : '#101F3C'; c.beginPath(); c.roundRect(px - 2.6 * s, py - 7.6 * s, 5.2 * s, 8.4 * s, 2.6 * s); c.fill(); c.beginPath(); c.arc(px, py - 10.6 * s, 2.7 * s, 0, 7); c.fill(); if (this.step === 3) late.push([px, py - 6 * s, s, cared, si]); }
      const g = ease(a * 1.6 - (fl - f) * .06 - q * .02); if (g > .02) { this.poly([P(x - .3, TOWER.y1, z2 + .5), P(x2 + .3, TOWER.y1, z2 + .5), P(x2 + .3, TOWER.y1 + 1.15 * g, z2 + .05), P(x - .3, TOWER.y1 + 1.15 * g, z2 + .05)], C.shade); }
    }
    for (let f = 0; f < fl; f++) for (let q = 0; q < 5; q++) { const y = TOWER.y1 - q * 5.6 - 1.1, z = 2.2 + f * fh; this.poly([P(TOWER.x1, y, z), P(TOWER.x1, y - 3.6, z), P(TOWER.x1, y - 3.6, z + fh - 1.6), P(TOWER.x1, y, z + fh - 1.6)], mix('#C08A66', '#B9AFA6', a * .7)); }
    this.poly([P(17, 42, 0), P(21, 42, 0), P(21, 42, 3.4), P(17, 42, 3.4)], C.ink);
    for (const [px, py, u, k, si] of late) { c.lineWidth = 2.4; c.strokeStyle = k > .5 ? C.shade : C.alert; c.globalAlpha = 1; c.beginPath(); c.arc(px, py, 11.5 * u, 0, 7); c.stroke(); if (k > .5 && !this.still) { const w = (this.t * .7 + si * .33) % 1; c.globalAlpha = 1 - w; c.beginPath(); c.arc(px, py, (12 + w * 17) * u, 0, 7); c.stroke(); } c.globalAlpha = 1; }
    // shared room
    this.box(LOUNGE, '#F3E6D6', '#CFC0B1', '#FBF3E8'); const room = mixc('#E9A65C', '#CFE0FF', b); this.poly([P(38.6, 42, .8), P(59.4, 42, .8), P(59.4, 42, 7.6), P(38.6, 42, 7.6)], room); this.poly([P(61, 40.6, .8), P(61, 24, .8), P(61, 24, 7.6), P(61, 40.6, 7.6)], mixc('#C98B52', '#A9C2F2', b)); const seats = this.step >= 2 ? Math.min(8, Math.floor((st - .8) * 1.5)) : b > .5 ? 8 : 0;
    for (let i = 0; i < seats; i++) { const [px, py] = P(40.6 + i * 2.45, 42, 1), s = this.S / 5.2; c.fillStyle = [C.shade, C.ink, '#2C7A55', '#6B3FA0'][i % 4]; c.beginPath(); c.roundRect(px - 2.9 * s, py - 10 * s, 5.8 * s, 9.6 * s, 2.9 * s); c.fill(); c.beginPath(); c.arc(px, py - 13.4 * s, 3 * s, 0, 7); c.fill(); }
    for (let i = 1; i < 4; i++) { const x = 38.6 + i * 5.2; this.poly([P(x - .2, 42, .8), P(x + .2, 42, .8), P(x + .2, 42, 7.6), P(x - .2, 42, 7.6)], C.page); } { const g = ease(a * 1.3); if (g > .02) this.poly([P(37.6, 42, 9), P(60.4, 42, 9), P(60.4, 42 + 3.6 * g, 7.9), P(37.6, 42 + 3.6 * g, 7.9)], C.shade); }
    // houses
    HOUSES.forEach((h, i) => { this.box(h, i % 2 ? '#F2D3B3' : '#F7E0C6', '#D3B79C', '#E5C6A6'); const m = (h.y0 + h.y1) / 2; this.poly([P(h.x0 - .3, h.y1 + .5, h.h), P(h.x1 + .1, h.y1 + .5, h.h), P(h.x1 + .1, m, h.h + 4.6), P(h.x0 - .3, m, h.h + 4.6)], '#C48B6B'); this.poly([P(h.x1, h.y1, h.h), P(h.x1, h.y0, h.h), P(h.x1, m, h.h + 4.6)], '#B98063'); const w = mix('#E77D3A', '#F4CF93', a); for (const [x, z] of [[.9, 1], [4.8, 4.3], [.9, 4.3]]) this.poly([P(h.x0 + x, h.y1, z), P(h.x0 + x + 2.2, h.y1, z), P(h.x0 + x + 2.2, h.y1, z + 2.2), P(h.x0 + x, h.y1, z + 2.2)], w); this.poly([P(h.x0 + 5, h.y1, 0), P(h.x0 + 6.8, h.y1, 0), P(h.x0 + 6.8, h.y1, 3), P(h.x0 + 5, h.y1, 3)], C.ink, .78); });
    // library
    this.box(LIB, '#E3EAF7', '#B7C4DE', '#F4F7FD'); const lit = mixc('#9AA6BD', C.shade, b); for (let i = 0; i < 4; i++) { const x = 115.6 + i * 5; this.poly([P(x, 42, 0), P(x + 3.2, 42, 0), P(x + 3.2, 42, 7.4), P(x, 42, 7.4)], i === 1 || b < .5 ? lit : mixc('#9AA6BD', '#CFE0FF', b)); } this.poly([P(113.4, 42.8, 9.4), P(135.6, 42.8, 9.4), P(135.6, 42.8, 12.6), P(113.4, 42.8, 12.6)], C.ink); this.poly([P(135.6, 42.8, 9.4), P(135.6, 19.4, 9.4), P(135.6, 19.4, 12.6), P(135.6, 42.8, 12.6)], mix2(C.ink, 1.25)); this.poly([P(113.4, 19.4, 12.6), P(135.6, 19.4, 12.6), P(135.6, 42.8, 12.6), P(113.4, 42.8, 12.6)], '#DDE5F4');
    // street furniture and people, back to front
    const items = []; SAILS.forEach(([x, y]) => items.push([x + y + 8, () => this.sail(x, y, ease(a * 1.2))])); TREES.forEach(([x, y], i) => items.push([x + y, () => this.tree(x, y, ease(a * 1.35 - i * .07))]));
    const under = (x) => a * (TREES.some(([q]) => Math.abs(x - q - 4) < 6.4) || SAILS.some(([q]) => x > q && x < q + 12) ? 1 : .35), walk = (x, y, base, al = 1) => items.push([x + y, () => { const s = under(x); this.man(x, y, mixc(C.alert, C.shade, clamp(s + base)), { ring: clamp(1 - s * 1.3 - base), a: al }); }]);
    const T = this.still ? 4.2 : this.t; for (let i = 0; i < 5; i++) { const from = [22, 71, 80, 88, 97][i], u = (T / 11 + i * .213) % 1, y = 47.6 + (i % 3) * 1.5; if (this.step === 0) { const r = u < .5 ? u * 2 : 2 - u * 2; walk(from + (122 - from) * .5 * ease(r), y, 0, clamp(u * 12) * clamp((1 - u) * 12)); } else { const x = from + (121 - from) * u; walk(x, y + (x > 116 ? -(x - 116) * .7 : 0), b * .4, clamp(u * 12) * (this.step === 1 ? clamp((1 - u) * 12) : clamp((1 - u) * 18))); } }
    if (this.step >= 2 && st < 7.5) for (let i = 0; i < 8; i++) { const u = clamp((st - .2 - i * .62) / 1.5); if (u > 0 && u < 1) walk(19 + (40.6 + i * 2.45 - 19) * u, 44.6, .5); }
    if (this.step >= 3) for (let i = 0; i < 3; i++) { const u = clamp((st - .2 - i * 1.1) / 1.7); if (u > 0 && u < 1) items.push([70, () => this.man(50 - 31 * u, 45.6 + i * .6, C.shade)]); } items.sort((p, q) => p[0] - q[0]).forEach((q) => q[1]());
    if (this.labels) for (const [n, x, y, z, o] of [['flats', 19, 28, 41, 1], ['room', 49, 32, 14, .35 + b * .65], ['ref', 124.5, 31, 16, .35 + b * .65], ['walk', 76, 80.5, 0, 1]]) { const e = this.labels[n]; if (!e) continue; const q = P(x, y, z), hw = e.offsetWidth / 2 + 6, px = Math.max(hw, Math.min(this.cv.clientWidth - hw, q[0])), py = q[1]; e.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-50%)`; e.style.opacity = o; }
  }
}
const parse = (c) => (c[0] === '#' ? rgb(c) : c.match(/\d+/g).map(Number)), mixc = (a, b, t) => { const p = parse(a), q = parse(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * clamp(t))).join(',')})`; }, mix2 = (c, k) => { const p = parse(c); return `rgb(${p.map((v) => Math.min(255, Math.round(v * k))).join(',')})`; };

return { Block };
})();
const __study = (() => {
// The study as a stage: 24 neighbourhoods, 20 people in each, three groups, 36 months.
const { t, num, onLang } = __i18n;
const TOWNS = [['birmingham', 9], ['newcastle', 3], ['nantong', 12]];
const PHASES = [0, 6, 11, 17, 22, 29, 34, 36];
const phaseAt = (m) => { let p = 0; while (p < 6 && m >= PHASES[p + 1]) p++; return p; };
const clamp = (v) => Math.max(0, Math.min(1, v));
class StudyStage {
  constructor(root) {
    this.areas = []; TOWNS.forEach(([name, k], ci) => { const w = document.createElement('div'); w.className = 'cityrow'; w.style.setProperty('--c', [5, 2, 6][ci]); w.innerHTML = `<h3><span data-t="city.${name}">${t('city.' + name)}</span><small></small></h3><ol></ol>`; const ol = w.lastChild, n = [0, 0, 0]; for (let i = 0; i < k; i++) { let x = (i * 2 + ci + (i > 5 ? 1 : 0)) % 3; while (n[x] >= k / 3) x = (x + 1) % 3; n[x]++; const li = document.createElement('li'); li.innerHTML = '<b></b>' + [...Array(20)].map((_, d) => { const c = d % 5, r = (d - c) / 5, j = d - Math.floor((d + 1) / 3); return `<i style="--x:${c};--y:${r};--gx:${69.5 + (j % 3) * 8.2}%;--gy:${20 + Math.floor(j / 3) * 13}%;--d:${(d * 37 % 11) * 26}ms"></i>`; }).join(''); ol.append(li); this.areas.push({ li, g: x, dots: [...li.querySelectorAll('i')], s: '', join: 0 }); } root.append(w); });
    [...this.areas].sort((a, b) => this.areas.indexOf(a) * 7 % 24 - this.areas.indexOf(b) * 7 % 24).forEach((a, i) => { a.join = 1.4 + i / 24 * 5; }); const names = () => root.querySelectorAll('.cityrow small').forEach((s, i) => { s.textContent = t('study.areas', { n: num(TOWNS[i][1]) }); }); onLang(names); names();
  }
  set(m) {
    const one = m >= 17 && m < 21.6, two = m >= 29 && m < 33.6, alert = (one || two) && (m * 1.35) % 1 < .62;
    this.areas.forEach((a, ix) => { const people = clamp((m - a.join - .4) / 1.6) * 20, grp = m > 11.4 + (a.join - 1.4) / 5 * 1.6, fit = grp && a.g < 2 ? clamp((m - 13.2) / 3) : m >= 34.3 ? 1 : 0, shade = a.g === 1 && fit > .6 && (one || m < 22 ? ix % 2 === 0 : ix % 2 === 1), s = [m >= a.join ? 'in' : '', m >= 6 && m < 10.6 ? 'log' : '', grp ? 'g' + a.g : '', alert ? 'alert' : '', alert && a.g < 2 ? 'go' : '', alert && a.g === 2 ? 'call' : '', m >= 34.3 ? 'done' : '', shade ? 'sh' : ''].filter(Boolean).join(' '); if (s !== a.s) { a.s = s; a.li.className = s; } a.li.style.setProperty('--fit', fit.toFixed(2)); a.dots.forEach((d, i) => { const on = i < people; if (d._on !== on) { d._on = on; d.classList.toggle('on', on); } }); });
  }
}

return { PHASES, phaseAt, StudyStage };
})();
const __world = (() => {
// UK and China: an animated globe-side view with land only. No borders are drawn.
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const mx = (lo) => lo / 360 + .5, my = (la) => .5 - Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / (2 * Math.PI);
const CITIES = { birmingham: [-1.9, 52.48], newcastle: [-1.61, 54.97], nantong: [120.89, 31.98] };
class World {
  constructor(cv, land) { this.cv = cv; this.t = 0; this.land = land.map((r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([mx(r[i] / 10), my(Math.max(-60, Math.min(80, r[i + 1] / 10)))]); return o; }); new ResizeObserver(() => requestAnimationFrame(() => { this.base = null; this.draw(); })).observe(cv); this.recs = Object.keys(CITIES).flatMap((c, k) => [...Array(16)].map((_, i) => ({ c, r: 9 + (i * 37 % 13) * 1.5, a: i * 2.4 + k, v: .35 + (i % 5) * .09 }))); }
  size() { const w = this.cv.clientWidth, h = this.cv.clientHeight, q = Math.min(2, devicePixelRatio || 1); if (!w || !h) return false; this.w = w; this.h = h; this.q = q; this.cv.width = Math.round(w * q); this.cv.height = Math.round(h * q); const p = this.pad ? this.pad() : { left: 20, right: 20, top: 20, bottom: 20 }, x0 = mx(-14), x1 = mx(134), y0 = my(66), y1 = my(8), s = Math.min((w - p.left - p.right) / (x1 - x0), (h - p.top - p.bottom) / (y1 - y0)); this.s = s; this.ox = p.left + (w - p.left - p.right - (x1 - x0) * s) / 2 - x0 * s; this.oy = p.top + (h - p.top - p.bottom - (y1 - y0) * s) / 2 - y0 * s; return true; }
  at(c) { const [a, b] = CITIES[c]; return [mx(a) * this.s + this.ox, my(b) * this.s + this.oy]; }
  ground() {                                                            // land as a field of dots, so the map says "place", not "territory"
    const b = this.base = document.createElement('canvas'); b.width = this.cv.width; b.height = this.cv.height; const c = b.getContext('2d'); c.scale(this.q, this.q); c.beginPath(); for (const r of this.land) r.forEach(([x, y], i) => (i ? c.lineTo(x * this.s + this.ox, y * this.s + this.oy) : c.moveTo(x * this.s + this.ox, y * this.s + this.oy))); c.fillStyle = css('--land'); c.fill('nonzero'); c.save(); c.clip('nonzero'); c.fillStyle = css('--landdot'); const g = 9; for (let y = 0; y < this.h; y += g) for (let x = (Math.round(y / g) % 2) * g / 2; x < this.w; x += g) { c.beginPath(); c.arc(x, y, 1.25, 0, 7); c.fill(); } c.restore();
  }
  arc(a, b, up) { const [x0, y0] = this.at(a), [x1, y1] = this.at(b), d = Math.hypot(x1 - x0, y1 - y0); return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 - d * up }; }
  on(q, u) { const v = 1 - u; return [v * v * q.x0 + 2 * v * u * q.cx + u * u * q.x1, v * v * q.y0 + 2 * v * u * q.cy + u * u * q.y1]; }
  tick(dt) { this.t += dt; this.draw(); }
  draw() {
    if (!this.base) { if (!this.size()) return; this.ground(); } const c = this.cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.drawImage(this.base, 0, 0); c.setTransform(this.q, 0, 0, this.q, 0, 0); const hot = css('--hot'), cool = css('--cool'), leaf = css('--leaf'), ink = css('--ink');
    [['birmingham', 'nantong', .34, leaf, 1], ['nantong', 'birmingham', -.12, cool, 1], ['newcastle', 'nantong', .25, leaf, .5], ['nantong', 'newcastle', -.03, cool, .5]].forEach(([a, b, up, col, w], k) => {
      const q = this.arc(a, b, a === 'nantong' ? -up : up); c.strokeStyle = col; c.globalAlpha = .3 * w + .12; c.lineWidth = 1.6; c.beginPath(); c.moveTo(q.x0, q.y0); c.quadraticCurveTo(q.cx, q.cy, q.x1, q.y1); c.stroke(); for (let i = 0; i < 7; i++) { const u = (this.t * .085 + i / 7 + k * .07) % 1; for (let j = 0; j < 7; j++) { const e = u - j * .007; if (e < 0) continue; const [x, y] = this.on(q, e); c.globalAlpha = (1 - j / 7) * w * Math.min(1, u * 9, (1 - u) * 9); c.fillStyle = col; c.beginPath(); c.arc(x, y, 3.1 - j * .3, 0, 7); c.fill(); } } });
    c.globalAlpha = 1; for (const r of this.recs) { const [x, y] = this.at(r.c), a = r.a + this.t * r.v; c.globalAlpha = .9; c.fillStyle = hot; c.beginPath(); c.arc(x + Math.cos(a) * r.r, y + Math.sin(a) * r.r * .8, 1.6, 0, 7); c.fill(); } c.globalAlpha = 1;
    for (const n of Object.keys(CITIES)) { const [x, y] = this.at(n), p = (this.t * .5 + n.length * .13) % 1; c.strokeStyle = ink; c.globalAlpha = (1 - p) * .6; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, 6 + p * 26, 0, 7); c.stroke(); c.globalAlpha = 1; c.fillStyle = ink; c.beginPath(); c.arc(x, y, 4.4, 0, 7); c.fill(); }
  }
}

return { CITIES, World };
})();
const __live = (() => {
// Live temperatures and local times for the three cities.
const { deg, clock, onLang } = __i18n;
const PLACES = [['birmingham', 52.48, -1.9, 'Europe/London'], ['newcastle', 54.97, -1.61, 'Europe/London'], ['nantong', 31.98, 120.89, 'Asia/Shanghai']];
function startLive() {
  let now = null; const show = () => { document.querySelectorAll('[data-live]').forEach((e) => { const [k, w] = e.dataset.live.split('.'), i = PLACES.findIndex((p) => p[0] === k), v = w === 'clock' ? clock(PLACES[i][3]) : now && now[i] != null ? deg(now[i], 1) : ''; if (e.textContent !== v) e.textContent = v; }); document.querySelectorAll('.livebit').forEach((e) => { e.hidden = !now; }); };
  const get = async () => { try { const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${PLACES.map((p) => p[1])}&longitude=${PLACES.map((p) => p[2])}&current=temperature_2m&timezone=auto`); if (!r.ok) return; now = (await r.json()).map((d) => d.current.temperature_2m); show(); } catch (e) { /* offline: the rest of the page does not need these */ } };
  window.CWR_LIVE = show; onLang(show); show(); get(); setInterval(show, 15000); setInterval(get, 900000);
}

return { startLive };
})();
const __atlas = (() => {
// The atlas: one screen, six views. Each view has a stage, a panel on the side and a timeline that plays.
const { PACE, unpackCity, nearest, summarise, choose } = __core;
const { t, num, pct, deg, month, onLang } = __i18n;
const { LiveMap, geo } = __livemap;
const { People } = __people;
const { Block } = __block;
const { StudyStage, phaseAt, PHASES } = __study;
const { World } = __world;
const VIEWS = ['day', 'risk', 'method', 'fair', 'study', 'china'];
const $ = (i) => document.getElementById(i), esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])), sc = (a, b, c, d) => (v) => c + (v - a) / (b - a) * (d - c), P = (p) => p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(''), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const big = (id, text, extra = '') => `<div class="big"><strong id="${id}"></strong>${extra}</div><p class="cap">${text}</p>`, row = (label, id, v = '') => `<div><dt>${label}</dt><dd id="${id}">${v}</dd></div>`, bar = (label, w, v, cls = '') => `<li class="${cls}"><span>${label}</span><i><b style="width:${w}%"></b></i><em>${v}</em></li>`;

function startAtlas(load, ev, bham, routes, land) {
  const cities = { birmingham: bham }, S = { view: 'day', play: !still, city: 'birmingham', aim: 'fair', min: 10, pace: 'old', mine: null, val: { day: still ? 15 : 12.6, risk: 2026, method: 0, fair: 60, study: still ? 18.6 : 0, china: 2026 }, until: null }, seen = {}; let back = 'loading', W = 0, H = 0, last = 0, txt = 0, chips = [], cache = {}, res = null, mstep = -1, ph = -1;
  const map = new LiveMap($('map'), { onSite: (s) => { if (S.view !== 'fair') return; const o = new Set(S.mine || openNow()); o.has(s) ? o.delete(s) : o.add(s); S.mine = [...o]; S.play = false; fair(); buttons(); }, onBackend: (b) => { back = b; note(); } }), people = new People($('walkers'), map), block = new Block($('block'), Object.fromEntries([...document.querySelectorAll('#blabels span')].map((e) => [e.dataset.k, e]))), study = new StudyStage($('study')), world = new World($('world'), land);
  const narrow = () => innerWidth < 960, rtl = () => document.documentElement.dir === 'rtl', side = (o) => (rtl() ? { ...o, left: o.right, right: o.left } : o); map.padding = () => (narrow() ? { top: 14, bottom: 14, left: 14, right: 14 } : side({ top: 34, bottom: $('dock').offsetHeight + 34, left: $('panel').offsetWidth + 64, right: 300 })); world.pad = () => (narrow() ? { top: 20, bottom: 20, left: 14, right: 14 } : side({ top: 40, bottom: $('dock').offsetHeight + 40, left: $('panel').offsetWidth + 50, right: 90 }));
  const TEN = PACE.old * 10, libs = [...Array(bham.sites.n).keys()].filter((i) => bham.sites.kind[i] < 2), F = ev.flat, d0 = F.time.findIndex((q) => q.startsWith('2026-06-25 00')), at = (a, h) => { const i = Math.min(d0 + Math.floor(h), a.length - 2), f = h % 1; return a[i] * (1 - f) + a[i + 1] * f; }; people.setRoutes(routes.libs); map.setCity(bham);

  // ---- which ward does each walker start in, for the labels on the map
  { const g = geo(bham), xy = g.pts.features.map((f) => f.geometry.coordinates), bins = new Map(); xy.forEach((p, j) => { const k = Math.round(p[0] * 300) + '/' + Math.round(p[1] * 500); (bins.get(k) || bins.set(k, []).get(k)).push(j); }); people.w.forEach((w, i) => { const lo = routes.libs[i][1] / 1e5, la = routes.libs[i][2] / 1e5; let b = 0, bd = 1e9; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const j of bins.get((Math.round(lo * 300) + u) + '/' + (Math.round(la * 500) + v)) || []) { const d = (xy[j][0] - lo) ** 2 + ((xy[j][1] - la) * 1.6) ** 2; if (d < bd) { bd = d; b = g.keep[j]; } } w.ward = bham.ward[b]; }); }
  const dayWard = summarise(bham, nearest(bham, libs), TEN).wardShare, wTot = new Float64Array(bham.wards.length); people.w.forEach((w) => { wTot[w.ward]++; });

  // ---- labels beside the map: a few wards, with a line to each
  function pickWards(c) { const R = rtl(), key = R ? 'pickR' : 'pickL'; if (c[key]) return c[key]; const n = c.wards.length, x = new Float64Array(n), y = new Float64Array(n), p = c.wardTotal, g = geo(c); for (let i = 0; i < c.n; i++) { x[c.ward[i]] += c.px[i] * c.p65[i]; y[c.ward[i]] += c.py[i] * c.p65[i]; } const A = [...Array(n).keys()].map((i) => ({ i, x: x[i] / p[i], y: y[i] / p[i] })), K = 7, out = []; for (let k = 0; k < K; k++) { const b = A.filter((q) => q.y >= c.h * (.06 + k * .126) && q.y < c.h * (.06 + (k + 1) * .126)); if (b.length) out.push(b.reduce((a, q) => ((R ? q.x < a.x : q.x > a.x) ? q : a))); } const [La, Lb] = c.lonlat, f = (m, u, v) => m[0] * u + m[1] * v + m[2] + m[3] * u * u + m[4] * u * v + m[5] * v * v; c[key] = out.map((q) => ({ i: q.i, ll: [f(La, q.x, q.y), f(Lb, q.x, q.y)] })); return c[key]; }
  function labels(on) { const box = $('chips'), sv = $('lines'); box.innerHTML = ''; sv.innerHTML = ''; chips = []; if (!on || narrow()) return; const c = cities[S.city]; chips = pickWards(c).map((q) => { const e = document.createElement('div'); e.className = 'chip'; e.innerHTML = `<span>${esc(c.wards[q.i].replace(/ & /g, ' and '))}</span><b></b>`; box.append(e); const l = document.createElementNS('http://www.w3.org/2000/svg', 'path'); sv.append(l); return { ...q, e, l, b: e.lastChild }; }); place(); }
  function place() { const v = map.view(); if (!v || !chips.length) return; const X = (lo) => (lo / 360 + .5 - v.x) * v.s + v.w / 2, Y = (la) => (.5 - Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / (2 * Math.PI) - v.y) * v.s + v.h / 2, box = geo(cities[S.city]).box, R = rtl(), edge = R ? Math.max(268, X(box[0][0]) - 34) : Math.min(v.w - 268, X(box[1][0]) + 34), nc = document.querySelector('.nowcard'), wall = $('panel').offsetWidth + 20;
    let y0 = nc && !nc.hidden && nc.offsetHeight ? nc.offsetTop + nc.offsetHeight + 30 : 12; chips.forEach((c) => { const x = X(c.ll[0]), y = Y(c.ll[1]), yy = Math.max(y0, y - 17), off = (R ? x > v.w - wall || edge > x - 20 : x < wall || edge < x + 20) || y < 0 || yy > v.h - $('dock').offsetHeight - 40; c.e.style.display = c.l.style.display = off ? 'none' : ''; if (off) return; y0 = yy + 42; c.e.style.transform = `translate(${(R ? edge - c.e.offsetWidth : edge).toFixed(0)}px,${yy.toFixed(0)}px)`; c.l.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}L${(edge + (R ? 16 : -16)).toFixed(1)} ${(yy + 17).toFixed(1)}H${edge.toFixed(1)}`); }); }
  function values(get) { chips.forEach((c) => { const v = get(c.i); c.b.textContent = pct(v); c.e.dataset.low = v < .05; }); } map.on(place);

  // ---- the views -----------------------------------------------------------
  const openNow = () => { const c = cities[S.city], n = Math.round(S.val.fair), ex = n === c.picks.p && S.min === 10 && S.pace === 'old'; return ex ? c.picks[S.aim === 'fair' ? 'fair' : 'best'] : order().slice(0, n); };
  const order = () => { const k = [S.city, S.aim, S.min, S.pace].join(), c = cities[S.city]; return (cache[k] = cache[k] || choose(c, c.max || 200, PACE[S.pace] * S.min, S.aim === 'fair' ? c.picks.rho : 0)); };
  const curve = () => { const k = 'c' + [S.city, S.aim, S.min, S.pace].join(), c = cities[S.city]; if (cache[k]) return cache[k]; const lim = PACE[S.pace] * S.min / 5, on = new Uint8Array(c.n), o = [0]; let s = 0; for (const p of order()) { for (let j = c.off[p]; j < c.off[p + 1]; j++) if (c.dist[j] <= lim && !on[c.idx[j]]) { on[c.idx[j]] = 1; s += c.p65[c.idx[j]]; } o.push(s / c.total.p65); } return (cache[k] = o); };
  function fair(animate = false) { const c = cities[S.city], m = PACE[S.pace] * S.min, o = S.mine || openNow(), best = nearest(c, o); res = summarise(c, best, m); map.show('reach', { open: o, best, metres: m, animate, shut: true }); values((i) => res.wardShare[i]); const q = (i, v) => { if ($(i)) $(i).textContent = v; }; q('f1', pct(res.share)); q('f2', num(Math.round((c.total.p65 - res.people) / 100) * 100)); q('f3', `${num(res.below)} / ${num(c.wards.length)}`); q('f4', `${c.wards[res.least]}, ${pct(res.wardShare[res.least])}`); q('d-val', t('ui.places', { n: num(o.length) })); }
  const V = {
    day: { min: 6, max: 24, speed: .75, loop: 8, stage: 'map', tab: 0,
      panel: () => `<h2>${t('hero.h')}</h2><p class="cap">${t('ui.day')}</p>${big('v1', t('ui.inside'), '<svg id="spark" viewBox="0 0 120 34" aria-hidden="true"></svg>')}<dl class="pair">${row(t('ui.out'), 'v2')}${row(t('ui.flat'), 'v3')}</dl><h3>${t('ui.within')}</h3><ul class="bars">${[...bham.reach.slice(0, 4).map((r) => r.old10), ev.park.birmingham].map((v, i) => bar(t('ui.k.' + i), v * 100, pct(v), i === 4 ? 'leaf' : '')).join('')}</ul><p class="fine">${t('ui.daynote')} <span id="mnote"></span></p>`,
      enter() { map.show('walk', { open: libs }); people.on = true; labels(true); }, leave() { people.clear(); }, label: (v) => ['25.06.2026', `${String(Math.floor(v) % 24).padStart(2, '0')}:${String(Math.floor(v % 1 * 6) * 10).padStart(2, '0')}`],
      set(v, slow) { const u = people.draw(v), inn = new Float64Array(bham.wards.length); if (!slow) return; people.w.forEach((w) => { const g = v < w.out ? 0 : v < w.out + 1.5 ? 0 : v < w.back ? 1 : 0; if (g) inn[w.ward]++; }); values((i) => (wTot[i] ? dayWard[i] * inn[i] / wTot[i] : 0)); $('v1').textContent = pct(.16 * u); $('v2').textContent = deg(at(F.outdoor, Math.min(v, 23.9))); const f = at(F.open.mid, Math.min(v, 23.9)); $('v3').textContent = deg(f); $('v3').className = f > 30 ? 'hot' : ''; const sp = []; for (let h = 6; h <= 24; h += .5) { let n = 0; for (const w of people.w) if (h >= w.out + 1.5 && h < w.back) n++; sp.push(n / people.w.length); } if (!S.spark) S.spark = sp; const a = S.spark.map((q, i) => [i / 36 * 120, 32 - q * 28]); $('spark').innerHTML = `<path d="${P(a)}L120 34L0 34Z" class="area"/><path d="${P(a)}" class="ln"/><circle cx="${(v - 6) / 18 * 120}" cy="${32 - u * 28}" r="3"/>`; },
      chart(w, h) { const x = sc(6, 24, 0, w), y = sc(18, 39, h - 20, 6), hr = [...Array(19).keys()].map((i) => i + 6), a = hr.map((q) => [x(q), y(at(F.open.mid, Math.min(q, 23.99)))]), b = hr.map((q) => [x(q), y(at(F.outdoor, Math.min(q, 23.99)))]); return `<rect x="${x(9)}" y="0" width="${x(17) - x(9)}" height="${h - 20}" class="band"/><text x="${(x(9) + x(17)) / 2}" y="13" class="mid soft">${t('ui.open')}</text><path d="${P(a)}L${w} ${h - 20}L0 ${h - 20}Z" class="hotarea"/><path d="${P(a)}" class="hotln"/><path d="${P(b)}" class="coolln"/><path d="M0 ${y(26)}H${w}" class="lim"/><text x="4" y="${y(26) - 4}">26°</text>` + [6, 9, 12, 15, 18, 21, 24].map((q) => `<text x="${x(q)}" y="${h - 5}" class="${q === 6 ? '' : q === 24 ? 'end' : 'mid'} soft">${String(q).padStart(2, '0')}:00</text>`).join(''); } },
    risk: { min: 1991, max: 2026, speed: 5, step: 1, stage: 'map', tab: 1,
      panel: () => { const mx = 5258; return `<h2>${t('s1.h')}</h2>${big('r1', t('ui.deaths'))}<h3>${t('ui.years')}</h3><ul class="bars hotbars">${ev.deaths.map(([y, v]) => bar(y, v / mx * 100, num(v), y === 2026 ? 'max' : '')).join('')}</ul><dl class="facts2"><div><dd>187</dd><dt>${t('ui.bham')}</dt></div><div><dd>${num(0)}</dd><dt>${t('ui.gap')}</dt></div></dl>`; },
      enter() { map.show('deaths'); labels(false); $('r1').textContent = num(5258); }, label: (v) => [t('ui.yearlab', { y: Math.round(v) }), `${num(ev.hours26.Birmingham[Math.round(v) - 1991][1])} ${t('ui.hours')}`], set() {},
      chart(w, h) { const D = ev.hours26.Birmingham, bw = w / D.length, y = sc(0, 270, h - 20, 6); return D.map(([a, v], i) => `<rect x="${i * bw + bw * .16}" y="${y(v)}" width="${bw * .68}" height="${Math.max(1, h - 20 - y(v))}" class="${a <= Math.round(S.val.risk) ? 'hotbar' : 'offbar'}"/>`).join('') + [1991, 2000, 2010, 2020, 2026].map((a) => `<text x="${(a - 1991 + .5) * bw}" y="${h - 5}" class="${a === 1991 ? '' : a === 2026 ? 'end' : 'mid'} soft">${a}</text>`).join(''); }, redraw: true, legend: () => `<li class="ramp"><i></i><span>40 – 330+</span></li><li>${t('ui.risk')}</li>` },
    method: { min: 0, max: 4, speed: .115, loop: 0, stage: 'block', tab: 2,
      panel: () => `<h2>${t('method.h')}</h2><p class="stepno" id="m0"></p><h3 class="step" id="m1"></h3><p class="body" id="m2"></p><div class="big"><strong id="m3" dir="ltr"></strong></div><p class="cap" id="m4"></p><h3>${t('ui.ladder')}</h3><ul class="bars" id="ladder">${ev.ladder.map((q, i) => bar(t('ui.l.' + i), q[1] / 36 * 100, num(q[1]), 'l' + i)).join('')}</ul><p class="fine">${t('ui.mnote')}</p>`,
      enter() { mstep = -1; labels(false); block.size(); }, label: (v) => { const s = Math.min(3, Math.floor(v)); return [s ? t('ui.step', { n: num(s) }) : t('ui.now0'), t('method.t' + s)]; },
      set(v) { const s = Math.min(3, Math.floor(v)); if (s === mstep) return; mstep = s; block.set(s); const i25 = [...Array(24).keys()].map((h) => d0 + h), pk = (k) => Math.max(...i25.map((i) => F[k].mid[i])); $('m0').textContent = s ? t('ui.step', { n: num(s) }) : t('ui.now0'); $('m1').textContent = t('method.t' + s); $('m2').textContent = t('method.d' + s); $('m3').textContent = s ? t('method.n' + s) : deg(pk('open')); $('m4').textContent = t('method.e' + s); document.querySelector('#blabels [data-k=flats]').textContent = `${t('method.lflats')}: ${deg(pk(s ? 'shade' : 'open'))}`; [...$('ladder').children].forEach((e, i) => e.classList.toggle('max', i === [0, 1, 3, 3][s])); },
      chart(w, h) { return [0, 1, 2, 3].map((i) => `<g class="seg${Math.min(3, Math.floor(S.val.method)) === i ? ' on' : ''}"><rect x="${i * w / 4 + 3}" y="6" width="${w / 4 - 6}" height="${h - 16}" rx="6"/><rect x="${i * w / 4 + 3}" y="6" width="${Math.max(0, Math.min(1, S.val.method - i)) * (w / 4 - 6)}" height="${h - 16}" rx="6" class="fill"/><text x="${(i + .5) * w / 4}" y="${h / 2 + 3}" class="mid strong">${t('method.t' + i)}</text></g>`).join(''); }, redraw: true },
    fair: { min: 0, max: 200, speed: 13, step: 1, stage: 'map', tab: 3,
      panel: () => `<h2>${t('method.fairh')}</h2><div class="ctl"><label>${t('ui.city')}<select id="f-city">${['birmingham', 'newcastle'].map((k) => `<option value="${k}"${S.city === k ? ' selected' : ''}>${t('city.' + k)}</option>`).join('')}</select></label></div><div class="seg2" role="group"><button type="button" data-a="most" aria-pressed="${S.aim === 'most'}">${t('ui.most')}</button><button type="button" data-a="fair" aria-pressed="${S.aim === 'fair'}">${t('ui.fair')}</button></div>${big('f1', t('ui.reach'))}<dl class="rows">${row(t('ui.left'), 'f2')}${row(t('ui.below'), 'f3')}${row(t('ui.least'), 'f4')}</dl><p class="body">${t('method.fairp')}</p><p class="fine">${t('ui.fairnote')}</p>`,
      enter() { labels(true); $('f-city').onchange = (e) => town(e.target.value); document.querySelectorAll('.seg2 button').forEach((b) => { b.onclick = () => { S.aim = b.dataset.a; S.mine = null; document.querySelectorAll('.seg2 button').forEach((q) => q.setAttribute('aria-pressed', q === b)); fair(); chart(); }; }); fair(true); }, label: (v) => [t('city.' + S.city), t('ui.places', { n: num(S.mine ? S.mine.length : Math.round(v)) })], set() { fair(); },
      chart(w, h) { const mxn = V.fair.max, x = sc(0, mxn, 0, w), y = sc(0, S.city === 'newcastle' ? .62 : .46, h - 20, 6), keep = S.aim, c = (a) => { S.aim = a; const q = curve(); S.aim = keep; return q.slice(0, mxn + 1).map((v, i) => [x(i), y(v)]); }, A = c('most'), B = c('fair'), on = keep === 'fair' ? B : A; return `<path d="${P(on)}L${on[on.length - 1][0]} ${h - 20}L0 ${h - 20}Z" class="area"/><path d="${P(A)}" class="${keep === 'most' ? 'ln' : 'ln dim'}"/><path d="${P(B)}" class="${keep === 'fair' ? 'ln' : 'ln dim'}"/>` + [0, .25, .5, .75, 1].map((q) => `<text x="${q * w}" y="${h - 5}" class="${q === 0 ? '' : q === 1 ? 'end' : 'mid'} soft">${num(Math.round(q * mxn))}</text>`).join(''); }, legend: () => `<li><i class="d out"></i>${t('ui.legendout')}</li><li><i class="d in"></i>${t('ui.legendin')}</li><li><i class="d place"></i>${t('map.place')}</li>` },
    study: { min: 0, max: 36, speed: .92, stage: 'study', tab: 4,
      panel: () => `<h2>${t('study.h')}</h2><p class="stepno" id="s0"></p><h3 class="step" id="s1"></h3><p class="body tall" id="s2"></p><ul class="groups"><li><i class="g0"></i>${t('study.g0')}</li><li><i class="g1"></i>${t('study.g1')}</li><li><i class="g2"></i>${t('study.g2')}</li></ul><h3>${t('study.mh')}</h3><ul class="list">${[1, 2, 3, 4].map((i) => `<li>${t('study.m' + i)}</li>`).join('')}</ul><p class="fine">${t('ui.snote')}</p>`,
      enter() { ph = -1; labels(false); }, label: (v) => { const k = Math.min(35, Math.floor(v)); return [t('study.month', { m: num(k + 1) }), month(2028, k)]; }, set(v) { study.set(v); const p = phaseAt(v), k = Math.min(35, Math.floor(v)); $('s0').textContent = `${t('study.month', { m: num(k + 1) })}, ${month(2028, k)}`; if (p === ph) return; ph = p; $('s1').textContent = t(`study.p${p + 1}h`); $('s2').textContent = t(`study.p${p + 1}`); },
      chart(w, h) { const x = sc(0, 36, 0, w); return [[5, 9], [17, 21.6], [29, 33.6]].map(([a, b]) => `<rect x="${x(a)}" y="6" width="${x(b) - x(a)}" height="${h - 26}" class="sum" rx="4"/>`).join('') + PHASES.slice(0, 7).map((a, i) => `<path d="M${x(a)} 6V${h - 20}" class="tickln"/>` + (w > 700 ? `<text x="${x(a) + 6}" y="${22 + (i % 2) * 17}">${t(`study.p${i + 1}h`)}</text>` : '')).join('') + [2028, 2029, 2030].map((y, i) => `<text x="${x(i * 12)}" y="${h - 5}" class="soft">${y}</text>`).join('') + [6, 16, 23].map((g) => `<path d="M${x(g)} ${h - 27}l6 6l-6 6l-6 -6z" class="gate"/>`).join(''); } },
    china: { min: 1991, max: 2026, speed: 4, step: 1, stage: 'world', tab: 5,
      panel: () => `<h2>${t('china.h')}</h2><p class="body">${t('china.p')}</p><h3 id="c0"></h3><ul class="bars" id="c1"></ul><h3>${t('ui.brings')}</h3><dl class="gives"><div><dt>${t('china.uk')}</dt><dd>${t('china.ukb')}</dd></div><div><dt>${t('china.cn')}</dt><dd>${t('china.cnb')}</dd></div></dl><p class="fine">${t('ui.exch')}</p>`,
      enter() { labels(false); world.base = null; names(); }, label: (v) => [t('ui.yearlab', { y: Math.round(v) }), t('china.chart')], set(v) { const y = Math.round(v), Q = [['nantong', 'Nantong', 'alert'], ['birmingham', 'Birmingham', 'hot'], ['newcastle', 'Newcastle upon Tyne', '']]; $('c0').textContent = `${t('ui.hours')}, ${y}`; $('c1').innerHTML = Q.map(([k, n, c]) => { const h = ev.hours26[n][y - 1991][1]; return bar(t('city.' + k), Math.log10(h + 1) / 3.5 * 100, num(h), c); }).join(''); },
      chart(w, h) { const x = sc(1991, 2026, 4, w - 4), y = (v) => sc(0, 3.5, h - 20, 6)(Math.log10(v + 1)); return [['Nantong', 'a1'], ['Birmingham', 'a2'], ['Newcastle upon Tyne', 'a3']].map(([n, c]) => `<path d="${P(ev.hours26[n].map(([a, v]) => [x(a), y(v)]))}" class="tri ${c}"/>`).join('') + [10, 100, 1000].map((v) => `<text x="4" y="${y(v) - 3}" class="soft">${num(v)}</text>`).join('') + [1991, 2000, 2010, 2020, 2026].map((a) => `<text x="${x(a)}" y="${h - 5}" class="${a === 1991 ? '' : a === 2026 ? 'end' : 'mid'} soft">${a}</text>`).join(''); }, legend: () => `<li><i class="d leaf"></i>${t('ui.method')}</li><li><i class="d in"></i>${t('ui.results')}</li>` } };
  function names() { const b = $('wnames'); b.innerHTML = ''; if (S.view !== 'china') return; ['birmingham', 'newcastle', 'nantong'].forEach((k) => { if (!world.s && !world.size()) return; const [x, y] = world.at(k), e = document.createElement('div'); e.className = 'chip'; e.innerHTML = `<span>${t('city.' + k)}</span><b data-live="${k}.temp"></b>`; b.append(e); e.style.transform = `translate(${x + 26 + e.offsetWidth > world.w ? x - e.offsetWidth - 14 : x + 18}px,${y + (k === 'birmingham' ? 8 : k === 'nantong' && narrow() ? 14 : -40)}px)`; }); window.CWR_LIVE?.(); }
  async function town(n) { if (!cities[n]) cities[n] = unpackCity(await load('data/' + n)); S.city = n; S.mine = null; cities[n].max = n === 'birmingham' ? 200 : 100; V.fair.max = cities[n].max; S.val.fair = cities[n].picks.p; map.setCity(cities[n]); if (S.view === 'fair') { labels(true); range(); fair(true); chart(); lab(); } }

  // ---- timeline, buttons, loop ---------------------------------------------
  const cur = () => V[S.view], range = () => { const r = $('range'), v = cur(); r.min = v.min; r.max = v.max; r.step = v.step || .02; r.value = S.val[S.view]; head(); }, head = () => { const v = cur(); $('head').style.left = (S.val[S.view] - v.min) / (v.max - v.min) * 100 + '%'; };
  function chart() { const b = $('track'); W = b.clientWidth; H = b.clientHeight; if (W && H) $('chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${cur().chart(W, H)}</svg>`; }
  const lab = () => { const [a, b] = cur().label(S.val[S.view]); $('d-lab').textContent = a; $('d-val').textContent = b; $('range').setAttribute('aria-valuetext', `${a}, ${b}`); };
  function buttons() { $('play').dataset.on = S.play; $('play').setAttribute('aria-label', S.play ? t('map.pause') : t('map.play')); $('play').title = S.play ? t('map.pause') : t('map.play'); }
  function note() { const e = $('mnote'); if (e) e.textContent = back === 'own' ? t('map.fallback') : back === 'loading' ? t('map.loading') : ''; }
  function show(n, keep) {
    const old = V[S.view]; if (!keep && old.leave) old.leave(); S.view = n; const v = V[n], stage = v.stage; document.documentElement.dataset.view = n; for (const s of ['map', 'walkers', 'block', 'study', 'world']) $(s).classList.toggle('on', s === stage || (s === 'walkers' && n === 'day')); $('blabels').hidden = stage !== 'block'; $('chips').hidden = $('lines').style.visibility = ''; $('zoom').hidden = stage !== 'map'; $('panel').innerHTML = v.panel(); $('panel').scrollTop = 0; $('legend').innerHTML = (v.legend || V.day.legend || (() => ''))();
    if (n !== 'china') $('wnames').innerHTML = ''; if (stage === 'map' && n !== 'fair' && S.city !== 'birmingham') { S.city = 'birmingham'; map.setCity(bham); } if (!keep && !seen[n] && !still) { seen[n] = 1; if (n === 'fair') { S.until = S.val.fair; S.val.fair = 0; } if (n === 'risk' || n === 'china') S.val[n] = 1991; S.play = true; } else if (!keep) S.play = !still && (n === 'day' || n === 'method'); v.enter(); range(); chart(); v.set(S.val[n], true); lab(); buttons(); note(); document.querySelectorAll('#tabs button').forEach((b, i) => { b.setAttribute('aria-selected', VIEWS[i] === n); b.tabIndex = VIEWS[i] === n ? 0 : -1; if (VIEWS[i] === n && narrow()) { const p = $('tabs'); p.scrollLeft = b.offsetLeft - (p.clientWidth - b.offsetWidth) / 2; } }); if (!keep) { try { history.replaceState(null, '', '#' + n); } catch { /* some hosts block this */ } }
  }
  V.day.legend = () => `<li><i class="d out"></i>${t('ui.legendout')}</li><li><i class="d in"></i>${t('ui.legendin')}</li><li><i class="ln2 hot"></i>${t('ui.flat')}</li><li><i class="ln2 cool"></i>${t('ui.out')}</li>`; V.method.legend = V.study.legend = () => '';
  $('range').oninput = (e) => { S.play = false; S.until = null; S.mine = null; S.val[S.view] = +e.target.value; cur().set(S.val[S.view], true); head(); lab(); if (cur().redraw) chart(); buttons(); }; $('play').onclick = () => { const v = cur(); if (!S.play && S.val[S.view] >= v.max - .01) S.val[S.view] = v.min; S.play = !S.play; S.until = null; S.mine = null; buttons(); };
  const tabs = [...document.querySelectorAll('#tabs button')]; tabs.forEach((b, i) => { b.onclick = () => show(VIEWS[i]); b.onkeydown = (e) => { const r = document.documentElement.dir === 'rtl', d = { ArrowRight: r ? -1 : 1, ArrowLeft: r ? 1 : -1 }[e.key]; if (d) { e.preventDefault(); const j = (i + d + 6) % 6; show(VIEWS[j]); tabs[j].focus(); } }; }); $('z-in').onclick = () => map.zoom(1.7); $('z-out').onclick = () => map.zoom(1 / 1.7); $('z-fit').onclick = () => map.fit();
  map.onHover = (s, x, y) => { const e = $('tip'), c = cities[S.city]; if (s < 0 || S.view !== 'fair') { e.hidden = true; return; } e.textContent = c.sites.name[s] || c.kinds[c.sites.kind[s]]; e.hidden = false; e.style.transform = `translate(${x + 14}px,${y - 36}px)`; };
  let vis = true; new IntersectionObserver((e) => { vis = e[0].isIntersecting; }).observe($('atlas')); new ResizeObserver(() => requestAnimationFrame(() => { chart(); place(); names(); })).observe($('track'));
  let wide = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - wide) > 30) { wide = innerWidth; setTimeout(() => { map.fit(false); labels(S.view === 'day' || S.view === 'fair'); if (S.view === 'fair') fair(); }, 200); } });
  function loop(now) { const dt = Math.min(.08, (now - last) / 1000); last = now; requestAnimationFrame(loop); if (!vis) return; const n = S.view, v = cur(); if (n === 'method') block.tick(dt); if (n === 'china') world.tick(dt); if (!S.play) return; const o = S.val[n]; let q = o + dt * v.speed; if (S.until != null && q >= S.until) { q = S.until; S.until = null; S.play = false; buttons(); } if (q >= v.max) { if (v.loop != null) q = v.loop; else { q = v.max; S.play = false; buttons(); } } S.val[n] = q; const slow = now - txt > 110; if (slow) txt = now; if (!v.step || Math.round(q) !== Math.round(o) || !S.play) { v.set(q, slow); if (v.redraw) chart(); } else if (n === 'day') v.set(q, slow); head(); if (slow || !S.play) { lab(); $('range').value = q; } }
  const h = (window.CWR_START && window.CWR_START.view) || location.hash.slice(1); show(VIEWS.includes(h) ? h : 'day'); let dir = ''; onLang(() => { mstep = ph = -1; if (dir !== document.documentElement.dir) { dir = document.documentElement.dir; requestAnimationFrame(() => { map.fit(false); world.base = null; world.draw(); block.size(); block.draw(); place(); names(); }); } show(S.view, true); if (S.view === 'day') people.on = true; }); if (still) { world.draw(); block.draw(); } else requestAnimationFrame((n) => { last = n; loop(n); });
  return { show, theme() { map.restyle(); world.base = null; if (S.view === 'day') people.draw(S.val.day); if (still) { world.draw(); block.draw(); } } };
}

return { VIEWS, startAtlas };
})();
const __app = (() => {
const { unpackCity, breakEven } = __core;
const { LANGS, setLang, firstLang, t, lang, onLang, num, pct, gbp } = __i18n;
const { startLive } = __live;
const { startAtlas } = __atlas;
const $ = (i) => document.getElementById(i), load = (n) => (window.CWR_DATA && window.CWR_DATA[n] ? Promise.resolve(window.CWR_DATA[n]) : new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'assets/web/' + n.replace('/', '-') + '.js'; e.onload = () => (window.CWR_DATA && window.CWR_DATA[n] ? ok(window.CWR_DATA[n]) : no(new Error('Empty: ' + n))); e.onerror = () => no(new Error('Missing: ' + n)); document.head.append(e); }));
window.CWR_OK = 1;                                                    // tells the page that this browser can run the site
const part = (name, f) => { try { return f(); } catch (e) { console.error(name, e); return null; } };       // one broken part never stops the rest
function fail(e) { console.error(e); const m = $('fatal'); m.hidden = false; m.textContent = t('error') === 'error' ? 'The page could not load its data. Reload it, or check that the whole folder was copied.' : t('error'); }
function startCost() {
  const val = () => ({ u: +$('users').value, p: +$('place').value, h: +$('home').value, r: +$('prot').value / 100 }), go = () => { const v = val(), n = Math.ceil(breakEven(v.p, v.h, v.r) - 1e-9), a = v.h, b = v.p / (v.u * v.r), m = Math.max(a, b); $('o-users').textContent = num(v.u); $('o-place').textContent = gbp(v.p); $('o-home').textContent = gbp(v.h); $('o-prot').textContent = pct(v.r); $('cost-line').textContent = t(v.u >= n ? 'cost.yes' : 'cost.no', { n: num(n), u: num(v.u) }); $('cost-bars').innerHTML = [[t('cost.a'), a, 'hot'], [t('cost.b'), b, '']].map(([l, x, c]) => `<li class="${c}"><span>${l}</span><i><b style="width:${x / m * 100}%"></b></i><em>${gbp(x)}</em></li>`).join(''); }; ['users', 'place', 'home', 'prot'].forEach((i) => { $(i).oninput = go; }); onLang(go); go();
}
// A link to this view, in this language. Inside Streamlit the page is framed, so the app tells us its own address.
function shareLink() { const h = document.documentElement, v = h.dataset.view || 'day', th = h.dataset.theme === 'light' ? '&theme=light' : ''; if (window.CWR_URL) return `${window.CWR_URL.replace(/[?#].*$/, '').replace(/\/?$/, '/')}?view=${v}&lang=${lang()}${th}`; return `${location.href.replace(/[?#].*$/, '')}?lang=${lang()}${th}#${v}`; }
// Links within the page scroll instead of navigating, which a framed page would get wrong.
document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href^="#"]'), el = a && document.getElementById(a.getAttribute('href').slice(1)); if (!el) return; e.preventDefault(); const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; if (el.id === 'top') scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); else el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); });
async function main() {
  const q = new URLSearchParams(location.search), box = $('langs'), sel = $('lang-sel'); let atlas = null; LANGS.forEach(([c, s, n]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s; b.lang = c; b.title = n; b.setAttribute('aria-label', n); b.onclick = () => setLang(c, load).catch(fail); box.append(b); sel.add(new Option(n, c)); }); sel.onchange = () => setLang(sel.value, load).catch(fail); onLang(() => { [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', LANGS[i][0] === lang())); sel.value = lang(); });
  const theme = (v) => { document.documentElement.dataset.theme = v; if (atlas) atlas.theme(); }; if (((window.CWR_START && window.CWR_START.theme) || q.get('theme')) === 'light') theme('light'); $('theme').onclick = () => theme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  await setLang(firstLang(), load).catch(fail); part('live', startLive); part('cost', startCost);
  $('share').onclick = async () => { const u = shareLink(); try { if (navigator.share && innerWidth < 960) { await navigator.share({ title: document.title, url: u }); return; } await navigator.clipboard.writeText(u); } catch (e) { const i = document.createElement('input'); i.value = u; document.body.append(i); i.select(); try { document.execCommand('copy'); } catch (z) { /* nothing more to try */ } i.remove(); } $('share-t').textContent = t('ui.copied'); setTimeout(() => { $('share-t').textContent = t('ui.share'); }, 1800); };
  const [ev, bham, routes, land] = await Promise.all([load('data/evidence'), load('data/birmingham'), load('data/routes').catch(() => ({ birmingham: { libs: [] } })), load('data/land').catch(() => [])]); atlas = part('atlas', () => startAtlas(load, ev, unpackCity(bham), routes.birmingham, land)); if (!atlas) throw new Error('The map could not start.'); window.CWR_LIVE?.(); document.documentElement.dataset.ready = '1';
}
main().catch(fail);

return {  };
})();
}());

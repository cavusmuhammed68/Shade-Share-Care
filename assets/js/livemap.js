// Our own map is drawn at once, on a plain canvas that every browser supports. The live street map
// (OpenFreeMap through MapLibre) loads in the background and takes over when it is ready. Browsers
// that cannot use the graphics card get live OpenStreetMap images behind our own drawing instead.
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const merc = (lo, la) => [lo / 360 + .5, .5 - Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / (2 * Math.PI)];
const undelta = (a) => { const o = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([x, y]); } return o; };
const LIVE = 'https://tiles.openfreemap.org/styles/positron', NT = [[120.72, 31.88], [121.02, 32.08]];

export function geo(c) {                                               // packed city grid to longitude and latitude, once per city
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

export class LiveMap {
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

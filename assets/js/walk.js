// The walk: one screen tall, moved by the page's own scroll. 547 metres, ten minutes at 3.28 km/h.
import { C, tree, sail, bench, tap, flats, refuge, heatColour } from './art.js';
import { PACE } from './core.js';
const M = 9, METRES = 547, X0 = 440, H = 560, G = 486, OPEN = 9, CLOSE = 17;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), mixc = (a, b, t) => 'rgb(' + hex(a).map((v, i) => Math.round(v * (1 - t) + hex(b)[i] * t)).join(' ') + ')';
const SKY = [[8, '#CDE2F6', '#FFF6DC'], [12, '#FFEFB8', '#FFFAE6'], [15, '#FFE394', '#FFF4CF'], [18, '#FFCB6B', '#FFE8B5'], [20, '#F6A25A', '#FFD9A0'], [21, '#B9739A', '#F7B27A'], [22, '#33427A', '#7C7DB4']];
const skyAt = (h) => { const i = Math.max(1, SKY.findIndex((k) => k[0] >= h)), a = SKY[i - 1], b = SKY[i], t = (h - a[0]) / (b[0] - a[0]); return [mixc(a[1], b[1], t), mixc(a[2], b[2], t)]; };
const limb = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

function walker(ph) {
  const s = Math.sin(ph), leg = (q, c) => { const a = q * 0.42, kx = -3 + Math.sin(a) * 18, ky = -36 + Math.cos(a) * 18, b = a - Math.max(0, -q) * 0.35; return limb(`M-3 -36L${kx} ${ky}L${kx + Math.sin(b) * 18} ${Math.min(-1, ky + Math.cos(b) * 18)}`, c, 9); };
  const st = 22 + Math.max(-6, s * 7);
  return `<g transform="translate(0 ${-Math.abs(Math.cos(ph)) * 1.4})">${leg(-s, '#7E0D20')}${limb('M1 -64L-3 -40', C.alert, 20)}${leg(s, C.alert)}${limb('M18 -46L' + st + ' -1', '#6B4A2B', 3.2)}${limb('M3 -62L17 -45', '#A60F28', 7)}<circle cx="3" cy="-81" r="9.5" fill="#C98F6B"/><path d="M-6.8 -80a9.8 9.8 0 0 1 15 -8.3c-4 1.2-8.2 2.5-9.4 8.8z" fill="#EDEFF4"/><circle cx="-7.5" cy="-81" r="4.6" fill="#EDEFF4"/></g>`;
}
function terrace(from, to) {                                          // sun-bleached brick houses behind the pavement
  const wall = ['#F3D9BC', '#EFCFAE', '#F6E0C6', '#ECC9A8'], door = [C.shade, C.ink, '#7030A0', C.leaf, C.alert]; let o = '', i = 0;
  for (let x = from; x < to; i++) {
    if (i % 9 === 8) { o += `<g transform="translate(${x + 60} ${G - 6}) scale(.8)" opacity=".5"><path d="M-6 0V-70H6V0z" fill="#8B6A4A"/><circle cy="-100" r="40" fill="#A9C79F"/></g>`; x += 130; continue; }
    const w = 104, h = 150 + (i * 37 % 3) * 8, y = G - 8 - h, c = wall[i * 5 % 4];
    o += `<path d="M${x} ${y}h${w}v${h}h-${w}z" fill="${c}"/><path d="M${x - 3} ${y}L${x + 14} ${y - 42}H${x + w - 14}L${x + w + 3} ${y}z" fill="#C9A78A"/><path d="M${x + w - 26} ${y - 62}h14v24h-14z" fill="#B99478"/>` + [[16, 20], [62, 20], [62, h - 74]].map(([a, b]) => `<rect x="${x + a}" y="${y + b}" width="27" height="38" fill="#FFFDF6"/><path d="M${x + a} ${y + b + 19}h27" stroke="${c}" stroke-width="2.5"/>`).join('') + `<path d="M${x + 16} ${y + h}v-66h27v66z" fill="${door[i * 3 % 5]}" opacity=".62"/>`;
    x += w;
  }
  return o;
}
export function startWalk(ev) {
  const $ = (id) => document.getElementById(id), world = $('world'), sec = $('walk'), end = X0 + METRES * M, T = ev.flat, at = (h) => T.time.findIndex((t) => t.startsWith(`2026-06-25 ${String(h).padStart(2, '0')}`));
  let ticks = ''; for (let m = 50; m < METRES; m += 50) ticks += `<path d="M${X0 + m * M} ${G + 18}v14" stroke="#14213D" stroke-width="3"/><text x="${X0 + m * M}" y="${G + 58}" text-anchor="middle" font-size="21" font-weight="700" fill="#14213D">${m} m</text>`;
  let green = '', shadow = ''; const kinds = ['sail', 'tree', 'bench', 'tree', 'tap', 'tree'];
  for (let i = 0, x = X0 + 210; x < end - 260; i++, x += 262) { const k = kinds[i % 6], w = 214; shadow += `<path d="M${x - 24} ${G + 2}h${w}l-26 14h-${w}z"/>`; green += `<g class="sprout" style="transition-delay:${(i % 8) * 45}ms">${k === 'sail' ? sail(x, G + 2, 215, 196) + bench(x + 70, G + 2, 1.05) : k === 'tree' ? tree(x + 70, G + 4, 1.18, false) : k === 'bench' ? tree(x + 40, G + 4, 1.05, false) + bench(x + 100, G + 2, 1.05) : tap(x + 60, G + 2, 1.1) + tree(x + 140, G + 4, 1.1, false)}</g>`; }
  world.innerHTML = `<style>.sprout{transform-box:fill-box;transform-origin:50% 100%;transform:scale(0);transition:transform .55s cubic-bezier(.2,1.3,.4,1)} .is-shaded .sprout{transform:none} .floorshade{opacity:0;transition:opacity .5s} .is-shaded .floorshade{opacity:1}</style><svg id="w-svg" preserveAspectRatio="xMinYMax slice" font-family="Archivo,Arial,sans-serif"><defs><linearGradient id="w-sky" x1="0" y1="0" x2="0" y2="1"><stop id="w-s0" offset="0"/><stop id="w-s1" offset="1"/></linearGradient></defs><rect id="w-bg" x="-2000" y="-2000" width="9000" height="${2000 + H}" fill="url(#w-sky)"/><g id="w-sun"></g><g id="w-far" opacity=".5"></g><g id="w-move"><g>${terrace(X0 + 120, end - 190)}</g><rect x="-400" y="${G - 8}" width="${end + 1800}" height="26" fill="#FFE08A"/><rect x="-400" y="${G + 18}" width="${end + 1800}" height="300" fill="#FFC93C"/><path d="M-400 ${G + 18}H${end + 1400}" stroke="#14213D" stroke-width="3"/><g class="floorshade" fill="${C.shade}" fill-opacity=".62">${shadow}</g>${ticks}<g id="w-flats"></g><g id="w-ref"></g>${green}</g><g id="w-her"></g></svg>`;
  const svg = $('w-svg'); let far = ''; for (let i = 0; i < 46; i++) { const w = 60 + (i * 53 % 70), h = 90 + (i * 97 % 150); far += `<rect x="${i * 118 - 100}" y="${G - 20 - h}" width="${w}" height="${h}" fill="#F0C98F"/>`; } $('w-far').innerHTML = far;
  let vw = 1200, off = 0, scale = 1, hour = 15, P = 0;
  const size = () => { const r = $('stage').getBoundingClientRect(), hudH = innerWidth < 760 ? $('hud').offsetHeight + 14 : 0; const h = Math.max(260, r.height - hudH); scale = h / (H + 10); if (innerWidth < 760) scale = Math.min(scale, .78); vw = r.width / scale; const vh = r.height / scale; svg.setAttribute('viewBox', `0 ${H + 10 + hudH / scale - vh} ${vw} ${vh}`); $('w-bg').setAttribute('y', H - vh - 40 - 400); $('w-bg').setAttribute('height', vh + 440); off = vw * (innerWidth < 760 ? .34 : .3); };
  const setHour = () => {
    const i = at(hour), flat = T.open.mid[i], out = T.outdoor[i], open = hour >= OPEN && hour < CLOSE, [a, b] = skyAt(hour); $('w-s0').setAttribute('stop-color', a); $('w-s1').setAttribute('stop-color', b);
    $('w-flats').innerHTML = flats(30, G + 2, { bays: 4, floors: 2, bw: 86, fh: 76, home: [3, 0], heat: Math.min(1, Math.max(.15, (flat - 24) / 13)) });
    $('w-ref').innerHTML = `<g transform="translate(${end - 175} ${G + 2}) scale(1.16)">${refuge(0, 0, { w: 302, open })}</g><path d="M${end + 232} ${G + 2}V${G - 118}" stroke="${C.ink}" stroke-width="6"/><g transform="translate(${end + 180} ${G - 152})"><rect width="104" height="40" fill="${open ? C.leaf : C.alert}"/><text x="52" y="28" text-anchor="middle" font-size="22" font-weight="800" fill="#fff">${open ? 'Open' : 'Closed'}</text></g>`;
    $('h-hour').textContent = `${hour}:00`; $('h-air').textContent = `${Math.round(out)}°C`; draw();
  };
  const note = () => {
    const i = at(hour), flat = Math.round(T.open.mid[i]), open = hour >= OPEN && hour < CLOSE, sh = $('shade').checked;
    if (P < .03) return `In our model, her flat is at ${flat}°C.`;
    if (P < .965) return hour >= 21 ? 'The sun is down. The street is still warm.' : sh ? 'Shade, seats and water. Tree shade can feel 3 to 5°C cooler.' : 'No shade, nowhere to sit, no water.';
    return open ? 'She has made it. This library is open until 17:00.' : hour >= CLOSE ? `The library closed at 17:00. In our model, her flat is still at ${flat}°C.` : 'The library opens at 9:00.';
  };
  const draw = () => {
    const m = P * METRES, x = X0 + m * M, tx = Math.min(off - x, 0) + 0; const start = Math.min(X0 - 40, off); const cam = start - x; const camX = P < 1 ? cam : cam;
    $('w-move').setAttribute('transform', `translate(${camX} 0)`); $('w-far').setAttribute('transform', `translate(${camX * .35} 0)`); $('w-her').setAttribute('transform', `translate(${start} ${G + 8}) scale(1.42)`); $('w-her').innerHTML = walker(m * 2.6);
    const t = (hour - 6) / 15, sx = vw * (.34 + .56 * t), sy = 210 - Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 190 + (hour > 19 ? (hour - 19) * 90 : 0); $('w-sun').innerHTML = hour < 21 ? `<circle cx="${sx}" cy="${sy}" r="92" fill="${C.sun}" opacity=".28"/><circle cx="${sx}" cy="${sy}" r="58" fill="${hour > 18 ? '#FF9A3D' : '#FFB81C'}"/>` : `<circle cx="${vw * .8}" cy="70" r="26" fill="#FFF8E1"/>`;
    const min = m / PACE.old, pl = m / PACE.plan, f = (q) => q < .95 ? `${Math.round(q * 60)} s` : `${Math.floor(q + 1e-6)} min${q < 9.95 && Math.round((q % 1) * 60) ? ' ' + Math.round((q % 1) * 60) + ' s' : ''}`;
    $('h-dist').textContent = `${Math.round(m)} m`; $('h-time').textContent = m < 1 ? '0 min' : f(min); $('h-plan').textContent = m < 1 ? '0 min' : f(pl); const s = note(); if ($('h-note').textContent !== s) $('h-note').textContent = s;
    const w = 62 + 63 * P; const hl = $('headline').style; hl.setProperty('--stretch', w + '%'); hl.setProperty('--wdth', w); $('lede').style.opacity = P > .04 ? 0 : 1; document.querySelector('.intro').style.color = hour >= 21 ? '#fff' : '';
  };
  const scroll = () => { const r = sec.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight) / .94)); if (Math.abs(p - P) > 1e-5) { P = p; draw(); } document.querySelector('.top').classList.toggle('solid', r.bottom < 80); };
  $('shade').addEventListener('change', () => { svg.classList.toggle('is-shaded', $('shade').checked); draw(); }); $('hour').addEventListener('input', (e) => { hour = +e.target.value; setHour(); });
  addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', () => { size(); draw(); scroll(); }); size(); setHour(); scroll();
}

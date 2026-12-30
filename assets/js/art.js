// Small drawing kit for the street scene. Every function returns an SVG string.
// Used by the hero on the website and by the printed concept figure.
export const C = { ink: '#14213D', sun: '#FFC93C', noon: '#F5872B', alert: '#C8102E', shade: '#2454C7', sky: '#AFC6F5', leaf: '#3C9D5B', stone: '#D9DEE8', paper: '#FFFFFF' };
const L = (d, c, w, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;

export function person(x, y, { s = 1, dir = 1, coat = C.ink, stick = false, frame = false, sit = false, skin = '#C98F6B', hair = '#EDEFF4' } = {}) {
  const head = `<circle cx="3" cy="-81" r="9.5" fill="${skin}"/><path d="M-6.8 -80a9.8 9.8 0 0 1 15 -8.3c-4 1.2-8.2 2.5-9.4 8.8z" fill="${hair}"/><circle cx="-7.5" cy="-81" r="4.6" fill="${hair}"/>`;
  if (sit) return `<g transform="translate(${x} ${y}) scale(${s * dir} ${s})">${L('M-1 -46L-4 -24', coat, 19)}${L('M-4 -20L15 -20L17 0', coat, 9)}${L('M0 -42L13 -30', coat, 7)}<g transform="translate(-2 20)">${head}</g></g>`;
  const walk = L('M-3 -36L-13 -1', coat, 9) + L('M-3 -36L9 -1', coat, 9) + L('M1 -64L-3 -40', coat, 20) + L('M3 -62L17 -45', coat, 7);
  const aid = stick ? L('M18 -46L25 -1', '#6B4A2B', 3.2) : frame ? L('M18 -46L22 -46L30 -2M22 -46L16 -2M19 -22L27 -22', '#7B8496', 2.8) + '<circle cx="30" cy="-2" r="3.4" fill="#7B8496"/><circle cx="16" cy="-2" r="3.4" fill="#7B8496"/>' : '';
  return `<g transform="translate(${x} ${y}) scale(${s * dir} ${s})">${aid}${walk}${head}</g>`;
}
export function tree(x, y, s = 1, shadow = true) {
  return `<g transform="translate(${x} ${y}) scale(${s})">${shadow ? `<ellipse cx="34" cy="4" rx="92" ry="9" fill="${C.shade}" opacity=".5" style="mix-blend-mode:multiply"/>` : ''}<path d="M-6 0L-4 -92L5 -92L7 0z" fill="#6B4A2B"/><g fill="#2B7C5C"><circle cx="-34" cy="-122" r="36"/><circle cx="34" cy="-126" r="39"/><circle cx="0" cy="-158" r="44"/><circle cx="0" cy="-112" r="34"/></g><g fill="${C.leaf}"><circle cx="-36" cy="-130" r="31"/><circle cx="31" cy="-135" r="33"/><circle cx="-2" cy="-163" r="40"/><circle cx="-4" cy="-128" r="28"/></g><g fill="#fff" opacity=".13"><circle cx="-14" cy="-176" r="20"/><circle cx="-44" cy="-138" r="13"/></g></g>`;
}
export function sail(x, y, w = 190, h = 150) {
  const a = x, b = x + w;
  return `<g><path d="M${a + 18} ${y + 3}H${b + 60}L${b + 20} ${y + 13}H${a - 10}z" fill="${C.shade}" opacity=".5" style="mix-blend-mode:multiply"/>${L(`M${a} ${y}V${y - h}M${b} ${y}V${y - h * .78}`, C.ink, 4)}<path d="M${a} ${y - h}Q${x + w * .5} ${y - h * .78} ${b} ${y - h * .78}Q${x + w * .62} ${y - h * .6} ${x + w * .56} ${y - h * .47}Q${x + w * .32} ${y - h * .72} ${a} ${y - h}z" fill="${C.shade}"/><path d="M${a} ${y - h}Q${x + w * .32} ${y - h * .72} ${x + w * .56} ${y - h * .47}Q${x + w * .44} ${y - h * .72} ${b} ${y - h * .78}Q${x + w * .5} ${y - h * .78} ${a} ${y - h}z" fill="#fff" opacity=".16"/></g>`;
}
export const bench = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${L('M0 -22H74M0 -40H74M8 -22V0M66 -22V0M4 -22V-42M70 -22V-42', '#7A5230', 5)}</g>`;
export const tap = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-9" y="-50" width="18" height="50" rx="4" fill="${C.ink}"/>${L('M9 -42H20V-34', C.ink, 5)}<path d="M20 -30c5 7 6 9 6 12a6 6 0 0 1-12 0c0-3 1-5 6-12z" fill="${C.shade}"/></g>`;
export const sunDisc = (x, y, r) => `<g><circle cx="${x}" cy="${y}" r="${r * 1.75}" fill="${C.sun}" opacity=".22"/><circle cx="${x}" cy="${y}" r="${r * 1.35}" fill="${C.sun}" opacity=".38"/><circle cx="${x}" cy="${y}" r="${r}" fill="${C.sun}"/></g>`;

const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
export const heatColour = t => t < .5 ? mix('#FFE7A8', '#F5872B', t * 2) : mix('#F5872B', '#B3122B', (t - .5) * 2);

export function flats(x, y, { bays = 4, floors = 4, bw = 84, fh = 82, lounge = true, home = [1, 2], heat = .8 } = {}) {
  const W = bays * bw + 28, H = floors * fh + (lounge ? 100 : 0) + 18; let o = `<g transform="translate(${x} ${y - H})"><rect width="${W}" height="${H}" fill="#E9C9A9"/><rect width="${W}" height="${H}" fill="${C.noon}" opacity=".14"/><rect x="-6" y="-8" width="${W + 12}" height="14" fill="${C.ink}"/>`;
  for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
    const wx = 14 + b * bw + 12, wy = 20 + f * fh, t = heat * (1 - f * .17) * (.86 + .14 * ((b * 7 + f * 3) % 4) / 3), me = home && home[0] === b && home[1] === f;
    o += `<rect x="${wx}" y="${wy}" width="${bw - 24}" height="${fh - 26}" fill="${me ? heatColour(.92) : heatColour(t)}"/>` + (me ? person(wx + 28, wy + fh - 27, { s: .62, sit: true, coat: C.ink }) : `<path d="M${wx + (bw - 24) / 2} ${wy}V${wy + fh - 26}" stroke="#fff" stroke-width="2.5" opacity=".55"/>`) + `<rect x="${wx}" y="${wy}" width="${bw - 24}" height="${fh - 26}" fill="none" stroke="#fff" stroke-width="${me ? 5 : 3}"/>`;
  }
  if (lounge) { const ly = H - 96; o += `<rect x="14" y="${ly}" width="${W - 28}" height="82" fill="${C.sky}"/>${[52, 108, 176, 232, 292].filter(q => q < W - 40).map((q, i) => person(q, ly + 82, { s: .66, sit: true, dir: i % 2 ? -1 : 1, coat: [C.shade, C.ink, '#7030A0', C.leaf, C.ink][i], skin: ['#C98F6B', '#8A5A3C', '#E3B493', '#6E4630', '#C98F6B'][i] })).join('')}<rect x="14" y="${ly}" width="${W - 28}" height="82" fill="none" stroke="#fff" stroke-width="4"/><path d="M4 ${ly - 6}H${W + 34}L${W + 18} ${ly + 16}H12z" fill="${C.shade}"/>`; }
  return o + '</g>';
}
export function refuge(x, y, { w = 300, open = true, label = 'LIBRARY' } = {}) {
  const inside = open ? C.sky : '#8E97A8';
  return `<g transform="translate(${x} ${y})"><path d="M-14 -190L${w / 2} -262L${w + 14} -190z" fill="${C.ink}"/><rect y="-192" width="${w}" height="192" fill="#C7D3E8"/><rect y="-192" width="${w}" height="26" fill="${C.ink}" opacity=".9"/><text x="${w / 2}" y="-172.5" text-anchor="middle" font-size="19" font-weight="700" fill="#fff" letter-spacing="2">${label}</text>${[22, w - 92].map(q => `<path d="M${q} 0V-104a35 35 0 0 1 70 0V0z" fill="${inside}"/><path d="M${q} 0V-104a35 35 0 0 1 70 0V0" fill="none" stroke="#fff" stroke-width="4"/>`).join('')}<path d="M${w / 2 - 36} 0V-118H${w / 2 + 36}V0z" fill="${inside}" stroke="#fff" stroke-width="4"/>${open ? person(44, 0, { s: .72, sit: true, coat: '#7030A0', skin: '#8A5A3C' }) + person(72, 0, { s: .72, sit: true, dir: -1, coat: C.leaf }) + person(w - 66, 0, { s: .72, sit: true, coat: C.shade, skin: '#E3B493' }) + person(w - 38, 0, { s: .72, sit: true, dir: -1, coat: C.ink, skin: '#6E4630' }) : ''}</g>`;
}

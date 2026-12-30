// The study as a stage: 24 neighbourhoods, 20 people in each, three groups, 36 months.
import { t, num, onLang } from './i18n.js';
const TOWNS = [['birmingham', 9], ['newcastle', 3], ['nantong', 12]];
export const PHASES = [0, 6, 11, 17, 22, 29, 34, 36];
export const phaseAt = (m) => { let p = 0; while (p < 6 && m >= PHASES[p + 1]) p++; return p; };
const clamp = (v) => Math.max(0, Math.min(1, v));
export class StudyStage {
  constructor(root) {
    this.areas = []; TOWNS.forEach(([name, k], ci) => { const w = document.createElement('div'); w.className = 'cityrow'; w.style.setProperty('--c', [5, 2, 6][ci]); w.innerHTML = `<h3><span data-t="city.${name}">${t('city.' + name)}</span><small></small></h3><ol></ol>`; const ol = w.lastChild, n = [0, 0, 0]; for (let i = 0; i < k; i++) { let x = (i * 2 + ci + (i > 5 ? 1 : 0)) % 3; while (n[x] >= k / 3) x = (x + 1) % 3; n[x]++; const li = document.createElement('li'); li.innerHTML = '<b></b>' + [...Array(20)].map((_, d) => { const c = d % 5, r = (d - c) / 5, j = d - Math.floor((d + 1) / 3); return `<i style="--x:${c};--y:${r};--gx:${69.5 + (j % 3) * 8.2}%;--gy:${20 + Math.floor(j / 3) * 13}%;--d:${(d * 37 % 11) * 26}ms"></i>`; }).join(''); ol.append(li); this.areas.push({ li, g: x, dots: [...li.querySelectorAll('i')], s: '', join: 0 }); } root.append(w); });
    [...this.areas].sort((a, b) => this.areas.indexOf(a) * 7 % 24 - this.areas.indexOf(b) * 7 % 24).forEach((a, i) => { a.join = 1.4 + i / 24 * 5; }); const names = () => root.querySelectorAll('.cityrow small').forEach((s, i) => { s.textContent = t('study.areas', { n: num(TOWNS[i][1]) }); }); onLang(names); names();
  }
  set(m) {
    const one = m >= 17 && m < 21.6, two = m >= 29 && m < 33.6, alert = (one || two) && (m * 1.35) % 1 < .62;
    this.areas.forEach((a, ix) => { const people = clamp((m - a.join - .4) / 1.6) * 20, grp = m > 11.4 + (a.join - 1.4) / 5 * 1.6, fit = grp && a.g < 2 ? clamp((m - 13.2) / 3) : m >= 34.3 ? 1 : 0, shade = a.g === 1 && fit > .6 && (one || m < 22 ? ix % 2 === 0 : ix % 2 === 1), s = [m >= a.join ? 'in' : '', m >= 6 && m < 10.6 ? 'log' : '', grp ? 'g' + a.g : '', alert ? 'alert' : '', alert && a.g < 2 ? 'go' : '', alert && a.g === 2 ? 'call' : '', m >= 34.3 ? 'done' : '', shade ? 'sh' : ''].filter(Boolean).join(' '); if (s !== a.s) { a.s = s; a.li.className = s; } a.li.style.setProperty('--fit', fit.toFixed(2)); a.dots.forEach((d, i) => { const on = i < people; if (d._on !== on) { d._on = on; d.classList.toggle('on', on); } }); });
  }
}

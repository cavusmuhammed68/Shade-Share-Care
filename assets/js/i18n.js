// Five languages. Text lives in assets/i18n/*.json; numbers follow each language's own rules.
export const LANGS = [['en', 'EN', 'English'], ['tr', 'TR', 'Türkçe'], ['zh', '中文', '简体中文'], ['ar', 'العربية', 'العربية'], ['es', 'ES', 'Español']];
const LOCALE = { en: 'en-GB', tr: 'tr-TR', zh: 'zh-CN', ar: 'ar-EG-u-nu-latn', es: 'es-ES' };
const packs = {}, subs = []; let L = 'en';
const dig = (o, k) => k.split('.').reduce((q, p) => (q == null ? q : q[p]), o);
export const lang = () => L;
export const t = (k, v) => { let s = dig(packs[L], k) ?? dig(packs.en, k) ?? k; if (v) for (const [a, b] of Object.entries(v)) s = s.split('{' + a + '}').join(b); return s; };
export const num = (v, d = 0) => new Intl.NumberFormat(LOCALE[L], { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
export const pct = (v) => new Intl.NumberFormat(LOCALE[L], { style: 'percent', maximumFractionDigits: 0 }).format(v);
export const gbp = (v) => (L === 'ar' ? num(v) + ' £' : new Intl.NumberFormat(LOCALE[L], { style: 'currency', currency: 'GBP', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(v));
export const deg = (v, d = 0) => num(v, d) + { en: '°C', tr: '°C', zh: '°C', ar: '°م', es: ' °C' }[L];
export const month = (y, m) => new Intl.DateTimeFormat(LOCALE[L], { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(y, m, 15));
export const clock = (tz) => new Intl.DateTimeFormat(LOCALE[L], { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz }).format(new Date());
export const onLang = (f) => { subs.push(f); };
export function apply(root = document) {
  root.querySelectorAll('[data-t]').forEach((e) => { e.textContent = 'short' in e.dataset ? t(e.dataset.t).split(' ')[0] : t(e.dataset.t); });
  root.querySelectorAll('[data-aria]').forEach((e) => { e.setAttribute('aria-label', t(e.dataset.aria)); });
}
export function firstLang() {
  const q = (window.CWR_START && window.CWR_START.lang) || new URLSearchParams(location.search).get('lang'), all = LANGS.map((l) => l[0]); if (all.includes(q)) return q;
  for (const n of navigator.languages || [navigator.language || 'en']) { const c = n.slice(0, 2).toLowerCase(); if (all.includes(c)) return c; } return 'en';
}
let want = '';
export async function setLang(l, load) {
  want = l;                                                            // if two languages are chosen quickly, the last one wins
  packs.en = packs.en || await load('i18n/en'); packs[l] = packs[l] || await load('i18n/' + l); if (want !== l) return; L = l; const h = document.documentElement; h.lang = l === 'zh' ? 'zh-Hans' : l; h.dir = l === 'ar' ? 'rtl' : 'ltr'; h.dataset.lang = l;
  document.title = 'Cool Within Reach: ' + t('hero.h'); apply(); subs.forEach((f) => f());
  try { const u = new URL(location.href); u.searchParams.set('lang', l); history.replaceState(null, '', u); } catch { /* some hosts block this; the page still works */ }
}

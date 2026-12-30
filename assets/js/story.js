// The opening map: one hot day on a loop, then five steps that explain the problem.
import { PACE, nearest } from './core.js';
import { t, pct, onLang } from './i18n.js';
import { LiveMap } from './livemap.js';
import { People } from './people.js';
export async function startStory(city, routes) {
  let back = 'loading'; const $ = (i) => document.getElementById(i), map = new LiveMap($('map1'), { onBackend: (b) => { back = b; label(); } }), people = new People($('walkers'), map), still = matchMedia('(prefers-reduced-motion:reduce)').matches, TEN = PACE.old * 10, all = [...Array(city.sites.n).keys()], libs = all.filter((i) => city.sites.kind[i] < 2), bLibs = nearest(city, libs), bAll = nearest(city, all);
  map.padding = () => { const n = innerWidth < 900; return n ? { top: ($('m1-hud').offsetHeight || 0) + 12, bottom: 70, left: 12, right: 12 } : { top: 40, bottom: 92, left: 36, right: 36 }; }; people.setRoutes(routes.libs); let step = 0, h = still ? 15 : 8.6, playing = !still, last = 0, vis = true, ready = false, closing = 0;
  const LEG = { 0: ['out', 'in', 'place'], 1: ['deaths'], 2: ['people'], 3: ['out', 'in', 'place'], 4: ['out', 'in', 'place'], 5: ['out', 'in', 'place'] };
  function label() { $('m1-leg').innerHTML = (LEG[step][0] === 'deaths' ? `<li class="ramp"><i></i><span dir="ltr">40&nbsp;&nbsp;120&nbsp;&nbsp;210&nbsp;&nbsp;330+</span></li><li>${t('map.deaths')}</li>` : LEG[step][0] === 'people' ? `<li><i class="d ink"></i>${t('map.people')}</li>` : LEG[step].map((k) => `<li><i class="d ${k}"></i>${t('map.' + k)}</li>`).join('')); $('m1-note').textContent = (back === 'live' ? '' : t(back === 'own' ? 'map.fallback' : 'map.loading') + ' ') + (step === 0 || step === 4 ? t('map.note') : ''); $('m1-play').textContent = playing ? t('map.pause') : t('map.play'); hud(); }
  function hud(v) { const on = step === 0 || step === 4; $('m1-hud').hidden = !on; $('m1-play').hidden = !on; if (!on) return; const open = h >= 9 && h < 17; $('m1-clock').textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 6) * 10).padStart(2, '0')}`; $('m1-state').textContent = open ? t('map.open') : t('map.closed'); $('m1-state').dataset.open = open; if (v != null) $('m1-pct').textContent = pct(.16 * v); }
  function go(n) {
    step = n; closing = 0; $('m1-pct').textContent = pct(0); if (n === 0 || n === 4) { map.show('walk', { open: libs }); people.on = true; if (n === 4) { h = still ? 18.6 : 14.6; closing = 1; } else if (still) h = 15; const v = people.draw(h); label(); hud(v); return; } people.clear();
    if (n === 1) map.show('deaths'); if (n === 2) map.show('people'); if (n === 3) map.show('reach', { open: libs, best: bLibs, metres: TEN }); if (n === 5) map.show('reach', { open: all, best: bAll, metres: TEN }); label();
  }
  const loop = (now) => { const dt = Math.min(.08, (now - last) / 1000); last = now; if (playing && vis && ready && people.on) { h += dt * (h > 15.3 && h < 16.6 ? 1.1 : .62); if (h > (closing ? 20.4 : 20.2)) h = closing ? 14.6 : 8.4; hud(people.draw(h)); } requestAnimationFrame(loop); };
  $('m1-play').onclick = () => { playing = !playing; label(); }; const steps = [...document.querySelectorAll('.step')]; let io, small = null;
  const watch = () => {                                                // on a phone the map covers the top half, so only the lower half counts as "being read"
    const n = innerWidth < 900; if (n === small) return; small = n; if (io) io.disconnect(); steps.forEach((s) => { s._h = 0; });
    io = new IntersectionObserver((es) => { es.forEach((e) => { e.target._h = e.isIntersecting ? e.intersectionRect.height : 0; }); const best = steps.reduce((a, b) => ((b._h || 0) > (a._h || 0) ? b : a)), k = +best.dataset.s; if ((best._h || 0) > 60 && k !== step && ready) { steps.forEach((s) => s.classList.toggle('on', s === best)); go(k); } }, { rootMargin: n ? '-58% 0px -6% 0px' : '0px', threshold: [0, .08, .16, .25, .35, .5, .65, .8, .95] }); steps.forEach((s) => io.observe(s));
  }; watch(); addEventListener('resize', watch); new IntersectionObserver((e) => { vis = e[0].isIntersecting; }).observe($('map1'));
  onLang(label); map.setCity(city); ready = true; go(step); last = performance.now(); if (!still) requestAnimationFrame(loop); return map;
}

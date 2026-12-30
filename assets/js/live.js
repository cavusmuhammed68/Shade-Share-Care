// Live temperatures and local times for the three cities.
import { deg, clock, onLang } from './i18n.js';
const PLACES = [['birmingham', 52.48, -1.9, 'Europe/London'], ['newcastle', 54.97, -1.61, 'Europe/London'], ['nantong', 31.98, 120.89, 'Asia/Shanghai']];
export function startLive() {
  let now = null; const show = () => { document.querySelectorAll('[data-live]').forEach((e) => { const [k, w] = e.dataset.live.split('.'), i = PLACES.findIndex((p) => p[0] === k), v = w === 'clock' ? clock(PLACES[i][3]) : now && now[i] != null ? deg(now[i], 1) : ''; if (e.textContent !== v) e.textContent = v; }); document.querySelectorAll('.livebit').forEach((e) => { e.hidden = !now; }); };
  const get = async () => { try { const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${PLACES.map((p) => p[1])}&longitude=${PLACES.map((p) => p[2])}&current=temperature_2m&timezone=auto`); if (!r.ok) return; now = (await r.json()).map((d) => d.current.temperature_2m); show(); } catch (e) { /* offline: the rest of the page does not need these */ } };
  window.CWR_LIVE = show; onLang(show); show(); get(); setInterval(show, 15000); setInterval(get, 900000);
}

// The Discover side panel and the transport extras: search, filters, discovery modes, Humanize.
import { $, h, kmTxt } from '../core/util.js';
import { map, ready } from '../globe/map.js';
import { dropPin } from '../globe/pin.js';
import { stations } from '../globe/stations.js';
import { SANCT } from './noaa.js';
import { region } from './data.js';
import { renderLoading, renderSeq } from './kit-view.js';
import { generate, notes, pattern, setPattern } from './sequencer.js';
import { clamp, pick, rnd } from './util.js';


export const go = (lat, lon) => { map.easeTo({ center: [lon, lat], duration: 900 }); dropPin(lat, lon); };

// ---------- the world: habitat colours, a random place, the sanctuary hydrophones ----------
$('habKey').append($('legend'));
$('habBtn').addEventListener('click', e => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  const r = document.querySelector(`input[name=sat][value=${on ? 'eco' : 'none'}]`); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true }));
  if (on) ready.then(() => map.setPaintProperty('sat', 'raster-opacity', 0.9));
});
document.querySelectorAll('input[name=sat]').forEach(r => r.addEventListener('change', () => { const on = r.value === 'eco'; $('habBtn').classList.toggle('on', on); $('habBtn').setAttribute('aria-pressed', on); }));
$('rndBtn').addEventListener('click', () => { const all = [...stations.values()]; if (all.length) { const s = pick(all); go(s.lat, s.lon); } });
ready.then(() => {
  map.addSource('sanct', { type: 'geojson', data: { type: 'FeatureCollection', features: SANCT.map(s => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [s.lon, s.lat] } })) } });
  map.addLayer({ id: 'sanct', type: 'circle', source: 'sanct', paint: { 'circle-radius': 6, 'circle-color': '#62a6d9', 'circle-stroke-color': '#e6f4ff', 'circle-stroke-width': 1.5 } });
});
// the listening bar only appears while something is playing
for (const ev of ['play', 'pause', 'ended', 'emptied']) $('audio').addEventListener(ev, () => $('player').classList.toggle('live', !$('audio').paused));

// ---------- presets, listed in the Library ----------
export const PRESETS = [
  ...[['Everglades', 'Wetland', 25.45, -80.9], ['Costa Rica', 'Rainforest', 10.43, -84.0], ['Black Forest', 'Forest', 48.0, 8.2], ['Big Sur', 'Coast', 36.27, -121.8], ['Sonoran Desert', 'Desert', 32.25, -110.9]]
    .map(([name, kind, lat, lon]) => ({ name, kind: `Place • ${kind}`, run: () => go(lat, lon) })),
  ...SANCT.filter(s => ['sb01', 'mb01', 'hi01', 'gr01'].includes(s.id)).map(s => ({ name: s.name, kind: 'Underwater • NOAA hydrophone', run: () => go(s.lat, s.lon) })),
  ...['House', 'Boom bap', 'Breakbeat', 'Techno', 'Dembow', 'Dawn chorus'].map(n => ({ name: n, kind: 'Beat • plays on the current kit', run: () => { $('kStyle').value = n; generate(n); } })),
];

// ---------- search a place (OpenStreetMap Nominatim, only when you press Return) ----------
$('findForm').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('find').value.trim(), msg = $('findMsg'); if (!q) return;
  msg.textContent = 'Searching…';
  try {
    const r = await (await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q))).json();
    if (!r.length) { msg.textContent = 'No place by that name. Try a town or a park.'; return; }
    msg.textContent = ''; go(+r[0].lat, +r[0].lon);
  } catch { msg.textContent = 'Search is unavailable. Click the globe instead.'; }
});

// Show the instrument's shape straight away, while the station list arrives.
$('stEmpty').hidden = true; $('stBody').hidden = false;
if (!region) { renderLoading(-1); $('kitStatus').textContent = 'Finding listening stations…'; }
// Open on a real place so the instrument is there to play, once the station list has arrived.
const first = () => { if (region) return window.removeEventListener('biophony:data', first); if (stations.size) { window.removeEventListener('biophony:data', first); go(25.45, -80.9); } };
window.addEventListener('biophony:data', first);
first();

// ---------- transport extras ----------
$('kHuman').addEventListener('click', () => {
  setPattern(pattern.map(r => r.map((v, j) => v ? +clamp(v + rnd(-0.14, 0.14) - (j % 2 ? 0.04 : 0), 0.35, 1).toFixed(2) : 0)), notes); renderSeq();
});

// ---------- header and popovers ----------
const lib = k => { document.querySelector('.mode[data-mode="library"]').click(); setTimeout(() => document.querySelector(`#lvTabs [data-k=${k}]`)?.click(), 0); };
$('hFav').addEventListener('click', () => lib('sound'));
document.addEventListener('click', e => document.querySelectorAll('details.pop[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));


// The kit sentence ("Kit from 8 species near …") becomes a hover note; only problems stay visible.
{
  const st = $('kitStatus'), head = document.querySelector('.fk-head h2');
  new MutationObserver(() => { const t = st.textContent.trim(); st.classList.toggle('err', /could not|couldn|failed|no sounds|not enough|error|offline/i.test(t)); if (t && !st.classList.contains('err') && head) head.title = t; }).observe(st, { childList: true, characterData: true, subtree: true });
}


// The layers button sits on the globe, level with the zoom controls on the other side.
{
  const orb = document.querySelector('.orb'), ly = orb.querySelector('.layers');
  const place = () => {
    const z = orb.querySelector('.maplibregl-ctrl-zoom-in')?.closest('.maplibregl-ctrl-group'); if (!z) return;
    const o = orb.getBoundingClientRect(), r = z.getBoundingClientRect(), top = Math.round(r.top - o.top + (r.height - 34) / 2);
    ly.style.top = top + 'px'; ly.style.bottom = 'auto';
    // the menu opens upward: never taller than the room above the button inside the panel
    const pan = orb.closest('.globe').getBoundingClientRect();
    ly.style.setProperty('--room', Math.max(140, Math.round(o.top + top - pan.top - 52)) + 'px');
  };
  ly.addEventListener('toggle', place);
  ready.then(() => { place(); map.on('resize', place); });
  new ResizeObserver(place).observe(orb);
}

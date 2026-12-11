// The Discover side panel and the transport extras: search, filters, discovery modes, Follow Nature, Humanize.
import { $, h, kmTxt } from '../core/util.js';
import { map } from '../globe/map.js';
import { dropPin } from '../globe/pin.js';
import { stations } from '../globe/stations.js';
import { region } from './data.js';
import { renderPadsMeta, renderEditor, renderSeq } from './kit-view.js';
import { buildKit, filter, pads } from './kit.js';
import { STEPS, bpm, notes, pattern, setPattern, stepDur } from './sequencer.js';
import { ROLES } from './roles.js';
import { clamp, pick, rnd } from './util.js';

const press = (box, b) => box.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
const go = (lat, lon) => { map.easeTo({ center: [lon, lat], duration: 900 }); dropPin(lat, lon); };

// ---------- filters: which animals, what time of day ----------
let cls = '', tod = '';
const HOURS = { dawn: [4, 9], day: [9, 17], dusk: [17, 21], night: [21, 4] };
export function solarHour(s) { const d = new Date(s.t), lon = s.st?.coords?.lon ?? 0; return ((d.getUTCHours() + d.getUTCMinutes() / 60 + lon / 15) % 24 + 24) % 24; }
export const inHours = (hr, [a, b]) => a < b ? hr >= a && hr < b : hr >= a || hr < b;
function setFilter() { filter.fn = cls || tod ? s => (!cls || s.cls === cls) && (!tod || inHours(solarHour(s), HOURS[tod])) : null; }
$('clsChips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; cls = b.dataset.cls; press($('clsChips'), b); setFilter(); });
$('todChips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tod = tod === b.dataset.tod ? '' : b.dataset.tod; press($('todChips'), tod ? b : null); setFilter(); });

// ---------- discovery mode ----------
const PLACES = [['Wetland', 25.45, -80.9], ['Forest', 48.0, 8.2], ['Rainforest', 10.43, -84.0], ['Coast', 36.27, -121.8], ['Desert', 32.25, -110.9]];
const CHARACTER = { 'As recorded': { mix: 0 }, Instrument: { mix: 1 }, Deep: { mix: 1, shift: -7, lp: 3500 }, Bright: { mix: 1, shift: 5, hp: 600 } };
function options(list) { $('modeOpts')?.remove(); if (list) $('modeTiles').after(h('div', { class: 'chips', id: 'modeOpts' }, list.map(([label, fn]) => h('button', { class: 'chip', onclick: e => { press($('modeOpts'), e.currentTarget); fn(); } }, label)))); }
function character(c) {
  for (const p of pads) {
    if (p.locked) continue;
    p.base0 ??= { pitch: p.pitch, hp: p.hp, lp: p.lp };
    p.mix = c.mix; p.pitch = p.base0.pitch + (c.shift || 0); p.hp = c.hp || p.base0.hp; p.lp = c.lp || p.base0.lp;
  }
  renderPadsMeta(); renderEditor();
}
$('modeTiles').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  press($('modeTiles'), b);
  const m = b.dataset.m;
  options(m === 'habitat' ? PLACES.map(([n, lat, lon]) => [n, () => go(lat, lon)]) : m === 'character' ? Object.entries(CHARACTER).map(([n, c]) => [n, () => character(c)]) : null);
  if (m === 'random') { const all = [...stations.values()]; if (all.length) { const s = pick(all); go(s.lat, s.lon); } }
});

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

window.addEventListener('biophony:pin', e => {
  const p = e.detail, n = p.near.length;
  $('plName').textContent = p.label;
  $('plText').textContent = n ? `${n} listening station${n > 1 ? 's' : ''} within ${kmTxt(p.radius)}, recording what lives there.` : 'No listening stations close to here.';
});
$('genKit').addEventListener('click', () => { if (region) buildKit(); else { const c = map.getCenter(); go(c.lat, c.lng); } });
// Open on a real place so the instrument is there to play, once the station list has arrived.
const first = () => { if (region) return window.removeEventListener('biophony:data', first); if (stations.size) { window.removeEventListener('biophony:data', first); go(25.45, -80.9); } };
window.addEventListener('biophony:data', first);
first();

// ---------- transport extras ----------
// Follow Nature: each row takes its hits from where sounds actually start inside that pad's recording.
export function followSteps(onsets, t0, tx, step, max = 8) {
  const out = Array(STEPS).fill(0); let n = 0;
  for (const o of onsets) { const dt = (o.t - t0) * tx; if (dt < 0 || dt >= step * STEPS * 4 || n >= max) continue; const j = Math.round(dt / step) % STEPS; if (!out[j]) { out[j] = j % 4 ? 0.7 : 0.95; n++; } }
  return out;
}
$('kFollow').addEventListener('click', () => {
  if (!pads.length) return;
  const rows = ROLES.map((r, i) => pads[i] ? followSteps(pads[i].onsets, pads[i].t0, pads[i].tx, stepDur(), r.k === 'crash' ? 1 : r.k === 'kick' || r.k === 'low' ? 4 : 8) : Array(STEPS).fill(0));
  if (rows[0]) rows[0][0] = 1;
  setPattern(rows, ROLES.map(() => Array(STEPS).fill(0))); renderSeq();
  $('kitStatus').textContent = `Pattern taken from the timing inside each recording, snapped to ${bpm} BPM.`;
});
$('kHuman').addEventListener('click', () => {
  setPattern(pattern.map(r => r.map((v, j) => v ? +clamp(v + rnd(-0.14, 0.14) - (j % 2 ? 0.04 : 0), 0.35, 1).toFixed(2) : 0)), notes); renderSeq();
});

// ---------- header and popovers ----------
const lib = tab => { document.querySelector('.mode[data-mode="library"]').click(); setTimeout(() => $('lvTabs')?.children[tab]?.click(), 0); };
$('hFav').addEventListener('click', () => lib(0));
$('hKits').addEventListener('click', () => lib(1));
$('hLayers').addEventListener('click', () => { document.querySelector('.mode[data-mode="discover"]').click(); const d = document.querySelector('details.layers'); d.open = !d.open; });
document.addEventListener('click', e => document.querySelectorAll('details.pop[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
$('scape').title = 'Cypress sunset, Everglades. National Park Service photo, G. Gardner (public domain).';

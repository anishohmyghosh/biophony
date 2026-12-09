// Discover / Library switch, hearts on the pads, saving, and the Library workspace.
import { $, h } from '../core/util.js';
import { map } from '../globe/map.js';
import { audioCtx, playBuffer, startMon } from '../studio/audio.js';
import { renderEditor, renderKey, renderPads, renderSeq } from '../studio/kit-view.js';
import { pads } from '../studio/kit.js';
import { key } from '../studio/music.js';
import { bpm, swing } from '../studio/sequencer.js';
import { COL } from '../studio/util.js';
import { drawWave } from '../studio/widgets.js';
import * as A from './assets.js';
import { all, put, remove } from './store.js';

let mode = 'discover', cat = 'kit', q = '', favOnly = false, sort = 'new', liked = new Set(), items = [];

// ---------- small things ----------
let toastT;
function toast(msg, act) {
  const t = $('toast'); t.replaceChildren(msg, act ? h('button', { class: 'linkish', onclick: () => { t.hidden = true; act.fn(); } }, act.label) : '');
  t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, act ? 7000 : 3500);
}
const fail = e => toast('Could not save: ' + (e?.message || e));

// ---------- workspace switch ----------
export function setMode(m) {
  mode = m;
  document.querySelectorAll('.mode').forEach(b => { const on = b.dataset.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  document.querySelector('main.layout').hidden = m !== 'discover';
  $('libView').hidden = m !== 'library';
  if (m === 'library') renderLibrary(); else requestAnimationFrame(() => { map.resize(); renderPads(); });   // switching never stops playback or resets the kit
}
document.querySelectorAll('.mode').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

// ---------- hearts on the pads ----------
function refreshHearts() {
  document.querySelectorAll('.pad-heart').forEach(el => {
    const p = pads[+el.dataset.i], on = !!p && liked.has(A.soundId(p));
    el.textContent = on ? '♥' : '♡'; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on);
  });
}
async function likePad(i) {
  const p = pads[i]; if (!p) return;
  try {
    const r = await A.toggleLikeSound(p);
    toast(r.liked ? `Kept ${p.snd.sp.commonName} in your Library` : `Removed ${p.snd.sp.commonName}`, r.liked ? { label: 'Open', fn: () => { cat = 'sound'; setMode('library'); } } : { label: 'Undo', fn: () => put(r.was) });
  } catch (e) { fail(e); }
}
$('pads').addEventListener('click', e => { const t = e.target.closest('.pad-heart'); if (t) likePad(+t.dataset.i); });
$('pads').addEventListener('keydown', e => { const t = e.target.closest('.pad-heart'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); likePad(+t.dataset.i); } });
window.addEventListener('biophony:pads', refreshHearts);

// ---------- saving ----------
$('kSaveKit').addEventListener('click', () => A.saveKit().then(a => toast(`Saved “${a.name}”`, { label: 'Open Library', fn: () => { cat = 'kit'; setMode('library'); } })).catch(fail));
$('kSavePat').addEventListener('click', () => A.savePattern().then(a => toast(`Saved “${a.name}”`, { label: 'Open Library', fn: () => { cat = 'pattern'; setMode('library'); } })).catch(fail));

// ---------- loading into the instrument ----------
function refreshInstrument(msg) {
  document.querySelector('.st-tab[data-t="kit"]').click();
  $('stEmpty').hidden = true; $('stFar').hidden = true; $('stBody').hidden = false;
  renderKey(); $('kRoot').value = key.root; $('kScale').value = key.scale; $('kKeyNow').textContent = '';
  renderPads(); renderEditor(); renderSeq();
  $('kBpm').value = bpm; $('kBpmV').textContent = bpm; $('kSwing').value = Math.round(swing * 100); $('kSwingV').textContent = Math.round(swing * 100) + '%';
  $('kitStatus').textContent = msg;
  setMode('discover');
}

// ---------- the Library ----------
const bufs = new Map();
const bufOf = a => { if (!bufs.has(a.id)) { const d = a.data, b = new AudioBuffer({ length: d.pcm.length, numberOfChannels: 1, sampleRate: d.sr }); b.copyToChannel(d.pcm, 0); bufs.set(a.id, b); } return bufs.get(a.id); };
const LABEL = { sound: 'Sounds', kit: 'Kits', pattern: 'Patterns' };
const EMPTY = {
  sound: 'No sounds yet. Press the ♡ on any pad in Discover to keep it here.',
  kit: 'No kits yet. Build one in Discover, then press “Save kit”.',
  pattern: 'No patterns yet. Write one in Discover, then press “Save pattern”.',
};

function buildShell() {
  const v = $('libView');
  v.append(h('div', { class: 'lv-inner' },
    h('header', { class: 'lv-head' },
      h('div', {}, h('p', { class: 'kicker' }, 'Library'), h('h2', {}, 'What you’ve kept'), h('p', { class: 'lv-sub' }, 'Saved in this browser only. Back it up now and then so it travels with you.')),
      h('div', { class: 'lv-tools' },
        h('input', { type: 'search', id: 'lvQ', placeholder: 'Search name, species or place', 'aria-label': 'Search the library', oninput: e => { q = e.target.value.toLowerCase(); renderGrid(); } }),
        h('button', { class: 'btn ghost sm', id: 'lvFav', 'aria-pressed': 'false', onclick: e => { favOnly = !favOnly; e.currentTarget.setAttribute('aria-pressed', favOnly); renderGrid(); } }, '♥ Favorites'),
        h('select', { 'aria-label': 'Sort', onchange: e => { sort = e.target.value; renderGrid(); } }, h('option', { value: 'new' }, 'Newest'), h('option', { value: 'name' }, 'Name')),
        h('button', { class: 'btn ghost sm', onclick: () => A.backup().catch(fail) }, '⤓ Back up'),
        h('label', { class: 'btn ghost sm' }, 'Import', h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) A.restore(f).then(n => toast(`Imported ${n} item${n === 1 ? '' : 's'}`)).catch(fail); } })))),
    h('div', { class: 'seg lv-tabs', id: 'lvTabs', role: 'group', 'aria-label': 'Kind' }),
    h('div', { class: 'lv-grid', id: 'lvGrid' })));
}
async function reload() {
  try { items = await all(); } catch (e) { items = []; if (mode === 'library') $('lvGrid').replaceChildren(h('p', { class: 'empty' }, e.message)); }
  liked = new Set(items.filter(a => a.type === 'sound' && a.fav).map(a => a.id));
  const n = items.length; $('libCount').hidden = !n; $('libCount').textContent = n;
  refreshHearts();
  if (mode === 'library') renderLibrary();
}
function renderLibrary() {
  if (!$('lvGrid')) buildShell();
  $('lvTabs').replaceChildren(...Object.keys(LABEL).map(k => h('button', { class: cat === k ? 'on' : '', 'aria-pressed': cat === k, onclick: () => { cat = k; renderLibrary(); } }, LABEL[k], ' ', h('span', { class: 'count' }, items.filter(a => a.type === k).length))));
  renderGrid();
}
function renderGrid() {
  let list = items.filter(a => a.type === cat && (!favOnly || a.fav) && (!q || [a.name, a.meta?.place, a.meta?.station, ...(a.meta?.species || [])].join(' ').toLowerCase().includes(q)));
  list.sort(sort === 'name' ? (a, b) => a.name.localeCompare(b.name) : (a, b) => b.created - a.created);
  $('lvGrid').replaceChildren(...(list.length ? list.map(card) : [h('p', { class: 'empty' }, items.some(a => a.type === cat) ? 'Nothing matches.' : EMPTY[cat])]));
  requestAnimationFrame(() => $('lvGrid').querySelectorAll('canvas[data-id]').forEach(cv => { const a = items.find(x => x.id === cv.dataset.id); if (a) drawWave(cv, bufOf(a), { color: COL(a.meta.cls) }); }));
}
const meta = a => a.type === 'sound' ? [a.meta.role, a.meta.place || a.meta.station].filter(Boolean).join(' · ')
  : a.type === 'kit' ? [a.meta.place, `${a.meta.n} sounds`, `${a.meta.bpm} BPM`, a.meta.key].filter(Boolean).join(' · ')
  : [a.meta.place, `${a.meta.hits} hits`, `${a.meta.bpm} BPM`, a.meta.key].filter(Boolean).join(' · ');
function rename(a, el) {
  const inp = h('input', { class: 'lv-rename', value: a.name, 'aria-label': 'Name' }); el.replaceWith(inp); inp.focus(); inp.select();
  let over = false;
  const done = ok => { if (over) return; over = true; const v = inp.value.trim(); inp.replaceWith(el); if (ok && v && v !== a.name) { a.name = v; put(a).catch(fail); } };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') done(true); else if (e.key === 'Escape') done(false); });
  inp.addEventListener('blur', () => done(true), { once: true });
}
async function del(a) { await remove(a.id); toast(`Deleted “${a.name}”`, { label: 'Undo', fn: () => put(a) }); }
function card(a) {
  const name = h('h3', { class: 'lv-name', title: 'Double-click to rename', ondblclick: () => rename(a, name) }, a.name);
  const heart = h('button', { class: 'lv-heart' + (a.fav ? ' on' : ''), 'aria-pressed': !!a.fav, 'aria-label': 'Favorite', title: 'Favorite', onclick: () => { a.fav = !a.fav; put(a).catch(fail); } }, a.fav ? '♥' : '♡');
  const el = h('article', { class: 'lv-card ' + a.type });
  const acts = h('div', { class: 'lv-acts' });
  if (a.type === 'sound') {
    const play = h('button', { class: 'lv-play', 'aria-label': 'Preview' }, '▶');
    play.addEventListener('click', () => startMon(play, el, async stop => { audioCtx(); return playBuffer(bufOf(a), { rate: 1 / (a.data.tx || 1), gain: Math.min(4, (a.data.params.ng || 1) * (a.data.params.gain || 0.9)), onEnd: stop }); }, a.id).catch(() => { }));
    el.append(h('div', { class: 'lv-top' }, play, h('canvas', { class: 'lv-wave', 'data-id': a.id })));
    acts.append(h('button', { class: 'btn sm', onclick: () => A.useSound(a) ? refreshInstrument(`${a.name} is now on the ${a.data.role} pad.`) : toast('Make a kit in Discover first.') }, 'Use on pad'));
  } else if (a.type === 'kit') {
    el.append(h('div', { class: 'lv-strip', 'aria-hidden': 'true' }, a.meta.cls.map(c => h('i', { style: `--c:${COL(c)}` }))));
    acts.append(h('button', { class: 'btn sm', onclick: () => { A.loadKit(a); refreshInstrument(`Loaded “${a.name}” from your Library.`); } }, 'Load'), h('button', { class: 'btn ghost sm', onclick: () => A.duplicate(a).catch(fail) }, 'Duplicate'));
  } else {
    el.append(h('div', { class: 'lv-steps', 'aria-hidden': 'true' }, a.data.pattern.flatMap(r => r.map(v => h('i', { class: v ? 'on' : '' })))));
    acts.append(h('button', { class: 'btn sm', onclick: () => { A.loadPattern(a); refreshInstrument(`Loaded “${a.name}”. It plays on the current kit.`); } }, 'Load'));
  }
  acts.append(h('button', { class: 'btn ghost sm', onclick: () => del(a) }, 'Delete'));
  el.append(h('div', { class: 'lv-row' }, name, heart), h('p', { class: 'lv-meta' }, meta(a)), ...(a.type === 'kit' ? [h('p', { class: 'lv-sp' }, a.meta.species.slice(0, 4).join(', ') + (a.meta.species.length > 4 ? '…' : ''))] : []), acts);
  return el;
}
window.addEventListener('biophony:library', reload);
reload();

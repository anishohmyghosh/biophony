// Discover / Library switch, hearts on the pads, saving, and the Library workspace.
import { $, h } from '../core/util.js';
import { map } from '../globe/map.js';
import { audioCtx, playBuffer, startMon } from '../studio/audio.js';
import { renderEditor, renderKey, renderPads, renderSeq } from '../studio/kit-view.js';
import { pads } from '../studio/kit.js';
import { key } from '../studio/music.js';
import { bpm, swing } from '../studio/sequencer.js';
import { drawWave } from '../studio/widgets.js';
import { save, slug, wav } from '../studio/export.js';
import { PRESETS } from '../studio/concept.js';
import * as A from './assets.js';
import { all, put, remove } from './store.js';

let mode = 'discover', cat = 'preset', q = '', favOnly = false, sort = 'new', liked = new Set(), items = [];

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
  const orb = document.querySelector('.orb');
  if (m === 'library') { renderLibrary(); $('lvOrb').append(orb); requestAnimationFrame(() => map.resize()); }
  else { $('findForm').after(orb); requestAnimationFrame(() => { map.resize(); renderPads(); }); }   // switching never stops playback or resets the kit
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
// Quiet recordings were saved with the gain Discover uses to bring them up (up to hundreds); a flat cap of 4 left them silent here.
// Use the saved gain, but never past full scale, and lift anything still very quiet to a comfortable level.
function previewGain(a) {
  const d = bufOf(a).getChannelData(0); let pk = 0; for (let i = 0; i < d.length; i += 3) { const v = Math.abs(d[i]); if (v > pk) pk = v; }
  if (!pk) return 1;
  const want = a.data.params ? (a.data.params.ng || 1) * (a.data.params.gain ?? 0.9) : 1;
  return Math.min(Math.max(want, 0.7 / pk * (pk < 0.15 ? 1 : 0)), 0.9 / pk);
}
function bufOf(a) {
  if (!bufs.has(a.id)) {
    const d = a.data, ch = d.ch || [d.pcm], b = new AudioBuffer({ length: ch[0].length, numberOfChannels: ch.length, sampleRate: d.sr });
    ch.forEach((c, i) => b.copyToChannel(c, i)); bufs.set(a.id, b);
  }
  return bufs.get(a.id);
}
const KINDS = { preset: ['Presets', 'M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.4l6-.8z'], sound: ['Sounds', 'M3 12h2M7 8v8M11 4v16M15 8v8M19 10v4'], patch: ['Patches', 'M5 6h14M5 12h14M5 18h14M9 4v4M15 10v4M8 16v4'], kit: ['Kits', 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'], pattern: ['Patterns', 'M4 6v12M9 6v12M14 6v12M19 6v12'], recording: ['Recordings', 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4'] };
const EMPTY = {
  sound: 'No sounds yet. Press the ♡ on any pad in Discover to keep it here.',
  patch: 'No patches yet. Shape a sound in Discover, then press “Save Patch”.',
  kit: 'No kits yet. Build one in Discover, then press “Save Kit”.',
  pattern: 'No patterns yet. Write one in Discover, then press “Save Pattern”.',
  recording: 'No recordings yet. In Discover open ••• › Record ambience, make one, then “Save to Library”.',
};
let place = '';
const picked = new Set();
const icon = d => { const e = h('span', { class: 'ic-wrap' }); e.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return e; };
const HEART = 'M12 20s-8-4.7-8-11a4.4 4.4 0 0 1 8-2.5A4.4 4.4 0 0 1 20 9c0 6.3-8 11-8 11z', MARK = 'M6 4h12v16l-6-4-6 4z';

function buildShell() {
  $('libView').append(h('div', { class: 'lv' },
    h('aside', { class: 'panel lv-side' },
      h('div', { id: 'lvOrb' }),
      h('p', { class: 'sl' }, 'My Library'),
      h('nav', { class: 'lv-nav', id: 'lvNav' }),
      h('div', { class: 'lv-store' }, h('p', {}, h('span', {}, 'Storage'), h('span', { id: 'lvUsed' })), h('div', { class: 'bar' }, h('i', { id: 'lvBar' }))),
      h('div', { class: 'lv-io' },
        h('button', { class: 'pill', onclick: () => A.backup().catch(fail) }, 'Back up all'),
        h('label', { class: 'pill' }, 'Import', h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) A.restore(f).then(n => toast(`Imported ${n} item${n === 1 ? '' : 's'}`)).catch(fail); } }))),
      ),
    h('section', { class: 'panel lv-main' },
      h('div', { class: 'lv-bar' },
        h('input', { type: 'search', id: 'lvQ', placeholder: 'Search your library…', 'aria-label': 'Search your library', oninput: e => { q = e.target.value.toLowerCase(); renderGrid(); } }),
        h('button', { class: 'pill', id: 'lvFav', 'aria-pressed': 'false', onclick: e => { favOnly = !favOnly; e.currentTarget.classList.toggle('on', favOnly); e.currentTarget.setAttribute('aria-pressed', favOnly); renderGrid(); } }, icon(HEART), 'Favorites'),
        h('select', { id: 'lvPlace', 'aria-label': 'Location', onchange: e => { place = e.target.value; renderGrid(); } }),
        h('select', { 'aria-label': 'Sort', onchange: e => { sort = e.target.value; renderGrid(); } }, h('option', { value: 'new' }, 'Sort: Last edited'), h('option', { value: 'name' }, 'Sort: Name'))),
      h('div', { class: 'lv-tabs', id: 'lvTabs', role: 'group', 'aria-label': 'Kind' }),
      h('div', { class: 'lv-list', id: 'lvGrid' }),
      h('div', { class: 'lv-foot', id: 'lvFoot' }))));
}
async function reload() {
  try { items = await all(); } catch (e) { items = []; if (mode === 'library') $('lvGrid').replaceChildren(h('p', { class: 'empty' }, e.message)); }
  liked = new Set(items.filter(a => a.type === 'sound' && a.fav).map(a => a.id));
  const n = items.length; $('libCount').hidden = !n; $('libCount').textContent = n;
  refreshHearts();
  if (mode === 'library') renderLibrary();
}
const setCat = k => { cat = k; picked.clear(); renderLibrary(); };
function renderLibrary() {
  if (!$('lvGrid')) buildShell();
  const count = k => k === 'preset' ? PRESETS.length : items.filter(a => a.type === k).length;
  $('lvTabs').replaceChildren(...Object.entries(KINDS).map(([k, [l, d]]) => h('button', { class: cat === k ? 'on' : '', 'data-k': k, 'aria-pressed': cat === k, onclick: () => setCat(k) }, icon(d), l)));
  $('lvNav').replaceChildren(...Object.entries(KINDS).map(([k, [l, d]]) => h('button', { class: cat === k ? 'on' : '', onclick: () => setCat(k) }, icon(d), h('span', {}, l), h('b', {}, count(k)))));
  const places = [...new Set(items.map(a => a.meta?.place).filter(Boolean))].sort();
  $('lvPlace').replaceChildren(h('option', { value: '' }, 'All Locations'), ...places.map(p => h('option', { value: p }, p)));
  $('lvPlace').value = places.includes(place) ? place : (place = '');
  navigator.storage?.estimate?.().then(({ usage = 0, quota = 0 }) => { const f = b => b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : (b / 1e6).toFixed(1) + ' MB'; $('lvUsed').textContent = `${f(usage)} of ${f(quota)}`; $('lvBar').style.width = quota ? Math.max(1, usage / quota * 100) + '%' : '0'; });
  renderGrid();
}
function shown() {
  const list = items.filter(a => a.type === cat && (!favOnly || a.fav) && (!place || a.meta?.place === place) && (!q || [a.name, a.meta?.place, a.meta?.station, ...(a.meta?.species || [])].join(' ').toLowerCase().includes(q)));
  return list.sort(sort === 'name' ? (a, b) => a.name.localeCompare(b.name) : (a, b) => (b.updated || b.created) - (a.updated || a.created));
}
function presetRow(p) {
  const open = () => { setMode('discover'); p.run(); };
  return h('article', { class: 'lv-row preset' }, h('button', { class: 'round lv-play', 'aria-label': `Open ${p.name}`, onclick: open }, '▶'), h('span', { class: 'lv-txt' }, h('h3', {}, p.name), h('p', {}, p.kind)));
}
function renderGrid() {
  $('lvFoot').hidden = cat === 'preset';
  if (cat === 'preset') return $('lvGrid').replaceChildren(...PRESETS.filter(p => !q || `${p.name} ${p.kind}`.toLowerCase().includes(q)).map(presetRow));
  const list = shown();
  $('lvGrid').replaceChildren(...(list.length ? list.map(row) : [h('p', { class: 'empty' }, items.some(a => a.type === cat) ? 'Nothing matches.' : EMPTY[cat])]));
  renderFoot();
  requestAnimationFrame(() => $('lvGrid').querySelectorAll('canvas[data-id]').forEach(cv => { const a = items.find(x => x.id === cv.dataset.id); if (a) drawWave(cv, bufOf(a), { color: '#e8dcc0' }); }));
}
const TYPE = { sound: 'Sound', patch: 'Patch', kit: 'Kit', pattern: 'Pattern', recording: 'Recording' };
const meta = a => [TYPE[a.type], a.meta.place || a.meta.station, a.type === 'kit' ? `${a.meta.n} sounds` : a.type === 'recording' ? `${a.meta.secs} s` : a.type === 'pattern' ? `${a.meta.bpm} BPM` : a.meta.role].filter(Boolean).join(' • ');
const thumbOf = a => a.type === 'kit' ? a.data.pads[0]?.src?.sp?.thumbnailUrl : a.data.src?.sp?.thumbnailUrl;
function openIn(a) {
  if (a.type === 'kit') { A.loadKit(a); refreshInstrument(`Loaded “${a.name}” from your Library.`); }
  else if (a.type === 'pattern') { A.loadPattern(a); refreshInstrument(`Loaded “${a.name}”. It plays on the current kit.`); }
  else if (a.type === 'recording') wavOut(a);
  else if (A.useSound(a)) refreshInstrument(`${a.name} is now on the ${a.data.role} pad.`);
  else toast('Make a kit in Discover first.');
}
function wavOut(a) {
  if (a.data.pcm || a.data.ch) save(new Blob([wav(bufOf(a), 24)], { type: 'audio/wav' }), slug(a.name) + '.wav');
  else A.backup([a]).catch(fail);   // kits and patterns have no single audio file
}
function rename(a, el) {
  const inp = h('input', { class: 'lv-rename', value: a.name, 'aria-label': 'Name' }); el.replaceWith(inp); inp.focus(); inp.select();
  let over = false;
  const done = ok => { if (over) return; over = true; const v = inp.value.trim(); inp.replaceWith(el); if (ok && v && v !== a.name) { a.name = v; put(a).catch(fail); } };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') done(true); else if (e.key === 'Escape') done(false); });
  inp.addEventListener('blur', () => done(true), { once: true });
}
async function del(list) {
  for (const a of list) await remove(a.id);
  picked.clear();
  toast(list.length === 1 ? `Deleted “${list[0].name}”` : `Deleted ${list.length} items`, { label: 'Undo', fn: () => list.forEach(a => put(a).catch(fail)) });
}
function row(a) {
  const el = h('article', { class: 'lv-row' + (picked.has(a.id) ? ' sel' : '') });
  const img = thumbOf(a);
  const thumb = h('span', { class: 'lv-thumb' }, img ? h('img', { src: img, alt: '', loading: 'lazy', onerror: e => e.target.remove() }) : icon(KINDS[a.type][1]));
  const audible = a.type !== 'kit' && a.type !== 'pattern';
  const play = h('button', { class: 'round lv-play', 'aria-label': audible ? 'Preview' : 'Load into the instrument', title: audible ? 'Preview' : 'Load into the instrument' }, '▶');
  play.addEventListener('click', () => audible ? startMon(play, el, async stop => { audioCtx(); return playBuffer(bufOf(a), { rate: 1 / (a.data.tx || 1), gain: previewGain(a), onEnd: stop }); }, a.id).catch(() => { }) : openIn(a));
  const name = h('h3', { title: 'Double-click to rename', ondblclick: () => rename(a, name) }, a.name);
  const pic = audible ? h('canvas', { class: 'lv-wave', 'data-id': a.id })
    : h('span', { class: 'lv-steps', 'aria-hidden': 'true' }, a.data.pattern.slice(0, 4).flatMap(r => r.map(v => h('i', { class: v ? 'on' : '' }))));
  const flag = (key, d, label) => h('button', { class: 'lv-ic' + (a[key] ? ' on' : ''), 'aria-pressed': !!a[key], 'aria-label': label, title: label, onclick: () => { a[key] = !a[key]; put(a).catch(fail); } }, icon(d));
  el.append(thumb, play, h('span', { class: 'lv-txt' }, name, h('p', {}, meta(a))), pic, flag('fav', HEART, 'Favorite'), flag('mark', MARK, 'Bookmark'),
    h('details', { class: 'pop right' }, h('summary', { class: 'lv-ic', 'aria-label': 'More' }, '•••'), h('div', { class: 'menu' },
      h('button', { class: 'pill', onclick: () => openIn(a) }, a.type === 'recording' ? 'Download WAV' : a.type === 'sound' || a.type === 'patch' ? 'Use on pad' : 'Load'),
      h('button', { class: 'pill', onclick: () => rename(a, name) }, 'Rename'),
      h('button', { class: 'pill', onclick: () => A.duplicate(a).catch(fail) }, 'Duplicate'),
      h('button', { class: 'pill', onclick: () => del([a]) }, 'Delete'))));
  el.addEventListener('click', e => {
    if (e.target.closest('button, summary, input, .menu')) return;
    if (picked.has(a.id)) picked.delete(a.id); else picked.add(a.id);
    el.classList.toggle('sel', picked.has(a.id)); renderFoot();
  });
  return el;
}
function renderFoot() {
  const list = shown(), sel = list.filter(a => picked.has(a.id)), n = sel.length;
  const btn = (label, d, fn) => h('button', { class: 'pill', disabled: !n, onclick: fn }, icon(d), label);
  $('lvFoot').replaceChildren(
    h('label', {}, h('input', { type: 'checkbox', checked: !!n && n === list.length, onchange: e => { picked.clear(); if (e.target.checked) list.forEach(a => picked.add(a.id)); renderGrid(); } }), ` ${n} selected`),
    h('span', { class: 'grow' }),
    btn('Like', HEART, () => sel.forEach(a => { a.fav = true; put(a).catch(fail); })),
    btn('Save', MARK, () => A.backup(sel).catch(fail)),
    btn('Duplicate', 'M9 9h10v10H9zM5 15V5h10', () => sel.forEach(a => A.duplicate(a).catch(fail))),
    btn('Export', 'M12 4v12M7 11l5 5 5-5M5 20h14', () => sel.forEach(wavOut)),
    btn('Delete', 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', () => del(sel)));
}
window.addEventListener('biophony:library', reload);
reload();

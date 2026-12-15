// Kit tab UI: pads, sound details editor, key selector and sequencer grid.
import { $, ago, h, kmTxt } from '../core/util.js';
import { audioCtx } from './audio.js';
import { savePatch } from '../library/assets.js';
import { pool, region } from './data.js';
import { audible, pads, reslice, selPad, selectPad, swapPad, trigger } from './kit.js';
import { ROLES } from './roles.js';
import { SCALES, key, noteAt, semis, tune } from './music.js';
import { STEPS, gateFor, mutes, notes, pattern, playing, solos } from './sequencer.js';
import { COL, NOTE, clamp, db, hz, noteName } from './util.js';
import { drawWave, knob } from './widgets.js';

const svg = d => { const e = h('span', { class: 'ic-wrap' }); e.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return e; };
const dist = s => { const c = s.st?.coords; if (!c || !region || region.lat == null) return s.st?.country || 'Commons'; return kmTxt(haversine(region.lat, region.lon, c.lat, c.lon)); };
function haversine(a, b, c, d) { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); }
function pick(i) { selectPad(i); document.querySelectorAll('.pad').forEach((x, k) => x.classList.toggle('sel', k === i)); document.querySelectorAll('.rs-name').forEach((x, k) => x.classList.toggle('sel', k === i)); renderEditor(); }
// While sounds load: a progress bar and placeholder pads the same size as the real ones, so nothing jumps.
// frac: 0..1, -1 when the length of the wait is unknown, null when finished.
export function renderLoading(frac) {
  const on = frac != null, bar = $('kitProg');
  bar.classList.toggle('on', on);
  if (on && frac >= 0) bar.value = frac; else bar.removeAttribute('value');
  $('st-kit').classList.toggle('busy', on); $('st-kit').setAttribute('aria-busy', on);
  $('kNew').disabled = on;
  if (on && !pads.length) {
    $('pads').replaceChildren(...ROLES.map(r => h('div', { class: 'pad-wrap' }, h('div', { class: 'pad ghost shimmer', 'aria-hidden': 'true' }, h('i'), h('span', { class: 'pad-role' }, r.name), h('b')))));
    $('editor').replaceChildren(h('div', { class: 'ed-ghost', 'aria-hidden': 'true' }, h('i', { class: 'shimmer' }), h('i', { class: 'shimmer wave' }), h('i', { class: 'shimmer' }), h('i', { class: 'shimmer knobs-g' })));
  } else if (!on && !pads.length) { $('pads').replaceChildren(); renderEditor(); }
}
export function renderPads() {
  const el = $('pads');
  el.replaceChildren(...pads.map((p, i) => {
    const b = h('button', { class: 'pad' + (i === selPad ? ' sel' : ''), 'data-i': i, title: `${p.role.name}: ${p.snd.sp.commonName}. Key ${p.role.key}` },
      p.snd.sp.thumbnailUrl && h('img', { class: 'pad-img', src: p.snd.sp.thumbnailUrl, alt: '', onload: e => e.target.classList.add('in'), draggable: 'false', onerror: e => e.target.remove() }),
      h('canvas', { class: 'pad-wave' }),
      h('span', { class: 'pad-role' }, p.role.name),
      h('span', { class: 'pad-sp' }, `${p.snd.sp.commonName} · ${dist(p.snd)}`));
    b.addEventListener('pointerdown', () => { pick(i); trigger(p, audioCtx().currentTime + 0.005); });
    b.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('text/x-biophony')) { e.preventDefault(); b.classList.add('drop'); } });
    b.addEventListener('dragleave', () => b.classList.remove('drop'));
    b.addEventListener('drop', e => { e.preventDefault(); b.classList.remove('drop'); const s = pool.find(x => x.id === e.dataTransfer.getData('text/x-biophony')); if (s) { selectPad(i); swapPad(i, s); } });
    const lock = h('button', { class: 'pad-lock' + (p.locked ? ' on' : ''), 'aria-pressed': !!p.locked, 'aria-label': `Lock ${p.role.name}`, title: 'Lock: keep this sound when you regenerate' }, svg(p.locked ? 'M7 11h10v9H7zM9 11V8a3 3 0 0 1 6 0v3' : 'M7 11h10v9H7zM9 11V8a3 3 0 0 1 6-1'));
    lock.addEventListener('click', () => { p.locked = !p.locked; renderPads(); });
    return h('div', { class: 'pad-wrap' + (p.locked ? ' locked' : '') }, b, lock, h('span', { class: 'pad-heart', role: 'button', tabindex: '0', 'data-i': i, 'aria-pressed': 'false', 'aria-label': 'Like this sound', title: 'Keep this sound in your Library' }, '♡'));
  }));
  $('fkSub').textContent = `${pads.length} sounds from nearby recordings`;
  requestAnimationFrame(() => el.querySelectorAll('.pad-wave').forEach((cv, i) => drawWave(cv, pads[i].slice, { color: i === selPad ? '#f2b45a' : '#e8dcc0' })));
  renderSeq();
  window.dispatchEvent(new CustomEvent('biophony:pads'));
}
export function renderPadsMeta() {
  document.querySelectorAll('.pad').forEach((b, i) => { const p = pads[i]; if (!p) return; drawWave(b.querySelector('.pad-wave'), p.slice, { color: i === selPad ? '#f2b45a' : '#e8dcc0' }); });
}
let edTab = 'Sample', looping = null;
export function renderEditor() {
  const p = pads[selPad], el = $('editor');
  clearInterval(looping); looping = null;
  if (!p) { el.replaceChildren(h('p', { class: 'ed-empty' }, 'Pick a place and the selected sound shows up here.')); return; }
  const s = p.snd, play = () => trigger(p, audioCtx().currentTime + 0.005);
  const ms = v => v < 1 ? Math.round(v * 1000) + ' ms' : v.toFixed(2) + ' s', pct = v => Math.round(v * 100) + '%', st = v => `${v > 0 ? '+' : ''}${Math.round(v)} st`, gdb = v => `${db(Math.max(v, 1e-3)).toFixed(1)} dB`;
  const cv = h('canvas', { class: 'src-wave', title: 'Click to move the start of the sound' });
  const K = (k, label, min, max, opt) => knob({ label, min, max, value: p[k], def: opt.def ?? p.role[k] ?? p[k], log: opt.log, step: opt.step, fmt: opt.fmt, onInput: v => { p[k] = v; }, onChange: () => { renderPadsMeta(); play(); } });
  const startK = () => knob({ label: 'Start', min: 0, max: Math.max(0.01, p.buf.duration - 0.05), value: p.t0, def: p.t0, fmt: v => `${v.toFixed(2)} s`, onInput: v => { p.t0 = v; }, onChange: () => { reslice(p); renderPadsMeta(); draw(); play(); } });
  const ico = (d, cls = 'ic') => { const s = h('span', { class: 'ico' }); s.innerHTML = `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return s; };
  const bodies = {
    Sample: () => [K('pitch', 'Tune', -48, 24, { step: 1, fmt: st, def: p.pitch }), startK(), K('D', 'Decay', 0.005, 2, { log: true, fmt: ms }), K('R', 'Release', 0.005, 2, { log: true, fmt: ms }), K('gain', 'Gain', 0, 2, { fmt: gdb, def: 1 })],
    Shape: () => [envGraph()],
    FX: () => [K('body', 'Body', 0, 1, { fmt: pct, def: p.role.body || 0 }), K('hp', 'Low cut', 20, 12000, { log: true, fmt: hz }), K('lp', 'High cut', 200, 20000, { log: true, fmt: hz })],
  };
  // The envelope as a graph: drag the three points. Each stage owns a slot of the width, so a stage's time is its point's position in that slot (log scale).
  function envGraph() {
    const NS = 'http://www.w3.org/2000/svg', W = 300, H = 104, T = 14, B = 92, hold = 56;
    const slot = { A: [8, 78, 0.001, 0.5], D: [78, 158, 0.005, 2], R: [158 + hold, 288, 0.005, 2] };
    const X = (k, v) => { const [x0, x1, lo, hi] = slot[k]; return x0 + (x1 - x0) * Math.log(v / lo) / Math.log(hi / lo); };
    const V = (k, x) => { const [x0, x1, lo, hi] = slot[k]; return lo * Math.pow(hi / lo, clamp((x - x0) / (x1 - x0), 0, 1)); };
    const Y = s => B - (B - T) * s;
    const el2 = (tag, at) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); return n; };
    const svg = el2('svg', { viewBox: `0 0 ${W} ${H}`, class: 'env', role: 'group', 'aria-label': 'Envelope: attack, decay, sustain, release' });
    const area = el2('path', { class: 'env-area' }), line = el2('path', { class: 'env-line' });
    const read = h('p', { class: 'env-read' });
    const pts = { A: el2('circle', { r: 7, class: 'env-pt', tabindex: 0 }), D: el2('circle', { r: 7, class: 'env-pt', tabindex: 0 }), R: el2('circle', { r: 7, class: 'env-pt', tabindex: 0 }) };
    const tips = { A: 'Attack: drag left or right', D: 'Decay and sustain: drag left or right for decay, up or down for sustain', R: 'Release: drag left or right' };
    const upd = () => {
      const xa = X('A', p.A), xd = X('D', p.D), xr = X('R', p.R), ys = Y(p.S);
      const d = `M8 ${B} L${xa} ${T} L${xd} ${ys} L${158 + hold} ${ys} L${xr} ${B}`;
      line.setAttribute('d', d); area.setAttribute('d', d + ` L8 ${B} Z`);
      pts.A.setAttribute('cx', xa); pts.A.setAttribute('cy', T); pts.D.setAttribute('cx', xd); pts.D.setAttribute('cy', ys); pts.R.setAttribute('cx', xr); pts.R.setAttribute('cy', B);
      read.textContent = `A ${ms(p.A)} · D ${ms(p.D)} · S ${pct(p.S)} · R ${ms(p.R)}`;
    };
    svg.append(el2('line', { x1: 8, x2: 288, y1: B, y2: B, class: 'env-base' }), area, line, ...Object.entries(pts).map(([k, c]) => { const t = el2('title', {}); t.textContent = tips[k]; c.append(t); return c; }));
    const local = e => { const r = svg.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
    for (const k of ['A', 'D', 'R']) {
      const c = pts[k];
      c.addEventListener('pointerdown', e => {
        e.preventDefault(); c.setPointerCapture(e.pointerId); c.classList.add('drag');
        const move = ev => { const q = local(ev); p[k] = V(k, q.x); if (k === 'D') p.S = clamp((B - q.y) / (B - T), 0, 1); upd(); };
        const up = () => { c.classList.remove('drag'); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); renderPadsMeta(); play(); };
        c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      });
      c.addEventListener('keydown', e => {
        const step = e.key === 'ArrowRight' ? 1.12 : e.key === 'ArrowLeft' ? 1 / 1.12 : 0; const ds = e.key === 'ArrowUp' ? 0.04 : e.key === 'ArrowDown' ? -0.04 : 0;
        if (!step && !ds) return; e.preventDefault();
        if (step) p[k] = clamp(p[k] * step, slot[k][2], slot[k][3]); if (ds && k === 'D') p.S = clamp(p.S + ds, 0, 1); upd(); play();
      });
    }
    upd();
    return h('div', { class: 'env-wrap' }, svg, read);
  }
  const tabs = h('div', { class: 'ed-tabs', role: 'group', 'aria-label': 'Sound controls' }, Object.keys(bodies).map(n => h('button', { class: n === edTab ? 'on' : '', 'aria-pressed': n === edTab, onclick: () => { edTab = n; renderEditor(); } }, n)));
  const mixIn = h('input', { type: 'range', min: 0, max: 100, value: Math.round((p.mix ?? 1) * 100), 'aria-label': 'Nature to instrument', title: 'Left keeps the recording as nature made it, right shapes it into an instrument', oninput: e => { p.mix = e.target.value / 100; }, onchange: play });
  const toggle = (icon, label, tip, on, fn) => { const b = h('button', { class: 'icb' + (on ? ' on' : ''), 'aria-label': label, 'aria-pressed': on, title: tip, onclick: e => { const v = fn(); e.currentTarget.classList.toggle('on', v); e.currentTarget.setAttribute('aria-pressed', v); } }); b.append(ico(icon)); return b; };
  const saveB = h('button', { class: 'icb', 'aria-label': 'Save patch', title: 'Save this sound with your edits to the Library', onclick: e => { const b = e.currentTarget; savePatch(p).then(() => { b.classList.add('on'); b.title = 'Saved to the Library'; }).catch(x => { $('kitStatus').textContent = 'Could not save: ' + x.message; }); } });
  saveB.append(ico('M6 4h12v16l-6-4-6 4z'));
  const swapB = h('button', { class: 'icb', 'aria-label': 'Swap sound', title: 'Swap for another sound from near the pin', onclick: () => swapPad(selPad) }); swapB.append(ico('M3 12a9 9 0 0 1 15-6l3 3M21 4v5h-5M21 12a9 9 0 0 1-15 6l-3-3M3 20v-5h5'));
  el.replaceChildren(
    h('div', { class: 'ed-head' }, h('h3', { title: `${s.st?.name || ''}${s.st?.country ? ', ' + s.st.country : ''} · ${ago(s.t)} · SNR ${Math.round(p.ins.snr)} dB` }, h('b', {}, p.role.name), ` — ${s.sp.commonName}`), swapB),
    cv, tabs,
    h('div', { class: 'knobs' + (edTab === 'Shape' ? ' env' : '') }, bodies[edTab]()),
    h('div', { class: 'mix' }, h('span', {}, 'Nature'), mixIn, h('span', {}, 'Instrument')),
    h('div', { class: 'ed-btns' },
      toggle('M20 12H7M11 8l-4 4 4 4', 'Reverse', 'Play the sound backwards', p.rev, () => { p.rev = !p.rev; play(); return p.rev; }),
      toggle('M5 12a7 7 0 0 1 12-5l2 2M19 5v4h-4M19 12a7 7 0 0 1-12 5l-2-2M5 19v-4h4', 'Loop', 'Keep repeating the sound', false, () => { if (looping) { clearInterval(looping); looping = null; return false; } play(); looping = setInterval(play, Math.max(300, p.slice.duration * 1000)); return true; }),
      toggle('M4 12h3l2-6 3 12 3-9 2 3h3', 'Normalize', 'Even out the loudness', !p.raw, () => { p.raw = !p.raw; play(); return !p.raw; }),
      h('span', { class: 'grow' }), saveB));
  const draw = () => drawWave(cv, p.buf, { from: Math.max(0, Math.round((p.t0 - 0.1) * p.buf.sampleRate)), to: Math.min(p.buf.length, Math.round((p.t0 + Math.max(0.8, p.slice.duration * 1.2)) * p.buf.sampleRate)), color: '#f2b45a' });
  requestAnimationFrame(draw);
  cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(), from = Math.max(0, p.t0 - 0.1), span = Math.max(0.9, p.slice.duration * 1.2 + 0.1); p.t0 = Math.max(0, Math.min(p.buf.duration - 0.05, from + (e.clientX - r.left) / r.width * span)); reslice(p); renderPadsMeta(); draw(); play(); });
}

export function renderKey() {
  const r = $('kRoot');
  if (!r.options.length) { r.append(h('option', { value: 'auto' }, 'Auto'), ...NOTE.map((n, i) => h('option', { value: i }, n))); Object.keys(SCALES).forEach(s => $('kScale').append(h('option', { value: s }, s))); }
  $('kScale').value = key.scale;
  $('kKeyNow').textContent = r.value === 'auto' ? `${NOTE[key.root]}` : '';
}
export function retune() { pads.forEach(p => { if (p.m0 != null) tune(p, true); }); renderKey(); renderPadsMeta(); renderEditor(); }
export let paint = null;
document.addEventListener('pointerup', () => { paint = null; });
function cellLabel(i, j) { const r = ROLES[i], v = pattern[i][j], p = pads[i], tonal = r.tonal && p?.m0 != null; return `${r.name}, step ${j + 1}${v ? ', on' : ''}${tonal && v ? `, ${noteName(p.m0 + semis(p, notes[i][j]))}` : ''}`; }
function paintCell(b, i, j) {
  const v = pattern[i][j], r = ROLES[i];
  b.classList.toggle('on', !!v); b.setAttribute('aria-pressed', !!v); b.setAttribute('aria-label', cellLabel(i, j));
  b.style.setProperty('--v', v || 0); b.style.setProperty('--d', (clamp(notes[i][j], -2, 6) + 2) / 8);
  b.replaceChildren(...(r.tonal && v ? [h('i', { class: 'deg' })] : []));
  b.title = r.tonal && v && pads[i]?.m0 != null ? `${noteName(pads[i].m0 + semis(pads[i], notes[i][j]))} · alt-click for a higher note, alt+shift-click for lower` : '';
}
export function renderSeq() {
  const el = $('seq'), cols = [];
  for (let j = 0; j < STEPS; j++) {
    cols.push(h('div', { class: 'col' + (j % 4 === 0 ? ' beat' : '') }, ROLES.map((r, i) => {
      const b = h('button', { class: 'cell' + (r.tonal ? ' mel' : ''), style: `--c:${pads[i] ? COL(pads[i].snd.cls) : 'var(--teal)'}` });
      paintCell(b, i, j);
      const apply = (on, accent) => {
        if (!!pattern[i][j] === on && !accent) return;
        pattern[i][j] = on ? (accent ? 1 : 0.8) : 0;
        paintCell(b, i, j);
        if (on && pads[i] && !playing) trigger(pads[i], audioCtx().currentTime + 0.005, pattern[i][j], gateFor(i), undefined, undefined, notes[i][j]);
      };
      b.addEventListener('pointerdown', e => {
        if (e.button) return; e.preventDefault();
        // alt-click a melody step: up a note (alt+shift: down)
        if (e.altKey && r.tonal && pattern[i][j]) { notes[i][j] = clamp(notes[i][j] + (e.shiftKey ? -1 : 1), -2, 6); paintCell(b, i, j); if (pads[i] && !playing) trigger(pads[i], audioCtx().currentTime + 0.005, 0.8, gateFor(i), undefined, undefined, notes[i][j]); return; }
        paint = { on: !pattern[i][j], row: i }; apply(paint.on, e.shiftKey);
      });
      b.addEventListener('pointerenter', e => { if (paint && (e.buttons & 1) && paint.row === i) apply(paint.on); });
      b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); apply(!pattern[i][j], e.shiftKey); } });
      return b;
    })));
  }
  const strips = ROLES.map((r, i) => {
    const p = pads[i];
    const name = h('button', { class: 'rs-name' + (i === selPad ? ' sel' : ''), style: `--c:${p ? COL(p.snd.cls) : 'var(--line)'}`, title: p ? `${p.snd.sp.commonName} · click to hear and edit` : '' }, h('span', {}, r.name), r.bar4 ? h('small', {}, '1 / 4 bars') : null);
    name.addEventListener('click', () => { if (!p) return; selectPad(i); document.querySelectorAll('.pad').forEach((x, k) => x.classList.toggle('sel', k === i)); document.querySelectorAll('.rs-name').forEach((x, k) => x.classList.toggle('sel', k === i)); trigger(p, audioCtx().currentTime + 0.005); renderEditor(); });
    const tg = (label, arr, cls, tip) => { const b = h('button', { class: 'rs-t ' + cls, 'aria-pressed': arr[i], title: tip }, label); b.addEventListener('click', () => { arr[i] = !arr[i]; b.setAttribute('aria-pressed', arr[i]); document.querySelectorAll('.rs').forEach((x, k) => x.classList.toggle('muted', !audible(k))); }); return b; };
    const lvl = p ? knob({ label: 'Level', min: 0, max: 2, value: p.gain, def: 1, fmt: v => `${db(Math.max(v, 1e-3)).toFixed(1)} dB`, onInput: v => { p.gain = v; }, size: 'xs' }) : h('span', { class: 'knob xs' });
    return h('div', { class: 'rs' + (audible(i) ? '' : ' muted') }, name, tg('M', mutes, 'm', 'Mute'), tg('S', solos, 's', 'Solo'), lvl);
  });
  el.replaceChildren(h('div', { class: 'seq-nums', 'aria-hidden': 'true' }, Array.from({ length: STEPS }, (_, j) => h('span', {}, j + 1))), h('div', { class: 'rows' }, strips), h('div', { class: 'grid' }, cols));
}

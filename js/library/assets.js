// Turning the live kit into saved assets, and saved assets back into the live kit.
import { NOTE } from '../studio/util.js';
import { region } from '../studio/data.js';
import { pads, selectPad, setPads } from '../studio/kit.js';
import { key } from '../studio/music.js';
import { ROLES } from '../studio/roles.js';
import { bpm, notes, pattern, setPattern, setSwing, setTempo, swing } from '../studio/sequencer.js';
import { all, get, put, remove, uid } from './store.js';

const plain = o => JSON.parse(JSON.stringify(o ?? {}, (k, v) => ArrayBuffer.isView(v) ? undefined : v));   // drops typed arrays and functions
const rows = m => m.map(r => [...r]);
const KEEP = ['A', 'D', 'S', 'R', 'hp', 'lp', 'gain', 'pitch', 'rev', 'body', 'm0', 'base', 'ng'];
const keyName = k => `${NOTE[k.root]} ${k.scale}`;

// A pad as plain data: the audio slice, its processing and where it came from.
function padRec(p) {
  const params = {}; for (const k of KEEP) if (p[k] !== undefined) params[k] = p[k];
  return { role: p.role.k, pcm: p.slice.getChannelData(0).slice(), sr: p.slice.sampleRate, tx: p.tx, params, f: plain(p.f), ins: plain(p.ins), src: plain(p.snd) };
}
export function restorePad(r) {
  const buf = new AudioBuffer({ length: r.pcm.length, numberOfChannels: 1, sampleRate: r.sr });
  buf.copyToChannel(r.pcm, 0);
  return { ...r.params, role: ROLES.find(x => x.k === r.role), snd: r.src, buf, slice: buf, rslice: null, tx: r.tx, f: r.f, ins: r.ins, onsets: [], t0: 0 };
}
const place = () => region?.label ?? '';
const stamp = () => new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

// Sounds: liking a pad keeps its audio so it can be reused later.
export const soundId = p => `sound:${p.snd.id}:${p.role.k}`;
export async function toggleLikeSound(p) {      // returns { liked, was } so the caller can offer Undo
  const id = soundId(p), ex = await get(id);
  if (ex?.fav) { await remove(id); return { liked: false, was: ex }; }
  if (ex) { ex.fav = true; await put(ex); return { liked: true }; }
  await put({ id, type: 'sound', name: p.snd.sp.commonName, fav: true, meta: { place: place() || p.snd.st?.name || '', role: p.role.name, cls: p.snd.cls, station: p.snd.st?.name || '', sci: p.snd.sp.scientificName || '' }, data: padRec(p) });
  return { liked: true };
}
export async function savePatch(p) {      // the pad as you have shaped it now
  return put({ id: uid(), type: 'patch', name: `${p.role.name} · ${p.snd.sp.commonName}`, fav: false, meta: { place: place() || p.snd.st?.name || '', role: p.role.name, cls: p.snd.cls, station: p.snd.st?.name || '', sci: p.snd.sp.scientificName || '' }, data: padRec(p) });
}
export async function saveRecording(name, buf, mics) {
  const pcm = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c).slice());
  return put({ id: uid(), type: 'recording', name, fav: false, meta: { place: place(), station: mics.join(', '), secs: Math.round(buf.duration) }, data: { ch: pcm, sr: buf.sampleRate } });
}
export async function saveKit(name) {
  if (!pads.length) throw new Error('Make a kit first.');
  return put({ id: uid(), type: 'kit', name: name || `${place().split(',')[0] || 'Field'} kit · ${stamp()}`, fav: false,
    meta: { place: place(), species: [...new Set(pads.map(p => p.snd.sp.commonName))], cls: pads.map(p => p.snd.cls), bpm, key: keyName(key), n: pads.length },
    data: { pads: pads.map(padRec), pattern: rows(pattern), notes: rows(notes), bpm, swing, key: { ...key } } });
}
export async function savePattern(name) {
  return put({ id: uid(), type: 'pattern', name: name || `Pattern · ${bpm} BPM · ${stamp()}`, fav: false,
    meta: { place: place(), bpm, key: keyName(key), hits: pattern.flat().filter(Boolean).length },
    data: { pattern: rows(pattern), notes: rows(notes), bpm, swing, key: { ...key } } });
}

// Loading into the live instrument. The caller refreshes the views afterwards.
function applyTiming(d) { setPattern(rows(d.pattern), rows(d.notes)); setTempo(d.bpm); setSwing(d.swing); key.root = d.key.root; key.scale = d.key.scale; }
export function loadKit(a) { setPads(a.data.pads.map(restorePad)); selectPad(0); applyTiming(a.data); }
export const loadPattern = a => applyTiming(a.data);
export function useSound(a) {      // swaps the saved sound onto the pad of its role, leaving the rest of the kit alone
  const i = ROLES.findIndex(r => r.k === a.data.role);
  if (i < 0 || !pads.length) return false;
  pads[i] = restorePad(a.data); selectPad(i); return true;
}
export async function duplicate(a) { return put({ ...a, id: uid(), name: a.name + ' copy', fav: false, created: undefined }); }

// Backup: the whole library as one JSON file (audio as base64 float32), and back again.
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const enc = x => x instanceof Float32Array ? { $f32: b64(new Uint8Array(x.buffer, x.byteOffset, x.byteLength)) }
  : Array.isArray(x) ? x.map(enc) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, enc(v)])) : x;
const dec = x => x?.$f32 ? new Float32Array(Uint8Array.from(atob(x.$f32), c => c.charCodeAt(0)).buffer)
  : Array.isArray(x) ? x.map(dec) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, dec(v)])) : x;
export async function backup(list) {
  const blob = new Blob([JSON.stringify({ biophony: 'library', v: 1, assets: enc(list || await all()) })], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `biophony-library_${new Date().toISOString().slice(0, 10)}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export async function restore(file) {
  const j = JSON.parse(await file.text());
  if (j.biophony !== 'library' || !Array.isArray(j.assets)) throw new Error('That is not a Biophony library backup.');
  for (const a of dec(j.assets)) if (a.id && a.type) await put(a);
  return j.assets.length;
}

// Studio helpers: maths, labels and note names.
import { CLS, COLORS } from '../core/util.js';

export const COL = c => COLORS[c] || COLORS.bird;
export const LABEL = c => CLS[c] || 'Sound';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const q = (arr, p) => { if (!arr.length) return 0; const s = Float32Array.from(arr).sort(), i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.min(s.length - 1, lo + 1)] - s[lo]) * (i - lo); };
export const db = v => 20 * Math.log10(Math.max(1e-9, v));
export const hz = v => v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1) + ' kHz' : Math.round(v) + ' Hz';
export const NOTE = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const noteName = m => NOTE[((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1);

// Time of day at the microphone, from the clock time and how far east it is.
export const HOURS = { dawn: [4, 9], day: [9, 17], dusk: [17, 21], night: [21, 4] };
export function solarHour(s) { const d = new Date(s.t), lon = s.st?.coords?.lon ?? 0; return ((d.getUTCHours() + d.getUTCMinutes() / 60 + lon / 15) % 24 + 24) % 24; }
export const inHours = (hr, [a, b]) => a < b ? hr >= a && hr < b : hr >= a || hr < b;
// Follow Nature: hits where sounds actually start inside a recording, snapped to the 16 steps.
export function followSteps(onsets, t0, tx, step, max = 8, steps = 16) {
  const out = Array(steps).fill(0); let n = 0;
  for (const o of onsets) { const dt = (o.t - t0) * tx; if (dt < 0 || dt >= step * steps * 4 || n >= max) continue; const j = Math.round(dt / step) % steps; if (!out[j]) { out[j] = j % 4 ? 0.7 : 0.95; n++; } }
  return out;
}

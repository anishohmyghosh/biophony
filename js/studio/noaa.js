// NOAA / US Navy SanctSound: hydrophones in eight US marine sanctuaries. Public archive, no key.
// Each file is hours long, so only the opening minute or two is fetched and cut into moments.
import { km } from '../core/util.js';

export const SANCT = [['ci01', 'Channel Islands', 34.04, -120.08], ['fk01', 'Florida Keys', 24.43, -81.9], ['gr01', 'Gray’s Reef', 31.4, -80.9], ['hi01', 'Hawaiian Humpback Whale', 21.0, -156.6],
  ['mb01', 'Monterey Bay', 36.8, -122.4], ['oc02', 'Olympic Coast', 48.4, -124.7], ['pm01', 'Papahānaumokuākea', 23.6, -166.2], ['sb01', 'Stellwagen Bank', 42.4, -70.5]]
  .map(([id, name, lat, lon]) => ({ id, name, lat, lon }));
export const nearestSanct = (lat, lon, within = 150) => SANCT.map(s => ({ ...s, km: km(lat, lon, s.lat, s.lon) })).filter(s => s.km <= within).sort((a, b) => a.km - b.km)[0] || null;

const API = 'https://storage.googleapis.com';
export const RANGE = 'bytes=0-4000000';
// The start times of the loudest non-overlapping windows.
export function loudest(x, sr, secs = 3, n = 12) {
  const len = Math.round(secs * sr), out = [];
  for (let o = 0; o + len <= x.length; o += len) { let e = 0; for (let i = o; i < o + len; i += 4) e += x[i] * x[i]; out.push([e, o / sr]); }
  return out.sort((a, b) => b[0] - a[0]).slice(0, n).map(w => w[1]);
}
export async function sanctSounds(site, decode) {
  const dir = `sanctsound/audio/${site.id}/sanctsound_${site.id}_02/audio/`;
  const list = await (await fetch(`${API}/storage/v1/b/noaa-passive-bioacoustic/o?prefix=${dir}&maxResults=60&fields=items(name)`)).json();
  const files = (list.items || []).map(i => i.name).filter(n => n.endsWith('.flac') && !/deploy/i.test(n)).sort(() => Math.random() - 0.5);
  for (const file of files.slice(0, 4)) {      // a few archive files will not decode from a partial download
    const url = `${API}/download/storage/v1/b/noaa-passive-bioacoustic/o/${encodeURIComponent(file)}?alt=media`;
    const snd = (t, k) => ({
      id: `noaa-${file.split('/').pop()}-${k}`, t: new Date().toISOString(), conf: null, cls: 'underwater',
      sp: { id: `noaa-${site.id}-${k}`, commonName: `Moment ${k + 1}, ${site.name}`, scientificName: '', thumbnailUrl: null, classification: 'underwater' },
      st: { id: `noaa-${site.id}`, name: `${site.name} sanctuary hydrophone`, country: 'United States', coords: { lat: site.lat, lon: site.lon } },
      sc: { url, range: RANGE, startTime: t, endTime: t + 3, sampleRate: 48000 },
      src: { provider: 'NOAA SanctSound', url, licence: 'US government data, please credit NOAA and US Navy SanctSound', use: 'attribution', author: 'NOAA / US Navy' },
    });
    try { const buf = await decode(snd(0, 0)); return loudest(buf.getChannelData(0), buf.sampleRate).map(snd); } catch { }
  }
  return [];
}

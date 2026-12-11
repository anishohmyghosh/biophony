// Where each sound came from and what it may be used for. One record shape for every source.
// `use`: open (free use), attribution (credit required), sharealike (credit + same licence), noncommercial, check (terms unclear: do not assume).
export const USE = {
  open: { short: 'Open', note: 'Public domain or CC0: free to use.' },
  attribution: { short: 'Credit', note: 'Free to use with credit.' },
  sharealike: { short: 'Share-alike', note: 'Credit required, and anything you release that includes it must carry the same licence.' },
  noncommercial: { short: 'Non-commercial', note: 'Non-commercial use only.' },
  check: { short: 'Check terms', note: 'Credit the station and BirdWeather and check their terms before commercial use.' },
};
export function provenance(s) {
  if (s.src) return { provider: s.src.provider, url: s.src.url, licence: s.src.licence, use: s.src.use, author: s.src.author || '', sensor: 'unknown' };
  return { provider: 'BirdWeather', url: s.sc?.url || '', licence: 'BirdWeather terms (not a standard licence)', use: 'check', author: s.st?.name || '', sensor: (s.sc?.sampleRate || 48000) > 96000 ? 'ultrasonic detector' : 'microphone' };
}
// A machine-readable record for every sound in an exported kit, plus the strictest use across the kit.
const ORDER = ['open', 'attribution', 'sharealike', 'check', 'noncommercial'];
export function manifest(sounds) {
  const items = sounds.map(s => {
    const p = provenance(s);
    return { provider: p.provider, sourceUrl: p.url, licence: p.licence, use: p.use, author: p.author, sensor: p.sensor, sampleRateHz: s.sc?.sampleRate ?? null, observedAt: s.t ? new Date(s.t).toISOString() : null, retrievedAt: new Date().toISOString(), species: s.sp?.commonName || null, scientificName: s.sp?.scientificName || null, identification: s.src ? 'by the uploader' : 'automated (BirdNET)', identificationConfidence: s.src ? null : (s.conf ?? null), station: s.st?.name || null, country: s.st?.country || null, originalKept: true };
  });
  const strictest = items.reduce((m, i) => Math.max(m, ORDER.indexOf(i.use)), 0);
  return { generator: 'Biophony', strictestUse: ORDER[strictest], note: USE[ORDER[strictest]].note, items };
}

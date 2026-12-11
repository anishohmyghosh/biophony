// Wikimedia Commons audio: free, no key, CORS-open, with a licence on every file.
const API = 'https://commons.wikimedia.org/w/api.php';
const strip = t => String(t || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim();
const classify = lic => /^(cc0|public domain|pd)/i.test(lic) ? 'open' : /sa/i.test(lic) ? 'sharealike' : /nc/i.test(lic) ? 'noncommercial' : /^cc by/i.test(lic) ? 'attribution' : null;
export async function searchCommons(query, limit = 20) {
  const q = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: `filetype:audio ${query}`, gsrnamespace: '6', gsrlimit: String(limit), prop: 'imageinfo', iiprop: 'url|timestamp|mime|size|extmetadata|derivatives', iiextmetadatafilter: 'LicenseShortName|Artist|ObjectName' });
  const r = await fetch(`${API}?${q}`); if (!r.ok) throw new Error('Wikimedia Commons did not answer');
  const pages = Object.values((await r.json()).query?.pages || {});
  const out = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0]; if (!ii) continue;
    const m = ii.extmetadata || {}, lic = strip(m.LicenseShortName?.value), use = classify(lic); if (!use) continue;   // unknown licence: leave it out
    const mp3 = (ii.derivatives || []).find(d => /mpeg|mp3/i.test(d.type + d.transcodekey));
    const url = mp3?.src ? (mp3.src.startsWith('//') ? 'https:' + mp3.src : mp3.src) : /audio\/(mpeg|wav|x-wav|flac|x-flac)/.test(ii.mime) ? ii.url : null;
    if (!url) continue;       // Safari cannot decode Ogg, so only formats it can read are offered
    const name = strip(m.ObjectName?.value) || p.title.replace(/^File:/, '').replace(/\.\w+$/, '').replace(/_/g, ' ');
    out.push({ id: 'c' + p.pageid, t: ii.timestamp, conf: null, cls: 'sound', sp: { commonName: name, scientificName: '', thumbnailUrl: null }, st: { id: 'commons', name: 'Wikimedia Commons', country: '' }, sc: { url, startTime: null, endTime: null, duration: null, sampleRate: null }, src: { provider: 'Wikimedia Commons', url: ii.descriptionurl || ii.url, licence: lic, use, author: strip(m.Artist?.value).slice(0, 80) } });
  }
  return out;
}

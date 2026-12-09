// Local-first Library: assets live in this browser's IndexedDB. No account, no network.
// Asset: { id, type: 'sound' | 'kit' | 'pattern', name, fav, created, updated, meta, data }
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let dbp;
function open() {
  return dbp ||= new Promise((ok, no) => {
    if (!window.indexedDB) return no(new Error('This browser does not allow saving here.'));
    const r = indexedDB.open('biophony', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('assets', { keyPath: 'id' }).createIndex('type', 'type');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    r.onblocked = () => no(new Error('Saving is blocked by another open Biophony tab.'));
  }).catch(e => { dbp = null; throw e; });
}
const os = async mode => (await open()).transaction('assets', mode).objectStore('assets');
const changed = () => window.dispatchEvent(new CustomEvent('biophony:library'));
export const uid = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
let asked = false;
export async function put(a) {
  a.updated = Date.now(); a.created ??= a.updated;
  await req((await os('readwrite')).put(a));
  if (!asked) { asked = true; navigator.storage?.persist?.().catch(() => { }); }   // ask the browser not to evict the library
  changed(); return a;
}
export const get = async id => req((await os('readonly')).get(id));
export const all = async () => req((await os('readonly')).getAll());
export async function remove(id) { await req((await os('readwrite')).delete(id)); changed(); }

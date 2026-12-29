// Progress photos. They live in their own place on this phone and are never sent anywhere.
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
let db
async function box(mode) {
  if (!db) { const o = indexedDB.open('next-set-photos', 1); o.onupgradeneeded = () => o.result.createObjectStore('photos', { keyPath: 'id' }); db = await req(o) }
  return db.transaction('photos', mode).objectStore('photos')
}
export const all = async () => (await req((await box('readonly')).getAll())).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.t - b.t)
export const put = async p => req((await box('readwrite')).put(p))
export const del = async id => req((await box('readwrite')).delete(id))

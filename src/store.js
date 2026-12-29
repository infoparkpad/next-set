// Everything is saved on the phone first, then copied to the account when there is one and there is signal.
import { createClient } from '@supabase/supabase-js'
const URL_ = 'https://suxjbrmxyuciebfirjxi.supabase.co', KEY = 'sb_publishable_q0qsLIv5o-j0ogms_dje8g_vxyp33GG'
export const API = { url: URL_, key: KEY }
export const sb = createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
const rows = new Map(); let idb, tell = () => {}, busy = false, again = false, timer
export const status = { user: null, state: 'off', error: '' }
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const box = m => idb.transaction('rows', m).objectStore('rows')
export const list = kind => [...rows.values()].filter(r => r.kind === kind && !r.deleted).map(r => ({ ...r.data, id: r.id }))
export const get = id => { const r = rows.get(id); return r && !r.deleted ? { ...r.data, id } : null }
function write(r) { rows.set(r.id, r); return req(box('readwrite').put(r)).catch(() => { status.error = 'This phone is out of space, so the last change may not be saved.'; tell() }) }
export function put(kind, id, data) { const { id: _, ...d } = data; const old = rows.get(id); const done = write({ id, kind, data: d, deleted: false, updated_at: stamp(old), dirty: 1 }); soon(); return done }
export function del(id) { const r = rows.get(id); if (r) { write({ ...r, deleted: true, updated_at: stamp(r), dirty: 1 }); soon() } }
export function undel(id) { const r = rows.get(id); if (r) { write({ ...r, deleted: false, updated_at: stamp(r), dirty: 1 }); soon() } }
const stamp = old => new Date(Math.max(Date.now(), old ? Date.parse(old.updated_at) + 1 : 0)).toISOString()
export const uid = () => crypto.randomUUID()
const soon = () => { clearTimeout(timer); timer = setTimeout(sync, 1500) }
export const waiting = () => [...rows.values()].filter(r => r.dirty).length
export const dump = () => [...rows.values()].filter(r => !r.deleted).map(({ dirty, ...r }) => r)

export async function open(onChange) {
  tell = onChange
  const o = indexedDB.open('next-set', 1); o.onupgradeneeded = () => o.result.createObjectStore('rows', { keyPath: 'id' }); idb = await req(o)
  for (const r of await req(box('readonly').getAll())) rows.set(r.id, r)
  navigator.storage?.persist?.()
  sb.auth.onAuthStateChange((_, s) => { status.user = s?.user || null; status.state = s ? 'ok' : 'off'; setTimeout(() => { tell(); if (s) sync() }, 0) })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync() })
  addEventListener('online', sync); setInterval(() => { if (!document.hidden) sync() }, 60000)
}
export async function sync() {
  if (!status.user || !navigator.onLine) return
  if (busy) { again = true; return }
  busy = true; let changed = false
  try {
    const me = status.user.id, owner = localStorage.owner
    if (owner && owner !== me && waiting()) { status.state = 'error'; status.error = 'This phone has unsent changes from another account. Sign in to that one first so they are not lost.'; busy = false; return tell() }
    if (owner && owner !== me) { rows.clear(); await req(box('readwrite').clear()); delete localStorage.cursor; changed = true }
    localStorage.owner = me
    // Look back 30 seconds so a save that was still landing last time is not missed.
    let cur = localStorage.cursor; const since = cur ? new Date(Date.parse(cur) - 3e4).toISOString() : '1970-01-01T00:00:00Z'
    for (let at = 0; ; at += 500) {
      const { data, error } = await sb.from('items').select('id,kind,data,deleted,updated_at,synced_at').gt('synced_at', since).order('synced_at').order('id').range(at, at + 499); if (error) throw error
      for (const { synced_at, ...r } of data) { cur = synced_at; const mine = rows.get(r.id); if (mine && Date.parse(mine.updated_at) >= Date.parse(r.updated_at)) { continue } await write({ ...r, updated_at: new Date(r.updated_at).toISOString(), dirty: 0 }); changed = true }
      if (data.length < 500) break
    }
    if (cur) localStorage.cursor = cur
    const out = [...rows.values()].filter(r => r.dirty)
    for (let i = 0; i < out.length; i += 200) {
      const part = out.slice(i, i + 200), { error } = await sb.from('items').upsert(part.map(({ dirty, ...r }) => ({ ...r, user_id: me })), { onConflict: 'user_id,id' }); if (error) throw error
      for (const r of part) if (rows.get(r.id)?.updated_at === r.updated_at) await write({ ...r, dirty: 0 })
    }
    if (status.state !== 'ok' || status.error) changed = true
    status.state = 'ok'; status.error = ''
  } catch (e) { console.error(e); status.state = 'error'; status.error = 'Backup is not working right now. Your data is safe on this phone and will be sent later.'; changed = true }
  busy = false; if (changed) tell(); if (again) { again = false; sync() }
}
export async function stepKey() {
  // The same key every time, so opening the setup page again never breaks a Shortcut that already works.
  const me = status.user.id, [who, had] = (localStorage['step-key'] || '').split(' '), key = who === me && had ? had : [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('')
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))].map(b => b.toString(16).padStart(2, '0')).join('')
  const { error } = await sb.from('step_keys').upsert({ user_id: status.user.id, key_hash: h, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }); if (error) throw error
  localStorage['step-key'] = me + ' ' + key; return key
}

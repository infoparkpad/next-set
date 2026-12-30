// "Rest is up" on the phone, even from another app. The server waits and sends it, because the iPhone pauses this app when you leave.
import { API, sb, status } from './store.js'
export const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export const on = () => can() && Notification.permission === 'granted' && localStorage.restpush === '1'
let sent = 0, id = '', wish = null, busy = false
const call = async body => { const { data: { session } } = await sb.auth.getSession(); if (!session) throw new Error('signed out'); const r = await fetch(API.url + '/functions/v1/rest', { method: 'POST', keepalive: true, headers: { Authorization: 'Bearer ' + session.access_token, apikey: API.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error('server ' + r.status); return r.json() }
const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
async function phone() {
  const reg = await navigator.serviceWorker.ready, key = localStorage.pushkey || (localStorage.pushkey = (await call({ ask: 'key' })).key)
  return (await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw(key) })).toJSON()
}
const post = async (secs, title, body, old) => { const n = crypto.randomUUID(); await call({ id: n, old, in: secs, title, body, sub: await phone() }); return n }
/** Call from a tap. The iPhone only asks for permission right after one. */
export async function start() { if (await Notification.requestPermission() !== 'granted') return false; await phone(); localStorage.restpush = '1'; return true }
export async function stop() { delete localStorage.restpush; rest(0); try { await (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.unsubscribe() } catch {} }
export const test = () => post(10, 'It works', 'This is how you find out your rest is up.')
export const result = async n => (await sb.from('rests').select('sent_at,status,note').eq('id', n)).data?.[0]
/** Keeps the server in step with the timer. `due` is when the rest ends, or 0 for none. Only the newest wish counts. */
export function rest(due, body = '') { if (due === sent) return; sent = due; wish = { due, body }; if (!busy) run() }
async function run() {
  busy = true
  while (wish) { const { due, body } = wish, old = id; wish = null; try { const left = (due - Date.now()) / 1000; if (due && left > 1 && status.user) id = await post(left, 'Rest is up', body, old); else if (old) { id = ''; await sb.from('rests').delete().eq('id', old).is('sent_at', null) } } catch (e) { console.warn('alert', e.message) } }
  busy = false
}
export const clear = async () => { try { for (const n of await (await navigator.serviceWorker.ready).getNotifications()) n.close() } catch {} }

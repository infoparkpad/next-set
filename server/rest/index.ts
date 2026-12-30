// Tells a phone its rest is up, even with the app closed. A phone says "in 90 seconds"; this waits, checks the rest is still on, and sends.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { allowed, newKey, send } from './push.js'
const SITE = 'https://infoparkpad.github.io/next-set/', URL_ = Deno.env.get('SUPABASE_URL')!, LEG = 80_000 // a function may only run about 150 seconds, so long rests are waited out in legs
const admin = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const cors = { 'Access-Control-Allow-Origin': 'https://infoparkpad.github.io', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' }
const say = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const nap = (ms: number) => new Promise(r => setTimeout(r, ms))
async function vapid() {
  const read = async () => (await admin.from('push_key').select('key').eq('id', 1).maybeSingle()).data?.key
  let k = await read(); if (!k) { await admin.from('push_key').insert({ id: 1, key: await newKey() }); k = await read() }
  if (!k) throw new Error('no key'); return k
}
// deno-lint-ignore no-explicit-any
async function wait(job: any, user: string, auth: string, apikey: string) {
  const left = job.due - Date.now()
  if (left > LEG) {
    await nap(LEG); const { data } = await admin.from('rests').select('id').eq('id', job.id).eq('user_id', user).is('sent_at', null); if (!data?.length) return
    const r = await fetch(`${URL_}/functions/v1/rest`, { method: 'POST', headers: { Authorization: auth, apikey, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...job, leg: true }) }); if (!r.ok) console.error('leg', r.status)
    return
  }
  const key = await vapid(); await nap(Math.max(0, job.due - Date.now()))
  const { data } = await admin.from('rests').update({ sent_at: new Date().toISOString() }).eq('id', job.id).eq('user_id', user).is('sent_at', null).select('id'); if (!data?.length) return
  let status = 0, note = ''; try { const r = await send(job.sub, JSON.stringify({ title: job.title, body: job.body }), key, SITE); status = r.status; if (!r.ok) note = (await r.text()).slice(0, 200) } catch (e) { note = String(e).slice(0, 200) }
  await admin.from('rests').update({ status, note }).eq('id', job.id)
}
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'POST') return say({ error: 'post only' }, 405)
  const auth = req.headers.get('Authorization') || '', { data: { user } } = await admin.auth.getUser(auth.replace(/^Bearer /, '')); if (!user) return say({ error: 'sign in' }, 401)
  const b = await req.json().catch(() => ({})); if (b.ask === 'key') return say({ key: (await vapid()).public })
  const text = (x: unknown, n: number) => typeof x === 'string' && x.length <= n
  if (!/^[0-9a-f-]{36}$/.test(b.id) || !text(b.title, 60) || !text(b.body, 140) || !allowed(b.sub?.endpoint) || !text(b.sub?.keys?.p256dh, 100) || !text(b.sub?.keys?.auth, 40)) return say({ error: 'bad request' }, 400)
  const job = { id: b.id, title: b.title, body: b.body, sub: { endpoint: b.sub.endpoint, keys: { p256dh: b.sub.keys.p256dh, auth: b.sub.keys.auth } }, due: b.leg ? +b.due : Date.now() + Math.min(600, Math.max(0, +b.in || 0)) * 1000 }
  if (!(job.due <= Date.now() + 600_000)) return say({ error: 'bad time' }, 400)
  if (!b.leg) {
    if (/^[0-9a-f-]{36}$/.test(b.old)) await admin.from('rests').delete().eq('id', b.old).eq('user_id', user.id).is('sent_at', null)
    await admin.from('rests').delete().eq('user_id', user.id).lt('due', new Date(Date.now() - 864e5).toISOString())
    const { count } = await admin.from('rests').select('id', { count: 'exact', head: true }).eq('user_id', user.id); if ((count || 0) >= 400) return say({ error: 'too many today' }, 429)
    const { error } = await admin.from('rests').insert({ id: job.id, user_id: user.id, due: new Date(job.due).toISOString() }); if (error) return say({ error: 'not saved' }, 500)
  }
  // @ts-ignore: provided by Supabase
  EdgeRuntime.waitUntil(wait(job, user.id, auth, req.headers.get('apikey') || '').catch(e => console.error(e)))
  return say({ ok: true })
})

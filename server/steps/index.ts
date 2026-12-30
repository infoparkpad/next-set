// Lets a Shortcut send steps with one address. The key can only add steps, and log_steps checks it.
import { readSteps } from './read.js'
const API = Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/log_steps', PUBLIC = 'sb_publishable_q0qsLIv5o-j0ogms_dje8g_vxyp33GG'
const say = (t: string, status = 200) => new Response(t, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } })
Deno.serve(async req => {
  const q = new URL(req.url).searchParams, key = (q.get('k') || '').trim()
  if (!/^[0-9a-f]{48}$/.test(key)) return say('That address is not complete. Copy it again from Clean Plates.', 400)
  const got = readSteps(q.get('n')); if (got.n == null) return say(got.say!)
  const r = await fetch(API, { method: 'POST', headers: { apikey: PUBLIC, 'content-type': 'application/json' }, body: JSON.stringify({ key, steps: got.n }) })
  return r.ok ? say(await r.json()) : say('Clean Plates could not save that. Try again in a minute.', 502)
})

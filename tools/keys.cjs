// The Google key and the steps address follow the account to a new phone, with a pretend server that keeps rows per account.
const { chromium, devices } = require('playwright'), { createHash } = require('crypto'), { readFileSync } = require('fs'), errs = [], ok = (n, x) => x || errs.push(n)
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', STEP = 'ab'.repeat(24), sha = s => createHash('sha256').update(s).digest('hex')
const db = { [A]: new Map(), [B]: new Map() }, keys = { [A]: sha(STEP) }, enc = o => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1e3) + 36e3; let tick = 0, ups = 0
;(async () => {
  const b = await chromium.launch()
  const phone = async () => {
    const c = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', acceptDownloads: true }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message))
    await c.route('https://*.supabase.co/**', r => { const q = r.request(), u = q.url(), m = q.method(), H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, say = (x, status = 200) => r.fulfill({ status, headers: H, contentType: 'application/json', body: JSON.stringify(x) })
      if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: H })
      if (u.includes('/signup')) { ups++; return say({ id: A, aud: 'authenticated', role: '', email: 'x@example.invalid', identities: [], confirmation_sent_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z' }) }
      if (u.includes('/token') && q.postDataJSON().password !== 'pretend-pass-1') return say({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400)
      if (u.includes('/token')) { const id = /^b@/.test(q.postDataJSON().email) ? B : A, user = { id, aud: 'authenticated', role: 'authenticated', email: 'x@example.invalid', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }; return say({ access_token: `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc({ sub: id, exp, role: 'authenticated' })}.c2ln`, token_type: 'bearer', expires_in: 36000, expires_at: exp, refresh_token: 'pretend', user }) }
      if (u.includes('/logout')) return r.fulfill({ status: 204, headers: H })
      const me = JSON.parse(Buffer.from(q.headers().authorization.split('.')[1], 'base64url')).sub, list = x => Array.isArray(x) ? x : [x]
      if (u.includes('/step_keys')) { if (m === 'GET') return say(keys[me] ? [{ key_hash: keys[me] }] : []); keys[me] = list(q.postDataJSON())[0].key_hash; return say([], 201) }
      if (m === 'GET') return say([...db[me].values()].filter(x => x.synced_at > decodeURIComponent(u.match(/synced_at=gt\.([^&]+)/)[1])))
      for (const x of list(q.postDataJSON())) { const o = db[me].get(x.id); if (!o || o.updated_at <= x.updated_at) db[me].set(x.id, { ...x, synced_at: new Date(Date.now() + ++tick).toISOString() }) } return say([], 201) })
    await p.goto(process.env.U); await p.waitForSelector('form'); return p
  }
  const signIn = async (p, who) => { await p.click('button:has-text("Sign in instead")'); await p.fill('[name=email]', who + '@example.invalid'); await p.fill('[name=pass]', 'pretend-pass-1'); await p.click('dialog button[value=in]'); await p.waitForSelector('[data-a=settings], form[data-f=quiz]'); await p.waitForTimeout(900) }
  const rows = p => p.evaluate(async () => { const d = await new Promise(r => { const o = indexedDB.open('next-set', 1); o.onsuccess = () => r(o.result) }); return new Promise(r => { const q = d.transaction('rows').objectStore('rows').getAll(); q.onsuccess = () => r(q.result) }) }), keyIn = async p => (await rows(p)).find(r => r.id === 'photo-key'), resync = async p => { await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(700) }
  const prof = { goal: 'bulk', level: 'some', sex: 'male', height: 71, weight: 185, age: 35, job: 'desk', gymDays: 2, homeDays: 0, minutes: 60, home: [], hurts: [], known: {}, access: [], avoid: [], cook: 'quick' }; for (const [id, data] of [['profile', prof], ['prefs', { toured: 1 }]]) for (const a of [A, B]) db[a].set(id, { id, kind: id, data, deleted: false, updated_at: '2026-12-01T00:00:00Z', synced_at: '2026-12-01T00:00:00Z' })
  // Phone 1 has both keys saved the old way.
  const p1 = await phone(); await p1.evaluate(([a, s]) => { localStorage.setItem('gemini-key', 'old-key'); localStorage.setItem('step-key', a + ' ' + s) }, [A, STEP]); await signIn(p1, 'a'); await resync(p1)
  ok('photo key moved up', db[A].get('photo-key')?.data.k === 'old-key'); ok('step key moved up', db[A].get('step-key')?.data.k === STEP); ok('old copies gone', await p1.evaluate(() => !localStorage['gemini-key'] && !localStorage['step-key']))
  await p1.click('[data-a=settings]'); ok('says where', /saved in your private account/.test(await p1.innerText('dialog'))); await p1.screenshot({ path: `${process.argv[2]}/k1.png` })
  const [dl] = await Promise.all([p1.waitForEvent('download'), p1.click('[data-a=export]')]), file = readFileSync(await dl.path(), 'utf8'); ok('download has no keys', !file.includes('old-key') && !file.includes(STEP) && file.includes('profile'))
  // Phone 2 is new.
  const p2 = await phone(); await signIn(p2, 'a'); ok('photo key follows', (await keyIn(p2))?.data.k === 'old-key'); await p2.click('[data-a="tab:food"]'); await p2.click('[data-a=photo]'); await p2.waitForSelector('#snapin', { state: 'attached' }); await p2.click('dialog .x'); await p2.waitForTimeout(300)
  await p2.click('[data-a="tab:today"]'); await p2.click('[data-a=settings]'); await p2.click('dialog [data-a=stepsetup]'); await p2.waitForSelector('dialog code', { state: 'attached' }); ok('same steps address', (await p2.locator('dialog code').allTextContents())[0].includes(STEP) && keys[A] === sha(STEP)); await p2.click('dialog .x'); await p2.waitForTimeout(300)
  // Taking it off one phone takes it off both, and off the server.
  await p2.click('[data-a=settings]'); await p2.click('[data-a=keyoff]'); await p2.waitForTimeout(2300); ok('key emptied on the server', db[A].get('photo-key').deleted && !db[A].get('photo-key').data.k); await resync(p1); ok('gone from phone 1', !(await keyIn(p1)).data.k)
  // A phone that doesn't know the steps key must not replace it by accident.
  db[A].delete('step-key'); const p3 = await phone(); await signIn(p3, 'a'); await p3.click('[data-a=settings]'); await p3.click('dialog [data-a=stepsetup]'); await p3.waitForSelector('[data-a=stepfresh]'); ok('left alone', keys[A] === sha(STEP)); await p3.screenshot({ path: `${process.argv[2]}/k2.png` }); await p3.click('[data-a=stepfresh]'); await p3.waitForSelector('dialog code', { state: 'attached' }); ok('new when asked', keys[A] !== sha(STEP)); await p3.waitForTimeout(1800); ok('new one saved', sha(db[A].get('step-key').data.k) === keys[A]); await p3.click('dialog .x'); await p3.waitForTimeout(300)
  // Someone else signing in on phone 1 never gets account A's keys.
  const p4 = await phone(); await p4.evaluate(a => { localStorage.owner = a; localStorage.setItem('gemini-key', 'a-secret') }, A); await signIn(p4, 'b'); await resync(p4); ok('no key for B', !(await keyIn(p4)) && !db[B].has('photo-key') && !db[B].has('step-key') && await p4.evaluate(() => !localStorage['gemini-key']))
  // Someone with an account taps Make account by mistake.
  const p5 = await phone(); await p5.click('button:has-text("Sign in instead")'); await p5.fill('[name=email]', 'a@example.invalid'); await p5.fill('[name=pass]', 'not-the-password'); await p5.click('dialog button[value=up]'); await p5.waitForFunction(() => /already have an account/.test(document.querySelector('#amsg')?.textContent || '')); ok('no email screen', !await p5.evaluate(() => localStorage.confirm) && ups === 1); await p5.screenshot({ path: `${process.argv[2]}/k3.png` })
  await p5.fill('[name=pass]', 'pretend-pass-1'); await p5.click('dialog button[value=up]'); await p5.waitForSelector('[data-a=settings]'); ok('signed in, no new account', ups === 1 && (await rows(p5)).some(r => r.id === 'profile'))
  console.log('errors:', errs.length ? errs : 'none'); await b.close()
})().catch(e => { console.log('FAILED', e.message.slice(0, 600), errs); process.exit(1) })

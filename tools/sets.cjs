// During a workout: removing a set, undoing it, and reps that follow the weight.
const { chromium, devices } = require('playwright'), O = process.argv[2], errs = [], ok = (n, x) => x || errs.push(n)
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ ...devices['iPhone 13'], timezoneId: 'America/New_York' }), p = await c.newPage(); p.setDefaultTimeout(8000); p.addInitScript(() => new MutationObserver(() => { if (document.querySelector('dialog[open] #recap')) document.querySelector('dialog').close() }).observe(document, { subtree: true, childList: true, attributes: true }));
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()))
  await p.goto(process.env.U); await p.waitForSelector('form')
  await p.evaluate(async () => { const db = await new Promise(r => { const o = indexedDB.open('next-set', 1); o.onsuccess = () => r(o.result) }), tx = db.transaction('rows', 'readwrite'), put = (kind, id, data) => tx.objectStore('rows').put({ id, kind, data, deleted: false, updated_at: new Date().toISOString(), dirty: 1 }), day = n => { const d = new Date(Date.now() - n * 864e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }
    put('profile', 'profile', { goal: 'bulk', level: 'some', sex: 'male', height: 71, weight: 185, age: 35, job: 'desk', gymDays: 2, homeDays: 0, minutes: 60, home: [], homeWeights: [], hurts: [], known: {}, access: [], avoid: [], cook: 'quick', stepGoal: 8000 }); put('prefs', 'prefs', { toured: 1 })
    put('workout', 'old', { d: day(5), plan: 'A', place: 'gym', start: 1, end: 2, done: true, items: [{ slot: null, lift: 'dumbbell-lateral-raise', sets: [11, 11, 11].map(r => ({ w: 15, r, left: 1, ok: 1 })) }] })
    put('workout', 'older', { d: day(9), plan: 'A', place: 'gym', start: 0, end: 1, done: true, items: [{ slot: null, lift: 'dumbbell-lateral-raise', sets: [10, 10].map(r => ({ w: 12.5, r, left: 1, ok: 1 })) }] })
    put('workout', 'now', { id: 'now', d: day(0), plan: 'A', place: 'gym', start: Date.now(), done: false, items: [{ slot: null, lift: 'cable-low-single-arm-lateral-raise', sets: [{}, {}, {}] }, { slot: null, lift: 'dumbbell-lateral-raise', sets: [{}, {}] }] }); await new Promise(r => tx.oncomplete = r) })
  await p.reload(); await p.click('[data-a="resume"]'); await p.waitForSelector('#r'); await p.waitForTimeout(2500)
  const text = () => p.innerText('main'); ok('says why', /On dumbbell lateral raise you did 3 × 11 at 15 lb/.test(await text())); await p.screenshot({ path: `${O}/c1.png` })
  const v = async () => [+await p.inputValue('#w'), +await p.inputValue('#r')], tap = async a => { await p.click(`[data-a="${a}"]`); await p.waitForTimeout(80) }, sets = async () => +(await p.innerText('#now')).match(/of (\d+)/)[1]
  const seen = [await v()]; for (let i = 0; i < 3; i++) { await tap('dw:1'); seen.push(await v()) } console.log('weight, reps:', JSON.stringify(seen))
  ok('starts in range', seen[0][1] >= 8 && seen[0][1] <= 12); ok('reps fall', seen.every((x, i) => !i || x[1] <= seen[i - 1][1]) && seen[3][1] < seen[0][1]); ok('heavy said', await p.locator('.warn').count()); await p.screenshot({ path: `${O}/r1.png` })
  for (let i = 0; i < 3; i++) await tap('dw:-1'); ok('back to the start', String(await v()) === String(seen[0]))
  await tap('dr:1'); const own = (await v())[1]; await tap('dw:1'); ok('own reps kept', (await v())[1] === own); await tap('dw:-1')
  await tap('log'); ok('3 sets', await sets() === 3); await tap('set:2'); await tap('dropset'); ok('2 sets', await sets() === 2); await p.screenshot({ path: `${O}/r2.png` })
  await p.click('#toast button'); await p.waitForTimeout(100); ok('undo', await sets() === 3); await tap('dropset'); await tap('dropset'); ok('1 set', await sets() >= 1); await tap('goto:0'); ok('last set stays', await sets() === 1 && !await p.locator('[data-a="dropset"]').count())
  // Dragging the 3D view hard must not put you under the floor or above the head.
  const box = await p.locator('.stage canvas').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2
  for (const [n, d] of [['r3', -1], ['r4', 1]]) { for (let k = 0; k < 3; k++) { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + d * 120, { steps: 5 }); await p.mouse.up() } await p.waitForTimeout(500); await p.screenshot({ path: `${O}/${n}.png` }) }
  // The choices: too easy, a new lift, your own reps, and keeping the new number of sets.
  await p.evaluate(() => scrollTo(0, 0)); await tap('goto:1'); await p.waitForTimeout(300); const start = await v()
  if (await p.locator('[data-a^="say:more"]').count()) { await p.screenshot({ path: `${O}/c2.png` }); await p.click('[data-a^="say:more"]'); await p.waitForTimeout(150); ok('more is used', (await v())[0] > start[0]); ok('asked once', !await p.locator('.choose').count()) } else ok('offer shown', false)
  await tap('left:3'); await tap('log'); await p.waitForTimeout(200); ok('easy set asks', /That looked easy/.test(await text())); await p.screenshot({ path: `${O}/c3.png` }); const was = (await v())[0]; await p.click('[data-a^="step:"]:not([data-a="step:0"])'); await p.waitForTimeout(150); ok('stepped up', (await v())[0] > was && !await p.locator('.choose').count())
  await tap('reps'); await p.waitForTimeout(300); await p.screenshot({ path: `${O}/c4.png` }); await p.click('[data-a="like:12:20"]'); await p.waitForTimeout(200); ok('own range', /12 to 20/.test(await text()))
  await p.evaluate(() => 0); await tap("finish"); if (await p.locator('[data-a="finishnow"]').count()) await tap('finishnow'); await p.waitForTimeout(300); await p.screenshot({ path: `${O}/c5.png` })
  if (await p.locator('[data-a^="keepsets:"]').count()) { await p.click('[data-a^="keepsets:"]'); await p.waitForTimeout(150); ok('sets answer goes away', !await p.locator('#keepsets').count()) } else ok('sets question', false)
  await p.click('dialog .x'); await tap('tab:stats'); ok('no made up averages', !/Out of balance|is typical/.test(await text())); await tap('tab:today'); await p.click('[data-keep=ideas] summary'); await p.waitForTimeout(200); await p.locator('[data-keep=ideas] .row').first().scrollIntoViewIfNeeded(); await p.screenshot({ path: `${O}/c6.png` })
  await p.locator('[data-keep=ideas] .row').nth(1).click(); await p.waitForTimeout(300); await p.screenshot({ path: `${O}/c7.png` }); await p.click('dialog .x')
  await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'whyplan'; b.id = 'tmp'; document.querySelector('main').append(b); b.click(); b.remove() }); await p.waitForTimeout(900); ok('reasons shown', /at least 4 hard sets/.test(await p.innerText('dialog'))); await p.screenshot({ path: `${O}/c8.png` })
  console.log('errors:', errs.length ? errs : 'none'); await b.close()
})().catch(e => { console.log('FAILED', e.message.slice(0, 500), errs); process.exit(1) })

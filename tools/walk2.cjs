// Ten weeks of made-up history, then: charts, new lift, balance, compare, barcode from a picture, offline.
const { chromium, devices } = require('playwright'), O = process.argv[2], errs = []
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, colorScheme: 'dark', timezoneId: 'America/New_York' })
  const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()))
  await p.goto(process.env.U || 'http://127.0.0.1:4190/'); await p.waitForSelector('form')
  await p.evaluate(async () => {
    const db = await new Promise(r => { const o = indexedDB.open('next-set', 1); o.onsuccess = () => r(o.result) }), day = n => { const d = new Date(); d.setDate(d.getDate() - n); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }, tx = db.transaction('rows', 'readwrite'), put = (kind, id, data) => tx.objectStore('rows').put({ id, kind, data, deleted: false, updated_at: new Date().toISOString(), dirty: 1 })
    put('profile', 'profile', { goal: 'bulk', level: 'some', sex: 'male', height: 71, weight: 185, age: 35, job: 'desk', gymDays: 2, homeDays: 2, minutes: 60, home: ['kb'], homeWeights: [25, 35, 50], hurts: [], known: { 'dumbbell-curl': { w: 30, r: 10 } }, access: ['kitchen', 'store'], avoid: [], cook: 'quick', stepGoal: 8000 })
    for (let w = 10; w >= 1; w--) for (const [o, plan, L] of [[0, 'A', [['barbell-bench-press', 115 + (10 - w) * 2.5], ['hack-squat', 180 + (10 - w) * 10], ['lat-pulldown', 100 + (10 - w) * 5]]], [3, 'B', [['dumbbell-curl', 40]]]]) { const id = 'w' + w + plan, d = day(w * 7 - 5 - o); put('workout', id, { d, plan, place: 'gym', start: Date.now() - w * 6048e5, end: Date.now() - w * 6048e5 + 27e5, done: true, items: L.map(([lift, x]) => ({ slot: null, lift, sets: [1, 2, 3].map(() => ({ w: x, r: 8, left: 2, ok: 1 })) })) }) }
    for (let i = 60; i >= 0; i -= 3) put('weight', 'weight-' + day(i), { d: day(i), w: +(182 + (60 - i) * .05 + (i % 2)).toFixed(1) })
    for (let i = 40; i >= 1; i--) { put('steps', 'steps-' + day(i), { d: day(i), n: 5000 + i * 97 }); put('food', 'f' + i, { d: day(i), meal: 2, name: 'Day total', kcal: 2900 + i * 5, p: 150, c: 350, f: 90, t: i }) }
    put('supp', 's1', { name: 'BPC-157', type: 'peptide', dose: 'As prescribed', start: day(28), end: null }); await new Promise(r => tx.oncomplete = r)
  })
  await p.reload(); await p.waitForSelector('.where'); const shot = async n => { await p.waitForTimeout(300); await p.screenshot({ path: `${O}/${n}.png` }) }
  await shot('h1'); await p.click('[data-a="tab:stats"]'); await p.waitForTimeout(3500); await shot('h2'); await p.locator('svg[data-chart=lift]').scrollIntoViewIfNeeded(); await p.selectOption('#liftsel', 'barbell-bench-press'); await p.locator('svg[data-chart=lift]').hover({ position: { x: 100, y: 60 } }); await shot('h3')
  await p.evaluate(() => document.querySelector('main').scrollBy(0, 480)); await shot('h4'); await p.click('[data-a="supp:s1"]'); await shot('h5'); await p.click('dialog .x')
  await p.click('[data-a="tab:train"]'); await p.click('[data-a="preview:A"]'); await p.click('dialog .go'); await p.waitForTimeout(2500); await p.click('.two [data-a^="show:"]'); await p.waitForTimeout(3000); await p.click('#bad button'); await p.waitForTimeout(1500); await shot('h6')
  // offline: the app itself and a lift already seen must still open
  await p.waitForFunction(() => navigator.serviceWorker.controller); await c.setOffline(true); await p.reload(); await p.waitForSelector('[data-a="resume"]'); await p.click('[data-a="resume"]'); await p.waitForTimeout(3000); await shot('h7')
  console.log('offline 3D loaded:', await p.evaluate(() => !document.querySelector('.stage p'))); await c.setOffline(false)
  console.log('errors:', errs.length ? [...new Set(errs)] : 'none'); await b.close()
})().catch(e => { console.log('FAILED', e.message.slice(0, 600), errs); process.exit(1) })

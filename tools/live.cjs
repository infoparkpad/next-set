const { chromium, devices } = require('playwright'), U = process.argv[3] || 'https://next-set-app-ss8q.netlify.app/', O = process.argv[2], errs = []
;(async () => {
  const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } : undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
  const phone = async () => { const c = await b.newContext({ ...devices['iPhone 13'], timezoneId: 'America/New_York' }), p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); await p.goto(U); await p.waitForSelector('form'); return p }
  const signin = async p => { await p.fill('[name=email]', 'walkthrough@example.invalid'); await p.fill('[name=pass]', 'Throwaway-test-2718'); await p.click('button[value=in]') }
  const a = await phone(), next = () => a.click('form button.go')
  await next(); for (const [k, v] of [['ft', 5], ['in', 11], ['weight', 185], ['age', 35]]) await a.fill(`[name=${k}]`, String(v)); for (let i = 0; i < 5; i++) await next()
  await a.click('dialog .go'); await a.click('[data-a="settings"]'); await a.click('[data-a="account"]'); await signin(a); await a.waitForSelector('dialog:not([open])', { state: 'attached' }); console.log('phone 1 signed in')
  await a.click('[data-a="tab:food"]'); await a.click('[data-a="scan"]'); await a.fill('[name=code]', '016000275287'); await a.click('dialog form button'); await a.waitForSelector('#xsum'); console.log('real lookup:', await a.textContent('dialog h2'), '|', await a.textContent('#xsum')); await a.click('[data-a="addfood"]')
  await a.click('[data-a="tab:today"]'); await a.click('[data-a="settings"]'); await a.click('[data-a="stepsetup"]'); await a.waitForSelector('dialog code', { state: 'attached' }); const [url] = await a.locator('dialog code').allTextContents()
  const r = await a.request.get(url + encodeURIComponent('6,543 count')); console.log('shortcut:', r.status(), await r.text()); await a.click('dialog .x'); await a.waitForTimeout(3000)
  const p = await phone(); await p.click('[data-a="qback"]'); await signin(p); await p.waitForSelector('.todo'); await p.waitForTimeout(2500); const t = await p.textContent('main'); console.log('phone 2 has steps:', t.includes('6,543')); await p.click('[data-a="tab:food"]'); console.log('phone 2 has food:', /Cheerios/i.test(await p.textContent('main')))
  await p.click('[data-a="tab:train"]'); await p.click('[data-a="preview:A"]'); await p.click('dialog .go'); await p.waitForSelector('.stage p', { state: 'detached', timeout: 20000 }); await p.waitForTimeout(800); await p.screenshot({ path: O + '/live.png' }); console.log('3D loaded')
  console.log('errors:', errs.length ? [...new Set(errs)] : 'none'); await b.close()
})().catch(e => { console.log('FAILED', e.message.slice(0, 600), errs); process.exit(1) })

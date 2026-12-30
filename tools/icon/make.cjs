// Draws docs/icons from scene.js. Run from the repo root: node tools/icon/make.cjs
const { chromium } = require('playwright'), { buildSync } = require('esbuild'), { writeFileSync } = require('fs')
const LOOK = { R: 142, x: 186, k: .94, bg: '#c2f500', plate: '#17181b', env: .6, sun: 2.2, steel: .26 }
;(async () => {
  const js = buildSync({ entryPoints: ['tools/icon/scene.js'], bundle: true, format: 'iife', write: false }).outputFiles[0].text
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1024, height: 1024 } })
  await p.setContent('<body>'); await p.evaluate(v => { window.V = v }, LOOK); await p.addScriptTag({ content: js }); await p.waitForFunction('window.done')
  for (const n of [180, 192, 512]) writeFileSync(`docs/icons/${n}.png`, Buffer.from(await p.evaluate(async n => {
    const i = await createImageBitmap(document.querySelector('canvas'), { resizeWidth: n, resizeHeight: n, resizeQuality: 'high' }), c = Object.assign(document.createElement('canvas'), { width: n, height: n }); c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL().split(',')[1]
  }, n), 'base64'))
  await b.close()
})()

// Draws docs/icons from src/icon.svg.
const { chromium } = require('playwright'), { readFileSync } = require('fs')
;(async () => { const b = await chromium.launch(), svg = readFileSync('src/icon.svg', 'utf8')
  for (const n of [180, 192, 512]) { const p = await b.newPage({ viewport: { width: n, height: n } }); await p.setContent(`<style>*{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${svg}`); await p.screenshot({ path: `docs/icons/${n}.png` }) }
  await b.close() })()

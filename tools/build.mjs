import { build } from 'esbuild'; import { cpSync, readFileSync, writeFileSync, copyFileSync, mkdirSync, readdirSync } from 'node:fs'; import { createHash } from 'node:crypto'
const list = readdirSync('docs/food').find(f => f.endsWith('.txt'))
await build({ define: { __FOODS__: JSON.stringify('food/' + list) }, entryPoints: ['src/app.js'], bundle: true, format: 'esm', splitting: true, outdir: 'docs/js', minify: true, target: 'safari16', legalComments: 'none', chunkNames: '[name]-[hash]' , metafile: true }).then(r => { globalThis.out = Object.keys(r.metafile.outputs) })
mkdirSync('docs/ocr', { recursive: true }); for (const [a, b] of [['tesseract.js/dist/worker.min.js', 'worker.min.js'], ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core.wasm.js'], ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz']]) copyFileSync('node_modules/' + a, 'docs/ocr/' + b)
copyFileSync('src/style.css', 'docs/style.css'); copyFileSync('node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', 'docs/zxing_reader.wasm')
const shell = ['./', 'style.css', 'manifest.webmanifest', 'fonts/barlow-condensed-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2', 'zxing_reader.wasm', ...out.map(f => f.replace('docs/', ''))]
const h = createHash('sha256'); for (const f of shell) h.update(readFileSync('docs/' + (f === './' ? 'index.html' : f)))
writeFileSync('docs/sw.js', readFileSync('src/sw.js', 'utf8').replace('__V__', h.digest('hex').slice(0, 10)).replace('__SHELL__', JSON.stringify(shell)))
console.log('built', out.length, 'scripts')

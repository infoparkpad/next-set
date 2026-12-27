import { build } from 'esbuild'; import { cpSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'; import { createHash } from 'node:crypto'
await build({ entryPoints: ['src/app.js'], bundle: true, format: 'esm', splitting: true, outdir: 'site/js', minify: true, target: 'safari16', legalComments: 'none', chunkNames: '[name]-[hash]' , metafile: true }).then(r => { globalThis.out = Object.keys(r.metafile.outputs) })
copyFileSync('src/style.css', 'site/style.css'); copyFileSync('node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', 'site/zxing_reader.wasm')
const shell = ['/', '/style.css', '/manifest.webmanifest', '/fonts/barlow-condensed-latin-600-normal.woff2', '/fonts/barlow-condensed-latin-700-normal.woff2', '/zxing_reader.wasm', ...out.map(f => f.replace('site', ''))]
const h = createHash('sha256'); for (const f of shell) h.update(readFileSync('site' + (f === '/' ? '/index.html' : f)))
writeFileSync('site/sw.js', readFileSync('src/sw.js', 'utf8').replace('__V__', h.digest('hex').slice(0, 10)).replace('__SHELL__', JSON.stringify(shell)))
console.log('built', out.length, 'scripts')

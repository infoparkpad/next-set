import { readBarcodes, prepareZXingModule } from 'zxing-wasm/reader'
prepareZXingModule({ overrides: { locateFile: f => f.endsWith('.wasm') ? new URL('zxing_reader.wasm', document.baseURI).href : f } })
const read = async img => (await readBarcodes(img, { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 })).find(r => r.isValid)?.text
/** Shows the camera in `video` and calls `found` once. Returns a function that stops it. */
export async function scan(video, found) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }); let on = true
  const stop = () => { on = false; stream.getTracks().forEach(t => t.stop()) }
  video.srcObject = stream; await video.play()
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  (async () => { while (on) { if (video.videoWidth) { c.width = video.videoWidth; c.height = video.videoHeight; x.drawImage(video, 0, 0); const t = await read(x.getImageData(0, 0, c.width, c.height)).catch(() => null); if (t && on) { stop(); found(t); return } } await new Promise(r => setTimeout(r, 120)) } })()
  return stop
}
export async function lookup(code) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,serving_size,serving_quantity,nutriments`)
  if (r.status === 404) return null
  if (!r.ok) throw new Error('lookup ' + r.status)
  return product((await r.json()).product)
}
export function product(p) {
  const n = p?.nutriments; if (!n) return null
  const s = n['energy-kcal_serving'] != null, v = k => Math.round(+(n[k + (s ? '_serving' : '_100g')] ?? 0)), kcal = v('energy-kcal'); if (!kcal && !v('proteins') && n['energy-kcal_100g'] == null) return null
  const brand = (p.brands || '').split(',')[0].trim(), name = p.product_name || brand || 'Scanned food'
  return { name: (brand && !name.toLowerCase().includes(brand.toLowerCase()) ? brand + ' ' : '') + name, per: s ? p.serving_size || '1 serving' : '100 g', kcal, p: v('proteins'), c: v('carbohydrates'), f: v('fat') }
}

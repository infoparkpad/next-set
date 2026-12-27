// Draws a UPC barcode, tilts and blurs it, and checks the reader gets the number back.
import { execFileSync } from 'node:child_process'; import { readFileSync } from 'node:fs'; import { readBarcodes, prepareZXingModule } from 'zxing-wasm/reader'
prepareZXingModule({ overrides: { wasmBinary: readFileSync('docs/zxing_reader.wasm').buffer } })
const f = process.argv[2] + '/bar.png'
execFileSync('python3', ['-I', '-c', `
from PIL import Image, ImageDraw, ImageFilter
L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011']
c='016000275287'; b='101'+''.join(L[int(x)] for x in c[:6])+'01010'+''.join(''.join('10'[int(y)] for y in L[int(x)]) for x in c[6:])+'101'
im=Image.new('RGB',(1280,720),'#c8c2b8'); q=Image.new('RGB',(len(b)*5+100,300),'white'); d=ImageDraw.Draw(q)
for i,x in enumerate(b):
    if x=='1': d.rectangle((50+i*5,20,54+i*5,280),fill='black')
q=q.rotate(8,expand=True,fillcolor='#c8c2b8'); im.paste(q,(300,150)); im.filter(ImageFilter.GaussianBlur(1.6)).save('${f}')`])
const r = await readBarcodes(new Blob([readFileSync(f)]), { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 })
console.log('barcode read:', r[0]?.text, 'expected 016000275287')

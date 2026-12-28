import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { index, search } from '../src/search.js'; import { COMMON } from '../src/foods.js'
const ix = index(readFileSync('docs/food/' + readdirSync('docs/food')[0], 'utf8')), top = (q, n = 6) => search(q, ix, COMMON, n).list.map(f => f.name)
test('everyday foods come first', () => { for (const [q, w] of [['clementine', 'Clementine'], ['clementines', 'Clementine'], ['Grapes', 'Grapes'], ['grape', 'Grapes'], ['banana', 'Banana'], ['eggs', 'Egg, large'], ['chicken breast', 'Chicken breast, cooked'], ['clem', 'Clementine']]) assert.equal(top(q)[0], w, q); assert.ok(/rice, cooked/.test(top('rice')[0]), top('rice').join()) })
test('brands', () => { for (const [q, re] of [['chobani', /chobani/i], ['oikos triple zero', /oikos.*triple zero/i], ['fairlife core power', /core power/i], ['big mac', /big mac/i], ['daves killer bread', /dave.s killer/i]]) assert.ok(re.test(top(q)[0]), q + ': ' + top(q)[0]) })
test('a brand and a product that do not go together shows both', () => { const r = search('Chobani triple Greek yogurt', ix, COMMON, 8); assert.ok(r.close); const n = r.list.map(f => f.name).join('|'); assert.match(n, /Oikos Triple Zero/i); assert.match(n, /Chobani.*Greek/i) })
test('typos', () => { assert.match(top('chobanni')[0], /chobani/i); assert.ok(top('avacado').some(n => /avocado/i.test(n)), top('avacado').join()); assert.match(top('bananna')[0], /banana/i) })
test('nonsense finds nothing, and it works before the list has loaded', () => { assert.deepEqual(top('zzzxq'), []); assert.equal(search('grapes', null, COMMON).list[0].name, 'Grapes'); assert.deepEqual(search('  ', ix).list, []) })
test('every row is usable', () => { assert.ok(ix.rows.length > 50000); for (const l of ix.rows) { const x = l.split('\t'); assert.equal(x.length, 7, l); assert.ok(x[0] && x[1] && x.slice(2, 6).every(v => /^\d+$/.test(v)), l) } })
test('Costco foods move up, but not past the plain basics', () => {
  const at = (q, on) => search(q, ix, COMMON, 5, on).list
  for (const q of ['greek yogurt', 'eggs', 'muffin', 'granola', 'almonds', 'salmon']) assert.ok(at(q, true).some(f => f.costco), q + ': ' + at(q, true).map(f => f.name).join())
  assert.equal(at('clementine', true)[0].name, 'Clementine'); assert.equal(at('eggs', true)[0].name, 'Egg, large'); assert.match(at('chobani', true)[0].name, /chobani/i)
  assert.ok(at('costco pizza', true).every(f => f.costco)); assert.match(at('big mac', true)[0].name, /big mac/i)
})

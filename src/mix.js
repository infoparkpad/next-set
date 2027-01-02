// Adds up a homemade or deli meal from its parts: "bacon egg and cheese everything bagel" is a bagel, eggs, cheese and bacon.
// words|name|one|many|usual amount|step|kcal|p|c|f for one. From USDA Standard Reference 28 and FNDDS, by weight. Meat and fish are cooked.
const PARTS = `egg,eggs,fried egg,scrambled egg,over easy egg|Egg|egg|eggs|2|1|90|6.3|.4|6.8
boiled egg,hard boiled egg,poached egg|Egg, boiled|egg|eggs|2|1|78|6.3|.6|5.3
egg white|Egg white|egg white|egg whites|3|1|17|3.6|.2|0
omelet,omelette|Egg|egg|eggs|3|1|90|6.3|.4|6.8
bacon|Bacon|slice of bacon|slices of bacon|2|1|54|3.9|.2|4
sausage,sausage patty|Sausage|sausage patty|sausage patties|1|1|88|5|.4|7.4
ham|Ham|slice of ham|slices of ham|3|1|46|4.6|1.1|2.4
turkey,turkey breast,deli turkey|Turkey, sliced|oz of turkey|oz of turkey|3|1|30|5.3|1|.3
cheese,american cheese,american|Cheese|slice of cheese|slices of cheese|1|1|78|3.8|.8|6.7
cheddar,cheddar cheese|Cheddar|oz of cheddar|oz of cheddar|1|.5|115|6.5|.9|9.4
swiss,swiss cheese|Swiss cheese|slice of Swiss|slices of Swiss|1|1|110|7.5|.4|8.7
provolone,provolone cheese|Provolone|slice of provolone|slices of provolone|1|1|98|7.2|.6|7.5
mozzarella,mozzarella cheese|Mozzarella|oz of mozzarella|oz of mozzarella|1|.5|85|6.3|.6|6.3
feta,feta cheese|Feta|oz of feta|oz of feta|1|.5|75|4|1.2|6
cream cheese|Cream cheese|tbsp of cream cheese|tbsp of cream cheese|2|1|51|.9|.8|5
bagel,everything bagel,sesame bagel,onion bagel,poppy bagel,plain bagel|Bagel|bagel|bagels|1|.5|277|11.1|55|1.4|bread
english muffin|English muffin|English muffin|English muffins|1|.5|129|5.1|25.2|1|bread
biscuit|Biscuit|biscuit|biscuits|1|.5|260|4.8|41.5|8.5|bread
croissant|Croissant|croissant|croissants|1|.5|231|4.7|26.1|12|bread
roll,kaiser roll,hard roll,long roll|Roll|roll|rolls|1|.5|167|5.6|30|2.5|bread
bun,brioche bun|Bun|bun|buns|1|.5|123|4.3|22.1|1.7|bread
bread,white bread,toast,white toast,sourdough|Bread|slice of bread|slices of bread|1|1|77|2.6|14.3|1|bread
wheat bread,whole wheat bread,wheat toast,whole wheat toast|Bread, whole wheat|slice of wheat bread|slices of wheat bread|1|1|81|4|13.7|1.1|bread
tortilla,wrap,flour tortilla|Tortilla|tortilla|tortillas|1|1|145|4|24|4|bread
pita|Pita|pita|pitas|1|.5|165|5.5|33.4|.7|bread
naan|Naan|piece of naan|pieces of naan|1|.5|262|8.7|45.4|5.1|bread
chicken,chicken breast|Chicken breast|oz of chicken|oz of chicken|4|1|47|8.8|0|1
chicken thigh|Chicken thigh|oz of chicken thigh|oz of chicken thigh|4|1|51|7|0|2.3
ground beef,beef|Ground beef|oz of ground beef|oz of ground beef|4|1|77|7.3|0|5
burger,hamburger,burger patty|Burger patty|burger patty|burger patties|1|1|230|21.9|0|15.1
steak,sirloin|Steak|oz of steak|oz of steak|5|1|62|8.2|0|3
ground turkey|Ground turkey|oz of ground turkey|oz of ground turkey|4|1|58|7.8|0|2.9
salmon|Salmon|oz of salmon|oz of salmon|5|1|58|6.3|0|3.5
lox,smoked salmon|Smoked salmon|oz of smoked salmon|oz of smoked salmon|2|1|33|5.2|0|1.2
shrimp|Shrimp|oz of shrimp|oz of shrimp|4|1|28|6.8|0|0
tuna|Tuna, canned|can of tuna|cans of tuna|1|.5|120|26|0|1
rice,white rice|White rice|cup of rice|cups of rice|1|.5|205|4.3|44.5|.4
brown rice|Brown rice|cup of brown rice|cups of brown rice|1|.5|218|4.5|45.8|1.6
pasta,spaghetti,penne|Pasta|cup of pasta|cups of pasta|1.5|.5|196|7.2|38.3|1.2
bean,black bean|Black beans|cup of beans|cups of beans|.5|.25|227|15.2|40.8|.9
potato,baked potato|Potato|potato|potatoes|1|.5|161|4.3|36.6|.2
sweet potato|Sweet potato|sweet potato|sweet potatoes|1|.5|112|2|26|0
oat,oatmeal|Oats|cup of dry oats|cups of dry oats|.5|.25|300|10|54|6
avocado,guacamole|Avocado|avocado|avocados|.5|.5|240|3|12.8|22
tomato|Tomato|slice of tomato|slices of tomato|2|1|4|.2|.8|0
lettuce|Lettuce|leaf of lettuce|leaves of lettuce|2|1|2|.1|.3|0
onion|Onion|slice of onion|slices of onion|2|1|6|.2|1.3|0
spinach|Spinach|cup of spinach|cups of spinach|1|1|7|.9|1.1|.1
pepper|Peppers|cup of peppers|cups of peppers|.5|.5|30|1.3|6.9|.3
mushroom|Mushrooms|cup of mushrooms|cups of mushrooms|.5|.5|15|2.2|2.3|.2
broccoli|Broccoli|cup of broccoli|cups of broccoli|1|.5|55|3.7|11.2|.6
pickle|Pickles|slice of pickle|slices of pickle|3|1|1|0|.2|0
mayo,mayonnaise|Mayo|tbsp of mayo|tbsp of mayo|1|.5|94|.1|.1|10.3
butter|Butter|tbsp of butter|tbsp of butter|.5|.5|102|.1|0|11.5
olive oil,oil|Oil|tbsp of oil|tbsp of oil|1|.5|119|0|0|13.5
peanut butter,pb|Peanut butter|tbsp of peanut butter|tbsp of peanut butter|2|1|96|3.6|3.6|8.2
almond butter|Almond butter|tbsp of almond butter|tbsp of almond butter|2|1|98|3.4|3|8.9
jelly,jam|Jelly|tbsp of jelly|tbsp of jelly|1|1|56|.1|13.8|0
honey|Honey|tbsp of honey|tbsp of honey|1|.5|64|.1|17.3|0
syrup,maple syrup|Syrup|tbsp of syrup|tbsp of syrup|2|1|52|0|13.4|0
ketchup|Ketchup|tbsp of ketchup|tbsp of ketchup|1|1|17|.2|4.7|0
mustard|Mustard|tsp of mustard|tsp of mustard|1|1|3|.2|.3|.2
ranch|Ranch|tbsp of ranch|tbsp of ranch|2|1|65|.2|.9|6.7
sour cream|Sour cream|tbsp of sour cream|tbsp of sour cream|2|1|24|.3|.6|2.3
salsa|Salsa|tbsp of salsa|tbsp of salsa|2|1|5|.2|1.1|0
hummus|Hummus|tbsp of hummus|tbsp of hummus|2|1|25|1.2|2.1|1.4
whey,protein powder,protein,protein shake|Whey protein|scoop of whey|scoops of whey|1|.5|120|24|3|2
milk|Milk, 2%|cup of milk|cups of milk|1|.5|122|8.1|11.7|4.8
whole milk|Milk, whole|cup of whole milk|cups of whole milk|1|.5|149|7.7|11.7|7.9
greek yogurt,yogurt|Greek yogurt, nonfat|cup of Greek yogurt|cups of Greek yogurt|.75|.25|133|23|8|0
cottage cheese|Cottage cheese|cup of cottage cheese|cups of cottage cheese|.5|.5|180|24|10|5
banana|Banana|banana|bananas|1|.5|105|1.3|27|.4
strawberry|Strawberries|cup of strawberries|cups of strawberries|1|.5|49|1|11.7|.5
blueberry|Blueberries|cup of blueberries|cups of blueberries|.5|.5|84|1.1|21.4|.5
berry|Berries|cup of berries|cups of berries|.5|.5|80|1|20|0`.split('\n').map(l => { const [words, name, one, many, n, step, kcal, p, c, f, bread] = l.split('|'); return { words: words.split(','), name, one, many, n: +n, step: +step, kcal: +kcal, p: +p, c: +c, f: +f, bread: !!bread } })
const BUTTER = { name: 'Butter or oil', one: 'tsp of butter or oil', many: 'tsp of butter or oil', n: 0, step: 1, kcal: 40, p: 0, c: 0, f: 4.5 }
const one = w => w.replace(/^(tomato|potato)es$/, '$1').replace(/^(.*)(berr)ies$/, '$1$2y').replace(/^(?!hummus|swiss|lettuce)(.*[^s])s$/, '$1'), DICT = new Map(PARTS.flatMap(p => p.words.map(w => [w.split(' ').map(one).join(' '), p])))
const SKIP = new Set('a an the of and with on in n plus or some my homemade fresh sliced grilled toasted roasted baked plain everything melted bowl deli side extra'.split(' ')), NUM = { one: 1, two: 2, double: 2, three: 3, triple: 3, four: 4, half: .5 }, UNIT = /^(oz|ounce|cup|tbsp|slice|piece|scoop|tsp|patty|patties)s?$/
const same = (u, p) => { u = one(u).replace('ounce', 'oz').replace('piece', 'slice').replace(/patties|patty/, 'patty'); return p.one.startsWith(u + ' ') || u === 'patty' && /patty/.test(p.one) || u === 'slice' && !/^(oz|cup|tbsp|tsp|scoop|can) /.test(p.one) && p.one.includes('slice') }
/** The parts of a meal, or null when any word is not understood: a wrong guess is worse than none. */
export function split(q) {
  const ws = q.toLowerCase().replace(/[’']/g, '').replace(/(\d)([a-z])/g, '$1 $2').split(/[^a-z0-9.]+/).filter(Boolean).map(w => /^[\d.]+$/.test(w) ? w : one(w)), out = []; let n = null, unit = null, sandwich = false, named = 0
  for (let i = 0; i < ws.length;) {
    const w = ws[i]; let hit = null, k = Math.min(4, ws.length - i); for (; k && !hit; k--) hit = DICT.get(ws.slice(i, i + k).join(' ')) || null; if (hit) {
      if (unit && !same(unit, hit)) return null; if (out.some(x => x.name === hit.name) && hit.name !== 'Egg') return null
      const had = out.find(x => x.name === hit.name); if (had) had.n = Math.max(had.n, hit.n); else { out.push({ ...hit, n: n ?? hit.n, said: n != null }); named++ } n = unit = null; i += k + 1; continue }
    if (/^\d*\.?\d+$/.test(w)) n = +w; else if (NUM[w]) n = NUM[w]; else if (n != null && UNIT.test(w)) unit = w; else if (w === 'sandwich') sandwich = true; else if (!SKIP.has(w)) return null; i++
  }
  if (named < 2 || n != null || out.some(x => !(x.n > 0 && x.n <= 30))) return null
  const bread = out.find(x => x.bread), add = (name, n) => out.push({ ...PARTS.find(p => p.name === name), n })
  if (sandwich) { if (!bread) add('Bread', 2); else if (/^Bread/.test(bread.name) && !bread.said) bread.n = 2 } else if (!bread && out.some(x => x.name === 'Burger patty')) add('Bun', 1)
  if (!out.some(x => /^(Butter|Oil)$/.test(x.name))) out.push({ ...BUTTER }); return out.map(({ words, bread, said, ...x }) => x)
}
const amount = n => ({ .25: '1/4', .5: '1/2', .75: '3/4' })[n] || String(n)
/** One food out of the parts, ready to log. */
export function total(name, parts) {
  const on = parts.filter(x => x.n > 0), sum = k => Math.round(on.reduce((t, x) => t + x[k] * x.n, 0))
  return { name, per: on.map(x => `${amount(x.n)} ${x.n > 1 ? x.many : x.one}`).join(', '), kcal: sum('kcal'), p: sum('p'), c: sum('c'), f: sum('f'), parts }
}
export function mix(q) { const parts = split(q); return parts && total(q.trim().replace(/\s+/g, ' ').replace(/^./, c => c.toUpperCase()).slice(0, 80), parts) }

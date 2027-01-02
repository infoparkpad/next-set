"""Cuts USDA FoodData Central (public domain, CC0) down to what tools/foods.py needs.
python3 -I tools/usda.py <unzipped branded_food csv folder> <unzipped survey_food csv folder> <labels out> <meals out>
labels: barcode, label date, calories, protein, carbs, fat per 100 g, serving grams, serving words. The newest label for each barcode.
meals: name, portion, calories, protein, carbs, fat. Cooked and restaurant style food."""
import csv, re, sys
csv.field_size_limit(10**9); D, V, out, meals = sys.argv[1:5]; read = lambda p: csv.DictReader(open(p, encoding='utf-8', newline=''))
SKIP = re.compile(r'^water$|herbs|spice|seasoning|extract|baking (?:additives|soda)|baby|pet |vitamin|supplement|gum|decorations|lard|flavou?ring|non.?food|alcohol', re.I)
B = {}
for d in read(D + '/branded_food.csv'):
    c = d['gtin_upc'].lstrip('0'); k = (d['modified_date'], int(d['fdc_id']))
    if d['market_country'] == 'United States' and len(c) > 5 and (c not in B or k > B[c][0]): B[c] = (k, d['serving_size'], d['serving_size_unit'], d['household_serving_fulltext'], 'x' if d['discontinued_date'] or SKIP.search(d['branded_food_category']) else '')
ids = {str(v[0][1]): c for c, v in B.items()}; W = {'1008': 0, '1003': 1, '1005': 2, '1004': 3}; N = {}
with open(D + '/food_nutrient.csv', encoding='utf-8') as f:
    for l in f:
        x = l.split('","', 4)
        if x[2] in W and x[1] in ids and x[3]: N.setdefault(ids[x[1]], [None] * 4)[W[x[2]]] = float(x[3])
with open(out, 'w', encoding='utf-8') as o:
    for c, n in N.items():
        k, g, u, per, skip = B[c]
        if None not in n: o.write('\t'.join((c, k[0], *(f'{x:g}' for x in n), g if u.lower() in ('g', 'grm', 'gm', 'ml', 'mlt') else '', re.sub(r'\s+', ' ', per), skip)) + '\n')
# ---- cooked and restaurant style meals
P, M = {}, {}
for d in read(V + '/food_portion.csv'): P.setdefault(d['fdc_id'], []).append((d['portion_description'], float(d['gram_weight'] or 0)))
for d in read(V + '/food_nutrient.csv'):
    i = {'208': 0, '203': 1, '205': 2, '204': 3, **W}.get(d['nutrient_id'])
    if i is not None and d['amount']: M.setdefault(d['fdc_id'], [None] * 4)[i] = float(d['amount'])
with open(meals, 'w', encoding='utf-8') as o:
    for d in read(V + '/food.csv'):
        n, v = d['description'], M.get(d['fdc_id'])
        if not v or None in v or re.search(r'NS as|not further|human|infant|baby|toddler|formula|industrial|nutritional powder|ready-to-feed', n, re.I): continue
        n = re.sub(r', NFS\b', '', n); a = P.get(d['fdc_id'], []); usual = next((g for t, g in a if t == 'Quantity not specified'), 0)
        a = [(re.sub(r',? NFS| yields$', '', re.sub(r'\s*\([^)]*(?:"|equivalent|diam)[^)]*\)', '', t)), g) for t, g in a if t != 'Quantity not specified' and 10 <= g <= 900 and not re.search(r'fl oz|inch|cubic|surface|mini|bite|guideline', t)]
        if not a: continue
        t, g = min(a, key=lambda x: (abs(x[1] - usual) > .03 * usual, not re.match(r'1 (?:cup|regular|medium|piece|slice|sandwich|fruit|item)', x[0]), abs(x[1] - usual)))
        o.write('\t'.join((n, t, *(f'{x * g / 100:.1f}' for x in v))) + '\n')

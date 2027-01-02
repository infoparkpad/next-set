"""Builds the food list for search. python3 -I tools/foods.py <us.tsv from the Open Food Facts export> <folder with USDA SR28 ABBREV.txt and FOOD_DES.txt> <out> <labels and meals from tools/usda.py>
A product is checked against the label its maker gave USDA, matched by barcode. Wrong numbers are fixed, and products nobody has scanned get in only when both agree.
Each line: name, portion, calories, protein, carbs, fat, popularity (USDA basics have none), with a c after it for anything sold at Costco."""
import csv, re, sys, math, collections
csv.field_size_limit(10**9)
off, usda, out, labels, meals = sys.argv[1:6]
num = lambda s: float(s) if s not in ('', None) else None
r0 = lambda x: str(int(x + .5))
sane = lambda k, p, c, f, alc=False: 0 <= k <= 2500 and min(p, c, f) >= 0 and (abs(4*p + 4*c + 9*f - k) <= max(25, .25*k) or alc)
rows = []
# ---- USDA basics (public domain)
SKIP = {'0300', '3500', '3600'}
wt = {}
for l in open(usda + '/ABBREV.txt', encoding='latin-1'):
    x = [y.strip('~\r\n') for y in l.split('^')]; wt[x[0]] = x
def portion(x):
    a = [(num(x[-5]), x[-4]), (num(x[-3]), x[-2])]; a = [(g, re.sub(r'\s*\([^)]*$', '', re.sub(r'\s*\((?:[^)]*(?:dia|long|"|refuse|yield)[^)]*)\)', '', d)).strip(' ,')) for g, d in a if g and d]
    if not a: return 100, '100 g'
    pick = next((q for q in a if re.search(r'\bmedium\b', q[1])), None) or next((q for q in a if re.search(r'fruit|slice|piece|egg|can|bottle|bar|item|sandwich|link|patty|each|serving|container', q[1])), None) or a[0]
    return pick[0], re.sub(r', yields.*', '', pick[1].replace(' ,', ','))
for l in open(usda + '/FOOD_DES.txt', encoding='latin-1'):
    x = [y.strip('~\r\n') for y in l.split('^')]; a = wt.get(x[0])
    if x[1] in SKIP or not a: continue
    n = x[2]
    if re.search(r'alaska|new zealand|australian|imported|separable lean and fat|infant|babyfood|variety meats|mechanically|industrial|for food service|USDA commodity|dehydrated flakes', n, re.I): continue
    if x[1] in ('1300', '1000', '1700', '0500', '1600', '2000') and re.search(r'\braw\b', n): continue
    n = re.sub(r'\s*\((?:includes|formerly|may have|european|slip)[^)]*\)', '', n, flags=re.I); n = re.sub(r',? (?:trimmed to [^,]+|all grades|choice|select|includes USDA[^,]*|year round average|commercial varieties|all commercial varieties)\b', '', n, flags=re.I)
    if len(n) > 90: continue
    g, per = portion(a); k, p, f, c = [num(v) or 0 for v in (a[3], a[4], a[5], a[7])]
    if g > 1200: g, per = 100, '100 g'
    m = g / 100; n = n[0].upper() + n[1:]
    extra = x[4] if len(x) > 4 and x[4] and len(x[4]) < 40 else ''
    rows.append((n + (f' ({extra})' if extra and extra.lower() not in n.lower() else ''), re.sub(r'\s+', ' ', per), k*m, p*m, c*m, f*m, ''))
words = lambda n: ' '.join(sorted(set(re.sub(r'(?<=[a-z]{3})s\b', '', re.sub(r'[^a-z0-9% ]', ' ', n.lower())).split()) - {'and', 'or', 'with', 'raw', 'the', 'of', 'food', 'fast', 'restaurant'}))
have = {words(x[0]) for x in rows}; nm = 0
for l in open(meals, encoding='utf-8'):
    n, per, *v = l.rstrip('\n').split('\t'); v = [float(x) for x in v]
    if len(n) > 90 or words(n) in have or not sane(*v, bool(re.search('beer|wine|liquor|cocktail|vodka|rum|gin|whiskey|tequila|margarita|martini|daiquiri|sangria|brandy|cordial|alcohol', n, re.I))): continue
    have.add(words(n)); rows.append((n, per, *v, '')); nm += 1
nu = len(rows)
L = {x[0]: (x[1], [float(y) for y in x[2:6]], x[6], x[7], x[8]) for x in (l.rstrip('\n').split('\t') for l in open(labels, encoding='utf-8'))}
same = lambda a, b: abs(a[0] - b[0]) <= max(15, .1 * b[0]) and all(abs(x - y) <= max(1.5, .12 * y) for x, y in zip(a[1:], b[1:]))
gap = lambda v: abs(4 * v[1] + 4 * v[2] + 9 * v[3] - v[0]); tally = collections.Counter(); fans = collections.Counter(); fresh = {}
# ---- US products (Open Food Facts, ODbL)
R = [l.rstrip('\n').split('\t') for l in open(off, encoding='utf-8')]; h = R[0]; got = {}
for x in R[1:]:
    if len(x) != len(h): continue
    d = dict(zip(h, x)); n = re.sub(r'\s+', ' ', re.sub(r'&quot;|&amp;|["|\\]', lambda m: '&' if m[0] == '&amp;' else '', d['product_name'])).strip(' ,.-')
    if not 2 < len(n) <= 90 or re.search(r'[^\x20-\u024f\u2010-\u2030]', n) or not re.search('[a-zA-Z]{3}', n): continue
    try: k, p, c, f, g = (num(d[z]) for z in ('energy-kcal_100g', 'proteins_100g', 'carbohydrates_100g', 'fat_100g', 'serving_quantity'))
    except ValueError: continue
    u = L.get(d['code'].lstrip('0')); scans = num(d['unique_scans_n']) or 0; agree = False
    if None in (k, p, c, f): continue
    if u:
        agree = same((k, p, c, f), u[1])
        if not agree and scans and sane(*u[1]) and (u[0] >= '2021' or gap(u[1]) + 15 < gap((k, p, c, f))):
            (k, p, c, f), agree = u[1], True; tally['fixed'] += 1
            if u[2] and 3 <= float(u[2]) <= 700: g = float(u[2]); d['serving_size'] = u[3] if re.match(r'[\d/. ]+[a-z]', u[3], re.I) else ''
    if k > 910 or p + c + f > 106: continue
    alc = 'alcoholic' in d['categories_tags'] and 'non-alcoholic' not in d['categories_tags']
    if not sane(k, p, c, f, alc): continue
    if not g or not 3 <= g <= 700: g = 100; per = '100 g'
    else: per = re.sub(r'\s+', ' ', d['serving_size']).strip().lower() or f'{g:g} g'; per = re.sub(r'^(\d+)\.0+\b', r'\1', per); per = per if len(per) <= 34 else f'{g:g} g'
    per = re.sub(r'\b(\d+)\.0+ ?(g|ml)\b', r'\1 \2', re.sub(r'(\d)(g|ml|oz)\b', r'\1 \2', per))
    per = re.sub(r'\b(?:onz(?:a|as|s)?|oza|ozs)\b', 'oz', per); per = re.sub(r'^0?\.(25|5|75|33|333|67|667|125)\b', lambda m: {'25': '1/4', '5': '1/2', '75': '3/4', '33': '1/3', '333': '1/3', '67': '2/3', '667': '2/3', '125': '1/8'}[m[1]], per); per = re.sub(r'^(.+) \(\1\)$', r'\1', per)
    per = re.sub(r'^\d+ (\d+ oz)\b', r'\1', per).replace('lata drenada', 'can drained'); per = re.sub(r'\d+\.\d{2,}(?= (?:g|ml)\b)', lambda m: r0(float(m[0])), per)
    if g * k > 150000: g, per = 100, '100 g' # the whole package, not a serving
    b = d['brands'].split(',')[0].strip(); b = b.strip(' -:.'); b = b if len(b) <= 28 and not re.search(r'compan|\binc\b|\bllc\b|corp', b, re.I) else ''
    case = lambda s: s.title().replace("'S", "'s").replace('’S', '’s') if s.isupper() or s.islower() else re.sub(r'\b[A-Z]{4,}\b', lambda m: m[0].title(), s)
    costco = bool(re.search('costco|kirkland', d.get('stores', '') + d['brands'] + d['product_name'], re.I))
    if costco: n = re.sub(r'^(?:costco|kirkland(?: signature)?)\s*[:,-]?\s+(?=\S{3})', '', n, flags=re.I); b = 'Kirkland' if re.search('kirkland', d['brands'] + d['product_name'], re.I) else b
    n, b = case(n), case(b); full = n if not b or re.sub(r'\W', '', b.lower()) in re.sub(r'\W', '', n.lower()) else f'{b} {n}'
    s = scans; tally['checked'] += bool(s and agree); fans[b.lower()] += s; m = g / 100; v = (k*m, p*m, c*m, f*m); key = (re.sub(r'\W', '', full.lower()), round(v[0] / 15), round(v[1] / 3)) if not costco else ('c', re.sub(r'\b(?:kirkland|signature|costco|made|with|w|and|organic)\b|\W', '', full.lower()) + ('organic' if 'organic' in full.lower() else ''), round(k / 40)); o = got.get(key)
    if not s and not costco:
        if agree and b and u[0] >= '2021' and not u[4] and g != 100 and 'GRM' not in per.upper() and len(full) <= 60: fresh.setdefault(key, [full, per, *v, b.lower()])
        continue
    if o is None: got[key] = [full, per, *v, s, costco]
    else:
        if s > o[6]: o[:6] = [full, per, *v]
        o[6] += s
items = sorted(got.values(), key=lambda x: (-x[6], len(x[0]))); most = int(sys.argv[6]) if len(sys.argv) > 6 else 62500
kept = [x for x in items if x[6] >= 1 and not x[7]][:most]; club = [x for x in items if x[7]]
rows += [(*x[:6], r0(min(99, 10 * math.log2(1 + x[6]))) + ('c' if x[7] else '')) for x in club + kept]
# Products nobody has scanned yet: both sources agree, the label is recent, and it is a brand people do scan.
names = {re.sub(r'\W', '', x[0].lower()) for x in rows}; per_brand = collections.Counter(); new = []
for key, x in sorted(fresh.items(), key=lambda q: (-fans[q[1][6]], len(q[1][0]))):
    n = re.sub(r'\W', '', x[0].lower())
    if n in names or fans[x[6]] < 15 or per_brand[x[6]] >= 200 or len(new) >= 30000: continue
    names.add(n); per_brand[x[6]] += 1; new.append((*x[:6], '3'))
rows += new
open(out, 'w', encoding='utf-8').write('\n'.join('\t'.join((x[0].replace('\t', ' '), x[1].replace('\t', ' '), *(r0(v) for v in x[2:6]), x[6])) for x in rows))
print(dict(tally), 'meals', nm, 'new products', len(new)); print('Costco', len(club), 'USDA', nu, 'products', len(kept), 'of', len(items))

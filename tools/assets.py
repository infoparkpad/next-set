"""Copies the lifts we use out of talktofit-3d-exercises and makes one body with every muscle marked.
usage: python3 -I tools/assets.py <talktofit repo> <site>"""
import sys, json, struct, shutil, os, re
repo, site = sys.argv[1:3]
D, O = repo + '/data/', site + '/3d/'
shutil.rmtree(O, ignore_errors=True)
for d in ('clips', 'rigs', 'skins', 'equipment'): os.makedirs(O + d)
cat = {e['id']: e for e in json.load(open(D + 'catalog.json'))}
CLIP = {'seated-leg-press': 'machine-leg-press'} # lifts that borrow another lift's figure
rows = [l.rstrip('\n').split('|') for l in open('src/lifts.txt') if l[0] != '#']
miss = [r[0] for r in rows if CLIP.get(r[0], r[0]) not in cat]
if miss: sys.exit('not in catalog: ' + ' '.join(miss))
def read(p):
    b = open(p, 'rb').read(); s = struct.unpack('<I', b[4:8])[0]
    return json.loads(b[8:s]), b[s:]
def faces(h, p):
    """Which triangles belong to each muscle. The first count is the rest of the body and has no faces."""
    o, n = h['layout']['faces']; f = struct.unpack(f'<{n//2}H', p[o:o+n]); i = 0
    for g, c in enumerate(h['counts'][1:]):
        yield g, f[i:i+c//3]; i += c // 3
rigs, gear = set(), set()
for r in rows:
    if r[0] in CLIP: continue
    for sex in ('male', 'female'):
        h, _ = read(f'{D}clips/{r[0]}-{sex}.bin'); rigs.add(h['rig'])
        gear |= {x for x in [h.get('prop'), h.get('stationary'), *[p[0] for p in h.get('pieces', [])], *h.get('rigid', [])] if x}
        shutil.copy(f'{D}clips/{r[0]}-{sex}.bin', O + 'clips/')
MUSCLES = ['Chest','Front Delts','Side Delts','Rear Delts','Lats','Upper Back','Traps','Biceps','Triceps','Forearms','Core','Lower Back','Glutes','Quads','Hamstrings','Adductors','Calves']
for sex in ('male', 'female'):
    base, pay = read(f'{D}clips/dumbbell-lateral-raise-{sex}.bin'); rigs.add(base['rig'])
    same = {open(D + 'rigs/' + n, 'rb').read()[o:o+k] for n in os.listdir(D + 'rigs') if n.endswith(sex + '.bin') and not (sex == 'male' and 'female' in n) for o, k in [json.load(open(D + 'rigs/' + n[:-4] + '.json'))['layout']['indices']]}
    assert len(same) == 1, 'rigs differ'
    total = len(next(iter(same))) // 6; votes, uses = {}, {}
    for e in cat.values():
        h, p = read(f'{D}clips/{e["id"]}-{sex}.bin')
        for g, fs in faces(h, p):
            m = e['muscles'][g]['name']; uses[m] = uses.get(m, 0) + 1
            for t in fs: votes.setdefault(t, {}).setdefault(m, 0); votes[t][m] += 1
    groups = {m: [] for m in MUSCLES}
    for t, c in votes.items():
        c = {m: n / uses[m] for m, n in c.items() if m in MUSCLES and n / uses[m] > .3}
        if c: groups[max(c, key=c.get)].append(t)
    print(sex, total, 'triangles', {m: len(v) for m, v in groups.items()})
    flat = [t for g in groups.values() for t in g]
    pay += bytes(-len(pay) % 16); base['layout']['faces'] = [len(pay), 2 * len(flat)]
    pay += struct.pack(f'<{len(flat)}H', *flat)
    base['counts'] = [3 * (total - len(flat))] + [3 * len(g) for g in groups.values()]; base['colors'] = [base['colors'][0]] + [base['colors'][1]] * len(MUSCLES)
    for k in ('prop', 'propJoints', 'parts'): base.pop(k, None)
    j = json.dumps(base).encode(); j += b' ' * (-(8 + len(j)) % 16)
    open(f'{O}clips/body-map-{sex}.bin', 'wb').write(b'TTF1' + struct.pack('<I', 8 + len(j)) + j + pay)
for x in rigs:
    for e in ('.bin', '.json'): shutil.copy(D + 'rigs/' + x + e, O + 'rigs/')
for x in gear:
    for e in ('.bin', '.json'): shutil.copy(D + 'equipment/' + x + e, O + 'equipment/')
for s in ('male', 'female'): shutil.copy(f'{D}skins/{s}.jpg', O + 'skins/')
open(site + '/licenses.txt', 'w').write('Clean Plates uses these MIT-licensed works.\n\ntalktofit-3d-exercises\n' + open(repo + '/LICENSE').read() + '\n\ngym3d\n' + open(D + 'equipment/gym3d-LICENSE.txt').read())
out = []
for i, name, g, eq, unit, ratio, reps, coach, why in rows:
    lo, hi = map(int, reps.split('-')); c = cat[CLIP.get(i, i)]
    out.append(dict(id=i, name=name, g=g, eq=eq.split(','), unit=unit, r=float(ratio), lo=lo, hi=hi, coach=coach, why=why, m=[[m['name'], m['share']] for m in c['muscles']], bad=[[m['id'], m['region'], m['label']] for m in c['mistakes']]))
for x in out:
    if x['id'] in CLIP: x['clip'] = CLIP[x['id']]
open('src/lifts.js', 'w').write('// Made by tools/assets.py from src/lifts.txt\nexport const LIFTS = [\n' + ',\n'.join(json.dumps(x, separators=(',', ':')) for x in out) + '\n]\nexport const MUSCLES = ' + json.dumps(MUSCLES) + '\n')
for x in out: print(x['id'], x['m'][0][0], end='; ')

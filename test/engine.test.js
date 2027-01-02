import test from 'node:test'; import assert from 'node:assert/strict'
import * as E from '../src/engine.js'; import { COMMON, IDEAS } from '../src/foods.js'; import { LIFTS } from '../src/lifts.js'
const today = '2026-12-28', P = { sex: 'male', age: 35, height: 71, weight: 185, level: 'some', goal: 'bulk', gymDays: 2, homeDays: 2, home: ['kb', 'bw'], homeWeights: [25, 35, 50], minutes: 60, job: 'mixed', access: ['kitchen'] }
const C = o => ({ profile: P, workouts: [], pains: [], prefs: {}, fresh: [], foods: [], steps: [], weights: [], today, ...o })
let t = 1; const W = (d, plan, ...items) => ({ id: 'w' + t, d, plan, start: t++, done: true, items: items.map(([lift, ...sets]) => ({ lift, sets: sets.map(([w, r, left]) => ({ w, r, left, ok: 1 })) })) })
test('dates survive month ends and clock changes', () => { assert.equal(E.addDays('2026-12-31', 1), '2027-01-01'); assert.equal(E.between('2026-03-07', '2026-03-09'), 2); assert.equal(E.monday('2027-01-03'), '2026-12-28') })
test('every plan fills for him, at gym and home, with no repeats', () => { for (const k of ['A', 'B', 'C', 'arms', 'circuit']) { const s = E.session(k, C()); assert.ok(s.items.length >= 5, k + s.items.length); assert.equal(new Set(s.items.map(i => i.lift)).size, s.items.length); for (const i of s.items) assert.ok(E.doable(E.LIFT[i.lift], s.place, P), i.lift) } })
test('home works with no equipment at all', () => { const s = E.session('arms', C({ profile: { ...P, home: [] } })); assert.ok(s.items.length >= 3); s.items.forEach(i => assert.equal(E.LIFT[i.lift].unit, 'bw')) })
test('adds a rep, then weight, then backs off', () => {
  const s = (...w) => E.suggest('barbell-bench-press', C({ workouts: w }))
  assert.deepEqual([s(W('2026-12-24', 'A', ['barbell-bench-press', [135, 7], [135, 6]])).w, s(W('2026-12-24', 'A', ['barbell-bench-press', [135, 7], [135, 6]])).r], [135, 7])
  const up = s(W('2026-12-24', 'A', ['barbell-bench-press', [135, 8], [135, 8]])); assert.deepEqual([up.w, up.r, up.up], [140, 5, true])
  assert.equal(s(W('2026-12-20', 'A', ['barbell-bench-press', [150, 4]]), W('2026-12-24', 'A', ['barbell-bench-press', [150, 4]])).w, 135)
  assert.equal(s(W('2026-11-01', 'A', ['barbell-bench-press', [150, 8]])).w, 135)
})
test('home weights snap to what he owns and never ask for more', () => {
  const w = r => E.suggest('kettlebell-goblet-squat', C({ place: 'home', workouts: [W('2026-12-24', 'circuit', ['kettlebell-goblet-squat', [r, 20], [r, 20]])] }))
  assert.equal(w(35).w, 50); assert.equal(w(50).w, 50); assert.equal(w(50).r, 21)
  assert.ok(P.homeWeights.includes(E.suggest('kettlebell-curl', C({ place: 'home' })).w))
})
test('a 30 lb curl moves the bench guess', () => {
  const a = E.predict('barbell-bench-press', C({ profile: { ...P, known: { 'dumbbell-curl': { w: 30, r: 10 } } } })).max, b = E.predict('barbell-bench-press', C({ profile: { ...P, known: { 'dumbbell-curl': { w: 20, r: 10 } } } })).max
  assert.ok(a > b && a > 150 && a < 230, String(a))
})
test('first weights are sane for a 185 lb man', () => { for (const l of LIFTS.filter(l => l.r)) { const s = E.suggest(l.id, C({ place: 'gym' })); assert.ok(s.w >= 0 && s.r >= l.lo && s.r <= l.hi, l.id + JSON.stringify(s)) } const b = E.suggest('barbell-bench-press', C()); assert.ok(b.w >= 85 && b.w <= 125, String(b.w)) })
test('gym days follow what the week is missing', () => { assert.equal(E.nextGym(C()), 'A'); const full = k => W('2026-12-26', k, ...E.base(k, C()).items.map(i => [i.lift, [100, 8], [100, 8], [100, 8]])); assert.equal(E.nextGym(C({ workouts: [full('A')] })), 'B'); assert.equal(E.nextGym(C({ workouts: [full('B')] })), 'A'); assert.equal(E.nextHome([W('2026-12-20', 'arms')], P), 'circuit') })
test('a gym day done at home counts, so nothing waits in line', () => { const h = W('2026-12-27', 'HA', ...E.session('HA', C()).items.map(i => [i.lift, [35, 10], [35, 10], [35, 10]])); assert.equal(E.nextGym(C({ workouts: [h] })), 'B') })
test('arms at home yesterday come out of the gym day, and something behind goes in', () => {
  const arms = W('2026-12-27', 'arms', ...E.session('arms', C()).items.map(i => [i.lift, [25, 12], [25, 12], [25, 12]])), hit = new Set(arms.items.map(i => E.LIFT[i.lift].m[0][0]))
  for (const k of ['A', 'B', 'C']) {
    const c = C({ workouts: [arms] }), s = E.session(k, c), b = E.base(k, c); assert.ok(s.out.length, k); assert.equal(s.items.length + s.more.length, b.items.length, k); assert.equal(new Set(s.items.map(i => i.lift)).size, s.items.length)
    s.items.filter(i => !i.main).forEach(i => assert.ok(!hit.has(E.LIFT[i.lift].m[0][0]), k + ' still has ' + i.lift)); b.items.filter(i => i.main).forEach(m => assert.ok(s.items.some(i => i.lift === m.lift), 'main lift kept'))
    assert.deepEqual(E.session(k, { ...c, usual: true }).items, b.items)
  }
  assert.equal(E.session('A', C({ workouts: [{ ...arms, d: '2026-12-20' }] })).out, undefined)
})
test('circuits go round', () => { const s = E.session('circuit', C()); s.items[0].sets[0].ok = 1; assert.deepEqual(E.nextSet(s), [1, 0]) })
test('sore lifts are left out for two weeks', () => { const s = E.session('A', C({ pains: [{ d: '2026-12-20', lift: 'barbell-bench-press' }] })); assert.ok(!s.items.some(i => i.lift === 'barbell-bench-press')); assert.ok(E.session('A', C({ pains: [{ d: '2026-12-01', lift: 'barbell-bench-press' }] })).items.some(i => i.lift === 'barbell-bench-press')) })
test('one new lift a week, only after four workouts, never a main lift, never repeated', () => {
  assert.equal(E.freshLift(C()), null)
  const workouts = [1, 2, 3, 4].map(i => W('2026-12-1' + i, 'A')), fresh = [], got = new Set(); let d = today
  for (let i = 0; i < 30; i++) { const f = E.freshLift(C({ workouts, fresh, today: d })); assert.ok(f, 'ran out at week ' + i); if (i < 10) assert.ok(!got.has(f.lift)); got.add(f.lift); assert.ok(E.LIFT[f.lift].coach); assert.ok(!E.slotsOf(f.slot.split('-')[0]).find(s => s.key === f.slot).main); fresh.push({ ...f, state: 'skip' }); d = E.addDays(d, 7) }
})
test('volume counts the main muscle once and helpers half', () => { const v = E.volume([W(today, 'A', ['barbell-bench-press', [135, 5], [135, 5]])], today, today); assert.equal(v.Chest, 2); assert.equal(v.Triceps, 1); assert.equal(v.Quads, 0) })
test('records need a past to beat', () => { const a = W('2026-12-20', 'A', ['barbell-bench-press', [135, 5]]), b = W('2026-12-24', 'A', ['barbell-bench-press', [140, 5]]); assert.equal(E.records([a], a).length, 0); assert.equal(E.records([a, b], b).length, 1) })
test('food targets add up', () => { const T = E.targets(P); assert.ok(T.kcal > 2600 && T.kcal < 3400, JSON.stringify(T)); assert.ok(Math.abs(T.p * 4 + T.c * 4 + T.f * 9 - T.kcal) < 30); assert.ok(T.p >= 170 && T.p <= 200); const mine = E.targets({ ...P, proGoal: 210 }); assert.equal(mine.p, 210); assert.equal(mine.kcal, T.kcal); assert.ok(mine.c < T.c); assert.ok(E.targets({ ...P, weight: 320 }).p < 230); assert.ok(T.low >= T.sug * .68 && T.low <= T.sug * .78); for (const [level, lo, hi] of [['new', .13, .17], ['some', .08, .12], ['vet', .05, .09]]) { const x = E.targets({ ...P, goal: 'bulk', level }), up = x.auto / x.burn - 1; assert.ok(up >= lo - .01 && up <= hi + .01, level + up) } })
test('reads estimates pasted from Claude', () => {
  assert.deepEqual(E.readFood('Chicken bowl: 650 kcal, 45p 60c 22f'), { name: 'Chicken bowl', kcal: 650, p: 45, c: 60, f: 22 })
  assert.deepEqual(E.readFood('Steak and eggs - 1,020 calories, 62g protein, 40 g carbs, 58g fat'), { name: 'Steak and eggs', kcal: 1020, p: 62, c: 40, f: 58 })
  assert.deepEqual(E.readFood('**Pasta**\nCalories: 700\nProtein: 30 g\nCarbs: 90 g\nFat: 20 g'), { name: 'Pasta', kcal: 700, p: 30, c: 90, f: 20 })
  assert.equal(E.readFood('hello'), null)
})
test('calories only change on enough weigh-ins', () => { const w = n => Array.from({ length: n }, (_, i) => ({ d: E.addDays(today, -i * 3), w: 185 })); assert.equal(E.calorieChange(P, w(3), today), null); assert.equal(E.calorieChange(P, w(6), today).add, 150); assert.equal(E.calorieChange({ ...P, kcalAdjDay: '2026-12-20' }, w(6), today), null) })
test('one weigh-in a week is enough for calorie advice', () => {
  const w = n => Array.from({ length: n }, (_, i) => ({ d: E.addDays(today, -i * 7), w: 185 })), adj = n => ({ ...P, kcalAdjDay: E.addDays(today, -n) })
  assert.equal(E.calorieChange(P, w(3), today), null); assert.equal(E.calorieChange(P, w(4), today).add, 150)
  assert.equal(E.calorieChange(adj(15), w(5), today), null); assert.equal(E.calorieChange(adj(28), w(5), today).add, 150)
})
test('ideas change every day and lean on what the person eats', () => {
  const need = { kcal: 2188, p: 92, f: 60 }, q = { ...P, access: ['kitchen', 'store'] }, f = (n, name, kcal, p) => ({ d: E.addDays(today, -n), name, kcal, p, c: 0, f: 0, t: n }), foods = [1, 2, 4, 6].map(n => f(n, 'Chicken and quinoa', 480, 40)).concat([f(3, 'Greek yogurt parfait', 300, 22), f(2, 'Soda', 150, 0)])
  const top = (n, x = foods, h = 19) => E.dailyIdeas(q, need, h, x, E.addDays(today, n)).slice(0, 3).map(i => i.name)
  for (let n = 0; n < 12; n++) for (const x of [foods, []]) { const a = top(n, x), b = top(n + 1, x); assert.equal(a.length, 3); assert.ok(!a.some(i => b.includes(i)), `${a} then ${b}`); assert.ok(!a.includes('Soda')) }
  const week = [0, 1, 2, 3, 4, 5].flatMap(n => top(n)), plain = [0, 1, 2, 3, 4, 5].flatMap(n => top(n, [])), hens = l => l.filter(x => /chicken/i.test(x)).length; assert.ok(hens(week) > hens(plain), `${hens(week)} vs ${hens(plain)}`); assert.ok(week.includes('Greek yogurt parfait'))
  assert.ok(!E.dailyIdeas({ ...q, avoid: ['fish'] }, need, 19, foods, today).some(i => i.has?.includes('fish')))
})
test('ideas respect kitchen, allergies and time', () => { const i = E.ideas({ access: ['cafe'], avoid: ['egg'] }, { kcal: 500, p: 40, f: 20 }, 12, 9); assert.ok(i.length); i.forEach(x => { assert.ok(x.at.includes('cafe')); assert.ok(!x.has.includes('egg')) }); assert.ok(E.ideas(P, { kcal: 300, p: 40, f: 5 }, 8).length === 3) })
test('low steps and high fat is called out with a plan for tomorrow', () => { const c = E.checkin(today, C({ steps: [{ d: today, n: 2100 }], foods: [{ d: today, kcal: 2900, p: 90, c: 200, f: 190 }] })); assert.equal(c.head, 'Low activity and high fat'); assert.ok(c.next.some(x => /walk/.test(x))); assert.ok(c.next.some(x => /leaner/.test(x))); assert.ok(E.checkin(today, C()).empty) })
test('supplement view compares before and during', () => { const b = 'barbell-bench-press', r = E.compare({ start: '2026-11-30' }, C({ workouts: [W('2026-11-05', 'A', [b, [100, 5]]), W('2026-11-26', 'A', [b, [103, 5]]), W('2026-12-03', 'A', [b, [105, 5]]), W('2026-12-24', 'A', [b, [115, 5]])] })); assert.ok(r.during.strength > r.before.strength && r.before.strength > 0); assert.equal(r.days, 29) })
test('food numbers match their calories', () => { for (const x of [...COMMON, ...IDEAS]) if (!/beer|wine/i.test(x.name)) assert.ok(Math.abs(x.p * 4 + x.c * 4 + x.f * 9 - x.kcal) <= Math.max(25, x.kcal * .13), `${x.name} ${x.kcal} vs ${x.p * 4 + x.c * 4 + x.f * 9}`) })
test('home version covers the gym day with weights he owns, and the gym day stays next', () => {
  for (const k of ['HA', 'HB', 'HC']) { const s = E.session(k, C()); assert.ok(s.items.length >= 5, k); assert.equal(new Set(s.items.map(i => i.lift)).size, s.items.length); s.items.forEach(i => assert.ok(E.doable(E.LIFT[i.lift], 'home', P), i.lift)) }
  assert.equal(E.today(C(), true).plan, 'HA'); assert.equal(E.planName('HA'), 'Push at home')
})
test('the next workout is always ready, and no day is ever picked', () => {
  assert.deepEqual([E.today(C()).kind, E.today(C()).plan], ['gym', 'A'])
  const y = C({ workouts: [W('2026-12-27', 'A', ['hack-squat', [180, 8]])] }); assert.deepEqual([E.today(y).kind, E.today(y).plan], ['gym', 'B'])
  const did = C({ workouts: [W(today, 'A', ['hack-squat', [180, 8]])] }); assert.equal(E.today(did).kind, 'done'); assert.equal(E.queue(did)[0], E.today(did).next); assert.equal(E.queue(y)[0], 'B'); assert.equal(E.queue(C()).length, 3)
})
test('the extra workout says honestly what it adds', () => {
  const b = E.bonus(C()); assert.ok(b.to > b.from && b.min <= 30 && b.helps.length); assert.equal(E.bonus(C({ workouts: [W(today, 'A')] })), null)
  assert.notEqual(E.bonus(C({ workouts: [W('2026-12-27', 'circuit')] }))?.plan, 'circuit')
})
test('a changed plan is kept, and sore lifts are still replaced', () => {
  const plans = { A: [{ slot: null, lift: 'lat-pulldown', sets: 5 }, { slot: 'A-press', main: true, lift: 'barbell-bench-press', sets: 4 }] }
  const s = E.session('A', C({ prefs: { plans } })); assert.deepEqual(s.items.map(i => [i.lift, i.sets.length]), [['lat-pulldown', 5], ['barbell-bench-press', 4]])
  const o = E.session('A', C({ prefs: { plans }, pains: [{ d: today, lift: 'barbell-bench-press' }] })); assert.equal(o.items.length, 2); assert.notEqual(o.items[1].lift, 'barbell-bench-press')
})
test('less time cuts the extras first and fits', () => { for (const k of ['A', 'B', 'C', 'HA', 'circuit']) for (const time of [20, 30, 45]) { const s = E.session(k, C({ time })); assert.ok(s.items.length >= 2); if (time >= 30) assert.ok(E.minutes(s) <= time + 3, `${k} ${time} ${E.minutes(s)}`) } const s = E.session('A', C({ time: 30 })), b = E.session('A', C()); assert.ok(s.cut.length); assert.ok(b.items.filter(i => i.main).slice(0, 2).every(m => s.items.some(i => i.lift === m.lift))) })
test('a run down day is lighter and does not hurt progress', () => {
  const w = [W('2026-12-24', 'A', ['barbell-bench-press', [135, 8], [135, 8]])], n = E.suggest('barbell-bench-press', C({ workouts: w })), l = E.suggest('barbell-bench-press', C({ workouts: w, feel: 'low' })); assert.ok(l.w < n.w); assert.ok(E.session('A', C({ feel: 'low' })).light)
  assert.equal(E.suggest('barbell-bench-press', C({ workouts: [...w, { ...W('2026-12-26', 'A', ['barbell-bench-press', [115, 5]]), light: true }] })).w, n.w)
})
test('three flat weeks on a lift changes the plan, once', () => {
  const b = (d, x, r) => W(d, 'A', ['barbell-bench-press', [x, r], [x, r]]), flat = [b('2026-12-01', 150, 6), b('2026-12-08', 150, 6), b('2026-12-15', 150, 6), b('2026-12-24', 150, 6)], s = E.suggest('barbell-bench-press', C({ workouts: flat }))
  assert.ok(s.stuck && s.w < 150 && s.r === 8); assert.ok(!E.suggest('barbell-bench-press', C({ workouts: [...flat, b('2026-12-27', s.w, 8)] })).stuck); assert.ok(!E.suggest('barbell-bench-press', C({ workouts: [b('2026-12-01', 135, 6), b('2026-12-08', 140, 6), b('2026-12-15', 145, 6), b('2026-12-24', 150, 6)] })).stuck)
})
test('warm ups climb and stay under the working weight', () => { for (const w of [75, 95, 135, 225, 315]) { const u = E.warmup(E.LIFT['barbell-bench-press'], w).map(x => x[0]); assert.ok(u.length && u.every((x, i) => x < w && (!i || x > u[i - 1])), w + ':' + u) } })
test('more time adds a lift', () => assert.equal(E.session('A', C({ time: 75 })).items.length, E.session('A', C()).items.length + 1))
test('warm ups and a lighter last set do not set the next weight', () => { const g = s => E.suggest('barbell-bench-press', C({ workouts: [W('2026-12-24', 'A', ['barbell-bench-press', ...s])] })).w; assert.equal(g([[45, 10], [95, 5], [135, 7], [135, 6]]), 135); assert.equal(g([[135, 8], [135, 7], [130, 8]]), 140 - 5) })

const rows4 = (pull, squat = 180) => [11, 7].map(n => W(E.addDays('2026-12-28', -n), 'A', ['barbell-bench-press', [155, 8], [155, 8]], ['lat-pulldown', [pull, 10], [pull, 10]], ['machine-hack-squat', [squat, 8], [squat, 8]], ['chest-supported-t-bar-row', [115, 9], [115, 9]], ['seated-leg-curl', [100, 10], [100, 10]], ['barbell-romanian-deadlift', [185, 8], [185, 8]]))
const gymC = (w, o = {}) => { const c = C({ workouts: w, place: 'gym', ...o }); return { ...c, today: '2026-12-28' } }
const S6 = { items: ['lat-pulldown', 'machine-hack-squat', 'barbell-bench-press', 'chest-supported-t-bar-row', 'seated-leg-curl', 'barbell-romanian-deadlift'].map(lift => ({ lift })) }
test('a lift far behind the others is offered one small jump, and only then', () => {
  const n = E.nudges(S6, gymC(rows4(85))); assert.equal(n.up.lift, 'lat-pulldown'); assert.equal(n.form, undefined); assert.ok(n.up.w > 85 && n.up.w <= 95, String(n.up.w)); assert.ok(!E.nudges(S6, gymC(rows4(130))).up)
  assert.deepEqual(E.nudges(S6, gymC(rows4(85), { feel: 'low' })), {}); assert.ok(!E.nudges(S6, gymC(rows4(85), { pains: [{ d: '2026-12-27', lift: 'lat-pulldown' }] })).up)
})
test('saying yes changes today, missing the reps takes it back, saying no keeps it quiet', () => {
  const w = rows4(85), up = E.nudges(S6, gymC(w)).up, yes = { plans: {}, swap: {}, nudge: { 'lat-pulldown': { a: 'up', d: '2026-12-28', from: 85, w: up.w } } }
  assert.equal(E.suggest('lat-pulldown', gymC(w, { prefs: yes })).w, up.w)
  const after = { ...gymC([...w, W('2026-12-28', 'B', ['lat-pulldown', [up.w, 5], [up.w, 4]])], { prefs: yes }), today: '2026-12-31' }; assert.equal(E.suggest('lat-pulldown', after).w, 85); assert.ok(!E.nudges(S6, after).up)
  assert.ok(!E.nudges(S6, gymC(w, { prefs: { nudge: { 'lat-pulldown': { a: 'no', d: '2026-12-20' } } } })).up)
})
test('a lift far ahead asks about form and never lowers the weight by itself', () => {
  const c = gymC(rows4(130, 360)), n = E.nudges(S6, c); assert.equal(n.form?.lift, 'machine-hack-squat'); assert.ok(n.form.w < n.form.now); assert.ok(E.suggest('machine-hack-squat', c).w >= 360); assert.ok(!E.nudges(S6, gymC(rows4(130))).form)
})
test('push days only push and pull days only pull', () => {
  const pull = ['pulldown', 'row', 'hinge', 'hams', 'biceps', 'reardelt', 'glutes'], push = ['press', 'incline', 'squat', 'quads', 'sidedelt', 'triceps', 'fly', 'ohp', 'calves'], g = (k, o) => E.session(k, C(o)).items.map(i => E.LIFT[i.lift].g)
  const arms = [W('2026-12-27', 'arms', ['kettlebell-curl', [25, 12], [25, 12], [25, 12]], ['two-arm-kettlebell-military-press', [25, 10], [25, 10], [25, 10]], ['diamond-push-ups', [0, 12], [0, 12], [0, 12]])]
  for (const o of [{}, { workouts: arms }, { time: 75 }]) { assert.ok(!g('A', o).some(x => pull.includes(x)), g('A', o).join()); assert.ok(!g('B', o).some(x => push.includes(x)), g('B', o).join()) }
})
test('old choices move to the right day without losing any', () => {
  assert.equal(E.toPushPull({}), null); assert.deepEqual(E.toPushPull({ swap: { 'A-pulldown': 'pull-ups', 'B-row': 'pendlay-row' } }).swap, { 'B-pulldown': 'pull-ups', 'B-row': 'pendlay-row' })
  const p = E.toPushPull({ plans: { A: [{ slot: 'A-pulldown', main: true, lift: 'pull-ups', sets: 4 }, { slot: null, lift: 'dumbbell-curl', sets: 2 }, { slot: 'A-press', main: true, lift: 'barbell-bench-press', sets: 5 }] } })
  assert.ok(p.plans.B.some(x => x.lift === 'pull-ups' && x.sets === 4 && x.slot === 'B-pulldown')); assert.ok(p.plans.B.some(x => x.lift === 'dumbbell-curl')); assert.ok(p.plans.A.some(x => x.lift === 'barbell-bench-press' && x.sets === 5)); assert.equal(E.toPushPull(p), null)
  assert.equal(E.doneName({ plan: 'A' }), 'Full body'); assert.equal(E.doneName({ plan: 'A', v: 2 }), 'Push')
})
test('an oddly heavy lift does not make the others look light', () => { const w = rows4(85).map(x => ({ ...x, items: x.items.map(i => i.lift === 'barbell-romanian-deadlift' ? { ...i, sets: i.sets.map(s => ({ ...s, w: 315 })) } : i) })), n = E.nudges(S6, gymC(w)); assert.equal(n.form.lift, 'barbell-romanian-deadlift'); assert.equal(n.up.lift, 'lat-pulldown') })

test('home weights are kept apart by what they are', () => {
  assert.deepEqual(E.readWeights('35, 35 and 50'), [35, 35, 50]); assert.deepEqual(E.readWeights('5 to 20'), [5, 10, 15, 20]); assert.deepEqual(E.readWeights('16 kg, 24kg'), [35, 53]); assert.deepEqual(E.readWeights(''), [])
  const p = { ...P, home: ['kb', 'db', 'bar'], homeWeights: undefined, homeKb: [35], homeDb: [20, 25], homeDb1: [50], barType: 'door' }, L = E.LIFT, can = (id, q = p) => E.doable(L[id], 'home', q)
  assert.deepEqual(E.own(L['kettlebell-curl'], p), [35]); assert.deepEqual(E.own(L['dumbbell-curl'], p), [20, 25, 50]); assert.deepEqual(E.own(L['dumbbell-seated-overhead-press'], p), [20, 25])
  assert.ok(can('pull-ups') && !can('inverted-row') && can('inverted-row', { ...p, barType: 'low' })); assert.ok(!can('kettlebell-gorilla-row') && can('kettlebell-gorilla-row', { ...p, homeKb: [35, 35] })); assert.ok(!can('dumbbell-seated-overhead-press', { ...p, homeDb: [] }))
  for (const plan of ['A', 'B', 'arms', 'circuit']) for (const i of E.session(plan, C({ place: 'home', profile: p })).items) { const l = L[i.lift], o = E.own(l, p); if (o) assert.ok(o.includes(E.suggest(l.id, C({ place: 'home', profile: p })).w), plan + ' ' + l.id) }
  const g = E.suggest('dumbbell-hammer-curl', C({ place: 'home', profile: p, workouts: [{ d: '2026-12-26', done: true, plan: 'B', items: [{ lift: 'dumbbell-hammer-curl', sets: [{ w: 30, r: 10, ok: true, left: 1 }] }] }] })); assert.equal(g.w, 25)
})
test('steps are read however the iPhone writes them', async () => {
  const { readSteps: r } = await import('../server/steps/read.js')
  for (const [t, n] of [['6543', 6543], ['6,543', 6543], ['6.543', 6543], ['6,543 count', 6543], ['6543.217', 6543], ['12\u202f345', 12345], ['13,599\n0', 13599], ['0', 0], ['987', 987]]) assert.equal(r(t).n, n, t)
  assert.match(r('').say, /Health Samples/); assert.match(r('12\n40\n7\n90').say, /Group by/)
})
{
  const T = '2026-12-28', P = { goal: 'bulk', level: 'some', sex: 'male', height: 71, weight: 185, age: 35, gymDays: 2, homeDays: 2, minutes: 60, home: [], hurts: [], known: {} }
  const wk = (d, items, o = {}) => ({ id: d, d, plan: 'B', v: 2, done: true, start: +new Date(d + 'T12:00'), items: items.map(([lift, w, ...r]) => ({ lift, sets: r.map(x => ({ w, r: x, ok: 1 })) })), ...o }), cx = (workouts, o = {}) => ({ today: T, place: 'gym', workouts, pains: [], fresh: [], prefs: {}, profile: { ...P }, ...o })
  const four = [wk('2026-11-24', [['chest-supported-t-bar-row', 120, 10, 10, 10], ['dumbbell-single-arm-row', 45, 10, 10, 10]]), wk('2026-12-01', [['chest-supported-t-bar-row', 120, 8, 8, 8]]), wk('2026-12-08', [['dumbbell-single-arm-row', 50, 10, 10, 10]]), wk('2026-12-18', [['chest-supported-t-bar-row', 120, 8, 8, 8]], { note: 'Hip bothering me' })]
  test('looking back finds what moves, what stalls and what is missing', () => { const r = E.report(cx(four)); assert.deepEqual(r.up.map(x => x.lift), ['dumbbell-single-arm-row']); assert.deepEqual(r.flat.map(x => [x.lift, x.next.w, x.next.r]), [['chest-supported-t-bar-row', 120, 9]]); assert.equal(r.low[0].name, 'Legs'); assert.equal(E.report(cx(four.slice(1))), null) })
  test('an ache in a note is asked about once', () => { assert.equal(E.report(cx(four)).ache.part, 'hip'); assert.equal(E.report(cx(four, { prefs: { fine: { 'hip2026-12-18': 1 } } })).ache, null); const hurt = cx(four); hurt.profile.hurts = ['hip']; assert.equal(E.report(hurt).ache, null); for (const k of ['A', 'B', 'C']) assert.ok(E.session(k, hurt).items.length >= 5 && !E.session(k, hurt).items.some(i => /hack-squat|walking-lunge|romanian/.test(i.lift))) })
  const lat = (...a) => cx(a.map(([d, w, ...r]) => wk(d, [['dumbbell-lateral-raise', w, ...r]])))
  test('one light day does not drag a weight down, two do', () => { assert.equal(E.suggest('dumbbell-lateral-raise', lat(['2026-12-01', 20, 9, 9, 9], ['2026-12-08', 20, 10, 9, 9], ['2026-12-18', 10, 15, 15, 15])).w, 20); assert.equal(E.suggest('dumbbell-lateral-raise', lat(['2026-12-01', 20, 10, 9, 9], ['2026-12-15', 10, 11, 11, 11], ['2026-12-18', 10, 11, 11, 11])).w, 10) })
  test('a sore spot is asked about again the next day, and comes back lighter', () => {
    const c = (ache, hurts, back) => cx([wk('2026-12-18', [['machine-hack-squat', 100, 8, 8, 8]])], { prefs: { ache, back }, profile: { ...P, hurts } }); assert.equal(E.askAgain(c({ hip: { since: T, d: T } }, ['hip'])), null); assert.deepEqual(E.askAgain(c({ hip: { since: '2026-12-26', d: '2026-12-26' } }, ['hip'])), { part: 'hip', long: false })
    assert.equal(E.askAgain(c({ hip: { since: '2026-12-10', d: '2026-12-26' } }, ['hip'])).long, true); assert.equal(E.askAgain(c({ hip: { since: '2026-12-26', d: '2026-12-26' } }, [])), null); assert.equal(E.askAgain(c(undefined, ['knee'])), null)
    assert.equal(E.suggest('machine-hack-squat', c({}, [], { hip: T })).w, 90); assert.equal(E.suggest('machine-hack-squat', c({}, [])).w, 100)
  })
  test('more weight means fewer reps, and side raises stay in a muscle building range', () => {
    const c = lat(['2026-12-15', 15, 10, 10, 10]), r = w => E.repsAt('dumbbell-lateral-raise', w, c); assert.equal(E.LIFT['cable-low-single-arm-lateral-raise'].hi, 12); assert.ok(E.suggest('cable-low-single-arm-lateral-raise', c).r <= 10); assert.ok(r(15).r > r(17.5).r); assert.ok(r(25).heavy && !r(15).heavy); assert.equal(r(5).r, 12); assert.equal(E.repsAt('pull-ups', 0, c), null)
    assert.ok(E.repsAt('dumbbell-lateral-raise', 15, c, [{ ok: 1, w: 20, r: 12, left: 2 }]).r > r(15).r)
  })
  test('it explains, offers a step up, and learns from the answer', () => {
    const id = 'dumbbell-lateral-raise', cable = 'cable-low-single-arm-lateral-raise', one = (...r) => lat(['2026-12-15', 15, ...r]), say = (c, x) => ({ ...c, prefs: { ...c.prefs, say: { [id]: x } } })
    const g = E.offer(cable, one(10, 10, 10)); assert.match(E.suggest(cable, one(10, 10, 10)).why, /dumbbell lateral raise you did 3 × 10 at 15 lb/); assert.ok(g.less.w < g.same.w && g.same.w < g.more.w && g.more.r <= g.same.r)
    const up = E.offer(id, one(12, 12, 12)); assert.deepEqual([up.less.w, up.same.w], [15, 20]); assert.equal(E.offer(id, one(8, 8, 8)), null); assert.equal(E.offer(id, one(11, 11, 11)), null); assert.equal(E.offer(id, lat(['2026-12-10', 12.5, 12, 12, 12], ['2026-12-15', 15, 11, 11, 11])).more.w, 17.5)
    assert.equal(E.suggest(id, say(one(12, 12, 12), { a: 'less', w: 15, r: 12, d: T, no: 1 })).w, 15); assert.equal(E.offer(id, say(one(12, 12, 12), { a: 'less', w: 15, r: 12, d: T, no: 1 })), null)
    const twice = say(one(12, 12, 12), { a: 'less', w: 15, r: 12, d: '2026-12-15', no: 2 }); assert.equal(E.suggest(id, twice).w, 15); assert.equal(E.offer(id, twice).more.w, 20)
    assert.equal(E.offer(id, { ...one(12, 12, 12), feel: 'low' }), null); assert.equal(E.offer('pull-ups', one(12)), null)
  })
  test('your own rep range wins, then your habit, then the usual', () => {
    const id = 'dumbbell-lateral-raise', c = lat(['2026-12-01', 15, 10, 10, 10]), h = lat(['2026-12-08', 10, 16, 16, 15], ['2026-12-12', 10, 16, 15, 15], ['2026-12-15', 10, 16, 16, 16]); assert.deepEqual(E.range(id, c), { lo: 8, hi: 12 }); assert.equal(E.range(id, h).by, 'habit'); assert.ok(E.range(id, h).hi >= 16)
    assert.deepEqual(E.range(id, { ...h, prefs: { like: { [id]: { reps: [5, 8] } } } }), { lo: 5, hi: 8, by: 'you' }); assert.equal(E.range(id, lat(['2026-12-08', 15, 10, 10], ['2026-12-12', 10, 16, 15], ['2026-12-15', 10, 16, 16])).by, undefined)
  })
  test('guesses move toward what you really lift, and following them changes nothing', () => {
    const w = (d, lift, w, r, left, guess) => ({ ...wk(d, [[lift, w, r]]), items: [{ lift, guess, sets: [{ w, r, left, ok: 1 }] }] }), G = E.e1rm(10, 10, 1), two = (a, b, l) => cx([w('2026-12-08', 'dumbbell-curl', a, b, l, G), w('2026-12-12', 'cable-pec-fly', a, b, l, G)])
    assert.equal(E.aim(two(10, 10, null)), 1); assert.ok(E.aim(two(12.5, 10, 1)) > 1.1); assert.ok(E.aim(two(7.5, 10, 1)) < .9); assert.equal(E.aim(cx([w('2026-12-08', 'dumbbell-curl', 15, 10, 1, G)])), 1)
  })
  test('between sets, easy offers more and too hard offers less', () => {
    const id = 'dumbbell-lateral-raise', c = lat(['2026-12-15', 15, 10, 10, 10]), n = (w, r, left) => E.nextStep(id, [{ ok: 1, w, r, left }], c); assert.equal(n(15, 12, 3).w, 20); assert.equal(n(15, 5, 0).w, 10); assert.equal(n(15, 10, 1), null)
  })
  test('an hour, twice a week, gives every muscle at least 4 sets, glutes aside', () => {
    const old = Array.from({ length: 4 }, (_, i) => wk(`2026-10-0${i + 1}`, [['barbell-bench-press', 135, 8]])), c = m => cx(old, { profile: { ...P, gymDays: 2, minutes: m }, time: 0, feel: '' }); assert.deepEqual(E.planWeek(c(60)).filter(x => x.n < 4).map(x => x.m), ['Glutes']); for (const k of ['A', 'B']) for (const m of [45, 60, 75]) assert.ok(E.minutes(E.session(k, { ...c(m), usual: true })) <= m + 3, `${k} ${m}`)
  })
  test('one of the first three ideas is a less obvious one, and it changes', () => {
    const p = { access: ['kitchen', 'microwave'], avoid: [], cook: 'quick' }, need = { kcal: 900, p: 60, f: 30 }, seen = new Set(); for (let i = 1; i <= 9; i++) { const h = E.dailyIdeas(p, need, 18, [], `2026-12-0${i}`).slice(0, 3).filter(x => x.hack); assert.ok(h.length); h.forEach(x => seen.add(x.name)) } assert.ok(seen.size >= 5)
    assert.ok(E.dailyIdeas({ ...p, avoid: ['dairy', 'gluten'] }, need, 18, [], T).every(i => !i.has.includes('dairy')))
  })
  test('time off one version of a lift is not time off when a close cousin was done', () => { const a = wk('2026-12-01', [['lat-pulldown', 115, 10, 10, 10]]), b = wk('2026-12-15', [['neutral-grip-lat-pulldown', 120, 8, 8, 8]]); assert.ok(E.suggest('lat-pulldown', cx([a])).w < 115); assert.ok(E.suggest('lat-pulldown', cx([a, b])).w >= 115) })
}
test('average steps replace the guess about the job', () => {
  const p = { age: 33, sex: 'male', level: 'mid', height: 69, weight: 175, gymDays: 2, homeDays: 1, goal: 'both', job: 'feet' }, at = steps => E.targets({ ...p, steps }).kcal
  assert.equal(at(null), 2950); assert.equal(at(4000), E.targets({ ...p, job: 'desk' }).kcal); assert.equal(at(8000), E.targets({ ...p, job: 'desk', steps: 8000 }).kcal)
  assert.ok(at(3000) < at(8000) && at(8000) < at(15000)); assert.ok(at(10000) - at(4000) >= 100 && at(10000) - at(4000) <= 250, at(10000) + ''); assert.equal(at(30000), at(50000))
})
test('step average only uses days with an evening reading', () => {
  const at = (d, h) => new Date(`${d}T${h}:00`).toISOString(), days = (n, h, steps) => Array.from({ length: n }, (_, i) => { const d = E.addDays(today, -i - 1); return { d, n: steps, at: at(d, h) } })
  assert.deepEqual(E.stepAvg(days(13, '21', 6000), today), { days: 13, n: null }); assert.equal(E.stepAvg(days(14, '21', 6100), today).n, 6000); assert.equal(E.stepAvg(days(20, '12', 6000), today).days, 0)
  assert.equal(E.stepAvg([...days(14, '23', 9000), { d: today, n: 10, at: at(today, '21') }], today).n, 9000)
})
test('numbers people set themselves stay put', () => {
  const p = { ...P, kcalGoal: 2450, fatGoal: 60, proGoal: 140 }; for (const x of [{}, { steps: 12000 }, { weight: 200 }]) { const T = E.targets({ ...p, ...x }); assert.deepEqual([T.kcal, T.p, T.f], [2450, 140, 60]) }
  assert.notEqual(E.targets(p).auto, 2450); assert.ok(E.targets({ ...P, weight: 130 }).p < E.targets(P).p)
})
test('yesterday is talked about as yesterday', () => {
  const y = E.addDays(today, -1), foods = d => [{ d, kcal: 1500, p: 60, c: 100, f: 60 }], c = E.checkin(y, C({ foods: foods(y), profile: { ...P, goal: 'both' } })), all = [c.head, ...c.good, ...c.bad].join(' ')
  assert.doesNotMatch(all, /today|You are|Protein is|to grow/); assert.match(all, /You were 1,\d+ calories short of your goal/); assert.match(E.checkin(today, C({ foods: foods(today) })).bad.join(' '), /You are .* to grow/)
})
test('warm ups stay short', () => {
  const b = E.LIFT['barbell-bench-press']; assert.deepEqual(E.warmup(b, 150), [[45, 10], [95, 5]]); assert.deepEqual(E.warmup(b, 145), [[45, 10], [95, 5]]); assert.deepEqual(E.warmup(b, 225), [[45, 10], [135, 5], [185, 3]]); for (let w = 75; w <= 500; w += 5) { const u = E.warmup(b, w).map(x => x[0]); assert.ok(u.every((x, i) => x < w && (!i || x > u[i - 1])), w + ':' + u) }; assert.equal(E.warmup(b, 275).length, 3); assert.equal(E.warmup(b, 150, true).length, 1); assert.equal(E.warmup(E.LIFT['dumbbell-incline-bench-press'], 50).length, 1)
})
test('every gym gets a full plan from only what it has', () => {
  for (const gymHas of [['smith', 'db', 'cable', 'stack'], ['db', 'cable'], ['db'], ['bar'], ['stack']]) for (const plan of ['A', 'B', 'C']) {
    const s = E.session(plan, C({ place: 'gym', profile: { ...P, gymHas } })), full = E.session(plan, C({ place: 'gym' })), at = gymHas + ' ' + plan; assert.equal(s.items.length, full.items.length, at); assert.equal(new Set(s.items.map(i => i.lift)).size, s.items.length, at)
    for (const i of s.items) { const l = E.LIFT[i.lift]; if (!gymHas.includes('bar')) assert.ok(l.unit !== 'bar' && l.unit !== 'ezbar' || l.id.startsWith('smith') && gymHas.includes('smith'), at + ' ' + l.id); if (!gymHas.includes('cable')) assert.notEqual(l.unit, 'cable', at + ' ' + l.id); if (!gymHas.includes('stack')) assert.ok(l.unit !== 'stack' || gymHas.includes('cable') && /pulldown|row/.test(l.id), at + ' ' + l.id) }
  }
  assert.deepEqual(E.session('A', C({ place: 'gym', profile: { ...P, gymHas: null } })), E.session('A', C({ place: 'gym' })))
})
test('rests fit the time, and big lifts keep the most', () => {
  const at = (minutes, prefs = {}, time = 0) => E.session('A', C({ place: 'gym', time, prefs, profile: { ...P, minutes } })), a = at(60), b = at(30, {}, 30)
  assert.ok(a.rest.h >= a.rest.b && a.rest.b > a.rest.s); assert.ok(b.rest.b < a.rest.b && b.rest.b >= 75 && b.rest.s >= 60); for (const m of [30, 45, 60, 75]) assert.ok(E.minutes(at(m, {}, m)) <= m + 3, m + ':' + E.minutes(at(m, {}, m)))
  const own = { h: 240, b: 200, s: 120, m: 150 }; assert.deepEqual(at(60, { rest: own }).rest, own); assert.ok(E.minutes(at(75, { rest: own })) > E.minutes({ ...at(75, { rest: own }), rest: E.REST }))
  const w = { ...a, items: a.items.map(i => ({ ...i, sets: i.sets.map(() => ({})) })) }, full = E.timeParts(w).all; w.items[0].sets[0].ok = 1; assert.equal(E.restFor(w, 0), a.rest.b); w.items[0].sets.forEach(s => s.ok = 1); assert.equal(E.restFor(w, 0), a.rest.m); assert.ok(E.timeParts(w).all < full)
})

test('no warm ups means less time', () => { const c = { place: 'gym', profile: { ...P, minutes: 60 }, prefs: { rest: E.REST } }, a = E.session('A', C(c)), b = E.session('A', C({ ...c, prefs: { ...c.prefs, nowarm: true } })); assert.ok(b.nowarm && E.timeParts(b).warm === 0 && E.timeParts(a).warm > 0) })

test('a day of lifting adds up, and compares with last time', () => { const y = E.addDays(today, -7), S = (w, r) => ({ w, r, ok: 1 }), W = (id, d, start, items) => ({ id, d, start, end: start + 30 * 6e4, done: true, v: 2, plan: 'A', items: items.map(([lift, ...sets]) => ({ lift, sets })) }), t = Date.now()
  const past = W('p', y, t - 7 * 864e5, [['barbell-bench-press', S(140, 8)]]), one = W('a', today, t - 7e6, [['barbell-bench-press', S(145, 8), S(145, 7)], ['dumbbell-curl', S(30, 10)]]), two = W('b', today, t - 3e6, [['dumbbell-curl', S(30, 11)]])
  assert.equal(E.liftDay([past], today), null); const a = E.liftDay([past, one], today); assert.equal(a.sets, 3); assert.equal(a.mins, 30); assert.match(a.lifts[0].say, /^5 lb heavier/); assert.equal(a.lifts[1].say, 'First time'); const b = E.liftDay([past, one, two], today); assert.equal(b.sets, 4); assert.equal(b.mins, 60); assert.equal(b.lifts.length, 2); assert.ok(b.works.length) })
test('yesterday keeps what you ate', () => { const d = E.addDays(today, -1), c = E.checkin(d, C({ foods: [{ d, name: 'Chicken', kcal: 600, p: 60, c: 40, f: 20 }, { d, name: 'Apple', kcal: 90, p: 0, c: 24, f: 0 }] })); assert.equal(c.ate.kcal, 690); assert.deepEqual(c.ate.top, ['Chicken']) })

test('supersets: only when asked for, only on short days, and never the big lifts', () => {
  const at = (k, time, supersets, more = {}) => E.session(k, C({ place: k.length > 1 ? 'home' : 'gym', time, prefs: { supersets }, profile: { ...P, minutes: 60, home: ['db', 'kb'], ...more } })), two = s => s.items.filter(i => i.pair)
  for (const k of ['A', 'B', 'C', 'HA', 'HB']) { for (const v of [undefined, false]) assert.equal(two(at(k, 30, v)).length, 0); assert.equal(two(at(k, 60, true)).length, 0)
    for (const m of [20, 30, 45]) { const s = at(k, m, true), x = two(s).map(i => E.LIFT[i.lift]); assert.equal(x.length, 2, k + m); assert.ok(x.every(l => E.restKind(l.id) === 's')); assert.equal(x[0].unit.replace('db1', 'db'), x[1].unit.replace('db1', 'db')); assert.notEqual(x[0].m[0][0], x[1].m[0][0]); assert.equal(two(s)[0].sets.length, two(s)[1].sets.length); assert.ok(s.items.filter(i => !i.pair).length >= 2); assert.ok(E.minutes(s) <= m + 3, k + m + ':' + E.minutes(s)) } }
  assert.ok(E.couldPair('A', C({ place: 'gym', time: 30, prefs: {}, profile: P }))); assert.ok(E.couldPair('B', C({ place: 'gym', time: 0, prefs: {}, profile: { ...P, minutes: 30 } }))); assert.ok(!E.couldPair('A', C({ place: 'gym', time: 60, prefs: {}, profile: P })))
  const own = E.session('A', C({ place: 'gym', time: 30, prefs: { supersets: true, plans: { A: [{ lift: 'barbell-bench-press', sets: 3 }, { lift: 'dumbbell-curl', sets: 3 }] } }, profile: P })); assert.equal(two(own).length, 0)
})
test('a superset goes back and forth, and rests after the pair', () => {
  const w = { rest: { h: 120, b: 90, s: 60, m: 90 }, items: [{ lift: 'dumbbell-curl', pair: 1, sets: [{}, {}] }, { lift: 'dumbbell-rear-delt-fly', pair: 1, sets: [{}, {}] }, { lift: 'lat-pulldown', sets: [{}] }] }, seen = []
  let n = E.nextSet(w); while (n) { const [i, s] = n; w.items[i].sets[s].ok = 1; seen.push(`${i}${s}:${E.restFor(w, i)}`); n = E.after(w, i); assert.deepEqual(n, E.nextSet(w)) }
  assert.deepEqual(seen, ['00:0', '10:60', '01:0', '11:90', '20:90'])
  const late = { items: [{ lift: 'lat-pulldown', sets: [{}, {}] }, { lift: 'dumbbell-curl', sets: [{ ok: 1 }, {}] }] }; assert.deepEqual(E.after(late, 1), [1, 1]) // stays on the lift you are on
})
test('how long since each muscle was worked', () => {
  const W = (d, lift, n) => ({ d: E.addDays(today, d), done: true, plan: 'B', items: [{ lift, sets: Array.from({ length: n }, () => ({ w: 10, r: 10, ok: 1 })) }] }), r = E.recency([W(-2, 'dumbbell-curl', 3), W(-6, 'dumbbell-curl', 3), W(-20, 'seated-leg-curl', 3)], today), of = m => r.find(x => x.m === m).days
  assert.equal(of('Biceps'), 2); assert.equal(of('Hamstrings'), null); assert.equal(E.recency([W(-1, 'dumbbell-curl', 1)], today).find(x => x.m === 'Biceps').days, null)
})

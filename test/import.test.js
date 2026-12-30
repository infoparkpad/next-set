import test from 'node:test'; import assert from 'node:assert/strict'; import { readWorkouts, readSets, readDate, match, showSets, typedSets, mergeDays, fixUnits } from '../src/import.js'
const T = '2026-12-28', go = t => readWorkouts(t, T).map(w => [w.d, ...w.items.map(i => `${i.lift}: ${showSets(i.sets)}`)])
test('reply from Claude', () => assert.deepEqual(go('2026-12-24\nBench press: 135x8, 135x8, 140x6\nLat pulldown: 120x10, 120x9\n\n2026-12-20\nRomanian deadlift: 185x8, 185x8\nPull-up: 8 reps, 7 reps'), [['2026-12-24', 'barbell-bench-press: 135x8, 135x8, 140x6', 'lat-pulldown: 120x10, 120x9'], ['2026-12-20', 'barbell-romanian-deadlift: 185x8, 185x8', 'pull-ups: 8 reps, 7 reps']]))
test('Strong style', () => assert.deepEqual(go('Push Day\nThursday, December 24, 2026 at 6:12 PM\n1h 2m  8,450 lb  3 PRs\nBench Press (Barbell)\nSets  1RM\n1  135 lb × 8  168\nW  45 lb × 10\n2  135 lb × 8 @ 8\nLateral Raise (Dumbbell)\n1  20 lb × 15\n2  20 lb × 14\nNotes'), [['2026-12-24', 'barbell-bench-press: 135x8, 135x8', 'dumbbell-lateral-raise: 20x15, 20x14']]))
test('Hevy style table uses today, not last time', () => assert.deepEqual(go('Lat Pulldown (Cable)\nRest Timer: 2min\nSET  PREVIOUS  LBS  REPS\n1  120lbs x 10  125  10  ✓\n2  120lbs x 9  125  9  ✓\nIncline Bench Press (Dumbbell)\n1  -  50  10\n2  -  50  9'), [[null, 'lat-pulldown: 125x10, 125x9', 'dumbbell-incline-bench-press: 50x10, 50x9']]))
test('notes', () => assert.deepEqual(go('12/22\nsquat 3x5 225\nbench 3 x 8 @ 135\nDB curls 30 x 12, 30x10\nrdl 185 lbs for 8\npushups 3x20\nleg press 3 sets of 10 at 270 lbs'), [['2026-12-22', 'barbell-squat: 225x5, 225x5, 225x5', 'barbell-bench-press: 135x8, 135x8, 135x8', 'dumbbell-curl: 30x12, 30x10', 'barbell-romanian-deadlift: 185x8', 'push-up: 20 reps, 20 reps, 20 reps', 'machine-leg-press: 270x10, 270x10, 270x10']]))
test('exports', () => {
  assert.deepEqual(go('Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps\n2026-12-20 18:01:02,"Legs, heavy",1h,"Squat (Barbell)",1,225,5\n2026-12-20 18:01:02,"Legs, heavy",1h,"Squat (Barbell)",W,135,5\n2026-12-22 18:00:00,Push,1h,Bench Press (Barbell),1,135,8'), [['2026-12-20', 'barbell-squat: 225x5'], ['2026-12-22', 'barbell-bench-press: 135x8']])
  assert.deepEqual(go('"title","start_time","end_time","exercise_title","set_index","set_type","weight_kg","reps"\n"Push","24 Dec 2026, 18:00","24 Dec 2026, 19:00","Bench Press (Barbell)","0","warmup","20","10"\n"Push","24 Dec 2026, 18:00","24 Dec 2026, 19:00","Bench Press (Barbell)","1","normal","60","8"'), [['2026-12-24', 'barbell-bench-press: 132.5x8']])
})
test('history list with the best set', () => assert.deepEqual(go('Dec 23\n3 × Bench Press (Barbell)  135 lb × 8\n2 × Leg Extension (Machine)  110 lb × 12'), [['2026-12-23', 'barbell-bench-press: 135x8, 135x8, 135x8', 'machine-leg-extension: 110x12, 110x12']]))
test('overlapping screenshots do not count sets twice', () => assert.deepEqual(go('Bench Press\n1 135 lb x 8\n2 135 lb x 7\nBench Press\n1 135 lb x 8\n2 135 lb x 7\n3 135 lb x 6'), [[null, 'barbell-bench-press: 135x8, 135x7, 135x6']]))
test('an ordinary deadlift is never taken for a Romanian one, and nonsense is not guessed', () => { for (const n of ['Deadlift (Barbell)', 'Sumo Deadlift', 'Running', 'Yoga flow']) assert.equal(match(n).lift, null, n); assert.equal(match('Benoh Press').lift, 'barbell-bench-press'); assert.equal(match('Hammer Curl (Dumbbell)').lift, 'dumbbell-hammer-curl'); assert.equal(match('Assisted pull up').lift, 'machine-assisted-pull-up') })
test('dates', () => { assert.equal(readDate('Mon, Dec 29', T), '2025-12-29'); assert.equal(readDate('12/24/26', T), '2026-12-24'); assert.equal(readDate('Yesterday, 6 PM', T), '2026-12-27'); assert.equal(readDate('Bench 3/4 rom', T) === '2026-12-28', false) })
test('light weights and three numbers', () => { assert.equal(showSets(readSets('10 x 15, 10 x 12').sets), '10x15, 10x12'); assert.equal(showSets(readSets('22.5 lb x 12').sets), '22.5x12'); assert.equal(showSets(readSets('8 reps @ 135 lb').sets), '135x8') })
test('pictures without dates stay separate unless they carry on', () => {
  assert.equal(readWorkouts('Bench Press\n1 135 lb x 8\n\f\nSquat\n1 185 lb x 5', T).length, 2)
  assert.deepEqual(go('Bench Press\n1 135 lb x 8\n2 135 lb x 7\n\f\n3 135 lb x 6\nBench Press\n3 135 lb x 6\nSquat\n1 185 lb x 5').length, 1)
})
test('typed sets', () => { assert.deepEqual(typedSets('5x10, 135 x 8,12 reps'), [{ w: 5, r: 10 }, { w: 135, r: 8 }, { w: null, r: 12 }]); assert.equal(typedSets('abc'), null) })
test('nothing is saved twice', () => {
  const s = [{ w: 135, r: 8 }], a = [{ d: T, items: [{ lift: 'barbell-bench-press', sets: s }] }, { d: T, items: [{ lift: 'barbell-squat', sets: s }] }]
  assert.equal(mergeDays(a, []).length, 1); assert.deepEqual(mergeDays(a, [{ done: true, d: T, items: [{ lift: 'barbell-bench-press' }] }])[0].items.map(i => i.lift), ['barbell-squat'])
})
test('misread pounds from real picture text', () => {
  for (const [a, b] of [['1 1351b x8', '135x8'], ['275%5', '275x5'], ['2 135lbx7', '135x7'], ['3 130Ibx8', '130x8'], ['2 85Ilbx6', '85x6'], ['2 201Ib x13', '20x13'], ['1 851Ib x 8', '85x8'], ['20 1b x 15', '20x15'], ['1 22.5 lb x 12', '22.5x12'], ['1 185 lb x 11', '185x11'], ['1 110 Ib x 10', '110x10']]) assert.equal(showSets(readSets(fixUnits(a)).sets), b, a)
  assert.equal(showSets(readSets('RDL 185 x 8,185 x 8').sets), '185x8, 185x8')
  assert.deepEqual(go('Dec 24\nTh 2m 8,450 lb 3 PRs\nBench Press\n1 135 lb x 8'), [['2026-12-24', 'barbell-bench-press: 135x8']])
})
test('a lift whose numbers were unreadable is shown, not dropped', () => { const w = readWorkouts('12/22\nsquat 3x5 225\nDeadlift 275%5', T)[0]; assert.equal(w.items.length, 2); assert.equal(w.items[1].name, 'Deadlift') })
test('last time is never taken for today', () => {
  const h = 'Lat Pulldown (Cable)\nSET PREVIOUS LBS REPS\n', r = l => readWorkouts(h + l, T)[0].items[0]
  for (const e of ['✓', 'Vv', 'v', '', 'VY |']) assert.equal(showSets(r('1     115lbs x 10       125       10      ' + e).sets), '125x10', e)
  for (const l of ['1 115lbs x 10', '2 15lbs x 9 125', '1 115lbs x 10 l25 1O']) { const x = r(l); assert.equal(x.sets.length, 0, l); assert.ok(x.lost) }
})
test('the two leg presses stay apart', () => assert.deepEqual(go('12/22\nseated leg press 3x10 180').map(x => x[1].split(':')[0]).concat(go('12/22\nleg press 3x10 270').map(x => x[1].split(':')[0])), ['seated-leg-press', 'machine-leg-press']))

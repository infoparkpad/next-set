// All the decisions the app makes. No screens and no storage in here, so it can be tested on its own.
import { LIFTS, MUSCLES } from './lifts.js'
import { IDEAS } from './foods.js'
export { MUSCLES }
export const LIFT = Object.fromEntries(LIFTS.map(l => [l.id, l]))
export const WEIGHTED = new Set(['bar', 'db', 'db1', 'stack', 'cable', 'plate', 'kb', 'ezbar'])
const DAY = 864e5
export const day = (t = new Date()) => { t = new Date(t); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }
const noon = d => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n, 12) }
export const addDays = (d, n) => { const t = noon(d); t.setDate(t.getDate() + n); return day(t) }
export const between = (a, b) => Math.round((noon(b) - noon(a)) / DAY)
export const monday = d => addDays(d, -((noon(d).getDay() + 6) % 7))
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0
const byDate = (a, b) => a.start - b.start

/* ---------- strength ---------- */
export const e1rm = (w, reps, left = 0) => w * (1 + Math.min(reps + left, 20) / 30)
export function history(workouts, id) {
  return workouts.filter(w => w.done).sort(byDate).flatMap(w => {
    const x = w.items.find(i => i.lift === id), sets = x ? x.sets.filter(s => s.ok) : []
    return sets.length ? [{ d: w.d, sets }] : []
  })
}
const best = sets => Math.max(...sets.map(s => e1rm(s.w, s.r, s.left ?? 1)))
const LOWER = new Set(['squat', 'quads', 'hinge', 'hams', 'glutes', 'calves', 'swing'])
const START = { male: { new: .6, some: .8, mid: 1.05, adv: 1.3 }, female: { new: .35, some: .5, mid: .68, adv: .88 } }

/** Best guess of a 1-rep max on a lift from everything else that has been lifted, or from bodyweight. */
export function predict(id, ctx) {
  const lift = LIFT[id]; if (!lift.r) return null
  const m = lift.m[0][0], known = []
  for (const l of LIFTS) {
    if (!l.r || l.id === id) continue
    const h = history(ctx.workouts, l.id).slice(-3); if (!h.length) continue
    known.push({ l, idx: Math.max(...h.map(x => best(x.sets))) / l.r })
  }
  for (const [k, v] of Object.entries(ctx.profile.known || {})) if (v?.w && v?.r && k !== id && !known.some(x => x.l.id === k)) known.push({ l: LIFT[k], idx: e1rm(v.w, v.r, 1) / LIFT[k].r })
  const self = ctx.profile.known?.[id]
  if (self?.w && self?.r) return { max: e1rm(self.w, self.r, 1), from: 'what you told me you lift' }
  if (known.length) {
    let sum = 0, tot = 0, top = null
    for (const { l, idx } of known) {
      const same = l.g === lift.g ? 8 : l.m[0][0] === m ? 5 : LOWER.has(l.g) === LOWER.has(lift.g) ? 1.5 : .3
      sum += same * idx; tot += same; if (!top || same > top.same) top = { same, l }
    }
    return { max: sum / tot * lift.r, from: `your ${top.l.name.toLowerCase()}`, src: top.l.id }
  }
  const p = ctx.profile
  if (!p.weight) return null
  return { max: p.weight * START[p.sex || 'male'][p.level || 'some'] * lift.r, from: 'your bodyweight and experience' }
}

// These need two of the same weight. The rest can be done with one.
const PAIR = new Set(['dumbbell-bench-press', 'dumbbell-incline-bench-press', 'dumbbell-chest-fly', 'chest-supported-dumbbell-row', 'deficit-dumbbell-romanian-deadlift', 'dumbbell-seated-overhead-press', 'dumbbell-rear-delt-fly', 'kettlebell-gorilla-row'])
/** The weights at home that work for this lift, or null when they were never asked for. */
export function own(lift, p) {
  if (lift.unit === 'kb') { const k = p.homeKb; return !k ? p.homeWeights || null : PAIR.has(lift.id) ? [...new Set(k.filter((x, i) => k.indexOf(x) !== i))] : [...new Set(k)] }
  if (lift.unit === 'db' || lift.unit === 'db1') return !p.homeDb ? p.homeWeights || null : [...new Set([...p.homeDb, ...(PAIR.has(lift.id) ? [] : p.homeDb1 || [])])].sort((a, b) => a - b)
  return null
}
/** Reads "25, 35, 35", "5 to 50" or "16 kg" into pounds. */
export function readWeights(text) {
  const kg = /kg|kilo/i.test(text) ? 2.2046 : 1, out = []
  for (const m of String(text).matchAll(/(\d+(?:\.\d+)?)(?:\s*(?:lbs?|kgs?)?\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?/gi)) { const a = +m[1], b = +m[2]; if (b > a) for (let x = a; x <= b + .01 && out.length < 60; x += 5 / (kg > 1 ? 2 : 1)) out.push(x); else out.push(a, ...(b ? [b] : [])) }
  return out.map(x => kg > 1 ? Math.round(x * kg) : x).filter(x => x > 0 && x < 300).sort((a, b) => a - b)
}
const step = (lift, w) => ({ bar: ['squat', 'hinge', 'glutes'].includes(lift.g) ? 10 : 5, ezbar: 5, db: 5, db1: 5, cable: w < 30 ? 2.5 : 5, stack: w < 60 ? 5 : 10, plate: 10, kb: 5, assist: 10 }[lift.unit] || 0)
/** The next weight up. Light dumbbells go up by 2.5 if this person has ever used a half size, like 12.5. */
export const jump = (l, w, ctx) => ['db', 'db1'].includes(l.unit) && w < 30 && ctx.workouts.some(x => x.items.some(i => ['db', 'db1'].includes(LIFT[i.lift]?.unit) && i.sets.some(s => s.w % 5 === 2.5))) ? 2.5 : step(l, w)
/** Rounds down to a weight that exists: the bar, the gym's jumps, or what is at home. */
export function fit(lift, w, home) {
  if (home?.length && ['db', 'db1', 'kb'].includes(lift.unit)) { const own = [...home].sort((a, b) => a - b); return own.filter(x => x <= w + .01).pop() ?? own[0] }
  const s = { bar: 5, ezbar: 5, db: 5, db1: 5, cable: 2.5, stack: 5, plate: 5, kb: 5 }[lift.unit] || 5
  return Math.max({ bar: 45, ezbar: 20, db: 5, db1: 5, kb: 10, plate: 0, stack: 5, cable: 2.5 }[lift.unit] ?? 0, Math.floor(w / s + 1e-6) * s)
}
const SHAPES = [[5, 8], [6, 10], [8, 12], [10, 15], [12, 20]]
/** The rep range for this person on this lift: what they chose, else what they really do, else the usual one. */
export function range(id, ctx) {
  const l = LIFT[id], own = ctx.prefs?.like?.[id]?.reps, usual = { lo: l.lo, hi: l.hi }
  if (own) return { lo: own[0], hi: own[1], by: 'you' }
  if (!WEIGHTED.has(l.unit) || ctx.place === 'home') return usual
  const h = history(ctx.workouts.filter(w => !w.light), id).slice(-4); if (h.length < 3) return usual
  // Every one of the last few sessions has to be outside the usual range, so one odd day changes nothing.
  const mid = h.map(x => { const r = work(x.sets).map(s => s.r).sort((a, b) => a - b); return r[r.length >> 1] }), all = [...mid].sort((a, b) => a - b), m = all[all.length >> 1]
  if (!mid.every(r => r > l.hi + 1) && !mid.every(r => r < l.lo - 1)) return usual
  const far = ([a, b]) => Math.abs((a + b) / 2 - m), [lo, hi] = [...SHAPES].sort((a, b) => far(a) - far(b))[0]
  return { lo, hi, by: 'habit', does: m }
}
/** How this person's real first tries compare with the sets suggested to them. 1 means they did about what was suggested. */
export function aim(ctx) {
  const a = ctx.workouts.filter(w => w.done && !w.light).sort(byDate).flatMap(w => w.items.filter(i => i.guess > 0 && i.sets.some(s => s.ok && s.w > 0)).map(i => best(i.sets.filter(s => s.ok)) / i.guess)).slice(-6)
  return a.length < 2 ? 1 : Math.max(.8, Math.min(1.2, mean(a)))
}
const doneToday = (id, ctx) => ctx.workouts.some(w => w.done && w.d === ctx.today && w.items.some(i => i.lift === id && i.sets.some(s => s.ok)))
/** What a lift was like last time, in words: 3 x 10 at 15 lb. */
const said = sets => { const s = work(sets), r = s.map(x => x.r); return `${r.every(x => x === r[0]) && r.length > 1 ? `${r.length} × ${r[0]}` : r.join(', ')} at ${s[0].w} lb` }
/**
 * The choice to offer before the first set: the default, and the step they could take if they feel up to it.
 * Null when there is nothing real to choose, so it doesn't ask for the sake of asking.
 */
export function offer(id, ctx) {
  const l = LIFT[id], g = suggest(id, ctx), c = ctx.prefs?.say?.[id]; if (!WEIGHTED.has(l.unit) || !(g.w > 0) || ctx.feel === 'low' || c?.d === ctx.today || g.chose) return null
  const home = ctx.place === 'home' ? own(l, ctx.profile) : null, sort = home?.length ? [...home].sort((a, b) => a - b) : null
  const up = w => sort ? sort.find(x => x > w) : w + jump(l, w, ctx), down = w => { const x = sort ? sort.filter(y => y < w).pop() : jump(l, w, ctx) === 2.5 ? w - 2.5 : fit(l, w - step(l, w - .1)); return x > 0 && x < w ? x : null }
  const at = w => w && { w, r: w === g.w ? g.r : Math.max(range(id, ctx).lo, repsAt(id, w, ctx)?.r ?? g.r) }
  if (g.kind === 'guess') return { ask: `Does ${g.w} lb sound right?`, less: at(down(g.w)), same: at(g.w), more: at(up(g.w)) }
  if (g.kind === 'gap') return g.was > g.w ? { ask: `Feel fine going back to ${g.was} lb?`, same: at(g.w), more: { w: g.was, r: range(id, ctx).lo } } : null
  if (g.kind === 'up') return { ask: `Comfortable going up to ${g.w} lb?`, less: { w: g.was, r: g.low, stay: 1 }, same: at(g.w) }
  if (g.kind === 'wait') return { ask: `Ready to try ${up(g.w)} lb?`, same: at(g.w), more: { w: up(g.w), r: range(id, ctx).lo } }
  const { lo, hi } = range(id, ctx), w = up(g.w), near = repsAt(id, w, ctx)
  if (g.kind === 'hold' && w && g.low >= (lo + hi) / 2 && g.left !== 0 && near && near.raw >= lo - 4) { const r = Math.max(lo - 2, Math.min(lo, near.raw)); return { ask: `Want to try ${w} lb instead? Expect about ${r} reps. Only if you're comfortable with it.`, same: at(g.w), more: { w, r } } }
  return null
}
/** Between sets: what the last set said about the next one. */
export function nextStep(id, sets, ctx) {
  const l = LIFT[id], s = sets.filter(x => x.ok).at(-1); if (!s || !WEIGHTED.has(l.unit) || !(s.w > 0) || ctx.feel === 'low') return null
  const home = ctx.place === 'home' ? own(l, ctx.profile) : null, sort = home?.length ? [...home].sort((a, b) => a - b) : null, { lo } = range(id, ctx), c = ctx.prefs?.say?.[id], goal = c?.d === ctx.today && c.r ? Math.min(lo, c.r) : lo // someone who went heavier was told to expect fewer
  if (s.left >= 3 && s.r >= goal) { const w = sort ? sort.find(x => x > s.w) : s.w + jump(l, s.w, ctx); return w ? { a: 'more', w, r: Math.max(lo, Math.min(s.r, repsAt(id, w, ctx, sets)?.r ?? lo)), now: s.w } : null }
  if (s.r < goal - 1 && !(s.left >= 2)) { const w = sort ? sort.filter(x => x < s.w).pop() : fit(l, Math.min(s.w * .9, s.w - .1)); return w > 0 && w < s.w ? { a: 'less', w, r: lo, now: s.w } : null }
  return null
}
/** The weight to use now. On a run-down day everything is about 10% lighter, and that day never counts against progress. */
export function suggest(id, ctx) {
  const n = ctx.prefs?.nudge?.[id], c = ctx.prefs?.say?.[id], { lo, hi } = range(id, ctx), over = doneToday(id, ctx)
  if (c?.w && c.d === ctx.today && !over && ctx.feel !== 'low') return { w: c.w, r: c.r, chose: c.a, why: c.a === 'more' ? `You chose ${c.w} lb today. Go back down if your form slips.` : c.a === 'less' ? `You chose ${c.w} lb today. That's fine. Aim for clean reps.` : `You said ${c.w} lb feels right.` }
  if (n?.w && n.d === ctx.today && !over && ctx.feel !== 'low') return { w: n.w, chose: n.a, r: n.a === 'up' ? lo : hi, why: n.a === 'up' ? `You chose to try ${n.w} lb today. If you miss reps, it goes back to ${n.from}.` : 'Lighter on purpose. Slow reps, all the way down and up.' }
  const g = fullSuggest(id, ctx), l = LIFT[id]; if (ctx.feel !== 'low' || !WEIGHTED.has(l.unit) || !g.w) return g
  return { ...g, w: fit(l, g.w * .9, ctx.place === 'home' ? own(l, ctx.profile) : null), r: Math.max(lo, Math.min(hi, g.r)), up: false, why: 'Lighter today because you feel run down. Next time picks up where you left off.' }
}
/** About how many reps to aim for at another weight, stopping a rep or two early. `now` holds the sets already done today. Null when there is nothing to go on. */
export function repsAt(id, w, ctx, now = []) {
  const l = LIFT[id], { lo, hi } = range(id, ctx); if (!WEIGHTED.has(l.unit) || !(w > 0)) return null
  const did = now.filter(s => s.ok && s.w > 0), h = history(ctx.workouts.filter(x => !x.light), id).slice(-3), max = did.length ? best(did) : h.length ? Math.max(...h.map(x => best(x.sets))) : predict(id, ctx)?.max; if (!max) return null
  const r = Math.floor(30 * (max / w - 1) - 1.5 + 1e-6); const known = did.length || h.length // a weight guessed from other lifts is too rough to promise fewer reps than the range
  return { raw: r, r: Math.max(known ? 1 : lo, Math.min(hi, r)), heavy: r < lo - 2, light: r > hi + 3 }
}
/** No better in four sessions and three weeks, still at the same weight. */
export function stuck(h) {
  if (h.length < 4) return false
  const four = h.slice(-4), top = four.slice(1).map(x => best(x.sets))
  return between(four[0].d, four[3].d) >= 21 && Math.max(...top) <= best(four[0].sets) * 1.005 && work(four[3].sets)[0].w >= Math.max(...four.flatMap(x => x.sets.map(s => s.w))) * .97
}
/** Lighter sets to do first, for a heavy lift. Kept to one or two unless it is really heavy. `warm` means an earlier lift already worked the same muscle. */
// Loads that are quick to put on a bar: nothing, then 10s, 25s, 45s and so on.
const EASY = [45, 65, 95, 135, 185, 225, 275, 315, 365, 405], easy = x => EASY.filter(e => e <= x).pop() || 45
export function warmup(l, w, warm) {
  const r5 = x => Math.max(5, Math.round(x / 5) * 5), r = x => l.unit === 'db' ? r5(x) : Math.max(10, Math.round(x / 10) * 10)
  if (l.unit === 'bar') { if (w < 75) return []; if (warm) return [[easy(w * .75), 5]]; return w < 95 ? [[45, 10]] : w <= 185 ? [[45, 10], [easy(w * .75), 5]] : [[45, 10], [easy(Math.min(w * .62, easy(w * .83) - 1)), 5], [easy(w * .83), 3]] }
  if (!['plate', 'stack', 'db'].includes(l.unit) || w < 40) return []
  return warm || w < (l.unit === 'db' ? 60 : 180) ? [[r(w * .6), 6]] : [[r(w * .5), 8], [r(w * .75), 4]]
}
/** The sets that count: the weight used most, or the heavier one in a tie. Warm ups and lighter last sets stay out of it. */
export function work(sets) {
  const n = {}; for (const s of sets) n[s.w] = (n[s.w] || 0) + 1
  const w = +Object.keys(n).sort((a, b) => n[b] - n[a] || b - a)[0]; return sets.filter(s => s.w === w)
}
/** One much lighter day with plenty of reps doesn't mean the lift got weaker. Two in a row are taken at their word. */
const lightDay = h => { const [a, b] = h.slice(-2).map(x => work(x.sets)); return h.length > 2 && between(h.at(-2).d, h.at(-1).d) <= 21 && b[0].w > 0 && b[0].w <= a[0].w * .75 && best(b) < best(a) * .95 && Math.min(...b.map(s => s.r)) >= Math.min(...a.map(s => s.r)) }
function fullSuggest(id, ctx) {
  const lift = LIFT[id], home = ctx.place === 'home' ? own(lift, ctx.profile) : null, h = history(ctx.workouts.filter(w => !w.light), id), easy = lightDay(h), last = easy ? h.at(-2) : h.at(-1)
  const { lo, hi } = range(id, ctx)
  if (!last) {
    if (lift.unit === 'bw') return { w: 0, r: Math.round((lo + hi) / 2), why: 'First time. Stop 2 reps before you would fail.', first: true }
    if (lift.unit === 'assist') return { w: 60, r: lo, why: 'First time. This number is the help you get, so lower is harder.', first: true }
    const g = predict(id, ctx); if (!g) return { w: fit(lift, 0, home), r: lo, why: 'First time. Start light and add weight until it feels like work.', first: true }
    const k = aim(ctx), top = g.max * k, w = fit(lift, top / (1 + (lo + 3) / 30) * .9, home), src = g.src && history(ctx.workouts, g.src).slice(-3).sort((a, b) => best(b.sets) - best(a.sets))[0], learned = k > 1.05 ? ' You usually lift more than I guess, so I went a bit higher.' : k < .95 ? ' You usually lift less than I guess, so I went a bit lower.' : ''
    return { w, r: Math.max(lo, Math.min(Math.round((lo + hi) / 2), Math.floor(30 * (top / Math.max(w, 1) - 1) - 3))), kind: 'guess', why: `${src ? `First time here. On ${LIFT[g.src].name.toLowerCase()} you did ${said(src.sets)}. My guess for this one is ${w} lb, a little light to be safe.` : `My guess from ${g.from}, a little light to be safe.`}${learned}`, first: true }
  }
  const did = lift.unit === 'bw' ? last.sets : work(last.sets), w = did[0].w, reps = did.map(s => s.r), low = Math.min(...reps), gap = between(last.d, ctx.today), left = did.at(-1).left
  if (lift.unit === 'bw') return { w: 0, r: low >= hi ? low + 1 : low + 1, why: low >= hi ? 'You passed the top of the range. Slow the way down or move to a harder version.' : `You got ${reps.join(', ')} last time. Beat your lowest set by one.` }
  const healed = Object.entries(ctx.prefs?.back || {}).find(([k, d]) => last.d <= d && between(d, ctx.today) <= 28 && HURTS[k]?.split(' ').includes(id))
  if (healed && WEIGHTED.has(lift.unit)) return { w: fit(lift, w * .9, home), r: lo, why: `First time back since your ${bodyPart(healed[0])} hurt. Start a little lighter.` }
  // A close cousin done lately, like a close grip pulldown, means the muscle never had time off.
  const kept = gap > 21 && gap <= 60 && LIFTS.some(l => l.g === lift.g && l.id !== id && history(ctx.workouts, l.id).some(x => between(x.d, ctx.today) <= 21))
  if (gap > 21 && !kept) return { w: lift.unit === 'assist' ? w + 10 : fit(lift, w * .9, home), r: lo, kind: 'gap', was: w, why: `It has been ${gap} days. Come back a little lighter.` }
  if (home?.length && !home.includes(w)) { const g = fit(lift, w, home), max = Math.max(...did.map(s => e1rm(s.w, s.r))); return { w: g, r: Math.max(lo, Math.min(hi + 5, Math.floor(30 * (max / g - 1)) - 2)), why: `You used ${w} lb last time. This is the closest you have at home.` } }
  if (lift.unit === 'assist') return low >= hi ? { w: Math.max(0, w - 10), r: lo, why: 'You hit every rep, so take 10 lb of help away.' } : { w, r: Math.min(hi, low + 1), why: `Last time: ${reps.join(', ')}. Add a rep.` }
  if (WEIGHTED.has(lift.unit) && low < hi && stuck(h)) return { w: fit(lift, w * .85, home), r: hi, stuck: true, why: `No change in ${Math.round(between(h.at(-4).d, last.d) / 7)} weeks. Go lighter for more reps, then build back up past ${w} lb.` }
  if (low >= hi || (low >= lo && left >= 3)) {
    const next = home?.length && ['db', 'db1', 'kb'].includes(lift.unit) ? [...home].sort((a, b) => a - b).find(x => x > w) : w + jump(lift, w, ctx)
    const no = ctx.prefs?.say?.[id]?.no || 0
    if (next && no >= 2) return { w, r: Math.min(hi, low + 1), kind: 'wait', low, why: `You did ${reps.join(', ')} at ${w} lb. You've stayed here the last ${no} times, so I'll keep it until you say you're ready.` }
    if (next) return { w: next, r: lo, up: true, kind: 'up', was: w, low: Math.min(hi, low), why: low >= hi ? `You got ${reps.join(', ')} at ${w} lb. Time to go up.` : `Your last set was easy at ${w} lb. Time to go up.` }
    return { w, r: low + 1, why: 'This is your heaviest weight at home. Keep adding reps and slow the way down.' }
  }
  const n = ctx.prefs?.nudge?.[id]
  if (n?.a === 'up' && n.d === last.d && low < lo && w > n.from) return { w: n.from, r: lo, why: `${w} lb was a bit much last time. Back to ${n.from} and build from there.` }
  const prev = h.at(-2)
  if (low < lo && prev && Math.min(...work(prev.sets).map(s => s.r)) < lo && work(prev.sets)[0].w === w) return { w: Math.max(fit(lift, w * .9, home), ...(home ? [] : h.flatMap(x => x.sets.map(s => s.w)).filter(x => x < w && x >= w * .8))), r: lo, why: 'Two tough sessions in a row here. Drop a little and build back up.' }
  if (easy) return { w, r: Math.max(lo, Math.min(hi, low + 1)), why: `Last time was a light day. Before that you did ${reps.join(', ')} at ${w} lb.` }
  return { w, r: Math.max(lo, Math.min(hi, low + 1)), kind: 'hold', low, left, why: `Last time: ${reps.join(', ')} at ${w} lb. Add a rep.` }
}
/** Lifts in today's workout that don't match the rest of this person's lifts: `up` could go heavier, `form` is oddly heavy. One of each at most. */
export function nudges(s, ctx) {
  if (ctx.feel === 'low' || ctx.place !== 'gym') return {}
  const since = addDays(ctx.today, -60), sore = ctx.pains.filter(p => between(p.d, ctx.today) < 14).map(p => p.lift)
  const all = LIFTS.filter(l => l.r && WEIGHTED.has(l.unit)).map(l => ({ l, h: history(ctx.workouts.filter(w => !w.light && w.d >= since), l.id).slice(-3) })).filter(x => x.h.length).map(x => ({ ...x, max: Math.max(...x.h.map(y => best(y.sets))) }))
  // Closest lifts count most. The middle one is used, so a single odd lift can't throw it off.
  const rate = (me, list) => {
    const m = me.l.m[0][0], peers = list.filter(x => x !== me && LOWER.has(x.l.g) === LOWER.has(me.l.g)).map(x => ({ l: x.l, idx: x.max / x.l.r, k: x.l.g === me.l.g ? 3 : x.l.m[0][0] === m ? 2 : 1 })).sort((a, b) => a.idx - b.idx); if (peers.length < 2 || list.length < 4) return { peers, pct: 0 }
    let t = 0; const half = peers.reduce((a, p) => a + p.k, 0) / 2; return { peers, pct: me.max / me.l.r / peers.find(p => (t += p.k) >= half).idx }
  }
  // An oddly heavy lift is not proof that the others are light.
  // It has to stand out from the whole upper or lower body, since one weak lift can make its neighbors look heavy.
  const half = x => { const a = all.filter(y => LOWER.has(y.l.g) === LOWER.has(x.l.g)).map(y => y.max / y.l.r).sort((a, b) => a - b); return a[(a.length - 1) >> 1] }
  const odd = new Set(all.filter(x => x.max / x.l.r > half(x) * 1.3)), up = [], form = []
  for (const i of s.items) {
    const me = all.find(x => x.l.id === i.lift), n = ctx.prefs?.nudge?.[i.lift]; if (!me || me.h.length < 2 || sore.includes(i.lift)) continue
    const g = fullSuggest(i.lift, ctx), last = work(me.h.at(-1).sets), { lo } = range(i.lift, ctx), missed = Math.min(...last.map(x => x.r)) < lo
    if (n && between(n.d, ctx.today) < (n.a === 'up' && !missed ? 14 : n.a === 'good' ? 42 : 28)) continue
    let { peers, pct } = rate(me, all); if (pct < 1) ({ peers, pct } = rate(me, all.filter(x => !odd.has(x)))); if (!pct) continue
    const from = [...peers].sort((a, b) => b.k - a.k).filter(p => pct < 1 ? p.idx > me.max / me.l.r : p.idx < me.max / me.l.r).slice(0, 2).map(p => p.l.id)
    if (pct < .78 && !g.up && !g.stuck && !missed && g.w >= last[0].w && from.length) {
      const st = jump(me.l, g.w, ctx); let w = g.w + st; while (w + st <= g.w * 1.12 && e1rm(w + st, lo) <= me.max * 1.05) w += st
      if (e1rm(w, lo) <= me.max * 1.08) up.push({ lift: i.lift, w, now: g.w, from, pct })
    } else if (pct > 1.3 && odd.has(me) && from.length) form.push({ lift: i.lift, w: fit(me.l, g.w * .9), now: g.w, from, pct })
  }
  return { up: up.sort((a, b) => a.pct - b.pct)[0], form: form.sort((a, b) => b.pct - a.pct)[0] }
}
export function records(workouts, w) {
  const out = []
  for (const x of w.items) {
    const now = x.sets.filter(s => s.ok), lift = LIFT[x.lift]; if (!now.length || !lift) continue
    const past = history(workouts.filter(y => y.id !== w.id && y.start < w.start), x.lift); if (!past.length) continue
    if (WEIGHTED.has(lift.unit)) {
      const score = s => e1rm(s.w, s.r), top = now.reduce((a, b) => score(b) > score(a) ? b : a)
      if (score(top) > Math.max(...past.flatMap(p => p.sets.map(score))) + .01) out.push({ lift: x.lift, text: `${lift.name}: ${top.w} lb × ${top.r}` })
    } else if (lift.unit === 'bw') { const r = Math.max(...now.map(s => s.r)); if (r > Math.max(...past.flatMap(p => p.sets.map(s => s.r)))) out.push({ lift: x.lift, text: `${lift.name}: ${r} reps` }) }
  }
  return out
}

/* ---------- weekly muscle work ---------- */
const FOLD = { Obliques: 'Core', Abductors: 'Glutes' }
export const GOAL = Object.fromEntries(MUSCLES.map(m => [m, ['Traps', 'Forearms', 'Adductors', 'Lower Back', 'Front Delts', 'Core'].includes(m) ? 5 : ['Rear Delts', 'Calves', 'Glutes'].includes(m) ? 8 : 10]))
export function volume(workouts, from, to) {
  const v = Object.fromEntries(MUSCLES.map(m => [m, 0]))
  for (const w of workouts) if (w.d >= from && w.d <= to) for (const x of [...w.items, ...(w.also || []).filter(x => x.lift)]) {
    const n = x.sets.filter(s => s.ok || w.also?.includes(x)).length, seen = new Set(); if (!n || !LIFT[x.lift]) continue
    LIFT[x.lift].m.forEach(([name, share], i) => { const m = FOLD[name] || name; if (m in v && !seen.has(m) && share >= .5) { seen.add(m); v[m] += n * (i ? .5 : 1) } })
  }
  return v
}

/* ---------- plans ---------- */
// Star: a main lift that stays put so progress can be compared.
const PLAN = {
  A: { name: 'Push', place: 'gym', slots: 'press*3 squat*3 incline*3 quads3 sidedelt4 triceps2 calves4' },
  B: { name: 'Pull', place: 'gym', slots: 'hinge*3 pulldown*3 row*3 hams3 biceps3 reardelt3 abs4' },
  C: { name: 'Full body', place: 'gym', slots: 'squat3 ohp*3 pulldown3 glutes3 fly3 biceps2 triceps2' },
  arms: { name: 'Arms and shoulders', place: 'home', slots: 'sidedelt3 biceps3 triceps3 ohp3 calves3 reardelt2 abs2' },
  circuit: { name: 'Kettlebell circuit', place: 'home', circuit: true, slots: 'swing3 squat3 row3 ohp3 press3 carry3' },
}
const USE = { 'C-squat': 'machine-leg-press', 'C-pulldown': 'neutral-grip-lat-pulldown', 'A-quads': 'machine-leg-extension', 'C-fly': 'cable-pec-fly' }
const isHomeGym = k => /^H[ABC]$/.test(k) // a gym day done at home
export const planName = k => isHomeGym(k) ? `${PLAN[k[1]].name} at home` : PLAN[k]?.name || 'Workout'
export const slotsOf = k => PLAN[k].slots.split(' ').map(s => { const [, g, star, n] = s.match(/^([a-z]+)(\*?)(\d)$/); return { key: `${k}-${g}`, g, main: !!star, sets: +n } })
const SIDE = { A: 'press incline fly ohp sidedelt triceps squat quads calves'.split(' '), B: 'hinge pulldown row hams glutes biceps reardelt abs swing carry'.split(' ') }
const fits = (k, g) => !SIDE[k] || SIDE[k].includes(g)
/** The name for a workout already done. Gym days from before Push and Pull were a mix of both. */
export const doneName = w => w.v || !/^H?[AB]$/.test(w.plan) ? planName(w.plan) : /^H/.test(w.plan) ? 'Full body at home' : 'Full body'
const MOVED = { 'A-pulldown': 'B-pulldown', 'A-hams': 'B-hams', 'B-incline': 'A-incline', 'B-quads': 'A-quads' }
export const newSlot = s => MOVED[s] || s
/** Brings choices made under the old gym days over to Push and Pull. Null when there is nothing to move. */
export function toPushPull(prefs) {
  const swap = prefs.swap || {}, plans = prefs.plans || {}, old = x => MOVED[x.slot]
  if (!Object.keys(swap).some(k => MOVED[k]) && !['A', 'B'].some(k => plans[k]?.some(old))) return null
  const out = { ...prefs, swap: Object.fromEntries(Object.entries(swap).map(([k, v]) => [newSlot(k), v])) }
  if (['A', 'B'].some(k => plans[k]?.some(old))) {
    const was = { A: 'press*3 squat*3 pulldown*3 hams3 sidedelt3 triceps2', B: 'hinge*3 incline*3 row*3 quads3 biceps3 reardelt2' }
    const list = k => plans[k] || was[k].split(' ').map(s => { const [, g, star, n] = s.match(/^([a-z]+)(\*?)(\d)$/), slot = newSlot(`${k}-${g}`); return { slot, main: !!star, lift: out.swap[slot] || USE[slot] || LIFTS.find(l => l.g === g && l.eq[0] !== 'bw').id, sets: +n } })
    const all = [...list('A'), ...list('B')].map(x => ({ ...x, slot: x.slot && newSlot(x.slot) })), side = k => all.filter((x, i) => LIFT[x.lift] && (SIDE.A.includes(LIFT[x.lift].g) ? 'A' : 'B') === k && all.findIndex(y => y.lift === x.lift) === i).sort((a, b) => !!b.main - !!a.main)
    out.plans = { ...plans, A: side('A'), B: side('B') }
  }
  return out
}
const HURTS = { hip: 'barbell-romanian-deadlift kettlebell-romanian-deadlift machine-hack-squat barbell-squat belt-squat pendulum-squat-v-squat smith-machine-squat front-squat kettlebell-goblet-squat dumbbell-goblet-squat walking-lunge dumbbell-bulgarian-split-squat front-foot-elevated-split-squat barbell-stiff-leg-deadlifts good-mornings deficit-dumbbell-romanian-deadlift trap-bar-deadlift machine-hip-abduction kettlebell-swing kettlebell-thruster',
  shoulder: 'barbell-bench-press barbell-incline-bench-press barbell-overhead-press bench-dips dumbbell-chest-fly pike-push-up',
  back: 'barbell-romanian-deadlift barbell-stiff-leg-deadlifts good-mornings trap-bar-deadlift deficit-dumbbell-romanian-deadlift kettlebell-romanian-deadlift kettlebell-swing barbell-bent-over-row pendlay-row barbell-squat front-squat kettlebell-gorilla-row',
  knee: 'sissy-squat walking-lunge front-squat barbell-squat dumbbell-bulgarian-split-squat front-foot-elevated-split-squat machine-leg-extension kettlebell-thruster',
  elbow: 'ez-bar-skullcrusher diamond-push-ups ez-bar-preacher-curl machine-preacher-curl cable-overhead-straight-bar-extensions',
}
/** What a gym can have, in plain groups. */
export const GEAR = [['bar', 'Squat rack and barbells'], ['smith', 'Smith machine'], ['db', 'Dumbbells'], ['cable', 'Cables'], ['stack', 'Weight machines'], ['plate', 'Plate loaded machines, like a hack squat']]
const EITHER = { 'lat-pulldown': ['stack', 'cable'], 'neutral-grip-lat-pulldown': ['stack', 'cable'], 'machine-seated-cable-row': ['stack', 'cable'], 'calf-press': ['stack', 'plate'], 'meadows-row': ['bar'] }
const needs = l => EITHER[l.id] || (l.id.startsWith('smith') ? ['smith'] : l.eq[0] === 'db' ? ['db'] : { bar: ['bar'], ezbar: ['bar'], cable: ['cable'], stack: ['stack'], assist: ['stack'], plate: ['plate'] }[l.unit])
/** No list means the usual gym, with all of it. */
const inGym = (l, p) => !p?.gymHas || !needs(l) || needs(l).some(x => p.gymHas.includes(x))
export function doable(l, place, profile, sore = []) {
  if (sore.includes(l.id) || (profile.hurts || []).some(h => HURTS[h]?.split(' ').includes(l.id))) return false
  if (place === 'gym') return !['bw', 'band'].includes(l.eq[0]) && l.unit !== 'kb' && inGym(l, profile)
  if (l.id === 'inverted-row' && profile.barType === 'door') return false // a doorway bar is too high to row under
  if (l.unit === 'kb' && profile.homeKb && !own(l, profile).length || /^db/.test(l.unit) && profile.homeDb && !own(l, profile).length) return false
  return l.eq.every(e => e === 'bw' || (profile.home || []).includes(e))
}
export function choices(g, place, profile, sore) {
  let c = LIFTS.filter(l => l.g === g && doable(l, place, profile, sore))
  // A small gym may have nothing for a muscle. Bodyweight comes next, and a plan spot is never left empty.
  if (!c.length && place === 'gym' && profile?.gymHas) { c = LIFTS.filter(l => l.g === g && l.eq[0] === 'bw' && doable(l, 'home', profile, sore)); if (!c.length) c = LIFTS.filter(l => l.g === g && doable(l, place, { ...profile, gymHas: null }, sore)); const d = c.filter(l => l.eq[0] === 'db'); if (d.length) c = d }
  // At home, anything with weight comes before bodyweight.
  return place === 'home' ? c.sort((a, b) => (a.unit === 'bw') - (b.unit === 'bw')) : c
}
/** Which gym day an outside workout is closest to. */
export const likePlan = (ids, days) => GYM.slice(0, days >= 3 ? 3 : 2).map(k => [k, slotsOf(k).filter(s => ids.some(id => LIFT[id]?.g === s.g)).length]).reduce((a, b) => b[1] > a[1] ? b : a)[0]
/** Whether every lift belongs on the gym day it is closest to. */
export const isSide = (ids, days) => { const k = likePlan(ids, days); return k === 'C' || ids.every(id => fits(k, LIFT[id].g)) }
/** Spots in the plan that could use a lift this person already does, where they don't do the one that's there. */
export function useMine(ctx) {
  const n = {}, out = [], sore = sorePlaces(ctx.pains, ctx.today); for (const w of ctx.workouts) if (w.done && between(w.d, ctx.today) <= 60) for (const i of w.items) n[i.lift] = (n[i.lift] || 0) + 1
  const taken = new Set()
  for (const k of ctx.profile.gymDays >= 3 ? GYM : ['A', 'B']) for (const s of slotsOf(k)) {
    const own = ctx.prefs.plans?.[k]; if (own && !own.some(x => x.slot === s.key)) continue
    const now = liftFor(s, k, ctx); if (!now || n[now.id]) continue
    const l = choices(s.g, 'gym', ctx.profile, sore).filter(x => n[x.id] && !taken.has(x.id)).sort((a, b) => n[b.id] - n[a.id])[0]; if (l) { taken.add(l.id); out.push({ slot: s.key, from: now.id, to: l.id }) }
  }
  return out
}
export const sorePlaces = (pains, today) => pains.filter(p => between(p.d, today) < 14).map(p => p.lift)
const GYM = ['A', 'B', 'C'], direct = (w, n = {}) => { for (const x of w.items) { const m = LIFT[x.lift] && main(LIFT[x.lift]); if (m) n[m] = (n[m] || 0) + x.sets.filter(s => s.ok).length } return n }
const main = l => { const m = l.m[0][0]; return FOLD[m] || m }
const pretend = (s, d) => ({ d, plan: s.plan, place: s.place, done: true, start: 9e15, items: s.items.map(i => ({ lift: i.lift, sets: i.sets.map(() => ({ ok: 1 })) })) })
/** The gym day that does the most for what the last seven days left out. Nothing waits in line. */
export function nextGym(ctx) {
  const order = (ctx.profile.gymDays || 2) >= 3 ? GYM : ['A', 'B'], done = ctx.workouts.filter(w => w.done); if (!done.length) return 'A'
  const v = volume(done, addDays(ctx.today, -6), ctx.today), tired = {}, last = k => done.filter(w => w.plan === k).map(w => w.d).sort().at(-1) || ''
  for (const w of done) if (between(w.d, ctx.today) <= 4 && w.d <= ctx.today) direct(w, tired) // still recovering, so worth less today
  const prev = done.filter(w => (GYM.includes(w.plan) || isHomeGym(w.plan)) && between(w.d, ctx.today) <= 7).sort(byDate).at(-1)?.plan.at(-1) // never the same one twice running
  const all = order.filter(k => k !== prev).map(k => { const add = volume([pretend(base(k, ctx), ctx.today)], ctx.today, ctx.today); return { k, gain: MUSCLES.reduce((t, m) => t + Math.min(add[m], Math.max(0, GOAL[m] - v[m])) / GOAL[m] * (tired[m] >= 2 ? .3 : 1), 0) } }), top = Math.max(...all.map(x => x.gain))
  return all.filter(x => x.gain >= top * .93).sort((a, b) => last(a.k) < last(b.k) ? -1 : last(a.k) > last(b.k) ? 1 : 0)[0].k
}
/** Fits a gym day to the week: extras that were just trained at home, or are already covered, make room for what is behind. */
function adapt(s, ctx) {
  const done = ctx.workouts.filter(w => w.done), v = volume(done, addDays(ctx.today, -6), ctx.today), home = {}, sore = sorePlaces(ctx.pains, ctx.today)
  for (const w of done) if (!GYM.includes(w.plan) && between(w.d, ctx.today) <= 3 && w.d <= ctx.today) direct(w, home)
  if (home['Front Delts']) home['Side Delts'] = (home['Side Delts'] || 0) + home['Front Delts'] // pressing at home is shoulder work
  const fresh = m => (home[m] || 0) >= 2, out = s.items.filter(i => !i.main && (fresh(main(LIFT[i.lift])) || v[main(LIFT[i.lift])] >= GOAL[main(LIFT[i.lift])])); if (!out.length) return s
  const items = s.items.filter(i => !out.includes(i)), added = [], more = []
  for (const x of out) {
    const now = volume([pretend({ items }, ctx.today)], ctx.today, ctx.today), need = m => 1 - (v[m] + now[m]) / GOAL[m]
    const best = 'hams glutes quads pulldown row fly incline calves sidedelt reardelt biceps triceps abs'.split(' ').filter(g => fits(s.plan, g) && !items.some(i => LIFT[i.lift].g === g)).flatMap(g => choices(g, 'gym', ctx.profile, sore).slice(0, 1)).filter(l => !fresh(main(l)) && !out.some(o => o.lift === l.id) && need(main(l)) > .3).sort((a, b) => need(main(b)) - need(main(a)))[0]
    if (best) { items.push({ slot: null, lift: best.id, sets: empty(x.sets.length) }); added.push(best.id); continue }
    // Nothing new belongs on this day, so the time goes into another set of what's behind.
    const k = items.filter(i => i.sets.length < 4 && !added.includes(i.lift) && !more.includes(i.lift)).sort((a, b) => need(main(LIFT[b.lift])) - need(main(LIFT[a.lift])))[0]
    if (k && need(main(LIFT[k.lift])) > 0) { items[items.indexOf(k)] = { ...k, sets: empty(k.sets.length + 1) }; more.push(k.lift) }
  }
  return { ...s, items, out: out.map(i => i.lift), added, more, home: out.some(i => fresh(main(LIFT[i.lift]))) }
}
export function nextHome(workouts, profile) {
  if (!(profile.home || []).includes('kb')) return 'arms'
  const last = workouts.filter(w => w.done && ['arms', 'circuit'].includes(w.plan)).sort(byDate).at(-1)
  return last?.plan === 'arms' ? 'circuit' : 'arms'
}
export function liftFor(slot, plan, ctx) {
  const place = PLAN[plan].place, sore = sorePlaces(ctx.pains, ctx.today), all = choices(slot.g, place, ctx.profile, sore)
  const want = ctx.prefs.plans?.[plan]?.find(x => x.slot === slot.key)?.lift || ctx.prefs.swap?.[slot.key] || USE[slot.key]
  if (plan === 'circuit') return all.find(l => l.id === want) || all.find(l => l.unit === 'kb') || all[0]
  return all.find(l => l.id === want) || all[0]
}
const ALT = { pulldown: ['row'], quads: ['squat'], hams: ['hinge', 'glutes'], incline: ['press'], fly: ['press'], glutes: ['hinge'], sidedelt: ['ohp', 'reardelt'], reardelt: ['row'], hinge: ['swing', 'glutes'], squat: ['quads'], row: ['pulldown'] }
const empty = n => Array.from({ length: n }, () => ({}))
/** The gym day, rebuilt from what is at home. `missing` holds the lifts with no home version. */
function atHome(plan, ctx) {
  const gym = session(plan[1], pairing(ctx) ? { ...ctx, time: 0, prefs: { ...ctx.prefs, supersets: false } } : ctx), sore = sorePlaces(ctx.pains, ctx.today), items = [], missing = []
  for (const x of gym.items) {
    const g = LIFT[x.lift].g, l = [g, ...(ALT[g] || [])].flatMap(k => choices(k, 'home', ctx.profile, sore)).sort((a, b) => (a.unit === 'bw') - (b.unit === 'bw')).find(l => !items.some(i => i.lift === l.id))
    if (l) items.push({ slot: `${plan}-${g}`, main: x.main, lift: l.id, sets: empty(3) }); else missing.push(x.lift)
  }
  return { plan, place: 'home', circuit: false, items, missing }
}
/** The person's own version of a workout. A lift that is sore or no longer possible is replaced by a similar one. */
function mine(plan, ctx) {
  const home = isHomeGym(plan), place = home ? 'home' : PLAN[plan].place, circuit = !home && !!PLAN[plan].circuit, sore = sorePlaces(ctx.pains, ctx.today), slots = home ? [] : slotsOf(plan), seen = ctx.workouts.filter(w => w.done).length, items = []
  for (const x of ctx.prefs.plans[plan]) {
    const was = LIFT[x.lift]; if (!was) continue
    const l = doable(was, place, ctx.profile, sore) ? was : choices(was.g, place, ctx.profile, sore).find(l => !ctx.prefs.plans[plan].some(i => i.lift === l.id) && !items.some(i => i.lift === l.id)); if (!l) continue
    const s = slots.find(s => s.key === x.slot)
    items.push({ slot: x.slot, main: x.main, lift: l.id, sets: empty(x.sets || (s ? seen < 4 && !s.main && !circuit ? Math.min(2, s.sets) : s.sets : 3)) })
  }
  return { plan, place, circuit, items }
}
/** A workout for today. `ctx.usual` turns the weekly adjusting off. */
export function session(plan, ctx) {
  const own = ctx.prefs?.rest, t = ctx.time || ctx.profile.minutes || 60, s = plain(plan, { ...ctx, rest: own || (t <= 30 ? SHORT : t <= 45 ? TIGHT : undefined) }); if (ctx.prefs?.nowarm) s.nowarm = true
  return s.circuit ? s : { ...s, rest: own || fitRest(s, t) }
}
function plain(plan, ctx) {
  const two = pairing(ctx) && !ctx.prefs.plans?.[plan], time = ctx.time || (two ? ctx.profile.minutes : 0) // a superset starts from the full list, then trims
  let s = base(plan, two ? { ...ctx, time: 60, rest: undefined } : ctx); if (GYM.includes(plan) && !ctx.usual) s = adapt(s, ctx)
  if (two) s = pairUp(s, ctx)
  if (ctx.feel === 'low') s = { ...s, light: true, items: s.items.map(i => ({ ...i, sets: empty(Math.max(2, i.sets.length - 1)) })) }
  return time ? trim(s, time, ctx.rest) : s
}
/** Fits the time there is. The extras go first, then a set at a time, so the big lifts are what is left. A superset is cheap, so it outlasts the third big lift. */
function trim(s, time, rest) {
  let items = s.items.map(i => ({ ...i })), cut = []
  const over = () => minutes({ ...s, rest, items }) > time + 2, pairs = items.filter(i => i.pair).length
  while (over() && items.length > 2 + pairs) { let k = items.findLastIndex(i => !i.main && !i.pair); if (k < 0) k = s.circuit ? -1 : items.findLastIndex(i => !i.pair); if (k < 0) break; cut.push(items[k].lift); items.splice(k, 1) }
  while (over() && items.some(i => i.sets.length > 2)) items = items.map(i => i.sets.length > 2 ? { ...i, sets: empty(i.sets.length - 1) } : i)
  return cut.length ? { ...s, items, cut } : { ...s, items }
}
/* Supersets, for short days and only if the person said yes. Two small lifts that don't share a muscle, done at one spot with the same gear.
   Opposite muscles lose nothing (Zhang 2025, 19 studies). Pairing big lifts cost some strength (Iversen 2024), so those stay on their own. */
const SMALL = ['biceps', 'triceps', 'sidedelt', 'reardelt'], SPOT = [l => l.unit === 'db' || l.unit === 'db1', l => l.unit === 'cable', l => l.unit === 'kb', l => l.eq[0] === 'band']
const pairing = ctx => ctx.prefs?.supersets === true && (ctx.time || ctx.profile.minutes || 60) <= 45
function pairUp(s, ctx) {
  const has = s.items.filter(i => !i.main && SMALL.includes(LIFT[i.lift].g)); if (s.circuit || !has.length) return s
  const sore = sorePlaces(ctx.pains, ctx.today), place = s.place === 'home' ? 'home' : 'gym', first = LIFT[has[0].lift].g, mates = [...new Set([...has.slice(1).map(i => LIFT[i.lift].g), { biceps: 'triceps', triceps: 'biceps', sidedelt: 'biceps', reardelt: 'biceps' }[first], ...SMALL])].filter(g => g !== first)
  const at = (g, spot) => { const all = choices(g, place, ctx.profile, sore).filter(spot).sort((a, b) => a.eq.length - b.eq.length); return all.find(l => has.some(i => i.lift === l.id)) || all[0] }
  for (const g of mates) for (const spot of SPOT) {
    const two = [at(first, spot), at(g, spot)]; if (!two[0] || !two[1]) continue
    const gone = has.filter(i => [first, g].includes(LIFT[i.lift].g)), n = Math.min(3, Math.max(2, ...gone.map(i => i.sets.length)))
    return { ...s, items: [...s.items.filter(i => !gone.includes(i)), ...two.map(l => ({ slot: gone.find(i => LIFT[i.lift].g === l.g)?.slot || null, lift: l.id, pair: 1, sets: empty(n) }))] }
  }
  return s
}
/** Would this workout get a superset if the person said yes? */
export const couldPair = (plan, ctx) => { const on = { ...ctx, prefs: { ...ctx.prefs, supersets: true } }; return pairing(on) && session(plan, on).items.some(i => i.pair) }
/** The other half of a superset, or -1. */
export const mate = (w, i) => w.circuit || !w.items[i]?.pair ? -1 : w.items.findIndex((x, k) => k !== i && x.pair === w.items[i].pair)
const pairNext = (w, a, b) => { const two = [Math.min(a, b), Math.max(a, b)], n = Math.max(...two.map(i => w.items[i].sets.length)); for (let s = 0; s < n; s++) for (const i of two) if (w.items[i].sets[s] && !w.items[i].sets[s].ok) return [i, s]; return null }
const oks = x => x.sets.filter(s => s.ok).length
/** Where to go after logging a set of lift i. */
export function after(w, i) {
  if (w.circuit) return nextSet(w); const m = mate(w, i); if (m >= 0) return pairNext(w, i, m) || nextSet(w)
  const s = w.items[i].sets.findIndex(x => !x.ok); return s >= 0 ? [i, s] : nextSet(w)
}
export function base(plan, ctx) {
  if (ctx.prefs.plans?.[plan]) return mine(plan, ctx)
  if (isHomeGym(plan)) return atHome(plan, ctx)
  const count = { 20: 3, 30: 4, 45: 5, 60: 6, 75: 7 }[Math.max(ctx.time || 0, ctx.profile.minutes || 60)] || 6, seen = ctx.workouts.filter(w => w.done).length, items = []
  const time = ctx.time || ctx.profile.minutes || 60, room = (l, n) => minutes({ plan, rest: ctx.rest || TIGHT, items: [...items, { lift: l.id, sets: empty(n) }] }) <= time + 2 // past the usual count, a lift goes in only if there is time for it
  for (const s of slotsOf(plan)) {
    const l = liftFor(s, plan, ctx); if (!l || items.some(i => i.lift === l.id)) continue
    if (items.length >= count && !PLAN[plan].circuit && !(seen >= 4 && room(l, s.sets))) break
    const sets = seen < 4 && !s.main && !PLAN[plan].circuit ? Math.min(2, s.sets) : s.sets, like = !PLAN[plan].circuit && ctx.prefs.like?.[l.id]?.sets
    items.push({ slot: s.key, main: s.main, lift: l.id, sets: Array.from({ length: like || sets }, () => ({})) })
  }
  return { plan, place: PLAN[plan].place, circuit: !!PLAN[plan].circuit, items }
}
/** Sets per muscle in a week of the plan as it stands, for the explanation of why it looks like this. */
export function planWeek(ctx) {
  const keys = GYM.slice(0, (ctx.profile.gymDays || 2) >= 3 ? 3 : 2), v = volume(keys.map(k => ({ d: ctx.today, items: base(k, { ...ctx, time: 0, feel: '' }).items.map(i => ({ lift: i.lift, sets: i.sets.map(() => ({ ok: 1 })) })) })), ctx.today, ctx.today)
  return ['Chest', 'Lats', 'Upper Back', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'].map(m => ({ m, n: v[m] }))
}
/** What to do next. In a circuit you go round; otherwise you finish one lift first. */
export function nextSet(w) {
  if (w.circuit) { const n = Math.max(...w.items.map(i => i.sets.length)); for (let s = 0; s < n; s++) for (let i = 0; i < w.items.length; i++) if (w.items[i].sets[s] && !w.items[i].sets[s].ok) return [i, s] }
  else for (let i = 0; i < w.items.length; i++) { const m = mate(w, i); if (m >= 0) { const n = pairNext(w, i, m); if (n) return n; continue } const s = w.items[i].sets.findIndex(x => !x.ok); if (s >= 0) return [i, s] }
  return null
}
/** Seconds of rest: h for squats and deadlifts, b for other big lifts, s for small ones. m is walking to the next lift and setting it up.
 *  Resting over 60 seconds builds a little more muscle and past 90 adds little (Singer 2024), so a normal day never goes under LEAST. */
export const REST = { h: 180, b: 150, s: 90, m: 90 }, LEAST = { h: 120, b: 90, s: 60 }
// A bit shorter than usual. Better than leaving a muscle out.
const TIGHT = { h: 150, b: 120, s: 75 }
// 30 minutes or less. Still over a minute, which is where muscle starts to suffer (Singer 2024).
const SHORT = { h: 90, b: 75, s: 60 }
export const restKind = id => { const g = LIFT[id].g; return ['squat', 'hinge'].includes(g) ? 'h' : ['press', 'incline', 'row', 'pulldown', 'ohp', 'quads', 'glutes'].includes(g) ? 'b' : 's' }
export function restFor(w, i) {
  if (w.circuit) return nextSet(w)?.[0] === 0 ? 75 : 15
  const r = { ...REST, ...w.rest }, x = w.items[i], m = mate(w, i); if (m >= 0) return !pairNext(w, i, m) ? r.m : oks(x) > oks(w.items[m]) ? 0 : r.s
  return x.sets.length && x.sets.every(s => s.ok) ? r.m : r[restKind(x.lift)]
}
/** Seconds still to go, by what they are spent on. About 45 seconds a set, and 90 to warm up for a main lift. */
export function timeParts(s, rest = s.rest) {
  const r = { ...REST, ...rest }, t = { lift: 0, rest: 0, move: 0, warm: 0 }
  for (const [i, x] of s.items.entries()) {
    const n = x.sets.filter(y => !y.ok).length, began = n < x.sets.length; if (!n) continue
    const two = mate(s, i); if (two >= 0) { t.lift += n * 45; if (two > i) { t.rest += n * 10; if (!began) t.move += r.m } else t.rest += (began ? n : n - 1) * r.s; continue } // straight to the other lift, then rest
    t.lift += n * 45; t.rest += (began ? n : n - 1) * r[restKind(x.lift)]
    if (!began) { t.move += r.m; if (x.main && !x.nowarm && !s.nowarm && LIFT[x.lift].unit !== 'bw') t.warm += 90 }
  }
  return { ...t, all: t.lift + t.rest + t.move + t.warm }
}
/** The usual rests, or shorter ones if that is what it takes to finish in time. */
export function fitRest(s, mins, m = REST.m) {
  if (mins <= 30) { const top = { h: 120, b: 90, s: 60 }; for (let k = 0; k < 3; k++) { const r = { m }; for (const x of ['h', 'b', 's']) r[x] = Math.max(SHORT[x], top[x] - 15 * k); if (k === 2 || timeParts(s, r).all <= mins * 60) return r } }
  let r; for (let k = 1; k > .3; k -= .05) { r = { m }; for (const x of ['h', 'b', 's']) r[x] = Math.max(LEAST[x], Math.round(REST[x] * k / 15) * 15); if (timeParts(s, r).all <= mins * 60) break }
  return r
}
/** Roughly how long it takes, with rests. */
export function minutes(s) {
  if (s.circuit) { const n = s.items.reduce((t, i) => t + i.sets.length, 0), rounds = Math.max(0, ...s.items.map(i => i.sets.length)); return Math.round((n * 55 + rounds * 60) / 60) }
  return Math.round(timeParts(s).all / 60)
}
/** The next few gym workouts, in order. No dates: people go when they can, and each one is worked out again then. */
export function queue(ctx, n = 3) {
  const out = [], from = ctx.workouts.some(w => w.done && w.d === ctx.today) ? 1 : 0; let sim = ctx
  for (let i = 0; i < n; i++) { const d = addDays(ctx.today, from + i * 2), c = { ...sim, today: d }, plan = nextGym(c); out.push(plan); sim = { ...sim, workouts: [...sim.workouts, pretend(session(plan, c), d)] } }
  return out
}
/** What to do today, and why. The gym is assumed unless the person says they are at home. */
export function today(ctx, home) {
  const done = ctx.workouts.filter(w => w.done), did = done.filter(w => w.d === ctx.today).sort(byDate).at(-1), last = done.filter(w => GYM.includes(w.plan) || isHomeGym(w.plan)).sort(byDate).at(-1), on = did ? addDays(ctx.today, 1) : ctx.today, next = nextGym({ ...ctx, today: on })
  if (did) return { kind: 'done', plan: did.plan, next, on }
  const fresh = !last || between(last.d, ctx.today) >= 2
  if (home) return fresh ? { kind: 'home', plan: 'H' + next, next, on, why: 'Built from what your week still needs, with what you have at home. Your next gym day will change to match.' } : { kind: 'home', plan: nextHome(ctx.workouts, ctx.profile), next, on, why: 'You trained yesterday, so this one is short. Your next gym day will change to match.' }
  return { kind: 'gym', plan: next, next, on, why: !done.some(w => GYM.includes(w.plan)) ? 'Your first gym day here. Start light and learn the lifts.' : 'Picked to cover what your last 7 days left out.' }
}
/** How much of the weekly muscle goal is covered, 0 to 1. */
export const covered = v => MUSCLES.reduce((t, m) => t + Math.min(1, v[m] / GOAL[m]), 0) / MUSCLES.length
/** A short home workout that would help the week, with what it adds. Null when it would not add much. */
export function bonus(ctx) {
  const p = ctx.profile, done = ctx.workouts.filter(w => w.done), since = addDays(ctx.today, -6), v = volume(done, since, ctx.today), from = covered(v)
  if (done.some(w => w.d === ctx.today)) return null
  const all = ['circuit', 'arms'].filter(k => (k !== 'circuit' || (p.home || []).includes('kb')) && !done.some(w => w.plan === k && between(w.d, ctx.today) < 2)).map(k => {
    const s = session(k, { ...ctx, place: 'home' }), add = volume([{ d: ctx.today, items: s.items.map(i => ({ lift: i.lift, sets: i.sets.map(() => ({ ok: 1 })) })) }], ctx.today, ctx.today)
    const to = covered(Object.fromEntries(MUSCLES.map(m => [m, v[m] + add[m]])))
    const helps = MUSCLES.filter(m => add[m]).sort((a, b) => Math.min(add[b], Math.max(0, GOAL[b] - v[b])) - Math.min(add[a], Math.max(0, GOAL[a] - v[a]))).slice(0, 3)
    return { plan: k, min: Math.max(5, Math.round(minutes(s) / 5) * 5), from: Math.round(from * 100), to: Math.round(to * 100), helps, n: s.items.length }
  }).filter(b => b.n && b.to - b.from >= 3)
  return all.sort((a, b) => b.to - a.to)[0] || null
}
/** One new lift a week, from a coach, for a spot that is not a main lift. Starts after four workouts. */
export function freshLift(ctx) {
  const week = monday(ctx.today), row = ctx.fresh.find(f => f.week === week); if (row) return row
  if (ctx.workouts.filter(w => w.done).length < 4) return null
  const plans = (ctx.profile.gymDays >= 3 ? ['A', 'B', 'C'] : ['A', 'B']).concat(ctx.profile.homeDays ? ['arms'] : []), out = []
  const used = new Set(plans.flatMap(p => slotsOf(p).map(s => liftFor(s, p, ctx)?.id))), old = new Set(ctx.fresh.map(f => f.lift))
  const n = { 30: 4, 45: 5, 60: 6, 75: 7 }[ctx.profile.minutes || 60]
  for (const p of plans) for (const s of slotsOf(p).slice(0, n)) if (!s.main && (!ctx.prefs.plans?.[p] || ctx.prefs.plans[p].some(x => x.slot === s.key))) for (const l of choices(s.g, PLAN[p].place, ctx.profile, sorePlaces(ctx.pains, ctx.today)))
    if (l.coach && !used.has(l.id) && !old.has(l.id)) out.push({ week, slot: s.key, lift: l.id, was: liftFor(s, p, ctx).id })
  if (!out.length) return ctx.fresh.length > 6 ? freshLift({ ...ctx, fresh: [...ctx.fresh].sort((a, b) => a.week < b.week ? -1 : 1).slice(-6) }) : null
  return { ...out[Math.floor(noon(week) / (7 * DAY)) * 7 % out.length], state: 'offer' }
}

/* ---------- food ---------- */
/** Average steps from the iPhone. A day counts only if its last reading came after 8 at night, since an earlier one is a half day. */
export function stepAvg(days, today) {
  const full = days.filter(s => s.n > 0 && s.d < today && between(s.d, today) <= 90 && new Date(s.at) >= new Date(s.d + 'T20:00')).sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 28)
  return { days: full.length, n: full.length >= 14 ? Math.max(500, Math.round(mean(full.map(s => s.n)) / 500) * 500) : null }
}
export function targets(p) {
  if (!p?.weight || !p.height || !p.age) return { kcal: 2600, p: 160, f: 80, c: 310 }
  const kg = p.weight / 2.2046, cm = p.height * 2.54, bmr = 10 * kg + 6.25 * cm - 5 * p.age + (p.sex === 'female' ? -161 : 5)
  // A step count beats a guess about the job. Sitting most of the day already covers about 4,000 steps. Past that, walking costs about
  // 0.5 kcal per kg per km more than resting (ACSM walking equation), and a step is about 0.414 of your height.
  const train = .02 * ((p.gymDays || 0) + (p.homeDays || 0)), walk = p.steps ? (Math.min(Math.max(p.steps, 1000), 30000) - 4000) * .414 * cm / 1e5 * .5 * kg : 0
  const spend = bmr * ((p.steps ? 1.35 : { desk: 1.35, mixed: 1.5, feet: 1.65 }[p.job || 'mixed']) + train) + walk
  // Surplus of 5 to 20%, smaller with more training behind you (Helms 2023, Iraki 2019).
  const extra = { bulk: spend * ({ new: .15, some: .1 }[p.level] || .07), cut: -400, both: 0 }[p.goal || 'bulk'], kcal = p.kcalGoal || Math.round((spend + extra + (p.kcalAdj || 0)) / 50) * 50
  // 1.6 to 2.2 g per kg (Morton 2018). The goal is the top, `low` is the bottom. Capped by height, since extra body fat doesn't need it.
  const lean = Math.min(p.weight, p.height * 2.9), sug = Math.round(lean / 5) * 5, low = Math.round(lean / 2.2046 * 1.6 / 5) * 5, pro = p.proGoal || sug, sugF = Math.round(kcal * .28 / 9 / 5) * 5, f = p.fatGoal || sugF
  return { kcal, p: pro, f, c: Math.max(0, Math.round((kcal - pro * 4 - f * 9) / 4 / 5) * 5), sug, low, sugF, burn: Math.round(spend / 50) * 50, auto: Math.round((spend + extra) / 50) * 50 }
}
export const sumFood = foods => foods.reduce((t, x) => ({ kcal: t.kcal + x.kcal, p: t.p + x.p, c: t.c + x.c, f: t.f + x.f, n: t.n + 1 }), { kcal: 0, p: 0, c: 0, f: 0, n: 0 })
/** Reads lines like "Chicken bowl: 650 kcal, 45p 60c 22f". */
export function readFood(text) {
  const num = re => { const m = text.match(re); return m ? Math.round(+m[1].replace(/,/g, '')) : null }, N = '(\\d[\\d,]*(?:\\.\\d+)?)'
  const label = w => num(new RegExp(`\\b${w}\\s*[:=]\\s*\\D{0,3}${N}`, 'i')), before = w => num(new RegExp(`${N}\\s*(?:g|grams)?\\s*(?:of\\s+)?${w}`, 'i'))
  const kcal = label('(?:calories|kcals?|cals?)') ?? before('(?:kcals?|cals?|calories)\\b')
  const g = (w, l) => label(w) ?? before(w + '\\b') ?? before(l + '\\b')
  const p = g('protein', 'p'), c = g('(?:carbs?|carbohydrates?)', 'c'), f = g('fat', 'f'); if (kcal === null && p === null) return null
  const name = text.split(/[:\n]|\s[-–—]\s|(?=\d[\d,]*\s*k?cal)/i)[0].trim().replace(/[*,_#]/g, '').slice(0, 60)
  return { name: name || 'Meal', kcal: kcal ?? Math.round((p || 0) * 4 + (c || 0) * 4 + (f || 0) * 9), p: p || 0, c: c || 0, f: f || 0 }
}
export function trend(weights, today, days = 21) {
  const w = weights.filter(x => between(x.d, today) <= days && x.d <= today).sort((a, b) => a.d < b.d ? -1 : 1)
  if (w.length < 2) return null
  const x = w.map(k => between(w[0].d, k.d)), y = w.map(k => k.w), mx = mean(x), my = mean(y), sxx = x.reduce((s, v) => s + (v - mx) ** 2, 0); if (!sxx) return null
  const slope = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / sxx
  return { week: slope * 7, pct: slope * 7 / my * 100, now: my + slope * (x.at(-1) - mx), n: w.length, span: x.at(-1) }
}
export function calorieChange(p, weights, today) {
  // Several weigh-ins a week read in 3 weeks. One a week needs longer, and after a change it waits until the old weights are mostly out of view.
  const since = p.kcalAdjDay ? between(p.kcalAdjDay, today) : 99, quick = trend(weights, today), slow = trend(weights, today, 35)
  const t = quick?.n >= 5 && quick.span >= 12 ? since >= 14 && quick : slow?.n >= 4 && slow.span >= 20 && since >= 28 && slow; if (!t) return null
  const [lo, hi] = { bulk: p.level === 'new' ? [.2, .7] : [.1, .5], cut: [-1, -.3], both: [-.3, .2] }[p.goal || 'bulk'], r = Math.abs(t.week).toFixed(1), dir = t.week >= 0 ? 'gaining' : 'losing'
  if (t.pct < lo) return { add: 150, text: `You're ${dir} about ${r} lb a week, which is ${p.goal === 'cut' ? 'fast' : 'slow'} for your goal. Add 150 calories a day?` }
  if (t.pct > hi) return { add: -150, text: `You're ${dir} about ${r} lb a week. ${p.goal === 'cut' ? 'That is slow for losing fat.' : 'Much of anything faster than this is fat.'} Take away 150 calories a day?` }
  return null
}
export function ideas(p, need, hour, n = 3, skip = 0) {
  const can = new Set(p.access?.length ? p.access : ['kitchen', 'store']), no = p.avoid || [], when = hour < 11 ? 'am' : hour < 21 ? 'day' : 'pm'
  const list = IDEAS.filter(i => i.at.some(a => can.has(a)) && !i.has.some(h => no.includes(h)) && (!i.when || i.when.includes(when)))
  const score = i => { let s = i.p / i.kcal * 100 * (need.p > 25 ? 2 : .6); s -= Math.abs(i.kcal - Math.max(150, Math.min(700, need.kcal))) / 60; if (need.f < 10) s -= i.f / 3; if (p.cook === 'quick') s -= i.min / 3; return s }
  const sorted = list.sort((a, b) => score(b) - score(a)); return sorted.length ? Array.from({ length: Math.min(n, sorted.length) }, (_, k) => sorted[(skip + k) % sorted.length]) : []
}

const TASTE = [['chicken', /chicken/], ['turkey', /turkey/], ['beef', /beef|steak|burger/], ['tuna', /tuna/], ['fish', /salmon|sushi|poke|\bfish|cod\b|tilapia/], ['shrimp', /shrimp/], ['eggs', /\beggs?\b|omelet/], ['oats', /\boats?\b|oatmeal|granola/], ['yogurt', /yogurt|parfait|chobani|fage|oikos/], ['cottage cheese', /cottage/], ['shakes', /shake|whey|protein powder|smoothie/], ['rice', /\brice\b|quinoa/], ['Mexican food', /burrito|taco|quesadilla|chipotle/], ['sandwiches', /sandwich|\bsub\b|wrap|melt/], ['tofu', /tofu|edamame/], ['soup', /soup|lentil/]]
const likes = name => TASTE.filter(([, r]) => r.test(name.toLowerCase())).map(([k]) => k), dayNo = d => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5)
/** Ideas for today, best first. Each recipe leads about once a week, so two nights in a row differ. One of the person's own foods comes first when it fits. */
export function dailyIdeas(p, need, hour, foods, today) {
  const n = dayNo(today), past = foods.filter(f => f.d < today && between(f.d, today) <= 45), had = {}, own = new Map(), now = new Set(foods.filter(f => f.d === today).map(f => f.name))
  for (const f of past) { likes(f.name).forEach(k => { had[k] = (had[k] || 0) + 1 }); const o = own.get(f.name); own.set(f.name, { f: !o || f.d >= o.f.d ? f : o.f, n: (o?.n || 0) + 1 }) }
  const mix = s => [...s + today].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261) % 800 / 100
  // Each idea leads once every six days and drops to the back the day after.
  const turn6 = i => (((IDEAS.findIndex(x => x.name === i.name) - n) % 6) + 6) % 6
  const fits = i => 60 * i.p / i.kcal - Math.abs(i.kcal - Math.max(150, Math.min(700, need.kcal))) / 60 - (need.f < 10 ? i.f / 3 : 0) - (p.cook === 'quick' ? i.min / 4 : 0)
  const all = ideas(p, need, hour, 99).filter(i => !now.has(i.name)).map(i => { const k = likes(i.name).sort((a, b) => (had[b] || 0) - (had[a] || 0))[0], c = had[k] || 0
    return { ...i, like: c >= 3 ? k : '', s: fits(i) + Math.min(5, c) * 4 + mix(i.name) + (5 - turn6(i)) * 60 } }).sort((a, b) => b.s - a.s)
  // A real source of protein that still fits today. With only one of these it shows every other day.
  // One of the first three is always a less obvious one, a different one each day.
  const h = all.find(i => i.hack && !turn6(i))
  if (h && !all.slice(0, 2).some(i => i.hack)) { all.splice(all.indexOf(h), 1); all.splice(1, 0, h) }
  const mine = [...own.values()].filter(({ f }) => f.kcal >= 80 && f.p * 4 / f.kcal >= .15).sort((a, b) => a.f.name < b.f.name ? -1 : 1), turn = n % Math.max(2, mine.length), pick = mine[turn]
  return pick && !now.has(pick.f.name) && pick.f.kcal <= need.kcal + 100 && !all.some(i => i.name === pick.f.name) ? [{ ...pick.f, own: pick.n }, ...all] : all
}

/* ---------- what you lifted on a day ---------- */
export function liftDay(workouts, d) {
  const ws = workouts.filter(w => w.done && !w.from && w.d === d).sort(byDate), by = new Map(), hit = {}; if (!ws.length) return null
  for (const w of ws) for (const x of w.items) { const s = x.sets.filter(s => s.ok), l = LIFT[x.lift]; if (!s.length || !l) continue; by.set(x.lift, [...(by.get(x.lift) || []), ...s]); for (const [m, k] of l.m) if (k >= .5) hit[m] = (hit[m] || 0) + k * s.length }
  if (!by.size) return null
  const lifts = [...by].map(([lift, sets]) => {
    const l = LIFT[lift], last = history(workouts.filter(w => w.d < d && !w.light), lift).at(-1)?.sets, top = a => a.reduce((x, y) => y.w > x.w || y.w === x.w && y.r > x.r ? y : x); let say = last ? 'Same as last time' : 'First time'
    if (last) { const a = top(last), b = top(sets), w = Math.round((b.w - a.w) * 10) / 10, r = b.r - a.r, was = `${Math.abs(w)} lb`; if (WEIGHTED.has(l.unit) && w) say = `${was} ${w > 0 ? 'heavier' : 'lighter'} than last time`; else if (l.unit === 'assist' && w) say = `${was} ${w < 0 ? 'less' : 'more'} help than last time`; else if (r) say = `${Math.abs(r)} ${r > 0 ? 'more' : 'fewer'} ${/Count seconds/.test(l.why) ? 'second' : 'rep'}${Math.abs(r) > 1 ? 's' : ''} on your best set` }
    return { lift, sets, say }
  })
  const mins = ws.map(w => (w.end - w.start) / 6e4), names = [...new Set(ws.map(doneName))]
  return { names, lifts, sets: lifts.reduce((n, x) => n + x.sets.length, 0), mins: mins.every(m => m >= 3) ? Math.round(mins.reduce((a, b) => a + b)) : 0, works: Object.entries(hit).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]), prs: ws.flatMap(w => records(workouts, w)).filter((p, i, a) => a.findLastIndex(q => q.lift === p.lift) === i) }
}

/** How long ago each muscle was really worked, from the last two weeks. Days is null when it wasn't. */
export function recency(workouts, today) {
  const done = workouts.filter(w => w.done && w.d <= today && between(w.d, today) <= 14).sort((a, b) => a.d < b.d ? 1 : -1).map(w => [w.d, volume([w], w.d, w.d)])
  return ['Chest', 'Lats', 'Upper Back', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'].map(m => { const hit = done.find(([, v]) => v[m] >= 1.5); return { m, days: hit ? between(hit[0], today) : null } })
}
/* ---------- daily check-in ---------- */
export function checkin(d, ctx) {
  const T = targets(ctx.profile), goal = ctx.profile.stepGoal || 8000, bulk = (ctx.profile.goal || 'bulk') !== 'cut', on = x => sumFood(ctx.foods.filter(f => f.d === x)), t = on(d)
  const steps = ctx.steps.find(s => s.d === d)?.n, w = ctx.workouts.filter(x => x.done && x.d === d), week = Array.from({ length: 7 }, (_, i) => addDays(d, -i)), fed = week.map(on).filter(x => x.kcal > 800)
  const trained = ctx.workouts.filter(x => x.done && x.d >= addDays(d, -6) && x.d <= d).length, want = (ctx.profile.gymDays || 2) + (ctx.profile.homeDays || 0), good = [], bad = [], next = []
  if (!t.n && steps == null && !w.length) return { empty: true, head: 'Nothing logged yet', good, bad, next: [] }
  const k = Math.round, n = x => k(x).toLocaleString(), past = d < ctx.today, is = past ? 'was' : 'is', are = past ? 'were' : 'are', aim = ctx.profile.goal || 'bulk'
  if (w.length) good.push(`You trained: ${w.map(doneName).join(' and ')}.`)
  if (steps != null) steps >= goal ? good.push(`${steps.toLocaleString()} steps, past your goal.`) : steps < goal * .6 ? bad.push(`Low activity: ${steps.toLocaleString()} steps.`) : 0
  if (t.n) {
    if (t.p >= T.p * .9) good.push(`Protein ${is} on target at ${k(t.p)} g.`); else if (T.low && t.p >= T.low) good.push(`Protein was ${k(t.p)} g. That's under your goal but still inside the range studies support.`); else bad.push(`Protein ${is} ${k(T.p - t.p)} g short.`)
    if (t.kcal > 800 && t.f * 9 / t.kcal > .4) bad.push(`Fat was high: ${k(t.f * 9 / t.kcal * 100)}% of your calories.`)
    if (t.kcal > T.kcal * 1.15) bad.push(`You ate ${n(t.kcal - T.kcal)} calories over your target.`)
    else if (t.kcal < T.kcal * .8) bad.push(`You ${are} ${n(T.kcal - t.kcal)} calories ${{ bulk: 'short, and you need them to grow.', cut: 'under. That is a bigger cut than planned.', both: 'short of your goal.' }[aim]}`)
    else good.push(`Calories ${are} close to target.`)
  }
  const lowSteps = steps != null && steps < goal * .6, fatty = t.kcal > 800 && t.f * 9 / t.kcal > .4
  if (lowSteps) next.push('Take a 20 minute walk tomorrow. That is roughly 2,000 steps.')
  if (t.n && t.p < (T.low || T.p * .9) && t.p < T.p * .9) next.push(`Get ${k(T.p / 4 / 5) * 5} g of protein at breakfast so you aren't chasing it at night.`)
  if (fatty) next.push('Pick a leaner protein tomorrow, like chicken, tuna or Greek yogurt, and add rice or fruit.')
  if (t.n && t.kcal < T.kcal * .8 && bulk) next.push('Add one easy snack tomorrow. A shake with milk, a banana and peanut butter is about 500 calories.')
  if (t.kcal > T.kcal * 1.15) next.push(bulk ? "Eat your normal target tomorrow. Don't skip meals to make up for it." : 'Go back to your normal target tomorrow. No need to starve.')
  if (!w.length && trained < want) next.push(trained ? `You have trained ${trained} of ${want} times in the last 7 days. If you get 20 minutes, a home session counts.` : 'No finished workout in the last 7 days. Your next one is ready on the Train tab.')
  if (w.length && next.length < 2) next.push(`Rest the muscles you trained ${past ? 'yesterday' : 'today'}, and sleep 7 hours or more.`)
  const avg = fed.length >= 3 ? { kcal: k(mean(fed.map(x => x.kcal))), p: k(mean(fed.map(x => x.p))), n: fed.length } : null
  const weekOk = avg && avg.p >= T.p * .85 && Math.abs(avg.kcal - T.kcal) < T.kcal * .12
  const head = !bad.length ? 'Good day' : bad.length === 1 ? 'Mostly on track' : weekOk ? 'Off day, good week' : lowSteps && fatty ? 'Low activity and high fat' : 'Off track'
  const ate = t.n ? { kcal: t.kcal, p: t.p, c: t.c, f: t.f, top: [...ctx.foods.filter(f => f.d === d && f.p >= 10).reduce((m, f) => m.set(f.name, (m.get(f.name) || 0) + f.p), new Map())].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]) } : null
  return { head, good, bad, ate, steps, goal, next: next.slice(0, 3), avg, T, need: { kcal: T.kcal - t.kcal, p: T.p - t.p, f: T.f - t.f }, weekOk }
}

/* ---------- supplements and peptides ---------- */
/** The four weeks before starting against the time since. Strength is the average change per week on lifts done at least twice. */
export function compare(s, ctx) {
  const end = s.end && s.end < ctx.today ? s.end : ctx.today, span = between(s.start, end) + 1
  const part = (from, to) => {
    const weeks = Math.max(1, between(from, to) + 1) / 7, ws = ctx.workouts.filter(w => w.done && w.d >= from && w.d <= to), rates = []
    for (const l of LIFTS) { if (!WEIGHTED.has(l.unit)) continue; const h = history(ws, l.id); if (h.length < 2) continue; const a = h[0], b = h.at(-1), wk = between(a.d, b.d) / 7; if (wk >= .9) rates.push((best(b.sets) / best(a.sets) - 1) * 100 / wk) }
    const wt = ctx.weights.filter(x => x.d >= from && x.d <= to), f = [...new Set(ctx.foods.filter(x => x.d >= from && x.d <= to).map(x => x.d))].map(d => sumFood(ctx.foods.filter(x => x.d === d))).filter(x => x.kcal > 800)
    const st = ctx.steps.filter(x => x.d >= from && x.d <= to)
    return { workouts: between(from, to) >= 6 ? ws.length / weeks : null, strength: rates.length ? mean(rates) : null, lifts: rates.length, weight: wt.length ? mean(wt.map(x => x.w)) : null, kcal: f.length ? mean(f.map(x => x.kcal)) : null, p: f.length ? mean(f.map(x => x.p)) : null, steps: st.length ? mean(st.map(x => x.n)) : null }
  }
  return { before: part(addDays(s.start, -28), addDays(s.start, -1)), during: part(s.start, end), days: span, early: span < 21 }
}

export const bodyPart = k => k === 'back' ? 'lower back' : k
/** A sore spot the person said to work around, due to be asked about again: once a day, before the next workout. */
export const askAgain = ctx => { const [k, a] = Object.entries(ctx.prefs.ache || {}).find(([k, a]) => a.d < ctx.today && (ctx.profile.hurts || []).includes(k)) || []; return k ? { part: k, long: between(a.since, ctx.today) >= 14 } : null }

/* ---------- looking back ---------- */
const PAIN = [['shoulder', /shoulder/i], ['back', /\bback\b/i], ['knee', /knee/i], ['elbow', /elbow/i], ['hip', /\bhips?\b/i]], ACHE = /sore|pain|hurt|both(er|ering|ered)|ach(e|es|ing|y)|tight|tweak|strain|pull(ed)|injur|flar/i
/** What the last eight weeks say: how much, what is moving, what isn't, and what gets too little. Null until there are four workouts. */
export function report(ctx) {
  const ws = ctx.workouts.filter(w => w.done && between(w.d, ctx.today) <= 56 && w.d <= ctx.today).sort(byDate); if (ws.length < 4) return null
  const end = ws.at(-1).d, span = Math.max(7, between(ws[0].d, end)), weeks = Math.min(4, Math.max(1, span / 7)), v = volume(ws, addDays(end, 1 - Math.round(weeks * 7)), end), per = m => v[m] / weeks
  const c = { ...ctx, place: 'gym', feel: '' }, plans = ctx.profile.gymDays >= 3 ? GYM : ['A', 'B'], next = volume(plans.map(k => pretend(base(k, c), ctx.today)), ctx.today, ctx.today), share = (ctx.profile.gymDays || 2) / plans.length
  const part = (name, ms) => { const has = ms.map(per), goal = ms.map(m => GOAL[m]), sum = a => a.reduce((x, y) => x + y, 0); return { name, ms: ms.map((m, i) => ({ m, now: Math.round(has[i]), plan: Math.round(next[m] * share) })), pct: sum(has) / sum(goal) } }
  const low = [part('Legs', ['Quads', 'Hamstrings', 'Glutes']), part('Chest', ['Chest']), part('Back', ['Lats', 'Upper Back']), part('Shoulders', ['Side Delts', 'Rear Delts']), part('Arms', ['Biceps', 'Triceps'])].sort((a, b) => a.pct - b.pct)
  const up = [], flat = []
  for (const l of LIFTS) {
    const h = history(ws, l.id); if (h.length < 2) continue
    const score = x => WEIGHTED.has(l.unit) ? best(x.sets) + x.sets.reduce((t, s) => t + s.r, 0) / 1e3 : l.unit === 'bw' ? x.sets.reduce((t, s) => t + s.r, 0) / x.sets.length : 0, a = h[0], b = lightDay(h) ? h.at(-2) : h.at(-1), gain = score(b) / score(a) - 1; if (!score(a)) continue
    const row = { lift: l.id, from: a.sets, to: b.sets, n: h.length, gain }
    if (gain > .02) up.push(row); else if (h.length >= 3 && between(a.d, b.d) >= 14 && WEIGHTED.has(l.unit)) flat.push({ ...row, next: suggest(l.id, c) })
  }
  const ache = ws.filter(w => w.note && ACHE.test(w.note) && between(w.d, ctx.today) <= 21).reverse().flatMap(w => PAIN.filter(([k, re]) => re.test(w.note) && !(ctx.profile.hurts || []).includes(k) && !ctx.prefs.fine?.[k + w.d]).map(([k]) => ({ part: k, d: w.d, note: w.note })))[0] || null
  return { n: ws.length, from: ws[0].d, to: end, week: Math.round(ws.length / (span / 7) * 2) / 2, most: low.at(-1), low: low.filter(x => x.pct < .5).slice(0, 2), up: up.sort((a, b) => b.gain - a.gain).slice(0, 4), flat: flat.sort((a, b) => (LIFT[b.lift].r || 0) - (LIFT[a.lift].r || 0)).slice(0, 3), blank: ws.flatMap(w => w.also || []).filter(x => x.lift && x.sets.length).length, ache }
}

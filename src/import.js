// Turns text from a screenshot, a note, or an app export into workouts. Nothing here saves; the person checks it first.
import { LIFTS } from './lifts.js'
const ALIAS = [[/zottman|zotman|^ez( bar)? curl|^barbell curl|(one|single|1) arm.*tricep/, null], [/\b(rdl|romanian)\b.*(dumbbell|db)|(dumbbell|db).*\b(rdl|romanian)\b/, 'deficit-dumbbell-romanian-deadlift'], [/(kettlebell|kb).*(rdl|romanian)/, 'kettlebell-romanian-deadlift'], [/\brdl\b|romanian/, 'barbell-romanian-deadlift'], [/trap ?bar|hex ?bar/, 'trap-bar-deadlift'],
  [/^(barbell |bb )?(ohp|military press|overhead press|standing press|strict press)( barbell)?$/, 'barbell-overhead-press'], [/(dumbbell|db).*(shoulder|overhead|military) press|(shoulder|overhead) press.*(dumbbell|db)/, 'dumbbell-seated-overhead-press'], [/^(seated )?shoulder press|shoulder press.*machine/, 'machine-plate-loaded-front-military-press'],
  [/skull|lying tricep/, 'ez-bar-skullcrusher'], [/(tricep|rope|cable).*push ?down|push ?down/, 'cable-rope-pushdown'], [/overhead (tri|rope|cable|ext)|(tri|cable).*overhead/, 'cable-rope-overhead-tricep-extension'], [/assist.*(pull|chin) ?up|(pull|chin) ?up.*assist/, 'machine-assisted-pull-up'], [/(chin|pull) ?ups?/, 'pull-ups'],
  [/(close|neutral).*pull ?down|pull ?down.*(close|neutral)/, 'neutral-grip-lat-pulldown'], [/(lat|wide|cable).*pull ?down|^pull ?down/, 'lat-pulldown'], [/reverse.*(pec|fly machine|machine fly)|rear delt.*machine/, 'reverse-pec-deck'], [/pec ?deck|chest fly.*machine|machine.*fly|butterfly/, 'machine-pec-fly'], [/cable (fly|crossover)|chest fly.*cable/, 'cable-pec-fly'],
  [/lateral raise.*cable|cable.*lateral/, 'cable-low-single-arm-lateral-raise'], [/lateral raise.*machine|machine.*lateral/, 'machine-lateral-raise'], [/lateral raise|side raise/, 'dumbbell-lateral-raise'], [/face ?pull/, 'cable-rope-face-pulls'],
  [/hammer/, 'dumbbell-hammer-curl'], [/preacher.*machine/, 'machine-preacher-curl'], [/preacher/, 'ez-bar-preacher-curl'], [/incline.*curl/, 'dumbbell-incline-curl'], [/bayesian/, 'bayesian-curl'], [/(bicep|biceps|dumbbell|db) curl|^curls?$|^curl.*(dumbbell|db)|bicep curl.*(dumbbell|db)/, 'dumbbell-curl'],
  [/(seated|low|cable) (cable )?row|row.*cable/, 'machine-seated-cable-row'], [/(one|single|1).*arm.*row|(dumbbell|db) row/, 'dumbbell-single-arm-row'], [/bent ?over row|barbell row|^row.*barbell/, 'barbell-bent-over-row'], [/chest supported.*(dumbbell|db)/, 'chest-supported-dumbbell-row'], [/\bt ?bar|chest supported/, 'chest-supported-t-bar-row'],
  [/lying leg curl|prone leg curl/, 'lying-leg-curl'], [/leg curl|hamstring curl/, 'seated-leg-curl'], [/leg ext/, 'machine-leg-extension'], [/calf.*leg press|leg press.*calf/, 'calf-press'], [/(seated|horizontal).*leg press|leg press.*(seated|horizontal)/, 'seated-leg-press'], [/leg press/, 'machine-leg-press'], [/hack/, 'machine-hack-squat'], [/front squat/, 'front-squat'], [/goblet.*(dumbbell|db)|(dumbbell|db).*goblet/, 'dumbbell-goblet-squat'], [/goblet/, 'kettlebell-goblet-squat'], [/bulgarian|split squat/, 'dumbbell-bulgarian-split-squat'], [/^(barbell |bb |back |low bar |high bar )*squats?( barbell)?$/, 'barbell-squat'], [/lunge/, 'walking-lunge'],
  [/hip thrust.*machine|machine.*hip thrust/, 'machine-hip-thrust'], [/hip thrust|glute bridge.*bar/, 'barbell-hip-thrust'], [/seated calf/, 'machine-seated-calf-raise'], [/calf raise|calves/, 'standing-calf-raise-machine'], [/swing/, 'kettlebell-swing'], [/cable crunch/, 'kneeling-cable-crunch'], [/(hanging|leg|knee) raise/, 'hanging-knee-raises'],
  [/incline.*(dumbbell|db)|(dumbbell|db).*incline/, 'dumbbell-incline-bench-press'], [/incline.*machine|machine.*incline/, 'incline-machine-chest-press'], [/incline.*smith|smith.*incline/, 'smith-machine-incline-bench-press'], [/incline.*(bench|press)/, 'barbell-incline-bench-press'], [/(dumbbell|db).*(bench|chest press)|(bench|chest press).*(dumbbell|db)/, 'dumbbell-bench-press'], [/smith.*bench|bench.*smith/, 'smith-machine-bench-press'], [/chest press|machine.*(bench|press.*chest)/, 'machine-chest-press'], [/\bbench\b/, 'barbell-bench-press'], [/^dips?$|bench dip/, 'bench-dips'], [/push ?ups?/, 'push-up']]
const clean = s => s.toLowerCase().replace(/[()[\],.:*•|_-]+/g, ' ').replace(/\bbb\b/g, 'barbell').replace(/\bdbs?\b|dumbbells/g, 'dumbbell').replace(/\bkbs?\b/g, 'kettlebell').replace(/triceps/g, 'tricep').replace(/\s+/g, ' ').trim()
const near = (a, b) => { if (a === b) return true; if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false; let i = 0; while (a[i] === b[i] && i < a.length) i++; let j = 0; while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) j++; return Math.max(a.length, b.length) - i - j <= 1 }
const WORDS = [...new Set(LIFTS.flatMap(l => clean(l.name + ' ' + l.id).split(' ')).concat('barbell', 'dumbbell', 'machine', 'shoulder', 'incline', 'military', 'tricep', 'bicep', 'deadlift', 'lateral', 'hammer', 'pulldown', 'extension'))].filter(w => w.length > 4)
/** The lift a name most likely means, and whether that is a safe guess. */
export function match(name) {
  const q = clean(name).split(' ').map(w => WORDS.includes(w) ? w : WORDS.find(x => near(w, x)) || w).join(' '); if (!/[a-z]{3}/.test(q)) return { lift: null, score: 0 }
  const exact = LIFTS.find(l => clean(l.name) === q); if (exact) return { lift: exact.id, score: 1 }
  // An ordinary deadlift is not in the app, and it is not a Romanian deadlift.
  if (/deadlift/.test(q) && !/romanian|rdl|stiff|trap|hex|deficit/.test(q)) return { lift: null, score: .5 }
  const a = ALIAS.find(([re]) => re.test(q)); if (a) return { lift: a[1], score: .9 }
  const t = q.split(' ').filter(w => w.length > 2), rows = LIFTS.map(l => { const n = clean(l.name).split(' '), all = new Set([...n, ...clean(l.id).split(' ')]); return { l, s: t.filter(w => all.has(w)).length / t.length * .6 + n.filter(w => t.includes(w)).length / n.length * .4 } }).sort((x, y) => y.s - x.s)
  return rows[0].s >= .62 ? { lift: rows[0].l.id, score: rows[0].s } : { lift: null, score: rows[0].s * .5 }
}
/** Undoes how a picture reader mangles "lb": 1351b, 135Ibx8 and 201Ib x 13 (really 20 lb) are all pounds. */
export const fixUnits = t => t.replace(/(\d)\s*%\s*(?=\d)/g, '$1 x ').replace(/(\d)[ \t]*[Il|]{0,2}[1Il|][b6](s?)(?=\s|x|×|$|[,.)])/gim, '$1 lb$2 ').replace(/\b(\d{1,3})1 lb/g, (m, n) => +n >= 5 ? n + ' lb' : m).replace(/\blb(s?)\s+[x×]/gi, 'lb$1 x')
const lb = (w, u) => u && /^k/.test(u) ? Math.round(w * 2.20462 / 2.5) * 2.5 : w
/** Every set written on a line. `at` is where the first one starts, so what comes before it can be the name. */
export function readSets(line, table) {
  let s = ' ' + line.toLowerCase().replace(/[×✕✖*]/g, 'x').replace(/(x\s*\d{1,3}),(?=\d)/g, '$1, ').replace(/(\d),(\d{3})\b/g, '$1$2').replace(/(\d)\s*[o]\b/g, '$10').replace(/pounds?|lbs?\.?|\b1bs?\b/g, 'lb').replace(/kgs?|kilos?/g, 'kg') + ' '
  const out = []; let at = -1; const add = (i, n, w, r) => { if (at < 0) at = Math.max(0, i - 1); if (r > 0 && r <= 100 && (w == null || w <= 1500)) for (let k = 0; k < Math.min(n, 12); k++) out.push({ w, r }) }
  if (/^\s*(w|warm)\b/.test(s)) return { sets: [], at: 0, warm: true }
  // Notes put the weight first in a few ways: 115 3x10, then 50, 10/10/8, then 40/45/50 x12.
  s = s.replace(/(x\s*\d{1,3})\s*(?:-|to)\s*\d{1,3}(?!\d|\s*x)/g, '$1')
  const all = (a, f) => a.split('/').map(f).join(', ')
  s = s.replace(/(^|[^\d./x])(\d+(?:\.\d+)?)\s*(?:lb|s\b)?\s*(?:each)?[\s,@]+(\d{1,3}(?:\/\d{1,3})+)(?![\d/]|\s*x)/g, (m, a, w, r) => a + all(r, n => `${w}x${n}`))
    .replace(/(^|[^\d./x])(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)+)\s*(?:lb)?\s*x\s*(\d{1,3})(?!\d)/g, (m, a, w, r) => a + all(w, n => `${n}x${r}`))
    .replace(/(^|[^\d./x])(\d{1,3}(?:\.\d+)?)\s*(lb|s)?,?\s+(\d)\s*x\s*(\d{1,2})(?!\d)(?:\s*(?:-|to)\s*\d+)?(?!\s*(?:@|at)?\s*\d)/g, (m, a, w, u, n, r) => +w >= 5 ? `${a}${n}x${r} @ ${w} lb ` : m)
  s = s.replace(/\(?\b(rpe|rir)\s*:?\s*\d+(\.\d)?\)?|\d+(\.\d)?\s*(rpe|rir)\b/g, m => ' '.repeat(m.length))
  // A table row from an app: set number, last time, then today's weight and reps.
  const row = s.match(/^\s*([1-9]\d?|d|f)\s+(?:.*\s)?(\d+(?:\.\d+)?)\s*(lb|kg)?\s+(\d{1,3})\s*(?:reps)?\s*(?:\s[^\d\s]{0,3}|[^\da-z\s]{0,2})\s*$/)
  if (row && +row[4] <= 50) { add(1, 1, lb(+row[2], row[3]), +row[4]); return { sets: out, at: 0 } }
  // With a column for last time, anything else on the row could be the old numbers, so don't guess.
  if (table && /^\s*([1-9]\d?|d|f)\s/.test(s)) return { sets: [], at: 0, unsure: /\d.*\d/.test(s) }
  s = s.replace(/^(\s*(?:set\s*)?\d{1,2}\s*[.:)]?\s+)(?=\d+(?:\.\d+)?\s*(?:lb|kg|x|reps))/, m => ' '.repeat(m.length)).replace(/\bset\s*\d+\s*[:.)]?/g, m => ' '.repeat(m.length))
  const re = /(?:^|[^\d.])(?:(\d{1,2})\s*(?:x|sets?\s*(?:of|x)?)\s*(\d{1,3})(?!\d)(?:\s*(?:-|to)\s*\d+)?\s*(?:reps?)?\s*(?:@|at|x|with)?\s*(\d+(?:\.\d+)?)\s*(lb|kg)?(?!\s*x\s*\d|\d|\s*reps)|(\d+(?:\.\d+)?)\s*(lb|kg)?\s*(?:x|for)\s*(\d{1,3})(?!\d)|(\d+(?:\.\d+)?)\s*(lb|kg)\s+(\d{1,3})(?!\d|\s*(?:x|lb|kg))|(\d{1,3})\s*(?:reps?)?\s*(?:@|at|with)\s*(\d+(?:\.\d+)?)\s*(lb|kg)?|(\d{1,3})\s*reps?\b)/g
  for (let m; (m = re.exec(s));) {
    if (m[1] && +m[1] <= 10) add(m.index, +m[1], lb(+m[3], m[4]), +m[2])
    else if (m[1]) { add(m.index, 1, +m[1], +m[2]); re.lastIndex = m.index + m[0].indexOf(m[2], m[0].indexOf(m[1]) + m[1].length) + m[2].length }
    else if (m[5]) { if (!m[6] && +m[5] <= 6) add(m.index, +m[5], null, +m[7]); else add(m.index, 1, lb(+m[5], m[6]), +m[7]) }
    else if (m[8]) add(m.index, 1, lb(+m[8], m[9]), +m[10])
    else if (m[11]) { if (+m[12] > 10 || m[13]) add(m.index, 1, lb(+m[12], m[13]), +m[11]) }
    else if (m[14]) add(m.index, 1, null, +m[14])
  }
  return { sets: out, at }
}
const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), pad = n => String(n).padStart(2, '0')
export function readDate(line, today) {
  const y0 = +today.slice(0, 4), make = (y, m, d) => { if (m < 1 || m > 12 || d < 1 || d > 31) return null; let s = `${y || y0}-${pad(m)}-${pad(d)}`; if (!y && s > today) s = `${y0 - 1}-${pad(m)}-${pad(d)}`; return s <= today && s > '2000' ? s : null }, l = line.toLowerCase(), back = n => { const t = new Date(today + 'T12:00'); t.setDate(t.getDate() - n); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}` }
  let m
  if ((m = l.match(/\b(20\d\d)[-/](\d{1,2})[-/](\d{1,2})/))) return make(+m[1], +m[2], +m[3])
  if ((m = l.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d\d))?\b/))) return make(+m[3], MON.indexOf(m[1]) + 1, +m[2])
  if ((m = l.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s+(20\d\d))?\b/))) return make(+m[3], MON.indexOf(m[2]) + 1, +m[1])
  if ((m = l.match(/(?:^|\s)(\d{1,2})\/(\d{1,2})(?:\/(20)?(\d\d))?(?=$|[\s,:])/))) return make(m[4] ? 2000 + +m[4] : 0, +m[1], +m[2])
  if (/^\W*yesterday\b/.test(l)) return back(1); if (/^\W*today\b/.test(l)) return back(0)
  return null
}
const NOISE = /^(notes?|rest|timer|add |set |sets?$|previous|volume|duration|total|time|records?|prs?\b|kg|lbs?|reps|weight|1rm|est\b|finish|cancel|save|share|edit|done|workouts?$|history|home$|profile|exercise|best set|calories|superset|repeat|like|comment|today|yesterday|warm)|^\W*$|^\d+[:.]\d\d|\b(min|mins|bpm|kcal|cal)\b\s*$/i
function tidy(ws) {
  for (const w of ws) { const by = new Map(); w.items = w.items.filter(x => x.sets.length || x.lost || x.said).filter(x => { const k = x.lift || clean(x.name), o = by.get(k); if (!o) { by.set(k, x); return true } if (x.ask && !o.ask) { o.ask = x.ask; o.said = x.said } const a = JSON.stringify(o.sets).slice(1, -1), b = JSON.stringify(x.sets).slice(1, -1); if (a.includes(b)) return false; o.sets = b.includes(a) ? x.sets : [...o.sets, ...x.sets]; return false }) }
  return ws.filter(w => w.items.length)
}
const item = (name, sets) => ({ name: name.trim(), ...match(name), sets })
function csv(text) {
  const head = text.slice(0, text.indexOf('\n')), sep = head.split(';').length > head.split(',').length ? ';' : ','
  const rows = text.split(/\r?\n/).filter(Boolean).map(l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { o.push(c); c = '' } else c += ch } return [...o, c] }), h = rows.shift().map(x => x.toLowerCase().trim()), col = re => h.findIndex(x => re.test(x))
  const D = col(/^date|start_time|start time/), N = col(/exercise.*(name|title)|^exercise$/), W = col(/^weight(?!.*unit)/), R = col(/^reps/), T = col(/workout name|^title/), Y = col(/set_type|set order/), kg = /kg/.test(h[W] || ''), U = col(/weight unit/); if (D < 0 || N < 0 || R < 0) return null
  const by = new Map()
  for (const r of rows) {
    if (/warm|^w$|rest|note/i.test(r[Y] || '')) continue; const t = Date.parse(r[D]), d = isNaN(t) ? readDate(r[D], '2999-01-01') : new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 10), reps = Math.round(+r[R]); if (!d || !(reps > 0) || !r[N]) continue
    const k = r[D] + (r[T] || ''), w = by.get(k) || by.set(k, { d, name: r[T] || '', items: [] }).get(k); let x = w.items.find(i => i.name === r[N]); if (!x) w.items.push(x = item(r[N], [])); x.sets.push({ w: +r[W] ? lb(+r[W], kg || /kg/i.test(r[U] || '') ? 'kg' : '') : null, r: reps })
  }
  return tidy([...by.values()])
}
/** Whether it is a file exported from a workout app. */
export const isTable = t => /exercise/i.test(t.slice(0, 300)) && /reps/i.test(t.slice(0, 300)) && /^[^\n]*[;,][^\n]*[;,]/.test(t)
/** Pictures are read a few at a time, so one day can come back in pieces. */
export function joinDays(ws) {
  const out = []; for (const w of ws) { const o = w.d && out.find(x => x.d === w.d && (!x.name || !w.name || x.name === w.name)); if (!o) { out.push({ ...w, items: [...w.items] }); continue } o.items.push(...w.items); o.name ||= w.name; if (w.note && !o.note?.includes(w.note)) o.note = [o.note, w.note].filter(Boolean).join('. ') }
  return tidy(out)
}
/** Some notes keep a whole workout in one paragraph, with a dot between lifts. This puts each lift on its own line. */
export function unwrap(text, today) {
  const GAP = /\s+[·•∙‧|+*«»-]\s+(?=[A-Z]|1[- ]?arm)/, NEW = /^[·•∙‧|+*«»-]\s+(?=[A-Z]|1[- ]?arm)/, lines = text.split(/\r?\n/), many = l => GAP.test(l) && /\d\s*x\s*\d|\d\/\d/i.test(l); if (lines.filter(many).length < 2) return text
  const out = []; let buf = ''; const flush = () => { if (buf) for (const x of buf.replace(/([x\/]\s*\d{1,2}(?:\/side)?)\W{0,3}\s\W{0,2}(?=[A-Z][a-z]{2})/g, '$1 · ').split(GAP)) out.push(x.trim().replace(/^(\D*[a-z]\D*\s)(\d{1,3}(?:\/\d{1,3}){2,})$/i, (m, n, r) => n + r.split('/').map(k => k + ' reps').join(', '))); buf = '' }
  for (const raw of lines) {
    const l = raw.trim(), day = /^\W*(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+)?(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d|20\d\d-|\d{1,2}\/\d{1,2}\b(?!\/\d{1,3}\b.*x))/i.test(l) && readDate(l, today)
    if (!l || day) { flush(); out.push(raw); continue }
    buf += (buf ? /[x\/]\s*\d{1,3}(\/side)?$/.test(buf) && /^[A-Z]/.test(l) ? ' · ' : ' ' : '') + (NEW.test(l) ? l.replace(NEW, '· ') : l)
  }
  flush(); return out.join('\n')
}
/** Reads any amount of text. Returns workouts: {d or null, name, items:[{name, lift or null, score, sets}]}. */
export function readWorkouts(text, today) {
  if (isTable(text)) { const c = csv(text); if (c) return c.map(w => w.d > today ? { ...w, d: null } : w) }
  text = text.split('\f').map(p => unwrap(p, today)).join('\f'); const ws = []; let w, x, names = [], page = false, table = false; const start = d => { ws.push(w = { d, name: '', items: [] }); x = null; page = false; if (d) names = [] }, name = (n, s) => { if (page) { start(w.d); w.split = true; w.guess = true } w.items.push(x = item(n, s)) }
  for (const raw of text.replace(/\f/g, '\n\f\n').split(/\r?\n/)) {
    if (raw === '\f') { page = !!w?.items.length; table = false; names = []; continue }
    const line = raw.replace(/[“”"'`~|]/g, ' ').replace(/^\s*[-•·>#]+\s*/, '').replace(/\*\*/g, '').trim(); if (!line) continue
    const reps = line.match(/^(.*[a-z]{3}.*?)\d{1,3}\/\d{1,3}\/\d{1,3}\b/i), d = reps && match(reps[1].replace(/[\d,]+/g, ' ')).score >= .5 ? null : readDate(line, today); if (d && !/\bx\b|×/.test(line.toLowerCase().replace(/\d+\s*(lb|kg)/g, ''))) { if (!w || w.d || w.items.length) start(d); else w.d = d; continue }
    const best = line.replace(/×/g, 'x').match(/^(\d{1,2})\s*x\s+([a-z][^\d]{3,}?)(?:\s+(\d.*))?$/i) // "3 x Bench press  135 lb x 8" from a history list
    if (best) { if (!w) start(null); const s = best[3] ? readSets(best[3]).sets[0] : null; if (s) { name(best[2], Array.from({ length: +best[1] }, () => ({ ...s }))); x = null; names = [] } else { names = [best[2]]; x = null } continue }
    if (/\d\s*(prs?|records?)\b|\b\d+\s*h(rs?)?\s+\d+\s*m/i.test(line)) continue
    if (/\bprevious\b/i.test(line)) { table = true; continue }
    const { sets, at, warm, unsure } = readSets(line, table); if (warm) continue
    if (unsure) { if (names.length) { if (!w) start(null); name(names.map(n => [n, match(n).score]).reduce((a, b) => b[1] >= a[1] ? b : a)[0], []); names = [] } if (x) x.lost = true; continue }
    if (sets.length) {
      const own = line.slice(0, at).replace(/[\s:,@-]+$/, '').replace(/^\d+[.)]\s*/, ''); if (!w) start(null)
      if (/[a-z]{3}/i.test(own) && !NOISE.test(own)) name(own, [])
      else if (names.length) { const pick = names.map(n => [n, match(n).score]).reduce((a, b) => b[1] >= a[1] ? b : a)[0]; name(pick, []) }
      names = []; if (x) x.sets.push(...sets)
    } else if (/[a-z]{3}.*\d{2,}\s*\S{0,3}\s*\d/i.test(line) && !/:|\b20\d\d\b/.test(line) && match(line.replace(/\d.*$/, '')).score >= .5) { if (!w) start(null); name(line.replace(/\s*\d.*$/, ''), []); x.lost = true; x = null; names = [] }
    else if (/[a-z]{3}/i.test(line) && !NOISE.test(line) && line.length < 60) names = [...names, line].slice(-3)
  }
  // A new picture with no date is its own workout, unless it carries on with a lift from the one before.
  for (let i = ws.length - 1; i > 0; i--) if (ws[i].split && ws[i].items.some(a => ws[i - 1].items.some(b => a.lift ? a.lift === b.lift : clean(a.name) === clean(b.name)))) { ws[i - 1].items.push(...ws[i].items); ws.splice(i, 1) }
  return tidy(ws)
}
/** The sets box on the check screen: 135x8, 135x6. */
export function typedSets(t) { const o = []; for (const p of t.toLowerCase().replace(/[×*]/g, 'x').split(/[,;\n]+/)) { const m = p.match(/^\s*(\d+(?:\.\d+)?)\s*(?:lbs?)?\s*x\s*(\d{1,3})\s*$/), r = p.match(/^\s*(\d{1,3})\s*(?:reps?)?\s*$/); if (m && +m[2]) o.push({ w: +m[1], r: +m[2] }); else if (r && +r[1]) o.push({ w: null, r: +r[1] }); else if (p.trim()) return null } return o }
/** One workout per day, with nothing that is already saved. `rows`: [{d, name, items:[{lift, sets}]}], `saved`: finished workouts. */
export function mergeDays(rows, saved) {
  const by = new Map(); for (const w of rows) { const o = by.get(w.d); o ? o.items.push(...w.items.map(i => ({ ...i }))) : by.set(w.d, { ...w, items: w.items.map(i => ({ ...i })) }) }
  return tidy([...by.values()]).map(w => ({ ...w, items: w.items.filter(i => !saved.some(s => s.done && s.d === w.d && (i.lift ? s.items.some(x => x.lift === i.lift) : (s.also || []).some(x => clean(x.name) === clean(i.name))))) })).filter(w => w.items.length)
}
/** Sets the way people say them: 3 x 10 at 115 lb. */
export function saySets(sets) {
  if (!sets.length) return ''; const w = sets.map(s => s.w), r = sets.map(s => s.r), one = a => a.every(x => x === a[0]), lb = x => x == null ? '' : ` at ${x} lb`
  return one(w) ? (one(r) ? `${r.length} x ${r[0]}` : r.join(', ')) + lb(w[0]) : showSets(sets)
}
export const showSets = sets => sets.map(s => s.w == null ? `${s.r} reps` : `${s.w}x${s.r}`).join(', ')

/** Reads the words in pictures, on the phone. The reader is about 7 MB and is kept after the first use. */
export async function readPictures(files, step) {
  const m = await import('tesseract.js'), createWorker = m.createWorker || m.default.createWorker, at = f => new URL('ocr/' + f, document.baseURI).href
  const worker = await createWorker('eng', 1, { workerPath: at('worker.min.js'), corePath: at('core.wasm.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false, gzip: true, cacheMethod: 'none' })
  try {
    await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }); const out = []
    for (const [i, f] of files.entries()) { step(i + 1, files.length); out.push(fixUnits((await worker.recognize(await prepare(f))).data.text)) }
    return out.join('\n\f\n')
  } finally { worker.terminate() }
}
// Dark screens are flipped and small text is enlarged, because the reader expects dark words on white.
async function prepare(file) {
  const url = URL.createObjectURL(file), img = new Image(); img.src = url; try { await img.decode() } finally { URL.revokeObjectURL(url) }
  const W = img.naturalWidth, k = Math.min(2, W >= 1000 && W <= 1600 ? 1 : Math.max(.5, 1300 / W), Math.sqrt(12e6 / (img.naturalWidth * img.naturalHeight))), c = document.createElement('canvas'); c.width = img.naturalWidth * k; c.height = img.naturalHeight * k
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height), p = d.data; let sum = 0
  for (let i = 0; i < p.length; i += 4) { p[i] = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; sum += p[i] } const dark = sum / (p.length / 4) < 110
  for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = dark ? 255 - p[i] : p[i]
  g.putImageData(d, 0, 0); return c
}

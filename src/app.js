import * as S from './store.js'
import * as E from './engine.js'
import * as AL from './alert.js'
import { COMMON } from './foods.js'
import * as F from './search.js'
import { mix, total } from './mix.js'
import { LIFTS } from './lifts.js'
import * as R from './import.js'
import * as P from './shots.js'
const $ = s => document.querySelector(s), view = $('#view'), tabs = $('#tabs'), sheet = $('#sheet'), toastEl = $('#toast')
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const n0 = x => Math.round(x).toLocaleString(), svg = p => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`
const I = { today: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), train: svg('<path d="M3 12h18M7 6v12M17 6v12M4 9v6M20 9v6"/>'), food: svg('<path d="M7 3v8a2 2 0 0 1-2 0M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 1-3 4-3 7 0 2 1 3 3 3zM17 13v8"/>'), stats: svg('<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'), gear: svg('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>'), x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), del: svg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'), prev: svg('<path d="M15 5l-7 7 7 7"/>'), next: svg('<path d="M9 5l7 7-7 7"/>') }
const TODAY = () => E.day(), nice = d => d === TODAY() ? 'Today' : d === E.addDays(TODAY(), -1) ? 'Yesterday' : new Date(d + 'T12:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const low = s => s.toLowerCase().replace(/\b(bayesian|smith|romanian|pendlay|bulgarian|nordic|pallof|arnold|zottman)\b/g, c => c[0].toUpperCase() + c.slice(1)).replace(/\b(rdl|ez|t-bar)\b/g, c => c === 't-bar' ? 'T-bar' : c.toUpperCase())
const lower = d => nice(d).replace(/^(Today|Yesterday)$/, x => x.toLowerCase())
const ui = { tab: 'today', foodDay: TODAY(), idea: 0, i: 0, s: 0, v: null, muscle: 0, chart: null, keep: {}, ideaList: [] }
const profile = () => S.get('profile'), prefs = () => S.get('prefs') || {}, active = () => S.list('workout').find(w => !w.done)
// The profile with the iPhone's average steps in it, for people who said to use them.
const phoneSteps = () => E.stepAvg(S.stepDays(), TODAY()), fuel = () => { const p = profile(), n = p && (p.stepsAuto ?? !!p.steps) && phoneSteps().n; return n ? { ...p, steps: n } : p }
const ctx = place => ({ place, profile: fuel(), prefs: prefs(), workouts: S.list('workout'), pains: S.list('pain'), fresh: S.list('fresh').map(f => ({ ...f, slot: E.newSlot(f.slot) })), foods: S.list('food'), steps: S.list('steps'), weights: S.list('weight').sort((a, b) => a.d < b.d ? -1 : 1), today: TODAY(), usual: localStorage.usual === TODAY(), ...(active() ? { feel: active().light ? 'low' : '' } : { feel: forToday('feel'), time: +forToday('time') || 0 }) })
const forToday = k => { const [d, v] = (localStorage[k] || '').split('|'); return d === TODAY() ? v : '' }
const setProfile = o => S.put('profile', 'profile', { ...profile(), ...o })

/* ---------- pieces ---------- */
let toastT
// An open sheet covers and blocks everything outside it, so the message has to sit inside the sheet to be seen and tapped.
const holdToast = () => (sheet.open ? sheet : document.body).append(toastEl)
function toast(text, undo) { toastEl.innerHTML = `<span>${esc(text)}</span>${undo ? '<button>Undo</button>' : ''}`; toastEl.hidden = false; holdToast(); if (undo) toastEl.querySelector('button').onclick = () => { undo(); toastEl.hidden = true; render() }; clearTimeout(toastT); toastT = setTimeout(() => toastEl.hidden = true, 5000) }
let onClose = null
function open(html, closing) { onClose?.(); onClose = closing || null; sheet.innerHTML = `<button class="ico x" data-a="close" aria-label="Close">${I.x}</button>${html}`; if (!sheet.open) sheet.showModal(); holdToast(); sheet.scrollTop = 0 }
sheet.addEventListener('close', () => { if (sheet.open) return; onClose?.(); onClose = null; sheet.innerHTML = ''; holdToast(); if (profile() && !ui.lift && !ui.draft && ui.tab !== 'food') render(); else mount() })
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close() })
const chips = (name, opts, on, many) => `<div class="chips${opts[0][2] ? ' tall' : ''}" data-chips="${name}"${many ? ' data-many' : ''}>${opts.map(([v, t, about]) => `<button type="button" data-v="${v}" aria-pressed="${many ? (on || []).includes(v) : on === v}">${t}${about ? `<small>${about}</small>` : ''}</button>`).join('')}</div>`
const picked = (root, name) => { const c = root.querySelector(`[data-chips="${name}"]`); const v = [...c.querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.v); return 'many' in c.dataset ? v : v[0] }
const field = (label, name, val = '', extra = 'inputmode="decimal"', hint = '') => `<label>${label}${hint ? `<small>${hint}</small>` : ''}<input name="${name}" value="${esc(val)}" autocomplete="off" ${extra}></label>`
const num = v => { const n = parseFloat(String(v).replace(/,/g, '')); return isFinite(n) && n >= 0 ? n : null }

/* ---------- the 3D body ---------- */
let player, canvas, shown = ''
const stageNow = () => sheet.querySelector('[data-stage]') || view.querySelector('[data-stage]')
async function mount() {
  const host = stageNow(); if (!host) { player?.pause(); return }
  const { stage: id, bad, op } = host.dataset
  if (!canvas) { canvas = document.createElement('canvas'); canvas.setAttribute('aria-label', '3D demonstration. Drag to turn it.') }
  if (canvas.parentNode !== host) host.append(canvas)
  const sex = profile()?.sex || 'male', key = [id, sex, op].join()
  try {
    if (!player) { const { ExercisePlayer } = await import('./player/index.ts'); player ||= new ExercisePlayer(canvas, { data: new URL('3d', document.baseURI).href, onMuscle: m => { if (stageNow()?.dataset.stage === 'body-map') { ui.muscle = m; const t = $('#musc'); if (t) t.innerHTML = muscleLine() } } }) }
    if (key !== shown) { shown = key; canvas.style.opacity = 0; const lift = E.LIFT[id]; if (!await player.load(lift?.clip || id, sex, op ? JSON.parse(op) : lift.m.map(m => m[1]))) return; canvas.style.opacity = 1; host.querySelector('p')?.remove() } else host.querySelector('p')?.remove()
    const now = stageNow(); if (now !== host) return
    if (id === 'body-map') { player.seek(0); player.pause() } else { player.play(); const b = E.LIFT[id].bad.find(x => x[0] === (now.dataset.bad || bad)); player.compare(b ? { id: b[0], region: b[1] } : null, now.dataset.good !== '1') }
  } catch (e) {
    if (e?.name === 'AbortError' || shown && shown !== key) return // another lift was opened first, and that one is loading now
    console.error(e); shown = ''; const p = host.querySelector('p'); if (p) p.textContent = navigator.onLine ? 'The 3D view could not load.' : 'The 3D view for this lift needs a connection the first time.' }
}
const stage = (id, more = '') => `<div class="stage" data-stage="${id}" ${more}><p>Loading 3D…</p></div>`

/* ---------- today ---------- */
const atHome = () => localStorage.home === TODAY()
const placeOf = k => k.length > 1 ? 'home' : 'gym', planCtx = k => ctx(placeOf(k))
const names = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)
const plain = m => m.toLowerCase().replace(/(front|side|rear) delts/, '$1 shoulders')
const works = s => names([...new Set(s.items.map(i => plain(E.LIFT[i.lift].m[0][0])))].slice(0, 4))
const todo = (done, title, body, note = '') => `<section class="todo${done ? ' did' : ''}"><h2>${done == null ? '' : `<i aria-hidden="true">${done ? '✓' : ''}</i>`}${title}${note ? `<small>${note}</small>` : ''}</h2>${body}</section>`
const reps = (l, c) => { const { lo, hi } = E.range(l.id, c); return `${lo} to ${hi}` }
const liftRows = (k, s, c) => s.items.map((i, at) => { const l = E.LIFT[i.lift], g = E.suggest(l.id, c), m = E.mate(s, at); return `${m > at ? `<p class="super"><b>Superset.</b> Do a set of each, then rest.</p>` : ''}<button class="row" data-a="show:${l.id}"><span><b>${l.name}</b><small>${i.sets.length} ${s.circuit ? 'rounds' : 'sets'} of ${reps(l, c)}${s.added?.includes(l.id) ? ', added this week' : ''}</small></span><span class="num">${l.unit === 'bw' ? '' : g.w + ' lb'}</span></button>` }).join('')
/** Says in plain words how the week changed this gym day. */
function changed(s) {
  if (!s.out) return localStorage.usual === TODAY() ? '<p><button class="link" data-a="usual:0">Adjust it to my week again</button></p>' : ''
  const nm = a => names(a.map(x => low(E.LIFT[x].name))), ms = a => names([...new Set(a.map(x => plain(E.LIFT[x].m[0][0])))])
  return `<p>${s.home ? `You already worked your ${ms(s.out)} at home` : `Your ${ms(s.out)} ${s.out.length > 1 ? 'have' : 'has'} had enough this week`}, so ${nm(s.out)} ${s.out.length > 1 ? 'are' : 'is'} out. ${s.added.length ? `${nm(s.added).replace(/^./, c => c.toUpperCase())} ${s.added.length > 1 ? 'are' : 'is'} in, because your ${ms(s.added)} ${/s$/.test(ms(s.added)) ? 'are' : 'is'} behind.` : s.more.length ? '' : 'This one is shorter.'}${s.more.length ? ` You get an extra set of ${nm(s.more)} instead.` : ''} <button class="link" data-a="usual:1">Use the usual version</button></p>`
}
/** Asked before the workout, when a lift is out of line with the others. Nothing changes unless they tap. */
function nudge(s, c) {
  const { up, form } = E.nudges(s, c), said = a => names(a.map(x => low(E.LIFT[x].name))), L = x => E.LIFT[x.lift], lb = l => l.unit === 'db' ? 'lb each' : 'lb'
  const why = l => ({ db: 'counting both dumbbells instead of one hand', stack: 'a machine that runs light', plate: 'a machine that runs light', cable: 'a cable that runs light' })[l.unit] || 'using momentum'
  return (up ? `<div class="ask"><h3>${L(up).name}: you might have more in you</h3><p>Your ${said(up.from)} ${up.from.length > 1 ? 'say' : 'says'} you could do more than ${up.now} ${lb(L(up))}. Try ${up.w} today?</p><div class="two"><button data-a="nudge:up:${up.lift}">Try ${up.w}</button><button data-a="nudge:no:${up.lift}">Stay at ${up.now}</button></div></div>` : '')
    + (form ? `<div class="ask"><h3>${L(form).name}: is your form right?</h3><p>${form.now} ${lb(L(form))} is a lot heavier than your ${said(form.from)} would suggest. You could just be strong here. It can also be short reps, or ${why(L(form))}.</p><div class="two"><button data-a="show:${form.lift}">Show me good form</button><button data-a="nudge:good:${form.lift}">My form is good</button></div><button class="link" data-a="nudge:light:${form.lift}">Go down to ${form.w} today and check</button></div>` : '')
}
// Someone said yes to working around a sore spot, so check before the next workout instead of leaving lifts out for good.
function stillHurts(c) {
  const a = E.askAgain(c); if (!a) return ''
  return `<div class="ask"><h3>How's your ${E.bodyPart(a.part)}?</h3><p>I left out the lifts most likely to bother it.${a.long ? " It's been over two weeks, so it's worth getting it looked at." : ''}</p><div class="two"><button data-a="still:${a.part}:yes">Still hurts</button><button data-a="still:${a.part}:no">It's fine now</button></div></div>`
}
/** Today's workout: one suggestion, ready to start, easy to change. */
function trainCard(c) {
  const t = E.today(c, atHome()), act = active(), D = E.liftDay(c.workouts, TODAY()), sum = D ? `<p>${daySays(D)}</p>${dayPrs(D)}<details class="ate" style="margin-top:0" data-keep="lifted" ${ui.keep.lifted ? 'open' : ''}><summary>See every lift (${D.lifts.length})</summary>${dayRows(D)}</details>` : ''
  if (act) return todo(false, 'Finish your workout', `<div class="card"><p>${E.doneName(act)} is still open.</p><button class="go wide" data-a="resume">Keep going</button></div>`) + (D ? todo(true, `${names(D.names)} done`, `<div class="card">${sum}</div>`) : '')
  if (t.kind === 'done') return todo(true, `${D ? names(D.names) : E.planName(t.plan)} done`, `<div class="card">${sum}<p style="margin-top:8px"><b>${E.planName(t.next)}</b> is ready for the next time you can go.</p>${changed({ ...E.session(t.next, { ...c, place: 'gym', today: t.on }) }).replace(/ <button.*?<\/button>/, '')}</div>`)
  const pc = { ...planCtx(t.plan), today: TODAY() }, s = E.session(t.plan, pc), b = t.kind === 'home' ? null : E.bonus(c)
  const say = (k, v, opts, label) => `<select data-say="${k}" aria-label="${label}">${opts.map(([x, t]) => `<option value="${x}"${x === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`
  const ask = `<p class="say">I'm ${say('place', atHome() ? 'home' : 'gym', [['gym', 'at the gym'], ['home', 'at home']], 'Where you are')} with ${say('time', String(c.time || c.profile.minutes || 60), ['20', '30', '45', '60', '75'].map(m => [m, m + ' minutes']), 'Time you have')} and I feel ${say('feel', c.feel || 'good', [['good', 'good'], ['low', 'run down']], 'How you feel')}</p>`
  const extra = b ? `<div class="part"><h3>Got ${b.min} minutes at home?</h3><p>${b.plan === 'circuit' ? 'A kettlebell circuit' : 'Arms and shoulders'} would take you from ${b.from}% to ${b.to}% of your weekly muscle goal. It mostly helps your ${names(b.helps.map(plain))}.</p><div class="two"><button data-a="begin:${b.plan}">Start it</button><button data-a="preview:${b.plan}">See what's in it</button></div></div>` : ''
  const cut = s.cut?.length ? `<p>To fit ${c.time || c.profile.minutes} minutes, ${names(s.cut.map(x => low(E.LIFT[x].name)))} ${s.cut.length > 1 ? 'are' : 'is'} out. The big lifts stay.</p>` : '', stuck = s.items.map(i => [E.LIFT[i.lift], E.suggest(i.lift, pc)]).filter(([, g]) => g.stuck)
  const two = s.items.filter(i => i.pair).map(i => low(E.LIFT[i.lift].name)), could = !two.length && E.couldPair(t.plan, pc)
  const pair = could && prefs().supersets == null ? `<div class="ask"><h3>Open to a superset?</h3><p>That's two easy lifts back to back, then a rest. It fits more into ${c.time || c.profile.minutes} minutes. I only pair small lifts that use the same gear, so you don't hold up two machines. Tap no if your gym doesn't allow it.</p><div class="two"><button data-a="supers:1">Yes</button><button data-a="supers:0">No thanks</button></div></div>` : ''
  const paired = two.length ? `<p>${names(two).replace(/^./, x => x.toUpperCase())} are a superset. Same gear, one spot. <button class="link" data-a="supers:0">Turn supersets off</button></p>` : could && prefs().supersets === false ? '<p><button class="link" data-a="supers:1">Use a superset to fit more in</button></p>' : ''
  const plan = s.items.length ? `<div class="part"><h1 class="plan">${E.planName(t.plan)}</h1><p class="mute">About ${E.minutes(s)} min${s.place !== 'home' && GYMS.includes(c.profile.gym) ? ` at ${esc(c.profile.gym)}` : ''}. Works your ${works(s)}.</p>${s.circuit ? '' : `<button class="link" data-a="rests:${t.plan}">Rest ${restSpan(s)} between sets</button>`}${ask}${stillHurts(c) || pair || nudge(s, pc)}<button class="go wide" data-a="begin:${t.plan}">Start workout</button><div class="why"><p>${t.why}</p>${changed(s)}${cut}${paired}${s.light ? "<p>Fewer sets and lighter weights today. It won't count against your progress.</p>" : ''}${stuck.map(([l, g]) => `<p>${l.name} is stuck. ${g.why}</p>`).join('')}${s.missing?.length ? `<p>No good home version of ${names(s.missing.map(x => low(E.LIFT[x].name)))}, so your next gym day will lean that way.</p>` : ''}</div>${liftRows(t.plan, s, pc)}<div class="under" style="margin-top:4px"><button class="link" data-a="edit:${t.plan}">Change this workout</button>${t.kind === 'home' ? '' : '<button class="link" data-a="whyplan">Why these lifts?</button>'}</div></div>` : `<div class="part">${ask}<p>Nothing fits what you have at home. Add your equipment in Settings.</p></div>`
  return todo(null, 'When you can train', plan + extra)
}
const strip = c => `<h2>Up next at the gym</h2><p style="margin:0">${E.queue(c).map(E.planName).join(', then ')}.</p><small>No set days. Go when you can. The order is worked out again after every workout, at the gym or at home.</small>`
/** Yesterday in one look: workout, food, steps, which muscles are ready, and what to do today. Opens by itself once a day. */
function recapSheet() {
  const c = ctx(), y = E.addDays(TODAY(), -1), ck = E.checkin(y, c), D = E.liftDay(c.workouts, y), F = ck.ate; if (ck.empty) return
  const r = E.recency(c.workouts, TODAY()), say = a => names(a.map(x => plain(x.m))), rest = r.filter(x => x.days != null && x.days < 2), off = r.filter(x => x.days == null), ago = [...new Set(r.filter(x => x.days >= 2).map(x => x.days))].sort((a, b) => b - a)
  const t = E.today(c, atHome()), s = E.session(t.kind === 'done' ? t.next : t.plan, planCtx(t.kind === 'done' ? t.next : t.plan)), cap = x => x.replace(/^./, z => z.toUpperCase())
  const body = r.some(x => x.days != null) ? `<h3>Your muscles</h3>${rest.length ? `<p>Let these rest: ${say(rest)}.</p>` : ''}${ago.length ? `<p>Ready to work:</p><ul>${ago.map(n => `<li>${cap(say(r.filter(x => x.days === n)))}, ${n} days ago</li>`).join('')}</ul>` : ''}${off.length ? `<p>Not in the last two weeks: ${say(off)}.</p>` : ''}${s.items.length ? `<p><b>${E.planName(s.plan)}</b> is next. It works your ${works(s)}.</p>` : ''}` : ''
  open(`<h2 id="recap">How yesterday went</h2><p><b>${ck.head}.</b></p>
  <h3>Workout</h3>${D ? `<p>${names(D.names)}. ${daySays(D)}</p>${dayPrs(D)}` : '<p>No workout.</p>'}
  ${ck.steps != null ? `<div class="bars">${macro('Steps', ck.steps, ck.goal, '')}</div>` : ''}
  <h3>Food</h3>${F ? `<div class="bars">${macro('Calories', F.kcal, ck.T.kcal, '')}${macro('Protein', F.p, ck.T.p)}</div>${F.top.length > 1 ? `<p class="mute">Most of your protein came from ${names(F.top.map(x => esc(x)))}.</p>` : ''}` : '<p>Nothing logged.</p>'}
  ${ck.next.length ? `<h3>Do better today</h3><ul>${ck.next.map(x => `<li>${x.replace(/ tomorrow/g, ' today')}</li>`).join('')}</ul>` : ''}${body}
  ${ck.avg ? `<p class="mute">Last 7 days: ${n0(ck.avg.kcal)} calories and ${ck.avg.p} g protein a day.${ck.weekOk ? ' The week is on track, and that matters more than one day.' : ''}</p>` : ''}<button class="go wide" data-a="close">Got it</button>`)
}
function maybeRecap() {
  if (localStorage.recap === TODAY() || ui.tab !== 'today' || !profile() || ui.draft || ui.lift || sheet.open || document.hidden || typing() || !prefs().toured || E.checkin(E.addDays(TODAY(), -1), ctx()).empty) return
  localStorage.recap = TODAY(); recapSheet()
}
function vToday() {
  const c = ctx(), p = c.profile, d = TODAY(), T = E.targets(p), t = E.sumFood(c.foods.filter(f => f.d === d)), w = c.weights.at(-1), wAge = w ? E.between(w.d, d) : 99
  const ck = E.checkin(E.addDays(d, -1), c), need = { kcal: T.kcal - t.kcal, p: T.p - t.p, f: T.f - t.f }, fresh = E.freshLift(c), change = E.calorieChange(p, c.weights, d)
  const supps = S.list('supp').filter(s => !s.end || s.end >= d), logs = S.list('supplog'), tried = fresh?.state === 'try' && E.history(c.workouts, fresh.lift).length, F = fresh && E.LIFT[fresh.lift], took = s => logs.some(l => l.supp === s.id && l.d === d)
  const eaten = c.foods.filter(f => f.d === d).sort((a, b) => a.t - b.t); ui.ideaList = E.dailyIdeas(p, need, new Date().getHours(), c.foods, d)
  const walked = c.steps.find(s => s.d === d)?.n, goal = p.stepGoal || 8000 // only there if the iPhone sent them
  const lifted = Math.max(0, ...c.workouts.filter(x => x.done && x.d === d).map(x => x.end || x.start)), refueled = E.sumFood(eaten.filter(f => f.t > lifted)).p >= 20 // already had that meal
  const ate = t.kcal >= T.kcal * .9 && t.p >= T.p * .9
  const F0 = ck.ate, line = F0 ? `${n0(F0.kcal)} of ${n0(ck.T.kcal)} calories, ${n0(F0.p)} of ${ck.T.p} g protein` : ''
  const check = ck.empty ? '' : `<div class="todo yday"><button class="row" data-a="recap"><span><b>How yesterday went</b><small>${line || ck.head}</small></span>${I.next}</button></div>`
  return `<div class="top"><h1>${new Date().toLocaleDateString(undefined, { weekday: 'long' })}</h1><button class="ico" data-a="settings" aria-label="Settings">${I.gear}</button></div>
  ${S.status.error ? `<p class="warn">${esc(S.status.error)}</p>` : ''}
  ${localStorage.confirm && !S.status.user ? '<div class="card"><h3>Your backup isn\'t on yet</h3><p>Tap the link in the confirmation email, then sign in.</p><button class="go wide" data-a="mailsheet">Finish</button></div>' : ''}
  ${check}
  ${trainCard(c)}
  ${gearAsk(p) ? '<div class="card"><h3>Which weights do you have at home?</h3><p>I never asked which kettlebells, dumbbells or bar you own. Tell me once and your home workouts will use the right ones.</p><button class="go wide" data-a="gear">Add them</button></div>' : ''}
  ${tried ? `<div class="card"><h3>Keep ${low(F.name)}?</h3><p>You tried it this week.</p><div class="two"><button class="go" data-a="fresh:keep">Keep it</button><button data-a="fresh:back">Go back</button></div></div>` : ''}
  ${fresh && fresh.state === 'offer' ? `<div class="card"><h3>New lift this week: ${low(F.name)}</h3><p>${esc(F.why)} <span class="mute">${F.coach}</span></p><p class="mute">It would take the place of ${low(E.LIFT[fresh.was].name)} in ${E.planName(fresh.slot.split('-')[0])}.</p><div class="two"><button class="go" data-a="fresh:try">Try it</button><button data-a="fresh:skip">Skip</button></div><button class="link" data-a="show:${F.id}">See how it's done</button></div>` : ''}
  ${todo(ate, 'Eat', `<div class="card">${active() || !lifted || refueled || ate ? '' : '<p>You trained today, so have a real meal with protein and carbs next.</p>'}<p>${ate ? 'You hit your food for today.' : need.kcal > 0 ? `<b>${n0(need.kcal)} calories</b>${need.p > 0 ? ` and <b>${n0(need.p)} g protein</b>` : ''} to go.` : `You are over on calories${need.p > 0 ? `, but still ${n0(need.p)} g short on protein` : ''}.`}</p><div class="bars">${macro('Calories', t.kcal, T.kcal, '')}${macro('Protein', t.p, T.p)}</div>${eaten.length ? `<details class="ate" data-keep="ate" ${ui.keep.ate ? 'open' : ''}><summary>What you had today (${eaten.length})</summary><ul>${eaten.map(f => `<li><span>${esc(f.name)}</span><span>${n0(f.kcal)} cal, ${n0(f.p)} g</span></li>`).join('')}</ul></details>` : ''}<button class="wide" style="margin-top:14px" data-a="tab:food">Add food</button></div>`)}
  ${need.kcal > 100 ? `<div class="todo"><details data-keep="ideas" ${ui.keep.ideas ? 'open' : ''}><summary class="big">Need quick ideas?</summary><p class="mute" style="margin:0">New ones every day. Tap one to add it.</p>${ui.ideaList.slice(0, 3 + ui.idea).map(ideaRow).join('')}${ui.ideaList.length > 3 + ui.idea ? '<button class="link" data-a="moreideas">Show more</button>' : ''}</details></div>` : ''}
  ${walked == null ? stepsAsk(c) : todo(walked >= goal, 'Walk', `<p><b class="num" style="font-size:26px">${n0(walked)}</b> of ${n0(goal)} steps${walked >= goal ? '. Goal reached.' : ''}</p>`)}
  ${waterCard()}
  ${stepsOffer(p)}
  ${change ? `<div class="card"><h3>Your weight trend</h3><p>${esc(change.text)}</p><div class="two"><button class="go" data-a="cals:${change.add}">Yes, change it</button><button data-a="cals:0">Leave it</button></div></div>` : ''}
  ${wAge >= 7 && E.between(prefs().weighSkip || '2000-01-01', d) >= 7 ? `<div class="todo"><h2>Weekly weigh in</h2><p>${w ? `Last time you were ${w.w} lb. ` : ''}Once a week is enough. Mornings before you eat work best.</p><div class="two"><button data-a="weigh">Add weight</button><button data-a="weighskip">Skip this week</button></div></div>` : ''}
  ${supps.length ? todo(supps.every(took), 'Take', `<div class="card">${supps.map(s => { const on = took(s); return `<button class="row" data-a="tick:${s.id}" aria-pressed="${on}"><span><b>${esc(s.name)}</b><small>${esc(s.dose || '')}</small></span><span${on ? ' style="color:var(--good);font-weight:600"' : ''}>${on ? '✓ Taken' : 'Mark taken'}</span></button>` }).join('')}</div>`) : ''}
  ${c.workouts.some(x => x.done) ? '' : '<div class="todo"><h2>Already lifting?</h2><p>Add screenshots of past workouts and your weights fill themselves in.</p><button data-a="import">Add past workouts</button></div>'}${strip(c)}<button class="link" data-a="tour">How this app works</button>`
}
const macro = (l, v, t, unit = ' g') => `<div class="macro"><div><span>${l}</span><span>${n0(v)} of ${n0(t)}${unit}</span></div><div class="bar"><i style="width:${Math.min(100, v / t * 100)}%"></i></div></div>`
const ideaRow = i => `<button class="row" data-a="idea:${esc(i.name)}"><span><b>${esc(i.name)}</b><small>${i.own ? (i.own > 1 ? `You've had this ${i.own} times.` : `You had this ${nice(i.d)}.`) : `${i.like ? `You often have ${i.like}. ` : ''}${i.min} min. ${esc(i.how)}`}</small></span><span style="text-align:right"><span class="num">${i.p} g</span><br><small>${i.kcal} cal</small></span></button>`

/* ---------- train ---------- */
function vTrain() {
  const c = ctx(), act = active(), past = c.workouts.filter(w => w.done).sort((a, b) => b.start - a.start), wk = past.filter(w => w.d >= E.monday(TODAY())).length, want = (c.profile.gymDays || 0) + (c.profile.homeDays || 0)
  return `<div class="top"><h1>Train</h1></div>${act ? `<button class="go wide" data-a="resume">Back to ${esc(E.doneName(act))}</button>` : ''}<p class="mute">${wk} of ${want} workouts this week. Tap a workout to see it, change it or start it.</p>
  <h2 style="margin-top:12px">Your workouts</h2><div class="card">${(c.profile.gymDays >= 3 ? ['A', 'B', 'C'] : ['A', 'B']).concat('arms', (c.profile.home || []).includes('kb') ? 'circuit' : []).map(k => { const s = E.session(k, planCtx(k)); return `<button class="row" data-a="preview:${k}"><span><b>${E.planName(k)}</b><small>About ${E.minutes(s)} min. ${s.items.map(i => E.LIFT[i.lift].name).join(', ')}</small></span></button>` }).join('')}</div>
  <h2>History</h2><button class="wide" data-a="import">Add past workouts from screenshots</button><div class="card">${past.length ? past.slice(0, ui.allPast ? 999 : 8).map(w => `<button class="row" data-a="past:${w.id}"><span><b>${esc(w.title || E.doneName(w))}</b><small>${nice(w.d)}${w.from ? ', added by you' : w.end - w.start < 6e4 ? '' : `, ${Math.round((w.end - w.start) / 6e4)} min`}</small></span><span class="num">${w.items.reduce((n, i) => n + i.sets.filter(s => s.ok).length, 0) + (w.also || []).reduce((n, i) => n + i.sets.length, 0)} sets</span></button>`).join('') + (past.length > 8 && !ui.allPast ? '<button class="link" data-a="allpast">Show all</button>' : '') : '<p class="mute">Your finished workouts will be listed here.</p>'}</div>`
}
const setText = (l, s) => l.unit === 'bw' ? `${s.r}` : l.unit === 'assist' ? `${s.w} help × ${s.r}` : `${s.w} × ${s.r}`
function whyPlan() {
  const c = ctx('gym'), w = E.planWeek(c), low4 = w.filter(x => x.n < 4), link = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`
  open(`<h2>Why these lifts?</h2>
  <h3>Enough sets</h3><p>A ${link('https://pubmed.ncbi.nlm.nih.gov/34125411/', '2021 review')} says to get at least 4 hard sets a week for each muscle. More sets build more, but each extra one adds a little less.</p><p>${low4.length ? `Your plan gets there for everything except ${names(low4.map(x => `${low(x.m)} (${n0(x.n)})`))}. ${(c.profile.minutes || 60) < 60 ? 'A 60 minute workout covers most of that.' : (c.profile.gymDays || 2) < 3 ? 'A third gym day fills that in.' : 'You can add a lift for it.'}` : 'Your plan gets there for every muscle below.'}</p>
  <div class="card">${w.map(x => `<div class="row"><span>${x.m}</span><span class="num">${+x.n.toFixed(1)} sets</span></div>`).join('')}</div><small>A set counts as half for a muscle that only helps.</small>
  <h3>Push and pull</h3><p>${link('https://www.pubmed.gov/30558493/', 'A 2019 review of 25 studies')} found that how often you train a muscle matters little when the weekly sets are the same. So on ${(c.profile.gymDays || 2) >= 3 ? 'your gym days' : 'two gym days'}, push one day and pull the other works.</p>
  <h3>Big lifts first</h3><p>Presses, squats, rows and pulldowns train several muscles at once, so they go first and always stay. Small lifts fill in what those miss. Where a coach like Jeff Nippard favors a lift, its page says so.</p>
  <h3>Your part</h3><p>Finish most sets a rep or two before you'd fail. If you don't like a lift, change it. The one you'll keep doing wins.</p><button class="go wide" data-a="close">Got it</button>`)
}
function previewSheet(k) {
  const c = planCtx(k), s = E.session(k, c)
  open(`<h2>${E.planName(k)}</h2>${s.items.length ? `<p class="mute">About ${E.minutes(s)} min. Tap a lift to see how it's done.</p>${changed(s)}<div class="card">${liftRows(k, s, c)}</div>${s.circuit ? '<p class="mute">Do one set of each in a row, rest, then go again.</p>' : ''}<div class="two"><button data-a="edit:${k}">Change plan</button><button class="go" data-a="begin:${k}">Start workout</button></div>` : '<p>Nothing fits the equipment you have. Change it in Settings.</p>'}`)
}
/* ---------- changing the plan ---------- */
const planOf = k => prefs().plans?.[k] || E.base(k, planCtx(k)).items.map(i => ({ slot: i.slot, main: !!i.main, lift: i.lift, sets: i.sets.length }))
const setPlan = (k, items) => { const plans = { ...prefs().plans }; if (items) plans[k] = items; else delete plans[k]; S.put('prefs', 'prefs', { ...prefs(), plans }) }
/** Uses `lift` in this spot from now on, in the suggested plan and in the person's own version of it. */
function setSpot(slot, lift) {
  const k = slot.split('-')[0], pf = prefs(), plans = { ...pf.plans }
  if (plans[k]) plans[k] = plans[k].map(x => x.slot === slot ? { ...x, lift } : x); else if (/^H/.test(k) || planOf(k).some(x => x.slot === slot && E.LIFT[x.lift].g !== E.LIFT[lift].g)) plans[k] = planOf(k).map(x => x.slot === slot ? { ...x, lift } : x)
  S.put('prefs', 'prefs', { ...pf, plans, swap: { ...pf.swap, [slot]: lift } })
}
function editSheet(k) {
  const items = planOf(k), circuit = E.session(k, planCtx(k)).circuit, y = sheet.scrollTop
  open(`<h2>Change ${E.planName(k)}</h2><p class="mute">This becomes your usual version. It can still adjust when you've just trained something at home.</p>${items.map((x, i) => `<div class="card edit"><b>${E.LIFT[x.lift].name}</b><button class="ico" data-a="erm:${k}:${i}" aria-label="Remove ${E.LIFT[x.lift].name}">${I.del}</button><div><button data-a="eswap:${k}:${i}">Swap</button><button data-a="eup:${k}:${i}" ${i ? '' : 'disabled'}>Move up</button><span class="count"><button data-a="esets:${k}:${i}:-1" aria-label="Fewer ${circuit ? 'rounds' : 'sets'}">−</button><span>${x.sets || 3} ${circuit ? 'rounds' : 'sets'}</span><button data-a="esets:${k}:${i}:1" aria-label="More ${circuit ? 'rounds' : 'sets'}">+</button></span></div></div>`).join('')}<div class="two"><button data-a="eadd:${k}">Add a lift</button><button class="go" data-a="close">Done</button></div>${prefs().plans?.[k] ? `<button class="link" data-a="ereset:${k}">Go back to the suggested plan</button>` : ''}`); sheet.scrollTop = y
}
function pickSheet(k, i) {
  const items = planOf(k), was = items[i], c = planCtx(k), sore = E.sorePlaces(c.pains, c.today), free = l => !items.some(x => x.lift === l.id), like = was ? E.choices(E.LIFT[was.lift].g, c.place, c.profile, sore).filter(free) : [], rest = LIFTS.filter(l => E.doable(l, c.place, c.profile, sore) && free(l) && !like.includes(l)).sort(byMuscle)
  open(`<h2>${was ? `Swap ${low(E.LIFT[was.lift].name)}` : 'Add a lift'}</h2>${liftFind}${like.length ? `<h3>Works the same muscles</h3>${liftList(like, `eput:${k}:${i}`)}<h3>Everything else</h3>` : ''}${liftList(rest, `eput:${k}:${i}`)}<button class="wide" data-a="edit:${k}">Cancel</button>`)
}
/* ---------- how it works ---------- */
function tour() {
  const step = (h, t) => `<li><b>${h}</b><br>${t}</li>`
  open(`<h2>How this works</h2><p>Open <b>Today</b> and go down the list. That's the whole job.</p><ol class="steps">${step('Train', "Your workout is already picked, with weights. The line above Start says where you are, how long you have and how you feel. Tap any underlined part to change it, and the workout changes too.")}${step('Log each set', 'Set the weight and reps, tap how many more you could have done, then Log set. It times your rest and works out your next weight.')}${step('Eat', "Tap Add food. Scan a barcode, search, or paste an estimate. Foods you repeat become one tap.")}${step('Drink and weigh in', 'Tap what you drank. Once a week, add your weight.')}${step('Read your check-in', "After 6 pm it tells you how the day went and what to do tomorrow.")}</ol><p class="mute"><b>Train</b> holds every workout and your history. <b>Progress</b> shows your muscles, strength, weight and supplements. Settings is at the top right of Today.</p><button class="go wide" data-a="close">Got it</button>`)
}
function showLift(id) {
  const l = E.LIFT[id]
  open(`<h2>${l.name}</h2>${stage(id)}${l.clip ? '<p class="mute">The figure uses the plate version. Your legs move the same way.</p>' : ''}<div class="seg" id="form" style="margin:8px 0"><button data-a="form::" aria-pressed="true">Good form</button>${''}</div><p class="mute">Common mistakes. Tap one to see it.</p><div class="chips" id="bad">${l.bad.map(b => `<button data-a="form:${b[0]}" aria-pressed="false">${b[2]}</button>`).join('')}</div>${l.why ? `<p>${esc(l.why)}${l.coach ? ` <span class="mute">${l.coach}</span>` : ''}</p>` : ''}<p class="mute">Works ${l.m.filter(m => m[1] >= .5).map(m => m[0].toLowerCase()).join(', ')}.</p>${E.history(S.list('workout'), id).slice(-4).reverse().map(h => `<div class="row"><span>${nice(h.d)}</span><span class="num">${h.sets.map(s => setText(l, s)).join('  ')}</span></div>`).join('')}`)
  mount()
}

/* ---------- workout in progress ---------- */
const save = w => S.put('workout', w.id, w)
function pick(w, i, s) {
  const x = w.items[i], l = E.LIFT[x.lift]; if (ui.badOn !== l.id) { ui.bad = ''; ui.badOn = l.id } ui.i = i; ui.s = s; const cur = x.sets[s], before = x.sets.slice(0, s).filter(y => y.ok).at(-1), g = ui.g = E.suggest(l.id, ctx(w.place))
  ui.v = cur?.ok ? { w: cur.w, r: cur.r, left: cur.left ?? null } : before ? { w: before.w, r: Math.max(1, before.left === 0 ? before.r - 1 : before.r), left: null } : { w: g.w, r: g.r, left: null }
}
// A new weight brings new reps, unless the person already set the reps themselves.
function newReps() {
  const w = active(), x = w.items[ui.i], g = ui.g, set = x.sets[ui.s]; if (ui.v.typed || set?.ok) return
  const before = x.sets.slice(0, ui.s).filter(s => s.ok).at(-1), at = E.repsAt(x.lift, ui.v.w, ctx(w.place), x.sets); ui.v.heavy = at?.heavy
  ui.v.r = before?.w === ui.v.w ? Math.max(1, before.left === 0 ? before.r - 1 : before.r) : ui.v.w === g.w && !before ? g.r : at?.r ?? ui.v.r
}
// Nothing here is a rule: it says why, gives a default, and lets the person pick. What they pick is remembered.
function choice(w, x, l) {
  const c = ctx(w.place), btn = (a, o, t) => o ? `<button data-a="say:${a}:${o.w}:${o.r}"${a === 'same' ? ' class="main"' : ''}>${t}<small>${o.w} lb × ${o.r}</small></button>` : ''
  if (w.circuit || x.sets[ui.s]?.ok) return ''
  if (!x.sets.some(s => s.ok)) {
    const o = E.offer(l.id, c); if (!o) return ''
    const guess = ui.g.kind === 'guess'
    return `<div class="choose"><p><b>${o.ask}</b></p><div>${btn('less', o.less, guess ? 'Go lighter' : 'Stay here')}${btn('same', o.same, ui.g.kind === 'up' ? 'Go up' : guess ? 'Sounds right' : ui.g.kind === 'gap' ? 'Ease back in' : 'Stay here')}${btn('more', o.more, guess ? 'I can do more' : ui.g.kind === 'gap' ? "I'm fine" : 'Try it')}</div></div>`
  }
  const n = x.asked === ui.s ? null : E.nextStep(l.id, x.sets, c); if (!n) return ''
  return `<div class="choose"><p><b>${n.a === 'more' ? 'That looked easy. Comfortable with more?' : 'That was a tough one. Want to go lighter?'}</b></p><div><button data-a="step:0">Stay here<small>${n.now} lb</small></button><button data-a="step:${n.w}:${n.r}">${n.a === 'more' ? 'Go up' : 'Go lighter'}<small>${n.w} lb × ${n.r}</small></button></div></div>`
}
function repsSheet() {
  const w = active(), l = E.LIFT[w.items[ui.i].lift], c = ctx(w.place), now = E.range(l.id, c), own = now.by === 'you', opts = [[5, 8, 'Heavier weight, fewer reps'], [8, 12, 'In the middle'], [12, 20, 'Lighter weight, more reps']]
  open(`<h2>How do you like to do these?</h2><p>All of these build muscle if you finish within a rep or two of your limit. Pick what feels good on ${low(l.name)}.</p><div class="card">${opts.map(([a, b, t]) => `<button class="row" data-a="like:${a}:${b}" aria-pressed="${own && now.lo === a && now.hi === b}"><span><b>${a} to ${b} reps</b><small>${t}</small></span>${own && now.lo === a && now.hi === b ? '<span>✓</span>' : ''}</button>`).join('')}<button class="row" data-a="like:0" aria-pressed="${!own}"><span><b>Pick for me</b><small>${l.lo} to ${l.hi}, unless your workouts show you like something else</small></span>${own ? '' : '<span>✓</span>'}</button></div>`)
}
const PLATE = [[45, '#2f62e0', 46], [35, '#f2b632', 40], [25, '#2f9e5b', 34], [10, '#d5d9e0', 26], [5, '#6b7280', 20], [2.5, '#9aa1ad', 15], [1.25, '#c3c8d1', 12]]
function plates(w) { let s = (w - 45) / 2, out = []; if (s < 0) return ''; for (const [p, c, h] of PLATE) while (s >= p - .01) { out.push([p, c, h]); s -= p } return `<div class="plates" aria-hidden="true">${out.map(([, c, h]) => `<i style="height:${h}px;background:${c}"></i>`).join('')}<span>${out.length ? out.map(p => p[0]).join(' + ') + ' each side of a 45 lb bar' : 'Just the bar, 45 lb'}</span></div>` }
const unitText = l => ({ db: 'lb each', bar: 'lb with bar', ezbar: 'lb with bar', plate: 'lb plates', assist: 'lb help', cable: 'lb', stack: 'lb', kb: 'lb', db1: 'lb' })[l.unit]
// Warm ups live beside the sets, so they are kept with the workout and never change the suggested weights.
const warmName = (l, a) => a === 45 && l.unit === 'bar' ? 'Bar' : a
function warmRow(w, x, l, ups) {
  const had = x.warm || [], began = x.sets.some(s => s.ok), top = Math.max(0, ...had.map(s => s.w)); if (w.circuit || l.unit === 'bw' || l.unit === 'assist' || began) return ''
  const left = began || x.nowarm || prefs().nowarm ? [] : ups.filter(([a]) => a > top); if (!left.length) return ''
  return `<b>Warm up</b><p class="mute" style="margin:0">Tap each one when it is done.${l.unit === 'bar' ? ' Weights include the 45 lb bar.' : ''}</p><div class="sets">${had.map((s, i) => `<button class="ok" data-a="warmedit:${i}" aria-label="Warm up ${s.w} lb for ${s.r}, done. Change it">✓ ${warmName(l, s.w)} × ${s.r}</button>`).join('')}${left.map(([a, r]) => `<button data-a="warmdid:${a}:${r}" aria-label="Mark warm up ${a} lb for ${r} done">${warmName(l, a)} × ${r}</button>`).join('')}<button data-a="warmadd" aria-label="Add a warm up" style="flex:0 0 44px">+</button></div>${left.length ? '<div class="under"><button class="link" data-a="warmoff">Remove warm ups</button></div>' : ''}`
}
const warmSheet = i => { const x = active().items[ui.i], l = E.LIFT[x.lift], s = x.warm?.[i]; open(`<h2>${s ? 'Change this warm up' : 'Add a warm up'}</h2><p class="mute">${l.unit === 'bar' ? 'Count the 45 lb bar. ' : ''}It's saved with your workout. It doesn't change your suggested weights.</p><form data-f="warm" data-i="${s ? i : ''}"><div class="two">${field('Weight (lb)', 'w', s?.w ?? '', 'inputmode="decimal" required')}${field('Reps', 'r', s?.r ?? '', 'inputmode="numeric" required')}</div><button class="go wide">Save</button>${s ? `<button type="button" class="link bad" data-a="warmdel:${i}">Remove it</button>` : ''}</form>${!s && (x.nowarm || prefs().nowarm) ? '<button class="link" data-a="warmon">Suggest warm ups again</button>' : ''}`) }
const setWarm = f => { const w = active(), x = w.items[ui.i]; x.warm = f(x.warm || []).sort((a, b) => a.w - b.w); if (!x.warm.length) delete x.warm; save(w); if (sheet.open) sheet.close(); render() }
// Always says what to do right now: rest, or which set.
function nowLine() {
  const w = active(), x = w?.items[ui.i]; if (!x) return ''; const word = w.circuit ? 'round' : 'set', at = `${word} ${ui.s + 1} of ${x.sets.length}`
  if (x.sets[ui.s]?.ok) return `${at[0].toUpperCase() + at.slice(1)}, done`
  return ui.rest > Date.now() ? `Rest, then ${at}` : at[0].toUpperCase() + at.slice(1)
}
function allDone() {
  const w = active(); if (!w || E.nextSet(w) || sheet.open) return; const n = w.items.reduce((t, i) => t + i.sets.filter(s => s.ok).length, 0)
  open(`<h2>All sets done</h2><p>That's ${n} ${n === 1 ? 'set' : 'sets'} of ${E.doneName(w)}. Finish to save it and see your summary.</p><button class="go wide" data-a="finishnow">Finish workout</button><div class="two" style="margin-top:10px"><button data-a="addlift">Add another lift</button><button data-a="close">Not yet</button></div>`)
}
/** Good form or bad form, right under the figure. Bad form opens on the first common mistake. */
const formPart = l => !l.bad.length ? '' : `<div class="seg form"><button data-a="form::" aria-pressed="${!ui.bad}">Good form</button><button data-a="form:${l.bad[0][0]}" aria-pressed="${!!ui.bad}">Bad form</button></div>${ui.bad ? `<div class="mist"><p class="mute">Common mistakes. Tap one to see it.</p><div class="chips">${l.bad.map(b => `<button data-a="form:${b[0]}" aria-pressed="${ui.bad === b[0]}">${b[2]}</button>`).join('')}</div></div>` : ''}`
function vLift(w) {
  if (!w.items[ui.i]) ui.i = 0; if (!ui.v) { const n = E.nextSet(w) || [0, 0]; pick(w, ...n) }
  const x = w.items[ui.i], l = E.LIFT[x.lift], rg = E.range(l.id, ctx(w.place)), cur = x.sets[ui.s], v = ui.v, secs = /Count seconds/.test(l.why), done = !E.nextSet(w), ups = x.main && !w.circuit && !x.sets.some(y => y.ok) ? E.warmup(l, ui.g.w, w.items.slice(0, ui.i).some(y => y.sets.some(z => z.ok) && E.LIFT[y.lift].m[0][0] === l.m[0][0])) : [], warm = warmRow(w, x, l, ups), word = w.circuit ? 'round' : 'set', did = x.sets.filter((s, i) => s.ok && i !== ui.s), sofar = did.length ? repsOf(l, did) : '', m2 = E.mate(w, ui.i), ahead = m2 >= 0 && !!w.items[m2].sets[ui.s]?.ok
  return `<div class="top" style="margin-bottom:0"><button class="ico" data-a="leave" aria-label="Leave workout open">${I.prev}</button><b style="flex:1">${E.doneName(w)}</b><button data-a="finish" class="${done ? 'go' : ''}">Finish</button></div>
  <div class="strip">${w.items.map((y, i) => `<button data-a="goto:${i}" aria-label="${E.LIFT[y.lift].name}" ${i === ui.i ? 'aria-current="true"' : ''} style="--w:${y.sets.filter(s => s.ok).length / y.sets.length * 100}%"><i></i></button>`).join('')}</div>
  ${stage(l.id, ui.bad ? `data-bad="${ui.bad}"` : '')}
  ${formPart(l)}${l.clip ? '<p class="mute" style="margin:0">The figure uses the plate version. Your legs move the same way.</p>' : ''}<h1 style="margin-top:4px">${l.name}</h1><p class="mute" style="margin:4px 0 0">${esc(ui.g.why)}${rg.by === 'habit' && l.unit !== 'bw' ? ` You usually do about ${rg.does} reps here, so I aim for ${rg.lo} to ${rg.hi}.` : ''}</p>
  ${S.list('workout').some(y => y.done) || w.items.some(y => y.sets.some(s => s.ok)) ? '' : '<p>Do your set first. Then fix the weight and reps below, tap how many more you could have done, and log it.</p>'}
  ${choice(w, x, l)}${warm}
  <section class="now"><div class="flip">${ui.s ? `<button data-a="set:${ui.s - 1}" aria-label="Back to ${word} ${ui.s}">${I.prev}</button>` : '<span></span>'}<h2 id="now">${nowLine()}</h2>${ui.s < x.sets.length - 1 ? `<button data-a="set:${ui.s + 1}" aria-label="On to ${word} ${ui.s + 2}">${I.prev}</button>` : `<button data-a="addset" class="plus" aria-label="Add a ${word}">+</button>`}</div>${sofar ? `<p class="mute sofar">So far: ${sofar}</p>` : ''}${m2 >= 0 && !done ? `<p class="sofar"><b>Superset.</b> ${ahead ? `After this set, rest ${mmss({ ...E.REST, ...w.rest }.s)}.` : `After this set, go straight to ${low(E.LIFT[w.items[m2].lift].name)}.`}</p>` : ''}
  <div class="${l.unit === 'bw' ? '' : 'two'}">${l.unit === 'bw' ? '' : `<div class="dial"><button data-a="dw:-1" aria-label="Less weight">−</button><div><input id="w" inputmode="decimal" value="${v.w}" aria-label="Weight"><span>${unitText(l)}</span></div><button data-a="dw:1" aria-label="More weight">+</button></div>`}<div class="dial"><button data-a="dr:-1" aria-label="Fewer">−</button><div><input id="r" inputmode="numeric" value="${v.r}" aria-label="${secs ? 'Seconds' : 'Reps'}"><span>${secs ? 'seconds' : `aim ${rg.lo} to ${rg.hi}`}</span></div><button data-a="dr:1" aria-label="More">+</button></div></div>
  ${v.heavy ? `<p class="warn" style="margin:8px 0 0">${v.w} lb is a big jump from what you've done. If you're comfortable and your form holds, go for it.</p>` : ''}${l.unit === 'bar' ? plates(v.w) : ''}
  <p style="margin:12px 0 5px">After it, how many more could you do?</p><div class="seg">${[0, 1, 2, 3].map(k => `<button data-a="left:${k}" aria-pressed="${v.left === k}">${k === 3 ? '3+' : k}</button>`).join('')}</div>
  <button class="go wide" data-a="log">${cur?.ok ? 'Save change' : `Log ${w.circuit ? 'round' : 'set'} ${ui.s + 1}`}</button></section>
  <div class="links">${w.circuit ? '' : `<button class="link" data-a="rests">Rest ${mmss({ ...E.REST, ...w.rest }[E.restKind(l.id)])}</button>`}${secs || w.circuit ? '' : '<button class="link" data-a="reps">Rep range</button>'}${x.sets.length > 1 ? `<button class="link" data-a="dropset">Remove ${word} ${ui.s + 1}</button>` : ''}${warm || w.circuit || l.unit === 'bw' || l.unit === 'assist' || x.sets.some(s => s.ok) ? '' : '<button class="link" data-a="warmadd">Warm up</button>'}</div>
  <div class="two quiet"><button data-a="swap">Machine's taken</button><button data-a="hurts">This hurts</button><button data-a="show:${l.id}">Check my form</button><button data-a="addlift">Add a lift</button></div>
  ${ui.rest ? `<div class="rest"><span class="num" id="clock" role="timer">${clock()}</span><button data-a="restadd:-15" aria-label="15 seconds less">−15 s</button><button data-a="restadd:15" aria-label="15 seconds more">+15 s</button><button data-a="restoff">Skip</button></div>` : ''}`
}
const clock = () => { const s = Math.ceil((ui.rest - Date.now()) / 1000); return s > 0 ? `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}` : 'Go' }
let audio, wake
const mmss = s => `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`
const restSpan = s => { const r = [...new Set(s.items.filter(i => i.sets.length > 1).map(i => ({ ...E.REST, ...s.rest })[E.restKind(i.lift)]))].sort((a, b) => a - b); return r.length > 1 ? `${mmss(r[0])} to ${mmss(r.at(-1))}` : mmss(r[0] || 90) }
/** The workout the rest sheet is about, and the minutes there are for it. During a workout, that is what is left of both. */
function restJob() {
  const k = ui.rs.k, w = k ? null : active(), c = k ? planCtx(k) : ctx(w.place), all = +c.time || w?.time || c.profile.minutes || 60
  return { w, s: w || E.session(k, c), all, mins: w && Date.now() - w.start < 3 * 36e5 ? Math.max(0, all - (Date.now() - w.start) / 6e4) : all }
}
function alertPart() {
  const p = t => `<h3 style="margin-top:18px">When you're in another app</h3><p class="mute">${t}</p>`
  if (!AL.can()) return p('To get a notice here, open Clean Plates from your Home Screen.')
  if (!S.status.user) return p('Sign in first. Then I can send you a notice when your rest is up.')
  return AL.on() ? p('You get a notice when your rest is up.') + '<div class="two"><button data-a="alerttest">Send a test</button><button data-a="alertoff">Turn it off</button></div><p id="amsg" role="status" style="margin-top:8px"></p>' : p('I can send a notice when your rest is up. It needs a signal.') + '<button class="wide" data-a="alerton">Turn on notices</button><p id="amsg" role="status" style="margin-top:8px"></p>'
}
async function alertTest() {
  const say = t => { const m = $('#amsg'); if (m) m.textContent = t }; say('Setting up…')
  try { const id = await AL.test(); say('Now leave the app. A test comes in 10 seconds.'); setTimeout(async () => { const r = await AL.result(id).catch(() => null); say(!r?.sent_at ? "I couldn't check if it went out. Try again with a better signal." : r.status >= 200 && r.status < 300 ? 'The test was sent. If you saw nothing, check Notifications for Clean Plates in your iPhone settings.' : `Apple didn't take it (${r.status}). Tell the person who runs this app.`) }, 14000) } catch (e) { console.warn(e); say("That didn't work. Check your signal and try again.") }
}
function restSheet() {
  const { w, s, all, mins } = restJob(), { r, own } = ui.rs, t = E.timeParts(s, r), took = Math.round(t.all / 60), gap = Math.round(mins) - took, m = x => Math.round(x / 60), top = sheet.open ? sheet.scrollTop : 0
  const line = (x, name, about) => `<div class="row"><span><b>${name}</b><small>${about}</small></span><span class="step"><button data-a="rs:${x}:-15" aria-label="${name}, 15 seconds less">−</button><b class="num">${mmss(r[x])}</b><button data-a="rs:${x}:15" aria-label="${name}, 15 seconds more">+</button></span></div>`
  const end = new Date(Date.now() + t.all * 1000).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  open(`<h2>Rest between sets</h2><p>${w ? `About <b>${took} min</b> left, so you finish around ${end}.` : `This workout takes about <b>${took} min</b> with these rests.`} ${gap >= 3 ? `That leaves ${gap} min to spare in your ${all}.` : gap > -3 ? `That fits your ${all} min.` : `That is ${-gap} min over your ${all}.`}</p>
  ${line('h', 'Heaviest lifts', 'Squats and deadlifts')}${line('b', 'Big lifts', 'Presses, rows, pulldowns')}${line('s', 'Small lifts', 'Arms, side shoulders, calves')}${line('m', 'Moving to the next lift', 'Walking over and setting up')}
  <p class="mute" style="margin-top:12px">Lifting ${m(t.lift)} min, resting ${m(t.rest)}, moving ${m(t.move)}, warming up ${m(t.warm)}.</p><button class="go wide" data-a="rssave">Save</button>${own ? `<button class="link" data-a="rsfit">Fit my ${all} minutes</button>` : ''}<p class="mute" style="margin-top:12px">For building muscle, 90 seconds or more is a good rest. Heavier lifts need longer to get your strength back.</p><button class="link" data-a="ding">Hear the bell</button><p class="mute" style="margin:0">It rings when your rest is up, with this app open and your phone off silent.</p>${alertPart()}`); sheet.scrollTop = top
}
// A boxing bell: two strikes, each a few tones that fade at their own speed.
const bellOn = () => { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume?.()?.catch(() => {}) }
function ding() {
  if (!audio) return; const t0 = audio.currentTime + .02; window.dings = (window.dings || 0) + 1
  for (const t of [0, .35]) for (const [f, v, long] of [[1046, .4, 1.4], [2093, .2, .9], [2890, .12, .6], [4180, .06, .35]]) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.0001, t0 + t); g.gain.exponentialRampToValueAtTime(v, t0 + t + .005); g.gain.exponentialRampToValueAtTime(.0001, t0 + t + long); o.connect(g).connect(audio.destination); o.start(t0 + t); o.stop(t0 + t + long) }
}
setInterval(() => { if (!ui.rest) return; const el = $('#clock'); if (el) { el.textContent = clock(); el.parentNode.classList.toggle('up', ui.rest <= Date.now()); const h = $('#now'), t = nowLine(); if (h && h.textContent !== t) h.textContent = t } if (ui.rest <= Date.now() && !ui.rang) { ui.rang = true; if (Date.now() - ui.rest < 5000) { ding(); navigator.vibrate?.(200) } } if (Date.now() - ui.rest > 6e4) { ui.rest = 0; $('.rest')?.remove() } }, 250)
async function awake() { try { if (active() && ui.lift && !document.hidden) wake = await navigator.wakeLock?.request('screen') } catch {} }
document.addEventListener('visibilitychange', awake)
// With the app open the bell is enough, so the notice is called off just before it would come. Leave the app and it is back on.
const alertText = () => { const w = active(), x = w?.items[ui.i]; if (!x) return ''; const l = E.LIFT[x.lift], v = ui.v; return `${l.name}, ${w.circuit ? 'round' : 'set'} ${ui.s + 1}${v ? `: ${setText(l, v)}` : ''}` }
const tellServer = () => { if (AL.on() && !(document.hidden && ui.rest <= Date.now())) AL.rest(ui.rest > Date.now() && (document.hidden || ui.rest - Date.now() > 3000) ? ui.rest : 0, alertText()) }
setInterval(tellServer, 250); document.addEventListener('visibilitychange', () => { tellServer(); if (!document.hidden) AL.clear() })
document.addEventListener('click', () => { if (audio && ui.lift) bellOn() }) // the iPhone turns sound off after a call or another app
// One list for every place a lift gets picked. Type to search all of them.
const KIND = { bar: 'Barbell', ezbar: 'Barbell', db: 'Dumbbells', db1: 'Dumbbell', kb: 'Kettlebell', cable: 'Cable', stack: 'Machine', plate: 'Machine', assist: 'Machine', bw: 'Bodyweight' }, kindOf = l => l.eq[0] === 'band' ? 'Band' : l.id.startsWith('smith') ? 'Smith machine' : KIND[l.unit]
const AREA = { squat: 'legs quads', quads: 'legs', hinge: 'legs hamstrings deadlift', hams: 'legs hamstrings', glutes: 'legs butt', calves: 'legs', press: 'chest', incline: 'chest upper', fly: 'chest flye', pulldown: 'back lats', row: 'back', ohp: 'shoulders', sidedelt: 'shoulders', reardelt: 'shoulders', biceps: 'arms', triceps: 'arms', abs: 'core stomach' }
const plainText = t => t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')
const liftRow = (l, a) => `<button class="row" data-a="${a}:${l.id}" data-t="${plainText([l.name, l.id, kindOf(l), AREA[l.g] || '', l.m.map(m => m[0]).join(' ')].join(' '))}"><span><b>${l.name}</b><small>${kindOf(l)}. ${/\b(he|his)\b/i.test(l.why) ? `${l.coach}: ` : ''}${esc(l.why)}</small></span></button>`
const liftFind = '<label>Search every lift<input id="lq" type="search" autocomplete="off" placeholder="Leg press, chest, cable"></label><p id="lnone" hidden>No lift matches that. Try one word, like press or curl.</p>'
const liftList = (l, a) => `<div class="card lifted">${l.map(x => liftRow(x, a)).join('')}</div>`
const byMuscle = (a, b) => a.m[0][0] + a.name < b.m[0][0] + b.name ? -1 : 1
function findLift(q) {
  const words = plainText(q).split(' ').filter(Boolean); let n = 0
  for (const b of sheet.querySelectorAll('[data-t]')) { const on = words.every(w => b.dataset.t.includes(w.length > 3 ? w.replace(/s$/, '') : w)); b.hidden = !on; b.style.order = words.length ? b.querySelector('b').textContent.length : 0; n += on }
  sheet.querySelectorAll('.lifted').forEach(c => { const off = !c.querySelector('[data-t]:not([hidden])'); c.hidden = off; if (c.previousElementSibling?.tagName === 'H3') c.previousElementSibling.hidden = off }); $('#lnone').hidden = !!n
}
// At the gym you can see what is there, so every lift is on offer, not only what Settings says.
const anyLift = (c, free, sore) => LIFTS.filter(l => free(l) && !sore.includes(l.id) && (c.place === 'gym' || E.doable(l, c.place, c.profile, sore))).sort(byMuscle)
function swapSheet(w, sore) {
  const x = w.items[ui.i], g = E.LIFT[x.lift].g, c = ctx(w.place), hurt = E.sorePlaces(c.pains, c.today), free = l => l.id !== x.lift && !w.items.some(i => i.lift === l.id), out = E.choices(g, w.place, c.profile, hurt).filter(free), rest = sore ? [] : anyLift(c, free, hurt).filter(l => !out.includes(l))
  open(`<h2>${sore ? 'Do this instead' : 'Swap for'}</h2>${sore ? '<p>Left out for two weeks. Sharp pain, swelling, or pain that lasts should be seen by a doctor or physical therapist.</p>' : liftFind}${sore || !x.slot ? '' : '<label style="display:flex;gap:10px;align-items:center;font-weight:400"><input type="checkbox" id="always" style="width:22px;min-height:22px;margin:0"> Use it from now on</label>'}${out.length ? `${sore ? '' : '<h3>Works the same muscles</h3>'}${liftList(out, 'swapto')}` : '<p>Nothing similar fits your equipment.</p>'}<button class="wide" data-a="droplift" style="margin-bottom:18px">Skip this lift today</button>${rest.length ? `<h3>Every other lift</h3>${liftList(rest, 'swapto')}` : ''}`)
}
// Changed the number of sets on a lift? Ask once if that's how they want it.
function moreOrLess(w) {
  if (w.light || w.circuit || w.time) return ''
  const plan = planOf(w.plan), x = w.items.find(i => i.count && plan.some(p => p.lift === i.lift && p.sets !== i.sets.length)); if (!x) return ''
  const n = x.sets.length, was = plan.find(p => p.lift === x.lift).sets, one = k => `${k} ${k === 1 ? 'set' : 'sets'}`
  return `<div id="keepsets" class="ask"><h3>${one(n)} of ${low(E.LIFT[x.lift].name)} from now on?</h3><p>You did ${n} today. Your plan has ${was}.</p><div class="two"><button data-a="close">Keep ${was}</button><button data-a="keepsets:${w.plan}:${x.lift}:${n}">Make it ${n}</button></div></div>`
}
// What you lifted on a day, all workouts together.
const repsOf = (l, sets) => WEIGHTLESS(l) ? sets.map(s => s.r).join(', ') : sets.every(s => s.w === sets[0].w) ? `${sets[0].w} × ${sets.map(s => s.r).join(', ')}` : sets.map(s => setText(l, s)).join(', ')
const WEIGHTLESS = l => l.unit === 'bw'
const daySays = D => `${D.sets} ${D.sets === 1 ? 'set' : 'sets'}${D.mins ? ` in ${D.mins} min` : ''}. ${D.works.length ? `Mostly ${names(D.works.map(m => plain(m)))}.` : ''}`
const dayRows = D => D.lifts.map(x => `<div class="row"><span><b>${E.LIFT[x.lift].name}</b><small>${x.say}</small></span><span class="num" style="white-space:normal;text-align:right;max-width:52%">${repsOf(E.LIFT[x.lift], x.sets)}</span></div>`).join('')
const dayPrs = D => D.prs.length ? `<h3>New records</h3><ul>${D.prs.map(p => `<li>${esc(p.text)}</li>`).join('')}</ul>` : ''
function finishSheet(w) {
  const all = S.list('workout'), D = E.liftDay(all, w.d)
  const next = w.items.filter(i => i.sets.some(s => s.ok)).map(i => [E.LIFT[i.lift], E.suggest(i.lift, { ...ctx(w.place), workouts: all })]).filter(([, g]) => g.up)
  open(`<h2>Workout saved</h2>${D.names.length > 1 ? `<h3>Today in total: ${names(D.names)}</h3>` : ''}<p>${daySays(D)}</p>${dayPrs(D)}${next.length ? `<h3>Going up next time</h3><ul>${next.map(([l, g]) => `<li>${l.name}: ${g.w} lb</li>`).join('')}</ul>` : ''}<h3 style="margin-top:14px">What you lifted</h3><div class="card">${dayRows(D)}</div>${moreOrLess(w)}<button class="go wide" data-a="close">Done</button>`)
}

/* ---------- food ---------- */
const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'], mealNow = () => { const h = new Date().getHours(); return h < 11 ? 0 : h < 15 ? 1 : h < 17 ? 3 : h < 21 ? 2 : 3 }
const saved = () => S.list('saved').sort((a, b) => (b.n || 0) * (b.meal === mealNow() ? 2 : 1) - (a.n || 0) * (a.meal === mealNow() ? 2 : 1))
const slug = s => 'saved-' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 70)
function eat(f, x = 1, meal = mealNow(), d = ui.foodDay) {
  const id = S.uid(), r = v => Math.round(v * x)
  S.put('food', id, { d, meal, name: f.name, per: f.per || '', x, kcal: r(f.kcal), p: r(f.p), c: r(f.c), f: r(f.f), t: Date.now() })
  const sid = slug(f.name), old = S.get(sid); S.put('saved', sid, { name: f.name, per: f.per || '', kcal: f.kcal, p: f.p, c: f.c, f: f.f, code: f.code || old?.code || null, n: (old?.n || 0) + 1, meal, last: d })
  toast(`Added ${f.name}`, () => { S.del(id); old ? S.put('saved', sid, old) : S.del(sid) }); return id
}
const foodRow = (f, a, i) => `<button class="row" data-a="${a}:${i}"><span><b>${esc(f.name)}</b><small>${f.costco && !/kirkland|costco/i.test(f.name) ? 'Costco, ' : ''}${esc(f.per || '')}${f.x && f.x !== 1 ? ` × ${f.x}` : ''}${f.per ? ', ' : ''}${f.p} g protein</small></span><span class="num">${n0(f.kcal)}</span></button>`
const addRow = (name, small, kcal, a) => `<div class="again"><span><b>${esc(name)}</b><small>${esc(small)}</small></span><span class="num">${n0(kcal)}</span><button data-a="${a}" aria-label="Add ${esc(name)}">Add</button></div>`
let found = [], quick = [], foodIx = null, foodGet = null
// About 1 MB, loaded the first time the food screen opens and kept on the phone after that.
const loadFoods = () => foodGet ||= fetch(__FOODS__).then(r => { if (!r.ok) throw Error(r.status); return r.text() }).then(t => { foodIx = F.index(t); const q = $('#q'); if (q?.value) $('#res').innerHTML = results(q.value) }).catch(e => { console.warn('food list', e); foodGet = null })
function results(q) {
  const parsed = E.readFood(q), t = q.trim().toLowerCase()
  if (parsed) { found = [parsed]; return `<h2>Add this?</h2><div class="card">${foodRow({ ...parsed, per: `${parsed.c} g carbs, ${parsed.f} g fat` }, 'pickfood', 0)}</div>` }
  const mine = saved(), got = t ? F.search(t, foodIx, [...mine, ...COMMON.filter(f => !mine.some(m => m.name === f.name))], 30, prefs().costco !== false) : null; found = got ? got.list : []
  // A meal made of parts. First when nothing matched, otherwise under the best matches.
  const sum = t && !found.some(f => f.name.toLowerCase() === t) ? mix(q) : null, at = !sum ? -1 : got.close || !found.length ? 0 : sum.parts.length > 3 || /\b(and|with|on)\b|&|\d/.test(t) ? Math.min(3, found.length) : -1; if (at >= 0) found.splice(at, 0, sum)
  return t ? `<div class="card" style="margin-top:12px">${got.close && found.length > (at === 0 ? 1 : 0) && at !== 0 ? '<p class="mute">No exact match. These are the closest.</p>' : ''}${found.map((f, i) => f.parts ? `<p class="mute sum">Added up from the parts. Tap to change.</p>${foodRow(f, 'pickfood', i)}${i === 0 && found.length > 1 ? '<p class="mute sum">Or pick something close.</p>' : ''}` : foodRow(f, 'pickfood', i)).join('') || (foodIx ? '<p class="mute">Nothing by that name. Scan it, or type the numbers in.</p>' : '<p class="mute">Loading the food list…</p>')}</div>` : ''
}
function vFood() {
  loadFoods()
  const c = ctx(), d = ui.foodDay, T = E.targets(c.profile), foods = c.foods.filter(f => f.d === d).sort((a, b) => a.t - b.t), t = E.sumFood(foods), y = E.addDays(d, -1), day = /day$/i.test(nice(d)) && !/ /.test(nice(d)) ? nice(d).toLowerCase() : nice(d)
  const before = MEALS.map((m, k) => [m, k, c.foods.filter(x => x.d === y && x.meal === k)]).filter(([, k, f]) => f.length && !foods.some(x => x.meal === k))
  quick = saved().filter(f => !foods.some(x => x.name === f.name)).slice(0, 6)
  return `<div class="top"><h1>Food</h1><button class="ico" data-a="foodday:-1" aria-label="Day before">${I.prev}</button><b>${nice(d)}</b><button class="ico" data-a="foodday:1" aria-label="Day after" ${d >= TODAY() ? 'disabled' : ''}>${I.next}</button></div>
  <div class="card"><span class="num" style="font-size:40px;font-weight:700;line-height:1">${n0(t.kcal)}</span> <span class="mute">of ${n0(T.kcal)} calories</span>${macro('Protein', t.p, T.p)}${macro('Carbs', t.c, T.c)}${macro('Fat', t.f, T.f)}<button class="link" data-a="goals">See why, or change these</button></div>
  <input id="q" type="search" placeholder="Search, or paste an estimate" aria-label="Search foods, or paste an estimate" autocomplete="off"><div class="two" style="margin-top:10px"><button class="go" data-a="photo">Take a photo</button><button data-a="scan">Scan barcode</button></div><button class="link" data-a="type">Type the numbers instead</button>
  <div id="res">${results('')}</div>
  <section class="part"><h2>${d === TODAY() ? 'Eaten today' : `Eaten ${day}`}</h2>${foods.length ? `<p class="mute">These count. Tap one to change or delete it.</p>${MEALS.map((m, k) => { const f = foods.filter(x => x.meal === k); return f.length ? `<h3 class="meal"><span>${m}</span>${f.length > 1 ? `<span class="mute">${n0(E.sumFood(f).kcal)} calories</span>` : ''}</h3>${f.map(x => foodRow(x, 'editfood', x.id)).join('')}${f.length > 1 ? `<button class="link" data-a="savemeal:${k}">Save as one meal</button>` : ''}` : '' }).join('')}` : `<p class="mute">Nothing logged.</p>`}</section>
  ${before.length || quick.length ? `<section class="part"><h2>Add again</h2><p class="mute">Foods you've had before. These don't count until you tap Add.</p>${before.map(([m, k, f]) => addRow(`${d === TODAY() ? "Yesterday's" : "The day before's"} ${m.toLowerCase()}`, f.map(x => x.name).join(', '), E.sumFood(f).kcal, `copy:${k}`)).join('')}${quick.map((f, i) => addRow(f.name, `${f.per ? f.per + ', ' : ''}${f.p} g protein`, f.kcal, `quick:${i}`)).join('')}</section>` : ''}`
}
/** A meal from its parts: change any amount before it is logged. */
function mixSheet(f) {
  ui.mix = f
  open(`<h2>${esc(f.name)}</h2><p class="mute">My guess at the amounts. Fix any that are off.</p>${f.parts.map((x, i) => `<div class="count1"><p><b>${x.name}</b><small>1 ${x.one}, ${n0(x.kcal)} calories</small></p><button data-a="part:${i}:-1" aria-label="Less ${x.name}">−</button><span class="num" id="mx${i}"></span><button data-a="part:${i}:1" aria-label="More ${x.name}">+</button></div>`).join('')}<p id="mxsum" class="num" style="font-size:22px;margin-top:14px"></p>${chips('meal', MEALS.map((m, i) => [String(i), m]), String(mealNow()))}<button class="go wide" data-a="addmix">Add</button>`); mixSum()
}
const mixSum = () => { const t = total(ui.mix.name, ui.mix.parts); t.parts.forEach((x, i) => { $('#mx' + i).textContent = x.n }); $('#mxsum').textContent = `${n0(t.kcal)} calories, ${t.p} g protein, ${t.c} g carbs, ${t.f} g fat` }
function amountSheet(f, edit) {
  ui.f = f; ui.x = edit?.x || 1; ui.edit = edit
  open(`<h2>${esc(f.name)}</h2><p class="mute">${esc(f.per || '1 serving')}</p>${f.how ? `<p>${esc(f.how)}</p>` : ''}<div class="dial" style="margin-bottom:12px"><button data-a="dx:-1" aria-label="Less">−</button><div><input id="x" inputmode="decimal" value="${ui.x}" aria-label="How many"><span>how many</span></div><button data-a="dx:1" aria-label="More">+</button></div><p id="xsum" class="num" style="font-size:22px"></p>${chips('meal', MEALS.map((m, i) => [String(i), m]), String(edit?.meal ?? mealNow()))}<button class="go wide" data-a="addfood">${edit ? 'Save' : 'Add'}</button>${edit ? '<button class="link bad" data-a="delfood">Delete</button>' : ''}`); xsum()
}
const xsum = () => { const f = ui.f, x = ui.x; $('#xsum').textContent = `${n0(f.kcal * x)} calories, ${n0(f.p * x)} g protein, ${n0(f.c * x)} g carbs, ${n0(f.f * x)} g fat` }
const typeSheet = (code = '', note = '') => open(`<h2>Type the numbers</h2>${note ? `<p>${note}</p>` : ''}<form data-f="type"><input type="hidden" name="code" value="${esc(code)}">${field('Name', 'name', '', 'required maxlength="60"')}<div class="two">${field('Calories', 'kcal', '', 'inputmode="numeric" required')}${field('Protein (g)', 'p')}${field('Carbs (g)', 'c')}${field('Fat (g)', 'f')}</div><button class="go wide">Add</button></form>`)
async function scanSheet() {
  let stop, gone; open(`<h2>Scan barcode</h2><video playsinline muted></video><p id="smsg" class="mute" style="margin-top:10px">Hold the barcode flat and fill the frame.</p><form data-f="code">${field('Or type the number under the bars', 'code', '', 'inputmode="numeric"')}<button class="wide">Look it up</button></form>`, () => { gone = true; stop?.() })
  try { const { scan } = await import('./scan.js'); stop = await scan(sheet.querySelector('video'), look); if (gone) stop() } catch (e) { console.error(e); const m = $('#smsg'); if (m) m.textContent = e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this app in your phone settings, or type the number.' : 'The camera did not start. Type the number instead.' }
}
async function look(code) {
  if (code.length === 12) code = '0' + code // the same barcode, in the longer form the camera reports
  const mine = S.list('saved').find(f => f.code === code); if (mine) return amountSheet(mine)
  open('<h2>Looking it up…</h2>')
  try { const { lookup } = await import('./scan.js'), f = await lookup(code); if (!sheet.open) return; f ? amountSheet({ ...f, code }) : typeSheet(code, "That product isn't in the database. Copy the label once and the barcode will work from then on.") } catch (e) { console.error(e); if (sheet.open) typeSheet(code, "The lookup didn't work. Check your signal, or copy the label.") }
}
/* Food photos. The guess comes from Google's AI on the person's own free key, kept only on this phone. */
const PICK = { cont: ['Container', ['Dinner plate, about 10.5 in', 'Small plate, about 8 in', 'Bowl, about 2 cups', 'Large bowl, about 4 cups', 'Lunch container, about 3 cups', 'Small container, about 1.5 cups', 'Takeout box, about 9 in', 'Cup or shaker, about 16 oz']], full: ['How full', ['One quarter', 'Half', 'Three quarters', 'Full to the top', 'Heaped']], oil: ['Oil, butter, sauce', ['None', 'A little, about 1 tsp', 'Normal, about 1 tbsp', 'A lot, 2 tbsp or more']], from: ['Made where', ['Home', 'Eating out', 'Costco', 'Packaged']] }
const aiKey = () => S.photoKey(), keptWhere = () => S.status.user ? 'Your key is saved in your private account, so you only do this once.' : 'Your key is saved on this phone. Make a backup account and it follows you to a new one.'
const newSnap = () => ({ pics: [], v: {}, ans: {}, res: null, msg: '' }), snap = () => ui.snap ||= newSnap()
const keepSnap = () => { const f = sheet.querySelector('form[data-f=snap]'); if (f) for (const e of f.elements) if (e.name) snap().v[e.name] = e.value }
function keySheet(msg = '') {
  const imp = ui.keyFor === 'import'
  open(`<h2>${imp ? 'Turn on the photo AI' : 'Turn on food photos'}</h2><p>Google's AI looks at the picture. It's free, and you set it up once${imp ? '. It reads your food photos too' : ''}.</p><ol><li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="color:var(--act);font-weight:600">Google AI Studio</a> and sign in with any Google account.</li><li>Tap <b>Create API key</b> and copy it.</li><li>Paste it here.</li></ol>
  <form data-f="aikey">${field('Your key', 'key', '', 'type="password" required autocapitalize="off" spellcheck="false"')}<p id="kmsg" class="warn" role="alert">${esc(msg)}</p><button class="go wide">Turn it on</button></form>
  <p style="margin-top:14px"><small>Don't add a card or billing there. Without one, Google can't charge you. ${keptWhere()} On the free plan, Google can use your photos and notes to improve its products, and people may review them, so keep faces and private things out of the picture.</small></p>${imp ? '' : '<button class="link" data-a="byhand">Skip this and ask Claude in a chat</button>'}`)
}
function snapSheet() {
  ui.keyFor = ''; if (!aiKey()) return keySheet()
  const s = snap(), v = s.v, sel = k => `<label>${PICK[k][0]}<select name="${k}"><option value="">Not sure</option>${PICK[k][1].map(o => `<option ${v[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`
  open(`<h2>Food photo</h2>${s.pics.length ? `<div class="shots">${s.pics.map((p, i) => `<div><img src="${p.src}" alt="Your food, picture ${i + 1}"><button type="button" data-a="nopic:${i}">Remove</button></div>`).join('')}</div>${s.pics.length < 3 ? '<label class="pick plain">Add another angle<input type="file" id="snapin" accept="image/*" multiple></label>' : ''}` : '<label class="pick big">Take a picture<small>Whole plate, from a little above. A fork next to it helps.</small><input type="file" id="snapin" accept="image/*" multiple></label>'}
  <form data-f="snap" style="margin-top:16px">${field('What is it?', 'what', v.what || '', 'maxlength="200"', "Optional, like everything below. Name what the picture can't show.")}
  <div class="two low">${sel('cont')}${field('Exact size', 'size', v.size || '', 'placeholder="See the bottom" maxlength="40"')}<label>Weight<span class="wt"><input name="wt" inputmode="decimal" autocomplete="off" value="${esc(v.wt || '')}" aria-label="Weight"><select name="unit" aria-label="Unit">${['oz', 'g', 'lb'].map(u => `<option ${v.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select></span></label><label>Weighed<select name="box"><option value="with">In container</option><option value="without" ${v.box === 'without' ? 'selected' : ''}>Food only</option></select></label>${sel('full')}${sel('from')}</div>${sel('oil')}<p class="mute">Weighed it in the container? It guesses what the empty one weighs and takes that off. Eating out counts extra oil, butter and mayo unless you say otherwise.</p>
  <label>Anything else<small>Brand, lean or fatty meat, what's under the top layer.</small><textarea name="note" rows="2" maxlength="400">${esc(v.note || '')}</textarea></label>
  <p id="snapmsg" class="warn" role="alert">${esc(s.msg)}</p><button class="go wide" id="snapgo">Guess it</button></form>`); s.msg = ''
}
async function addPics(files) {
  keepSnap(); const s = snap(), list = [...files].slice(0, 3 - s.pics.length); $('#snapmsg').textContent = 'Opening the picture…'
  try { const { shrink } = await import('./snap.js'); for (const f of list) s.pics.push(await shrink(f)) } catch (e) { console.warn(e); s.msg = "That picture didn't open. Try another one." } if (sheet.open) snapSheet()
}
async function guessFood(btn) {
  keepSnap(); const s = snap(), v = s.v; if (!s.pics.length && !v.what) return $('#snapmsg').textContent = 'Take a picture first, or type what it is.'
  const wt = num(v.wt), facts = { 'What it is': v.what, Container: v.cont, 'Exact container size': v.size, 'How full': v.full, [v.box === 'without' ? 'Weight of just the food, no container' : 'Weight of the food and its container together']: wt ? `${wt} ${v.unit}` : '', 'Added oil, butter or sauce': v.oil, 'Made at': v.from, Notes: v.note, ...s.ans }
  const ctl = new AbortController(), t0 = Date.now(); let stage = 'Looking at it', awake = null; navigator.wakeLock?.request('screen').then(w => { awake = w }, () => {})
  const tick = setInterval(() => { btn.textContent = `${stage}, ${Math.round((Date.now() - t0) / 1000)} s` + (Date.now() - t0 > 20000 ? '. Keep the app open' : '') }, 500); let shut = false; onClose = () => { shut = true; ctl.abort() }; btn.disabled = true; btn.textContent = 'Looking at it'; $('#snapmsg').textContent = ''
  let err = null
  try { const { guess, fit, GRAMS } = await import('./snap.js'), r = await guess({ key: aiKey(), pics: s.pics, facts, last: localStorage.getItem('gemini-model'), signal: ctl.signal, live: n => { if (n > 1) stage = 'Adding it up' } }); localStorage.setItem('gemini-model', r.model); if (r.res) { s.res = fit(r.res, (wt || 0) * GRAMS[v.unit || 'oz'], v.box !== 'without'); if (v.from === PICK.from[1][1] && !v.oil) s.res.notes.unshift('You ate out, so it leans heavy on oil, butter and sauce.') } else err = { message: "I couldn't find food in that. Try a closer picture, or type what it is." } } catch (e) { console.warn('guess', e.message); err = e }
  clearInterval(tick); awake?.release().catch(() => {}); if (shut) return; onClose = null
  if (err?.key) return keySheet(err.message); if (err) { const m = err.name === 'AbortError' ? 'That took too long. Try again.' : err.message; if (s.res) { guessSheet(); return $('#snapmsg').textContent = m } s.msg = m; return snapSheet() } guessSheet()
}
function guessSheet() {
  const s = snap(), r = s.res, counted = r.items.filter(x => x.n0)
  open(`<h2>${esc(r.name)}</h2><span class="num" id="gk" style="font-size:56px;font-weight:700;line-height:1"></span> <span class="mute">calories, best guess</span><p id="gr"></p><p id="gm" class="num" style="font-size:22px"></p>${r.see ? `<p>${esc(r.see)}</p>` : ''}
  ${counted.length || r.qs.length ? `<h2 style="margin-top:22px">Quick check</h2>${counted.map(x => `<div class="count1"><p><b>How many ${esc(x.unit || x.name)}?</b><small>I count about ${x.n0}.</small></p><button data-a="piece:${x.id}:-1" aria-label="Fewer">−</button><span class="num" id="n${x.id}"></span><button data-a="piece:${x.id}:1" aria-label="More">+</button></div>`).join('')}${r.qs.map((q, i) => `<div class="qq"><b>${esc(q.q)}</b>${q.a[q.best] && r.pick[i] == null ? `<small>My guess: ${esc(q.a[q.best].t)}. Tap to confirm or change it.</small>` : ''}<div class="chips" style="margin-bottom:4px">${q.a.map((o, j) => `<button type="button" data-a="answer:${i}:${j}" aria-pressed="${r.pick[i] === j}">${esc(o.t)}</button>`).join('')}</div></div>`).join('')}` : ''}
  <h2 style="margin-top:22px">What's in it</h2><p class="mute">Fix the grams if you know them.</p>${r.items.map((x, i) => `<div class="item"><span><b>${esc(x.name)}</b><small>${esc(x.how)}</small></span><input data-g="${i}" inputmode="decimal" value="${x.g}" aria-label="Grams of ${esc(x.name)}"><small>g</small><span class="num" id="gi${i}"></span><button class="ico" data-a="noitem:${i}" aria-label="Remove ${esc(x.name)}">${I.x}</button></div>`).join('')}
  ${boxPart()}
  <h2 style="margin-top:22px">Something off?</h2><label>Tell it what it missed<input id="fixit" autocomplete="off" maxlength="300" placeholder="There's granola at the bottom"></label><button class="wide" data-a="reguess">Look again</button><p id="snapmsg" class="warn" role="alert"></p>
  ${r.notes.length ? `<h2 style="margin-top:22px">What it assumed</h2><ul>${r.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
  <h2 style="margin-top:22px">Log it</h2><label>How much did you eat?<select id="ate">${[[1, 'All of it'], [.75, 'Three quarters'], [.5, 'Half'], [.25, 'One quarter']].map(([v, n]) => `<option value="${v}" ${v === r.ate ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  ${chips('meal', MEALS.map((m, i) => [String(i), m]), String(s.meal ?? mealNow()))}<div class="two"><button data-a="snapedit">Change details</button><button data-a="snapnew">New photo</button></div>
  <div class="stick"><button class="go wide" data-a="addguess" id="ga">Add</button></div>`); gsum()
}
// Redraws after a tap without losing the place on the page.
const again = fn => import('./snap.js').then(m => { const s = snap(), top = sheet.scrollTop, note = $('#fixit')?.value; s.meal = +picked(sheet, 'meal'); fn(m, s.res, s); guessSheet(); if (note) $('#fixit').value = note; sheet.scrollTop = top })
// What it thinks the container is, so a wrong guess is easy to spot and fix.
function boxPart() {
  const s = snap(), r = s.res, b = r.box, set = s.v.size; if (!b.looks && !r.withBox && !b.odd) return ''
  return `<h2 style="margin-top:22px">Container</h2><p>${b.looks ? `Looks like: ${esc(b.looks)}${b.oz && !set ? `, about ${b.oz} oz` : ''}.` : ''}${set ? ` You said ${esc(set)}.` : b.oz ? ' Check the bottom, the size is often printed there.' : ''}</p>
  ${r.withBox || b.odd ? `<label>Empty container weight, in grams<small>${b.odd ? "That's too heavy for the weight you gave, so your weight wasn't used. Fix this or the weight." : 'You weighed it with the food, so this was taken off.'}</small><input id="boxg" inputmode="decimal" value="${b.g}"></label>` : ''}
  ${b.oz && !set ? `<div class="wt" style="grid-template-columns:1fr auto;margin-bottom:8px"><input id="boxoz" inputmode="decimal" placeholder="${b.oz}" aria-label="Real container size in ounces"><button data-a="boxsize">Set size in oz</button></div>` : ''}`
}
async function gsum() {
  const { total, pieces } = await import('./snap.js'), r = snap().res, t = total(r); if (!$('#gk')) return t; $('#ga').textContent = `Add ${n0(t.kcal)} calories`; for (const x of r.items) if (x.n0) $('#n' + x.id).textContent = pieces(x)
  $('#gk').textContent = n0(t.kcal); $('#gm').textContent = `${n0(t.p)} g protein, ${n0(t.c)} g carbs, ${n0(t.f)} g fat`; $('#gr').textContent = t.high ? `Most likely between ${n0(t.low)} and ${n0(t.high)}.` : ''; r.items.forEach((x, i) => { $('#gi' + i).textContent = n0(x.kcal * x.g / x.g0) }); return t
}
const ASK = 'Estimate the calories and macros in this meal, including likely cooking oil. Reply with one line only, like this: Chicken bowl: 650 kcal, 45p 60c 22f'

/* ---------- progress ---------- */
const V7 = () => E.volume(S.list('workout').filter(w => w.done || active()?.id === w.id), E.addDays(TODAY(), -6), TODAY())
function muscleLine() { const v = V7(), m = E.MUSCLES[ui.muscle - 1]; return m ? `<b>${m}:</b> ${+v[m].toFixed(1)} of ${E.GOAL[m]} sets` : 'Drag to turn. Tap a muscle to see its sets.' }
function chart(pts, unit, id) {
  if (pts.length < 2) return `<p class="mute">${pts.length ? `${n0(pts[0].y)} ${unit} so far. A second entry starts the line.` : 'Nothing here yet.'}</p>`
  const W = 340, H = 160, t0 = E.between(pts[0].d, pts.at(-1).d) || 1, ys = pts.map(p => p.y), pad = Math.max(1, (Math.max(...ys) - Math.min(...ys)) * .15), lo = Math.min(...ys) - pad, hi = Math.max(...ys) + pad
  const P = pts.map(p => [6 + E.between(pts[0].d, p.d) / t0 * (W - 52), 10 + (1 - (p.y - lo) / (hi - lo)) * (H - 36), p]); ui.charts ||= {}; ui.charts[id] = { P, unit, W }
  return `<div class="tip mute" id="tip-${id}">${n0(pts.at(-1).y)} ${unit}, ${lower(pts.at(-1).d)}</div><svg class="chart" data-chart="${id}" viewBox="0 0 ${W} ${H}" role="img" aria-label="From ${n0(ys[0])} to ${n0(ys.at(-1))} ${unit}">${[lo + pad, hi - pad].map(y => { const v = 10 + (1 - (y - lo) / (hi - lo)) * (H - 36); return `<path d="M6 ${v}H${W - 40}" stroke="var(--line)"/><text x="${W - 34}" y="${v + 4}">${n0(y)}</text>` }).join('')}<path d="M${P.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}" fill="none" stroke="var(--act)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${P.at(-1)[0]}" cy="${P.at(-1)[1]}" r="4.5" fill="var(--act)" stroke="var(--card)" stroke-width="2"/><text x="6" y="${H - 4}">${nice(pts[0].d)}</text><text x="${W - 46}" y="${H - 4}" text-anchor="end">${nice(pts.at(-1).d)}</text></svg>`
}
view.addEventListener('pointermove', dot); view.addEventListener('pointerdown', dot)
function dot(e) { const s = e.target.closest?.('svg[data-chart]'); if (!s) return; const { P, unit, W } = ui.charts[s.dataset.chart], b = s.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W, p = P.reduce((a, q) => Math.abs(q[0] - x) < Math.abs(a[0] - x) ? q : a), c = s.querySelector('circle'); c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); $('#tip-' + s.dataset.chart).textContent = `${n0(p[2].y)} ${unit}, ${lower(p[2].d)}` }
function vStats() {
  const c = ctx(), v = V7(), done = LIFTS.map(l => ({ l, h: E.history(c.workouts, l.id) })).filter(x => x.h.length), top = done.sort((a, b) => b.h.length - a.h.length), sel = top.find(x => x.l.id === ui.chart) || top[0], tr = E.trend(c.weights, TODAY()), supps = S.list('supp').sort((a, b) => a.start < b.start ? 1 : -1)
  const op = E.MUSCLES.map(m => +Math.min(1, v[m] / E.GOAL[m]).toFixed(2)), worked = Object.values(v).some(Boolean), loaded = sel && E.WEIGHTED.has(sel.l.unit)
  return `<div class="top"><h1>Progress</h1></div><h2 style="margin-top:0">Muscles, last 7 days</h2><div class="card" style="overflow:hidden">${stage('body-map', `data-op="${esc(JSON.stringify(op))}" style="height:300px;margin:0"`)}<p id="musc" style="text-align:center;min-height:24px">${muscleLine()}</p>${worked ? '' : '<p class="mute">Muscles turn red as you train them.</p>'}<details><summary style="min-height:44px;display:flex;align-items:center;font-weight:600;color:var(--act)">See every muscle</summary><table><tr><th>Muscle</th><th>Sets</th><th>Goal</th></tr>${E.MUSCLES.map(m => `<tr><td>${m}</td><td>${+v[m].toFixed(1)}</td><td>${E.GOAL[m]}</td></tr>`).join('')}</table><small>The main muscle in a lift gets a full set, helpers get half. Goals are a guide: growth starts well below them.</small></details></div>
  ${E.report(c) ? '<h2>How your training is going</h2><div class="card"><p>What\'s going up, what has stalled and what needs more work.</p><button data-a="report">Take a look</button></div>' : ''}
  <h2>Strength</h2><div class="card">${sel ? `<label style="margin-bottom:8px">Lift<select id="liftsel">${top.map(x => `<option value="${x.l.id}" ${x === sel ? 'selected' : ''}>${x.l.name}</option>`).join('')}</select></label>${chart(sel.h.map(h => ({ d: h.d, y: loaded ? Math.max(...h.sets.map(s => E.e1rm(s.w, s.r))) : Math.max(...h.sets.map(s => s.r)) })), loaded ? 'lb' : 'reps', 'lift')}<small>${loaded ? 'Your estimated best for a single rep, worked out from your sets.' : 'Most reps in one set.'}</small>` : '<p class="mute">Finish a workout and your lifts will show here.</p>'}</div>
  <h2>Bodyweight</h2><div class="card">${chart(c.weights.slice(-90).map(w => ({ d: w.d, y: w.w })), 'lb', 'bw')}${tr && tr.span >= 7 ? `<p>${tr.week >= 0 ? 'Up' : 'Down'} about ${Math.abs(tr.week).toFixed(1)} lb a week.</p>` : ''}<button data-a="weigh">Add weight</button></div>
  ${shotPart()}
  <h2>Supplements and peptides</h2><div class="card">${supps.map(s => `<button class="row" data-a="supp:${s.id}"><span><b>${esc(s.name)}</b><small>${esc(s.dose || '')}${s.dose ? ', ' : ''}${s.end && s.end <= TODAY() ? `stopped ${lower(s.end)}` : `since ${lower(s.start)}`}</small></span></button>`).join('') || '<p class="mute">Add what you take to compare your training before and after you started.</p>'}<button style="margin-top:10px" data-a="newsupp">Add one</button></div>`
}
function suppForm(s = {}) { open(`<h2>${s.id ? 'Edit' : 'Add'}</h2><form data-f="supp"><input type="hidden" name="id" value="${esc(s.id || '')}">${field('Name', 'name', s.name, 'required maxlength="60"')}<b>Type</b>${chips('type', [['supplement', 'Supplement'], ['peptide', 'Peptide'], ['medicine', 'Medicine']], s.type || 'supplement')}${field('What you take', 'dose', s.dose, 'maxlength="60"', 'Amount and how often, as written on yours')}<div class="two">${field('Started', 'start', s.start || TODAY(), 'type="date" required')}${field('Stopped', 'end', s.end || '', 'type="date"')}</div><button class="go wide">Save</button></form>`) }
function suppSheet(id) {
  const s = S.get(id); if (!s) return; const r = E.compare(s, ctx()), f = (x, d = 1, u = '') => x == null ? 'none' : (+x.toFixed(d)).toLocaleString() + u, notes = S.list('suppnote').filter(n => n.supp === id).sort((a, b) => b.t - a.t), took = new Set(S.list('supplog').filter(l => l.supp === id).map(l => l.d)).size
  const row = (l, k, d, u) => `<tr><td>${l}</td><td>${f(r.before[k], d, u)}</td><td>${f(r.during[k], d, u)}</td></tr>`
  open(`<h2>${esc(s.name)}</h2><p class="mute">${esc(s.dose || '')}${s.dose ? '. ' : ''}Day ${Math.max(1, r.days)}, marked taken on ${took}.</p><table><tr><th></th><th>4 weeks before</th><th>Since starting</th></tr>${row('Strength gain a week', 'strength', 1, '%')}${row('Workouts a week', 'workouts', 1, '')}${row('Bodyweight', 'weight', 1, ' lb')}${row('Calories a day', 'kcal', 0, '')}${row('Protein a day', 'p', 0, ' g')}${r.during.steps != null ? row('Steps a day', 'steps', 0, '') : ''}</table><p style="margin-top:12px">${r.early ? 'Too early to tell. Give it at least three weeks of regular training.' : r.before.strength == null || r.during.strength == null ? 'Strength needs at least two sessions of the same lift, a week apart, on each side.' : 'This shows what changed, not why. If you also trained, ate or slept differently, that may be the reason.'}</p>
  ${s.type !== 'supplement' ? `<p class="mute">Many peptides sold online are not FDA approved, and what's in the vial can differ from the label. Tell your doctor what you take. Get help right away for chest pain, trouble breathing, or swelling of the face.</p>` : ''}
  <form data-f="suppnote"><input type="hidden" name="supp" value="${id}">${field('How do you feel? Any side effects?', 'text', '', 'maxlength="300"')}<button class="wide">Save note</button></form>${notes.map(n => `<div class="row"><span>${esc(n.text)}<br><small>${nice(n.d)}</small></span><button class="ico" data-a="delnote:${n.id}:${id}" aria-label="Delete note">${I.del}</button></div>`).join('')}<div class="two" style="margin-top:14px"><button data-a="editsupp:${id}">Edit</button><button class="bad" data-a="delsupp:${id}">Delete</button></div>`)
}

/* ---------- first questions ---------- */
const Q = [
  p => `<h1>Let's set up your plan</h1><p class="mute">About two minutes. You can change it all later.</p><h2>What do you want right now?</h2>${chips('goal', [['bulk', 'Build muscle', 'Eat a little more than you burn. Your weight goes up slowly.'], ['cut', 'Lose fat', 'Eat less than you burn. High protein helps you keep muscle.'], ['both', 'A bit of both', 'Eat about what you burn. Your weight holds while you slowly add muscle and lose fat. Works best if you are new to lifting or have fat to lose.']], p.goal || 'bulk')}<h2>How long have you been lifting?</h2>${chips('level', [['new', 'Under 6 months'], ['some', '6 months to 2 years'], ['mid', '2 to 5 years'], ['adv', 'Over 5 years']], p.level || 'some')}`,
  p => `<h1>About you</h1><p class="mute">Used for your calories and starting weights.</p>${chips('sex', [['male', 'Male'], ['female', 'Female']], p.sex || 'male')}<div class="two">${field('Height (feet)', 'ft', p.height ? Math.floor(p.height / 12) : '', 'inputmode="numeric" required')}${field('Inches', 'in', p.height ? p.height % 12 : '', 'inputmode="numeric" required')}${field('Weight (lb)', 'weight', p.weight || '', 'inputmode="decimal" required')}${field('Age', 'age', p.age || '', 'inputmode="numeric" required')}</div><b>What is your day like?</b>${chips('job', [['desk', 'Mostly sitting', 'A desk job, or a lot of driving.'], ['mixed', 'A mix', 'Some sitting, some walking around.'], ['feet', 'On my feet', 'Moving most of the day, like a server or a builder. This adds the most calories.']], p.job || 'mixed')}${field('Average steps a day, if you know it', 'steps', p.steps || '', 'inputmode="numeric"', (p.stepsAuto ?? !!p.steps) && phoneSteps().n ? `Your iPhone's average, ${n0(phoneSteps().n)}, is used now. Type a number to use yours instead.` : 'Counts instead of your pick above. On iPhone, open Health, tap Steps, then M for your monthly average. Leave it blank if your job is heavy work without much walking.')}`,
  p => `<h1>Your week</h1><p class="mute">Pick what you can really do, not your best week.</p><h2>Days at the gym</h2>${chips('gymDays', [1, 2, 3, 4].map(n => [String(n), String(n)]), String(p.gymDays || 2))}<h2>Short days at home</h2>${chips('homeDays', [0, 1, 2, 3].map(n => [String(n), String(n)]), String(p.homeDays ?? 2))}<h2>Time for a gym session</h2>${chips('minutes', [['30', '30 min'], ['45', '45 min'], ['60', '60 min'], ['75', '75 min']], String(p.minutes || 60))}<h2>Your gym</h2>${gymPart(p)}`,
  p => `<h1>What's at home?</h1><p class="mute">Home days use only this. Heavy lifts are saved for the gym.</p>${gearPart(p)}<h2>Does anything hurt?</h2>${chips('hurts', [['shoulder', 'Shoulder'], ['back', 'Lower back'], ['knee', 'Knee'], ['elbow', 'Elbow'], ['hip', 'Hip']], p.hurts || [], true)}`,
  p => `<h1>What do you lift now?</h1><p class="mute">Leave blank what you don't know. Even one helps guess the rest: a 30 lb curl says a lot about your bench.</p>${[['dumbbell-curl', 'Dumbbell curl, one hand'], ['barbell-bench-press', 'Bench press, with the bar'], ['lat-pulldown', 'Lat pulldown'], ['barbell-squat', 'Squat, with the bar']].map(([id, l]) => `<b>${l}</b><div class="two">${field('<small>Weight (lb)</small>', 'kw-' + id, p.known?.[id]?.w || '')}${field('<small>Reps</small>', 'kr-' + id, p.known?.[id]?.r || '', 'inputmode="numeric"')}</div>`).join('')}`,
  p => `<h1>Food around you</h1><p class="mute">So ideas fit your day.</p><h2>What can you get to?</h2>${chips('access', [['kitchen', 'A kitchen'], ['microwave', 'A microwave'], ['shaker', 'Protein powder'], ['cafeteria', 'Cafeteria'], ['cafe', 'Coffee shop'], ['restaurant', 'Restaurants'], ['store', 'Store or gas station']], p.access || ['kitchen', 'store'], true)}<h2>Anything you don't eat?</h2>${chips('avoid', [['dairy', 'Dairy'], ['egg', 'Eggs'], ['gluten', 'Gluten'], ['nuts', 'Nuts'], ['fish', 'Fish'], ['shellfish', 'Shellfish'], ['soy', 'Soy']], p.avoid || [], true)}<h2>Cooking</h2>${chips('cook', [['quick', 'Under 5 minutes'], ['some', "I'll cook"]], p.cook || 'quick')}`,
]
const vQuiz = () => `<form data-f="quiz">${Q[ui.q](ui.draft)}<div class="two" style="margin-top:10px"><button type="button" data-a="qback">${ui.q ? 'Back' : profile() ? 'Cancel' : 'Sign in instead'}</button><button class="go">${ui.q === Q.length - 1 ? 'Finish' : 'Next'}</button></div></form>`
// Clubs in a chain differ, so a pick only fills in the buttons and people correct them. Planet Fitness is the one known for having no racks.
const ALLGEAR = E.GEAR.map(x => x[0]), GYMS = ['24 Hour Fitness', 'Anytime Fitness', 'Crunch Fitness', 'EōS Fitness', "Gold's Gym", 'LA Fitness', 'Life Time', 'Planet Fitness', 'Snap Fitness', 'YMCA']
const gymGear = name => name === 'Planet Fitness' ? ['smith', 'db', 'cable', 'stack'] : name === 'small' ? ['db', 'cable'] : ALLGEAR
const gymPart = p => { const o = (v, t) => `<option value="${esc(v)}"${(p.gym || '') === v ? ' selected' : ''}>${esc(t)}</option>`; return `<label>Which gym?<select name="gym" data-gym>${o('', 'Most gyms, with most equipment')}${GYMS.map(g => o(g, g)).join('')}${o('small', 'Apartment or hotel gym')}</select></label><b>What does it have?</b><p class="mute">Not sure? Leave it as it is.</p>${chips('gymHas', E.GEAR, p.gymHas || ALLGEAR, true)}` }
const gymSheet = () => open(`<h2>Your gym</h2><p class="mute">Gym workouts use only what it has.</p><form data-f="gym">${gymPart(profile())}<p id="gymmsg" class="warn" role="alert"></p><button class="go wide">Save</button></form>`)
function readGym(f, d) { d.gym = f.elements.gym.value; d.gymHas = [...picked(f, 'gymHas')]; if (!d.gymHas.length) return 'Tap at least one thing your gym has.'; if (d.gymHas.length === ALLGEAR.length) d.gymHas = null }
function gearPart(p) {
  const h = p.home || [], old = (p.homeWeights || []).join(', '), only = k => h.includes(k) && !h.includes(k === 'kb' ? 'db' : 'kb') ? old : '', val = (a, k) => a ? a.join(', ') : only(k)
  return `<div class="gear">${chips('home', [['kb', 'Kettlebells'], ['db', 'Dumbbells'], ['bar', 'Pull-up bar'], ['bench', 'Bench'], ['band', 'Bands']], h, true)}
  <div class="g-kb">${field('Your kettlebells (lb)', 'homeKb', val(p.homeKb, 'kb'), 'placeholder="35, 50"', 'List each one. Two the same? Write it twice, like 35, 35. Kilos work too, like 16 kg.')}</div>
  <div class="g-db">${field('Dumbbells you have two of (lb)', 'homeDb', val(p.homeDb, 'db'), 'placeholder="15, 25, 30"', 'The weight of one. Adjustable? Write the range, like 5 to 50.')}${field('Dumbbells you have only one of', 'homeDb1', (p.homeDb1 || []).join(', '), 'placeholder="50"', 'Leave blank if none.')}</div>
  <div class="g-bar"><b>What kind of bar?</b>${chips('barType', [['door', 'Doorway'], ['low', 'Stands on its own or can go low']], p.barType || 'door')}</div></div>`
}
function readGear(f, d) {
  const w = n => E.readWeights(f.elements[n].value); d.homeKb = d.home.includes('kb') ? w('homeKb') : []; d.homeDb = d.home.includes('db') ? [...new Set(w('homeDb'))] : []; d.homeDb1 = d.home.includes('db') ? [...new Set(w('homeDb1'))] : []
  if (d.home.includes('kb') && !d.homeKb.length) return 'Add your kettlebell weights, or turn Kettlebells off.'
  if (d.home.includes('db') && !d.homeDb.length && !d.homeDb1.length) return 'Add your dumbbell weights, or turn Dumbbells off.'
  delete d.homeWeights
}
// Offered until steps arrive. Once it is set up, it only comes back if nothing has been sent for a few days.
function stepsAsk(c) {
  const begun = S.stepsBegun(), sent = begun && c.steps.some(s => E.between(s.d, TODAY()) <= 3); if (sent || prefs().stepsOff) return ''
  return `<div class="todo"><h2>${begun ? 'No steps yet' : 'Want your steps here?'}</h2><p>${begun ? "Your iPhone hasn't sent any steps in the last few days." : 'Your iPhone can send them on its own. You set it up once.'}</p><div class="two"><button data-a="stepsetup">${begun ? 'Open the setup' : 'Turn on tracking'}</button><button data-a="stepsoff">No thanks</button></div></div>`
}
// Asked once, when there are two weeks of full days. Never switched on quietly: a heavy job without much walking burns more than steps show.
function stepsOffer(p) {
  p = profile(); if (p.stepsAuto != null || p.kcalGoal || !p.height) return ''; const { n, days } = phoneSteps(); if (!n) return ''
  // Someone who typed their steps already chose to go by steps, so the real average takes over and this says so.
  if (p.steps) { const a = E.targets(p).kcal, b = E.targets({ ...p, steps: n }).kcal; return `<div class="card"><h3>Your calories use your real steps now</h3><p>You said ${n0(p.steps)} steps a day. Your iPhone counted about ${n0(n)} over ${days} full days. ${a === b ? `Your calories stay at ${n0(a)} for now.` : `So your calories went from ${n0(a)} to ${n0(b)}.`}</p><div class="two"><button class="go" data-a="autosteps:1">Sounds right</button><button data-a="autosteps:0">Go back to ${n0(p.steps)}</button></div></div>` }
  const now = E.targets(p).kcal, then = E.targets({ ...p, steps: n }).kcal
  return `<div class="card"><h3>Use your real steps?</h3><p>Your iPhone counted about ${n0(n)} steps a day over ${days} full days. ${now === then ? `Your calories would stay at ${n0(now)} for now.` : `That would change your calories from ${n0(now)} to ${n0(then)}.`} After that, they follow your steps.</p><p class="mute">Keep your answers if your job is heavy work without much walking, or your phone is often not on you.</p><div class="two"><button class="go" data-a="autosteps:1">Use my steps</button><button data-a="autosteps:0">Keep my answers</button></div></div>`
}
function stepsOn() { // the last day that came in, if the iPhone is sending
  const l = S.stepsBegun() && S.list('steps').sort((a, b) => a.d < b.d ? 1 : -1)[0], ago = l && E.between(l.d, TODAY()); if (!l || ago > 3) return ''
  return `<p>On. ${ago < 1 ? 'Today so far' : ago === 1 ? 'Last count, yesterday' : `Last count, ${ago} days ago`}: ${n0(l.n)} steps.</p><button class="wide" data-a="stepsetup">See the setup</button>`
}
const gearAsk = p => (p.home || []).includes('kb') && !p.homeKb || (p.home || []).includes('db') && !p.homeDb || (p.home || []).includes('bar') && !p.barType
const gearSheet = () => open(`<h2>What's at home?</h2><p class="mute">Home workouts use only this. Tap what you have.</p><form data-f="gear">${gearPart(profile())}<p id="gearmsg" class="warn" role="alert"></p><button class="go wide">Save</button></form>`)
function readQuiz(f) {
  const d = { ...ui.draft }, v = n => num(f.elements[n]?.value)
  for (const c of f.querySelectorAll('[data-chips]')) d[c.dataset.chips] = picked(f, c.dataset.chips)
  for (const k of ['gymDays', 'homeDays', 'minutes']) if (typeof d[k] === 'string') d[k] = +d[k]
  if (ui.q === 1) { const ft = v('ft'), inch = v('in') ?? 0; d.height = ft * 12 + inch; d.weight = v('weight'); d.age = v('age'); const was = d.steps; d.steps = v('steps') || null; if (d.steps !== (was || null)) { if (d.steps && phoneSteps().n) d.stepsAuto = false; else delete d.stepsAuto } if (d.steps && (d.steps < 100 || d.steps > 60000)) return 'Check your steps. Use the average for one day.'; if (!(d.height >= 48 && d.height <= 90)) return 'Check your height.'; if (!(d.weight >= 70 && d.weight <= 600)) return 'Check your weight.'; if (!(d.age >= 13 && d.age <= 100)) return 'Check your age.' }
  if (ui.q === 2) { const err = readGym(f, d); if (err) return err }
  if (ui.q === 3) { d.home = [...d.home]; const err = readGear(f, d); if (err) return err }
  if (ui.q === 4) { d.known = {}; for (const id of ['dumbbell-curl', 'barbell-bench-press', 'lat-pulldown', 'barbell-squat']) { const w = v('kw-' + id); if (w) d.known[id] = { w, r: v('kr-' + id) || 8 } } }
  ui.draft = d
}

/* ---------- bringing in workouts from elsewhere ---------- */
const PASTE = 'Read the workouts in these screenshots. Reply with only the text, no notes. For each workout, put the date on its own line like 2026-01-31, then one line per exercise like: Bench press: 135x8, 135x8, 130x7. Use pounds. For bodyweight, write: Pull-up: 8 reps, 7 reps. Skip warm up sets.'
function importSheet(note) {
  ui.copy = { ask: PASTE }
  const ai = !!aiKey(), left = ui.imp?.length
  open(`<h2>Add past workouts</h2><p>Clean Plates uses them to set your weights, spot what has stalled or gets too little work, and adjust your plan. Screenshots, chats, typed notes and notebook photos all work.</p>${note ? `<p role="alert"><b>${note}</b></p>` : ''}${left ? `<button class="wide" data-a="impback" style="margin-bottom:10px">Go back to the ${left === 1 ? 'workout' : left + ' workouts'} you didn't save</button>` : ''}
  <label class="pick">Choose pictures<input type="file" id="pics" accept="image/*" multiple></label><p class="mute">${ai ? "Google's AI reads them, the same as your food photos. Up to 20 at a time." : 'Without the photo AI, pictures are read on your phone. That works for common workout apps, but it misses things in other layouts.'}</p>${ai ? '' : '<button class="wide" data-a="keyimport">Turn on the photo AI, it\'s free</button>'}
  <h3 style="margin-top:22px">Or paste it</h3><textarea id="ptext" rows="4" aria-label="Paste workouts" placeholder="Dec 20&#10;Bench press: 135x8, 135x8&#10;Lat pulldown: 120x10"></textarea><div class="two" style="margin-top:10px"><button data-a="readtext">Read it</button><label class="pick plain">Choose a file<input type="file" id="pfile" accept=".csv,.txt,text/csv,text/plain"></label></div><p class="mute">Strong and Hevy can export all of your history as a file. That's the quickest way to bring in a lot.</p>
  ${ai ? '' : `<details><summary>Handwriting, or a picture it can't read</summary><p>Send the picture to Claude with this message, then paste the reply above.</p><code>${PASTE}</code><button class="wide" data-a="copytext:ask">Copy message</button></details>`}`)
}
async function readPics(files) {
  const all = [...files].slice(0, 20); if (all.length) { ui.impSrc = { files: all }; aiKey() ? readAI() : readHere() }
}
// The words are found on the phone. It needs no key, but it only follows common layouts.
async function readHere() {
  const { files, text } = ui.impSrc; if (text) return review(R.readWorkouts(text, TODAY())); let gone = false
  open('<h2>Reading your workouts</h2><p id="imsg" role="status">Getting the reader ready. The first time takes a little longer.</p>', () => { gone = true })
  try { const t = await R.readPictures(files, (i, n) => { $('#imsg').textContent = `Reading picture ${i} of ${n}…` }); if (!gone) review(R.readWorkouts(t, TODAY())) }
  catch (e) { console.error(e); if (!gone) importSheet("That picture couldn't be read. Check your signal and try again, or paste the workout below.") }
}
async function readAI() {
  const { files = [], text } = ui.impSrc, ctl = new AbortController(), t0 = Date.now(); let shut = false, awake = null, part = '', found = []
  open('<h2>Reading your workouts</h2><p id="imsg" role="status">Opening it…</p><p class="mute">Usually under a minute. Keep Clean Plates open.</p>', () => { shut = true; ctl.abort() }); navigator.wakeLock?.request('screen').then(w => { awake = w; if (shut) w.release() }, () => {})
  const tick = setInterval(() => { const m = $('#imsg'); if (m) m.textContent = `Reading${part}, ${Math.round((Date.now() - t0) / 1000)} s` }, 500)
  let err = null
  try {
    const { look, shrink } = await import('./snap.js'), { prompt, clean } = await import('./read.js'), pics = []; for (const f of files) pics.push(await shrink(f, 2600))
    const groups = pics.length ? Array.from({ length: Math.ceil(pics.length / 5) }, (_, i) => pics.slice(i * 5, i * 5 + 5)) : [[]]
    for (const [i, g] of groups.entries()) { if (groups.length > 1) part = ` part ${i + 1} of ${groups.length}`; const r = await look({ key: aiKey(), pics: g, text: prompt(TODAY(), text, g.length), read: t => clean(t, TODAY()), kept: '', last: localStorage.getItem('gemini-model'), signal: ctl.signal, step: 30000, limit: 150000 }); localStorage.setItem('gemini-model', r.model); found.push(...r.res) }
  } catch (e) { console.warn('import', e.message); err = e }
  clearInterval(tick); awake?.release().catch(() => {}); if (shut) return; onClose = null
  if (err?.key) { ui.keyFor = 'import'; return keySheet(err.message) }
  if (err) return open(`<h2>That didn't go through</h2><p role="alert">${esc(err.name === 'AbortError' ? 'That took too long.' : err.message)}</p><button class="go wide" data-a="readagain">Try again</button><button class="wide" data-a="readhere" style="margin-top:10px">Use the simple reader</button><p class="mute" style="margin-top:12px">The simple reader works on your phone without the AI. It gets more things wrong.</p>`)
  review(R.joinDays(found))
}
// App exports are already tidy, so they never need the AI.
function readText(t) { if (!t.trim()) return; ui.impSrc = { text: t.slice(0, 2e6) }; aiKey() && !R.isTable(t) && t.length < 3e4 ? readAI() : readHere() }
const dayName = d => new Date(d + 'T12:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', ...(d.slice(0, 4) === TODAY().slice(0, 4) ? {} : { year: 'numeric' }) })
// What still needs a look before a lift can be trusted, in plain words.
function impNote(i) {
  const l = E.LIFT[i.lift], ws = i.sets.map(s => s.w).filter(Boolean); if (i.ok) return ''
  if (i.ask) return i.ask
  if (i.lost) return i.sets.length ? 'One row was hard to read, so a set may be missing.' : "Couldn't read the sets."
  if (i.sets.some(s => s.r > 50 && l?.unit !== 'bw') || (ws.length && Math.max(...ws) > Math.min(...ws) * 3) || (l && Math.max(0, ...ws) > 700 * Math.max(.3, l.r || 1))) return 'This looks off. Is it right?'
  return ''
}
const counts = i => !!i.lift && i.sets.some(s => s.w != null || E.LIFT[i.lift].unit === 'bw')
const liftPick = (id, attr) => `<select ${attr}><option value="">Not in Clean Plates, just keep the name</option>${LIFTS.map(l => [l.id, l.name]).sort((a, b) => a[1] < b[1] ? -1 : 1).map(([v, t]) => `<option value="${v}"${v === id ? ' selected' : ''}>${t}</option>`).join('')}</select>`
function review(ws) {
  if (!ws.length) { ui.imp = null; return importSheet('No workouts found in that. Pick a picture that shows the lifts with their sets, or paste it below.') }
  ui.imp = ws.map(w => ({ ...w, ask: !w.d || w.guess, d: w.d || TODAY() })).sort((a, b) => a.d < b.d ? 1 : -1); reviewSheet()
}
function reviewSheet() {
  const ws = ui.imp, all = ws.flatMap(w => w.items), days = ws.filter(w => !w.ask).map(w => w.d).sort(), n = all.filter(impNote).length + ws.filter(w => w.ask).length, odd = [...new Map(all.filter(i => !i.lift).map(i => [i.name.toLowerCase(), i])).values()], some = all.some(i => i.lift && !counts(i))
  const day = (w, a) => `<div class="imp"><div class="meal"><h3>${w.ask ? 'No date' : dayName(w.d)}</h3><button class="link" data-a="impedit:${a}" aria-label="Change ${w.ask ? 'this workout' : dayName(w.d)}">Change</button></div>${w.name ? `<p class="mute">${esc(w.name)}</p>` : ''}${w.ask ? `<label class="bad">What day was this?<input type="date" data-day="${a}" value="${w.d}" max="${TODAY()}"></label>` : ''}<ul class="lifts">${w.items.map((i, b) => { const t = impNote(i); return `<li><span><b>${esc(i.lift ? E.LIFT[i.lift].name : i.name)}</b><span class="num">${esc(R.saySets(i.sets) || 'No sets written')}</span></span>${t ? `<div class="fix"><small class="bad">${esc(t)}</small>${i.said ? `<small>It says: ${esc(i.said)}</small>` : ''}<div class="two"><button data-a="impok:${a}.${b}">It's right</button><button data-a="impedit:${a}.${b}">Fix it</button></div></div>` : ''}</li>` }).join('')}</ul>${w.note ? `<p class="mute">Note: ${esc(w.note)}</p>` : ''}</div>`
  open(`<h2>Does this look right?</h2><p>Found ${ws.length === 1 ? '1 workout' : `${ws.length} workouts`}${days.length > 1 && days[0] !== days.at(-1) ? `, ${dayName(days[0])} to ${dayName(days.at(-1))}` : ''}.${n ? ` <b class="bad">${n} ${n === 1 ? 'thing needs' : 'things need'} a look.</b>` : ' Clean Plates learns from these, so look them over.'}</p>
  ${ws.length > 1 && ws.some((w, a) => a > 0 && (w.ask || w.items.some(impNote))) ? '<button class="link" data-a="impnext">Go to the first one</button>' : ''}
  ${ws.slice(0, ui.impAll ? 999 : 12).map(day).join('')}${ws.length > 12 && !ui.impAll ? `<button class="wide" data-a="impall">Show the other ${ws.length - 12}</button>` : ''}
  ${odd.length ? `<details class="odd"${ui.oddOpen ? ' open' : ''}><summary>${odd.length} ${odd.length === 1 ? 'lift' : 'lifts'} Clean Plates doesn't have</summary><p class="mute">These stay in your history by name. If one is really a lift from the list, pick it and it counts toward your next weights.</p>${odd.map((i, k) => `<label>${esc(i.name)}${liftPick('', `data-odd="${k}"`)}</label>`).join('')}</details>` : ''}
  ${some ? '<p class="mute">Lifts with no weight written are saved to your history, but they don\'t change your next weights.</p>' : ''}
  <div class="stick"><button class="go wide" data-a="impsave">Use ${ws.length === 1 ? 'this workout' : `these ${ws.length} workouts`}</button></div><button class="link" data-a="import">Start over</button>`, () => { ui.oddOpen = 0 }); ui.odd = odd.map(i => i.name.toLowerCase())
}
const reviewStay = () => { const top = sheet.scrollTop; reviewSheet(); sheet.scrollTop = top }
function editImp(key) {
  const [a, b] = key.split('.').map(Number), w = ui.imp[a]; ui.impTop = sheet.scrollTop
  open(`<h2>Change this workout</h2><form data-f="impedit"><input type="hidden" name="a" value="${a}"><label>Date<input type="date" name="d" value="${w.d}" max="${TODAY()}" required></label><p class="mute">Write sets as weight x reps, like 135x8, 135x8. Clear the sets to leave a lift out. Dumbbells count one hand.</p>
  ${w.items.map((i, k) => `<div class="imp" id="il${k}">${i.said ? `<small>It says: ${esc(i.said)}</small>` : `<small>Read as "${esc(i.name)}"</small>`}${liftPick(i.lift, `name="lift${k}" aria-label="Lift"`)}<input name="sets${k}" aria-label="Sets" autocomplete="off" autocapitalize="off" value="${esc(R.showSets(i.sets))}"><small class="bad" role="alert"></small></div>`).join('')}
  <button class="go wide" style="margin-top:18px">Done</button><button type="button" class="link bad" data-a="impdrop:${a}">Leave this whole workout out</button></form>`); if (b >= 0) $('#il' + b).scrollIntoView({ block: 'center' })
}
function editedImp(f) {
  const w = ui.imp[+f.elements.a.value], items = []; let bad = null
  w.items.forEach((i, k) => {
    const t = f.elements['sets' + k], out = t.nextElementSibling, lift = f.elements['lift' + k].value || null, was = t.value.trim() === t.defaultValue.trim(), s = R.typedSets(t.value); out.textContent = ''
    if (!s) { out.textContent = 'Write it like 135x8, 135x8'; return bad ||= t }
    if (!s.length && !was) return // cleared on purpose
    items.push({ ...i, lift, sets: s, ok: 1, lost: false })
  })
  if (bad) { bad.focus(); return bad.scrollIntoView({ block: 'center' }) }
  if (f.elements.d.value) { w.d = f.elements.d.value > TODAY() ? TODAY() : f.elements.d.value; w.ask = false } w.items = items; if (!items.length) ui.imp = ui.imp.filter(x => x !== w)
  if (!ui.imp.length) { ui.imp = null; return importSheet() } reviewSheet(); sheet.scrollTop = ui.impTop || 0
}
const nextRows = (ids, c) => ids.map(id => { const g = E.suggest(id, c); return `<div class="row"><span><b>${E.LIFT[id].name}</b><small>${g.why}</small></span><span class="num">${E.LIFT[id].unit === 'bw' ? g.r + ' reps' : `${g.w} × ${g.r}`}</span></div>` }).join('')
const mineAsk = mine => `<h3 style="margin-top:20px">Keep your own lifts in the plan?</h3><p>${mine.map(x => `${E.LIFT[x.to].name} instead of ${low(E.LIFT[x.from].name)}.`).join(' ')}</p><button class="go wide" data-a="usemine">Use my lifts</button>`
// What the last weeks show, what to do better, and what the app changes because of it.
function reportSheet(foot = '') {
  const c = { ...ctx('gym'), feel: '' }, r = E.report(c); if (!r) return; ui.foot = foot
  const mine = ui.mine = E.useMine(c), t = E.today(ctx(), false), k = t.kind === 'done' ? t.next : t.plan, s = E.session(k, c), n = x => x === 1 ? '1 set' : `${x} sets`, bare = a => R.saySets(a.map(x => ({ w: x.w || null, r: x.r })))
  const each = (p, k) => { const v = p.ms.map(x => x[k]); return p.ms.length === 1 ? n(v[0]) : v.every(x => x === v[0]) ? `${n(v[0])} each for ${names(p.ms.map(x => low(x.m)))}` : names(p.ms.map((x, i) => `${i ? x[k] : n(x[k])} for ${low(x.m)}`)) }
  open(`<div class="says"><h2>What your workouts say</h2>${r.ache ? `<div class="fix"><p><b>Is your ${E.bodyPart(r.ache.part)} still bothering you?</b></p><small>On ${dayName(r.ache.d)} you wrote: ${esc(r.ache.note)}</small><div class="two"><button data-a="ache:${r.ache.part}:yes:${r.ache.d}">Yes</button><button data-a="ache:${r.ache.part}:no:${r.ache.d}">No</button></div><small>Yes takes out the lifts most likely to bother it, and asks again before your next workout.</small></div>` : ''}
  <h3>What you've been doing</h3><p>${r.n} workouts from ${dayName(r.from)} to ${dayName(r.to)}, about ${r.week} a week. ${r.most.name} got the most work${r.low.length ? `, ${low(r.low[0].name)} the least` : ''}.</p>
  ${r.up.length ? `<h3>Going well</h3><ul class="lifts">${r.up.map(x => `<li><b>${E.LIFT[x.lift].name}</b><small>From ${bare(x.from)} to ${bare(x.to)}</small></li>`).join('')}</ul>` : ''}
  ${r.low.length || r.flat.length ? `<h3>What you can do better</h3><ul class="lifts">${r.low.map(p => `<li><b>Train ${p.name === 'Legs' ? 'legs' : p.name === 'Chest' || p.name === 'Back' ? 'your ' + low(p.name) : low(p.name)} more</b><small>Lately, about ${each(p, 'now')} a week.${p.ms.some(x => x.plan > x.now) ? ` Your plan here gives you ${each(p, 'plan')}.` : ''}</small></li>`).join('')}${r.flat.map(x => `<li><b>${E.LIFT[x.lift].name} has stalled</b><small>From ${bare(x.from)} to ${bare(x.to)}. Next time, ${x.next.w} lb and at least ${x.next.r} reps every set.</small></li>`).join('')}</ul>` : ''}
  ${r.blank > 2 ? `<p class="mute">${r.blank} lifts had no weight written, so they count as work but can't set your weights. Log the weight and they will.</p>` : ''}
  <h3>Your next workout</h3><p>${E.planName(k)}, ${s.items.length} lifts. These weights come from what you did.</p>${nextRows(s.items.map(i => i.lift), c)}
  ${mine.length ? mineAsk(mine) + '<button class="wide" data-a="close" style="margin-top:10px">Keep the plan as it is</button>' : '<button class="go wide" data-a="close">Done</button>'}${foot}</div>`)
}
function impSave() {
  const rows = ui.imp.map(w => ({ ...w, items: w.items.map(i => counts(i) ? { ...i, sets: i.sets.filter(s => s.w != null || E.LIFT[i.lift].unit === 'bw') } : { ...i, lift: null, was: i.lift, name: i.lift ? E.LIFT[i.lift].name : i.name, said: i.said || i.name }) })), days = profile().gymDays
  const add = R.mergeDays(rows, S.list('workout')), ids = add.map(w => {
    const id = S.uid(), t = new Date(w.d + 'T12:00').getTime(), main = w.items.filter(i => i.lift), also = w.items.filter(i => !i.lift).map(i => ({ name: i.name, sets: i.sets, ...(i.was ? { lift: i.was } : {}) })), ls = main.map(i => i.lift)
    S.put('workout', id, { d: w.d, plan: ls.length ? E.likePlan(ls, days) : 'other', place: 'gym', from: 'import', ...(E.isSide(ls, days) ? { v: 2 } : {}), ...(w.name ? { title: w.name } : {}), ...(w.note ? { note: w.note } : {}), ...(also.length ? { also } : {}), start: t, end: t, done: true, items: main.map(i => ({ slot: null, lift: i.lift, sets: i.sets.map(s => ({ w: s.w || 0, r: s.r, ok: 1 })) })) }); return id
  })
  ui.imp = ui.impSrc = null; if (!ids.length) return open('<h2>Already saved</h2><p>You have these workouts on those days, so nothing was added twice.</p>')
  ui.impIds = ids; const c = { ...ctx('gym'), feel: '' }, done = [...new Set(add.flatMap(w => w.items).map(i => i.lift).filter(Boolean))], mine = ui.mine = E.useMine(c)
  render(); const undo = `<button class="link bad" data-a="impundo">Undo, take ${ids.length === 1 ? 'it' : 'them'} back out</button>`, r = E.report(c)
  if (r) return reportSheet(undo)
  open(`<h2>${ids.length === 1 ? 'Workout' : ids.length + ' workouts'} added</h2>${done.length ? '<p>Your next weights now come from what you really lifted.</p>' : '<p>Saved to your history.</p>'}${nextRows(done.slice(0, 8), c)}
  ${mine.length ? mineAsk(mine) + '<button class="wide" data-a="close" style="margin-top:10px">Keep the plan as it is</button>' : '<button class="go wide" data-a="close">Done</button>'}${undo}`)
}

/* ---------- water ---------- */
const HOUR = 36e5, setPref = o => S.put('prefs', 'prefs', { ...prefs(), ...o }), oz = x => +x.toFixed(1)
const waterGoal = () => prefs().waterGoal || (profile()?.sex === 'female' ? 72 : 104), waterEvery = () => prefs().waterEvery ?? 1
const drank = (d = TODAY()) => S.list('water').filter(w => w.d === d).sort((a, b) => a.t - b.t), waterSum = d => drank(d).reduce((t, w) => t + w.oz, 0)
function waterBtns() {
  const b = prefs().bottle, one = (n, t, k = '') => `<button data-a="drink:${n}" class="${k}">${t}</button>`
  return `<div class="drinks">${b ? one(b.oz, `${esc(b.name)}<small>${oz(b.oz)} oz, all of it</small>`, 'wide2') : '<button data-a="bottle" class="wide2">Add my water bottle<small>Then it\'s one tap</small></button>'}${b ? one(oz(b.oz / 2), `Half of it<small>${oz(b.oz / 2)} oz</small>`) : ''}${[12, 16].filter(n => !b || n !== oz(b.oz) && n !== oz(b.oz / 2)).map(n => one(n, n + ' oz')).join('')}<button data-a="drinkother">Other</button></div>`
}
function waterCard() {
  const got = waterSum(), goal = waterGoal(), done = got >= goal
  return todo(done, 'Drink', `<div class="card"><p><b class="num" style="font-size:26px">${oz(got)}</b> of ${goal} oz${done ? '. Goal reached.' : ''}</p><div class="bar" style="margin-bottom:12px"><i style="width:${Math.min(100, got / goal * 100)}%"></i></div>${waterBtns()}<button class="link" data-a="water">${prefs().bottle ? 'Change my bottle, goal or reminders' : 'Change my goal or reminders'}</button></div>`)
}
function askWater() {
  localStorage.waterAsk = Date.now(); const last = drank().at(-1), h = last ? Math.round((Date.now() - last.t) / HOUR) : 0
  open(`<h2>Did you drink more water?</h2><p>${last ? `${oz(waterSum())} of ${waterGoal()} oz so far.${h >= 1 ? ` Last one was about ${h} ${h === 1 ? 'hour' : 'hours'} ago.` : ''}` : 'Nothing logged yet today.'}</p>${waterBtns()}<button class="wide" data-a="close">Not yet</button>`)
}
document.addEventListener('toggle', e => { const k = e.target.dataset?.keep; if (k) ui.keep[k] = e.target.open }, true)
// Only while the app is open and nothing else is going on: no open sheet, no typing, no lift on screen.
function maybeWater() {
  if (!profile() || ui.draft || ui.lift || sheet.open || document.hidden || typing() || !prefs().toured) return
  const every = waterEvery(), h = new Date().getHours(); if (!localStorage.waterAsk) { localStorage.waterAsk = Date.now(); return }
  if (!every || h < 7 || h >= 21 || waterSum() >= waterGoal()) return
  const last = Math.max(+localStorage.waterAsk, drank().at(-1)?.t || 0); if (Date.now() - last >= every * HOUR) askWater()
}
function waterSheet(note = '') {
  const b = prefs().bottle, list = drank().reverse()
  open(`<h2>Water</h2><form data-f="water"><h3>Your bottle</h3>${field('What do you call it?', 'name', b?.name || 'My water bottle', 'maxlength="30"')}<div class="wt">${field('How much it holds', 'size', b ? oz(b.oz) : '', 'inputmode="decimal" placeholder="24"', 'Often printed on the bottom.')}<label>&nbsp;<select name="unit" aria-label="Unit"><option value="1">oz</option><option value="ml">ml</option></select></label></div>
  <h3>Reminders</h3><p class="mute">When Clean Plates is open, it asks if you drank more. It can't pop up while it's closed.</p>${chips('every', [['1', 'Every hour'], ['2', '2 hours'], ['3', '3 hours'], ['0', 'Off']], String(waterEvery()))}
  ${field('Daily goal (oz)', 'goal', waterGoal(), 'inputmode="numeric"', "A general guide is about 104 oz of drinks a day for men and 72 for women. It isn't a must. Coffee, milk and other drinks count. Drink more when it's hot or you sweat a lot.")}<p id="watermsg" class="warn" role="alert">${note}</p><button class="go wide">Save</button></form>
  ${list.length ? `<h3 style="margin-top:24px">Today</h3>${list.map(w => `<div class="again"><span><b>${oz(w.oz)} oz</b><small>${new Date(w.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small></span><span></span><button data-a="undrink:${w.id}">Delete</button></div>`).join('')}` : ''}`)
}

/* ---------- progress photos ---------- */
const countShots = async () => { try { const a = await P.all(); ui.nshots = a.length; ui.lastshot = a.at(-1)?.d } catch (e) { console.warn('photos', e); ui.nshots = 0 } }
const shotWeight = d => { const w = S.list('weight').map(x => ({ ...x, gap: Math.abs(E.between(x.d, d)) })).sort((a, b) => a.gap - b.gap)[0]; return w && w.gap <= 7 ? w.w : null }
const day3 = d => new Date(d + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const apart = n => n < 14 ? `${n} ${n === 1 ? 'day' : 'days'}` : n < 70 ? `${Math.round(n / 7)} weeks` : `${Math.round(n / 30.4)} months`
function shotPart() {
  const n = ui.nshots || 0
  return `<h2>Progress photos</h2><div class="card">${n ? `<p>${n} ${n === 1 ? 'photo' : 'photos'}. Last one ${lower(ui.lastshot)}.</p><div class="two"><button data-a="shots">See photos</button><button data-a="newshot">Add a photo</button></div>` : '<p class="mute">Add one whenever you like. They stay on this phone.</p><button data-a="newshot">Add a photo</button>'}</div>`
}
function newShot() {
  const s = ui.shot ||= { src: '', d: TODAY() }
  open(`<h2>Add a photo</h2>${s.src ? `<img class="shot1" src="${s.src}" alt="Your new photo"><label>When was it taken?<input type="date" id="shotday" value="${s.d}" max="${TODAY()}"></label>` : '<label class="pick big">Pick or take a photo<input type="file" id="shotin" accept="image/*"></label>'}<p id="shotmsg" class="warn" role="alert"></p>
  ${s.src ? '<button class="go wide" data-a="saveshot">Save</button>' : ''}<p class="mute" style="margin-top:12px">Saved only on this phone, not backed up or sent anywhere.</p>`, () => { ui.shot = null })
}
async function shotSheet() {
  const l = (await P.all()).reverse(); if (!l.length) return newShot()
  open(`<h2>Progress photos</h2><div class="two" style="margin:18px 0 16px"><button class="go" data-a="newshot">Add a photo</button>${l.length > 1 ? '<button data-a="compare">Compare</button>' : ''}</div>
  <div class="two vs">${l.map(p => { const w = shotWeight(p.d); return `<button class="shotb" data-a="bigshot:${p.id}"><img src="${p.src}" alt="" loading="lazy"><b>${day3(p.d)}</b>${w ? `<small>${w} lb</small>` : ''}</button>` }).join('')}</div>`)
}
// Any two photos, in any order. It opens on the two newest.
async function compareSheet(a, b) {
  const l = (await P.all()).reverse(); if (l.length < 2) return shotSheet()
  const A = l.find(p => p.id === a) || l[1], B = l.find(p => p.id === b) || l[0], wa = shotWeight(A.d), wb = shotWeight(B.d), gap = Math.abs(E.between(A.d, B.d)), diff = Math.abs(wb - wa).toFixed(1).replace(/\.0$/, '')
  const label = p => { const same = l.filter(x => x.d === p.d).reverse(); return day3(p.d) + (same.length > 1 ? ` (${same.indexOf(p) + 1})` : '') }
  const side = (p, k, n) => `<div><select id="${k}" aria-label="${n} photo date">${l.map(x => `<option value="${x.id}" ${x === p ? 'selected' : ''}>${label(x)}</option>`).join('')}</select><img src="${p.src}" alt="Photo from ${day3(p.d)}">${shotWeight(p.d) ? `<p class="num">${shotWeight(p.d)} lb</p>` : ''}</div>`
  open(`<h2>Compare</h2><p class="mute">Pick any two dates.</p><div class="two vs">${side(A, 'shota', 'First')}${side(B, 'shotb', 'Second')}</div>${gap ? `<p>${apart(gap)} apart${wa && wb && +diff ? `, ${diff} lb difference` : ''}.</p>` : ''}<button class="wide" data-a="shots">All photos</button>`)
}
async function bigShot(id) {
  const p = (await P.all()).find(x => x.id === id); if (!p) return; const w = shotWeight(p.d)
  open(`<h2>${day3(p.d)}</h2>${w ? `<p class="mute">${w} lb</p>` : ''}<img class="shot1 full" src="${p.src}" alt="Progress photo from ${day3(p.d)}"><label>Date<input type="date" data-shotdate="${id}" value="${p.d}" max="${TODAY()}"></label><div class="two"><button data-a="shots">All photos</button><button data-a="sendshot:${id}">Save a copy</button></div><button class="link bad" data-a="delshot:${id}">Delete</button>`)
}

/* ---------- goals ---------- */
function goalSheet() {
  const p = fuel(), T = E.targets(p), g = T.kcal - T.burn, ph = phoneSteps(), own = T.p !== T.sug || T.kcal !== T.auto || T.f !== T.sugF
  if (!T.burn) return open(`<h2>Your goals</h2><p>These are starter numbers. Add your weight, height and age and I'll work out yours.</p><button class="go wide" data-a="requiz">Answer the questions</button>`)
  open(`<h2>Your goals</h2><div class="two low"><label>Calories<input id="gkcal" inputmode="numeric" autocomplete="off" value="${T.kcal}"></label><label>Protein, in grams<input id="gpro" inputmode="numeric" autocomplete="off" value="${T.p}"></label><label>Fat, in grams<input id="gfat" inputmode="numeric" autocomplete="off" value="${T.f}"></label></div><p>Set any of these yourself. Your number stays until you change it. Carbs get what is left: ${T.c} g.</p><p id="goalmsg" class="warn" role="alert"></p><button class="go wide" data-a="savegoals">Save</button>${own ? `<button class="link" data-a="autogoals">Use the suggested ${n0(T.auto)} calories and ${T.sug} g protein</button>` : ''}
  <h2 style="margin-top:26px">What the suggestions use</h2><p>${[p.sex === 'female' ? 'Female' : 'Male', `${Math.floor(p.height / 12)} ft ${p.height % 12} in`, `${p.weight} lb`, `age ${p.age}`, `${(p.gymDays || 0) + (p.homeDays || 0)} workouts a week`, p.steps ? `${n0(p.steps)} steps a day${ph.n && (p.stepsAuto ?? !!p.steps) ? ' from your iPhone' : ''}` : { desk: 'mostly sitting', mixed: 'some sitting, some walking', feet: 'on your feet' }[p.job || 'mixed']].join(', ')}.</p><button class="wide" data-a="requiz">Change my answers</button>${ph.n ? p.stepsAuto ?? !!p.steps ? '<button class="link" data-a="autosteps:0">Stop using my iPhone steps</button>' : `<button class="link" data-a="autosteps:1">Use my iPhone average, ${n0(ph.n)} steps</button>` : ph.days ? `<p class="mute" style="margin-top:12px">Your iPhone has sent ${ph.days} full ${ph.days === 1 ? 'day' : 'days'} of steps. At 14, I can use your average here.</p>` : ''}
  <h2 style="margin-top:26px">Protein</h2><p>Studies point to <b>${T.low} to ${T.sug} g a day</b> for you.</p><p>On average, muscle gains level off around ${T.low} g. That point is uncertain and could be as high as ${T.sug} g, so I aim for the top. A day at ${T.low} g is still a good day.</p><p class="mute">That's 1.6 to 2.2 g per kg of body weight${p.weight > p.height * 2.9 ? ', capped for your height' : ''}. It comes from 49 studies of people who lift.</p>
  <h2 style="margin-top:22px">Calories</h2><p>You burn about <b>${n0(T.burn)}</b> on a normal day. That uses your weight (${p.weight} lb), height, age, ${p.steps ? `${n0(p.steps)} steps a day` : 'job'} and training days.</p>${p.steps ? '' : '<p>Know your average steps? Add them under <b>Change my answers</b> for a better number.</p>'}<p>${Math.abs(g) < 50 ? 'Your goal matches that, so your weight should hold.' : g > 0 ? `Your goal is ${n0(g)} more, or ${Math.round(g / T.burn * 100)}%. Research suggests 5 to 20% more, and less the longer you've been lifting. In one study, gaining faster mostly added fat.` : `Your goal is ${n0(-g)} less, so you lose slowly.`}</p>${g >= 50 ? `<p>Aim to gain about ${(p.weight * .0025).toFixed(1)} to ${(p.weight * .005).toFixed(1)} lb a week.</p>` : ''}
  <h2 style="margin-top:22px">Fat and carbs</h2><p>Fat is ${Math.round(T.f * 9 / T.kcal * 100)}% of your calories. The usual guideline is 20 to 35%. Carbs get whatever is left, so they come down if you raise protein.</p>
  <h2 style="margin-top:22px">How sure is this?</h2><p>The protein range is well studied. What you burn is an estimate and can be off by 10% or more. Your weight trend is the real test, so weigh in once a week and I'll suggest changes.</p>
  <h2 style="margin-top:22px">The studies</h2><ul class="src">${[['Protein and lifting, 49 studies', 'Morton 2018', 'https://pubmed.ncbi.nlm.nih.gov/28698222/'], ['Protein and muscle, 74 trials', 'Nunes 2022', 'https://pubmed.ncbi.nlm.nih.gov/35187864/'], ['Small or large calorie surplus, 21 lifters', 'Helms 2023', 'https://doi.org/10.1186/s40798-023-00651-y'], ['Eating to gain muscle, a review', 'Iraki 2019', 'https://doi.org/10.3390/sports7070154'], ['Estimating what you burn', 'Frankenfield 2005', 'https://pubmed.ncbi.nlm.nih.gov/15883556/']].map(([t, w, u]) => `<li><a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a><small>${w}</small></li>`).join('')}</ul>`)
}

/* ---------- settings ---------- */
function settings() {
  const u = S.status.user, T = E.targets(fuel())
  open(`<h2>Settings</h2><h3>Your targets</h3><p>${n0(T.kcal)} calories, ${T.p} g protein, ${T.c} g carbs, ${T.f} g fat.</p><button class="wide" data-a="goals" style="margin-bottom:10px">See why, or change them</button><button class="wide" data-a="gym" style="margin-bottom:10px">My gym</button><button class="wide" data-a="gear" style="margin-bottom:10px">What I have at home</button><button class="wide" data-a="requiz">Change my answers</button>
  <h2 style="margin-top:28px">Water</h2><button class="wide" data-a="water">Bottle, goal and reminders</button>
  <h2 style="margin-top:28px">Food search</h2><button class="wide" data-a="costco" aria-pressed="${prefs().costco !== false}">Costco foods first: ${prefs().costco !== false ? 'on' : 'off'}</button>
  <h2 style="margin-top:28px">Food photos</h2>${aiKey() ? `<p>On. ${keptWhere()}</p><button class="wide" data-a="keyoff">Remove the key</button>` : '<p>Take a picture and get a calorie guess. Free.</p><button class="wide" data-a="keyset">Set it up</button>'}
  <h2 style="margin-top:28px">Backup</h2>${u ? `<p>Signed in as ${esc(u.email)}. ${S.status.state === 'error' ? S.status.error : S.waiting() ? `${S.waiting()} changes waiting to be sent.` : 'Everything is backed up.'}</p><button class="wide" data-a="signout">Sign out</button>` : `<p>Everything is only on this phone right now. Make an account so you can't lose it.</p><button class="go wide" data-a="account">Turn on backup</button>`}
  <h2 style="margin-top:28px">Steps from your iPhone</h2>${u ? stepsOn() || '<p>Your iPhone can send your steps here on its own. You set it up once.</p><button class="wide" data-a="stepsetup">Set it up</button>' : '<p>Your iPhone can send your steps here on its own. You need a free backup account first.</p><button class="wide" data-a="stepsetup">Set it up</button>'}
  <h2 style="margin-top:28px">Help</h2><button class="wide" data-a="tour">How this app works</button><h2 style="margin-top:28px">Your data</h2><button class="wide" data-a="export">Download a copy</button><p style="margin-top:20px"><small>General fitness information, not medical advice. 3D exercises by talktofit-3d-exercises and gym3d. <a href="licenses.txt" style="color:var(--act)">Licenses</a>. Food data from Open Food Facts.</small></p>`)
}
const account = (msg = '') => open(`<h2>Back up your data</h2><p>${msg || 'Your workouts, food and weight get saved to your account, so a lost phone is no problem.'}</p><form data-f="account">${field('Email', 'email', localStorage.confirm || '', 'type="email" required autocomplete="email"')}${field('Password', 'pass', '', 'type="password" required minlength="10" autocomplete="current-password"', 'At least 10 characters')}<p id="amsg" class="warn" role="alert"></p>${localStorage.confirm ? '<button class="go wide" value="in">Sign in</button><button class="wide" value="up" style="margin-top:10px">Make account</button>' : '<button class="go wide" value="up">Make account</button><button class="wide" value="in" style="margin-top:10px">I already have one. Sign in</button>'}</form><button class="link" data-a="forgot">Forgot password?</button>`)
const forgot = (email = '') => open(`<h2>Forgot your password?</h2><p>We'll email you a link to pick a new one.</p><form data-f="forgot">${field('Email', 'email', email, 'type="email" required autocomplete="email"')}<p id="fmsg" class="warn" role="alert"></p><button class="go wide">Email me a link</button></form>`)
const newPass = () => open(`<h2>Pick a new password</h2><form data-f="newpass">${field('New password', 'pass', '', 'type="password" required minlength="10" autocomplete="new-password"', 'At least 10 characters')}<p id="nmsg" class="warn" role="alert"></p><button class="go wide">Save new password</button></form>`)
// Someone opened a link from one of our emails.
async function fromEmail() {
  if (!S.link) return
  const { data } = await S.sb.auth.getSession(); if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  if (S.link === 'reset' && data.session) return newPass()
  open('<h2>That link is old or already used</h2><p>If you were making an account, try signing in. It may already be done.</p><button class="go wide" data-a="account">Sign in</button><button class="wide" data-a="forgot" style="margin-top:10px">Email me a new password link</button>')
}
// After signing up. The password stays in memory only, so coming back from the email can finish the job without typing it again.
function mailSheet() {
  open(`<h2 style="font-size:34px">Now check your email</h2><p>We sent a link to <b>${esc(localStorage.confirm || '')}</b>. Your account isn't ready until you tap it.</p><ol><li>Open your email and look for one about confirming your account. It comes from <b>Clean Plates</b> or <b>Supabase</b>, the company that stores your backup.</li><li>Tap the link in it. If the page won't open, that's OK. It still worked.</li><li>Come back here.</li></ol><p id="mmsg" class="warn" role="alert"></p><button class="go wide" data-a="tapped">I tapped the link</button><button class="wide" data-a="mailagain" style="margin-top:10px">Send it again</button><p class="mute" style="margin-top:12px">Not there? Check spam. It can take a few minutes.</p>`)
}
async function signedIn() {
  ui.cred = null; delete localStorage.confirm; await S.sync(); if (profile()) ui.draft = null; toast('Backup is on')
  if (localStorage.wantSteps && profile()) { render(); return stepSetup() }
  sheet.close(); render()
}
async function tapped(quiet) {
  const m = $('#mmsg'); if (!ui.cred) return quiet ? 0 : account('Sign in with the email and password you just made.'); if (ui.trying) return; ui.trying = 1; if (!quiet && m) m.textContent = 'One moment…'
  try { const { error } = await S.sb.auth.signInWithPassword(ui.cred); if (!error) return await signedIn(); if (!quiet && m?.isConnected) m.textContent = /not confirmed/i.test(error.message) ? "It hasn't gone through yet. Find the confirmation email and tap the link in it first." : error.message } finally { ui.trying = 0 }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && ui.cred && $('#mmsg')) tapped(true) })
async function stepSetup(fresh) {
  if (!S.status.user) { localStorage.wantSteps = 1; return account('Your steps reach the app through a free backup account. Sign in or make one, and the steps setup opens next.') }
  delete localStorage.wantSteps
  open('<h2>Getting your link…</h2>')
  try {
    const k = await S.stepKey(fresh === true)
    if (!k) return open('<h2>Steps are already set up</h2><p>Another phone or icon on your account made your steps address. If your steps still show up, you have nothing to do.</p><p>A new address stops the old shortcut, and you would set it up again.</p><button class="go wide" data-a="close">Keep what I have</button><button class="wide" data-a="stepfresh" style="margin-top:10px">Make a new address</button>')
    const url = `${S.API.url}/functions/v1/steps?k=${k}&n=`; ui.copy = { url }
    open(`<h2>Turn on steps</h2><p>One thing to copy, then two actions to add in Apple's Shortcuts app. This page stays the same if you go back and forth.</p>
    <h3>1. Copy your address</h3><p>It's private to you.</p><button class="wide" data-a="copytext:url">Copy my address</button>
    <h3 style="margin-top:20px">2. Make a shortcut</h3><button class="wide" data-a="shortcuts" style="margin-bottom:10px">Open Shortcuts</button><ul><li>Tap <b>+</b>.</li><li>Search <b>Find Health Samples</b> and add it. Set the type to <b>Steps</b>, add the filter <b>Start Date is today</b>, and set Group by to <b>Day</b>.</li><li>Search <b>Get Contents of URL</b> and add it. Paste your address, and with the cursor still at the end, tap <b>Health Samples</b> above the keyboard.</li></ul>
    <h3 style="margin-top:20px">3. Make it run on its own</h3><ul><li>In the same list of actions, open <b>Automation</b> and add <b>App</b>.</li><li>Choose an app you open a lot, like Messages, and set it to run when it's <b>opened</b>.</li><li>If it has an on switch, turn it on. If it asks, choose <b>Run Immediately</b>.</li></ul><details><summary style="min-height:44px;display:flex;align-items:center;font-weight:600;color:var(--act)">Shortcuts has an Automation tab at the bottom?</summary><p>That's iOS 26 or older. Finish step 2, then tap <b>Automation</b>, <b>+</b>, <b>App</b>, choose an app and <b>Run Immediately</b>. Then pick the shortcut you just made.</p></details>
    <h3 style="margin-top:20px">4. Try it</h3><p>Press play at the bottom and allow what it asks. It should say "Saved" and your steps.</p><button class="go wide" data-a="stepcheck">Check if it worked</button><p id="stepmsg" role="status" style="margin-top:12px"></p><details><summary style="min-height:44px;display:flex;align-items:center;font-weight:600;color:var(--act)">Can't copy? Show the address</summary><code>${esc(url)}</code></details><p class="mute">The address can only add steps. It can't see anything else.</p>`)
  } catch (e) { console.error(e); open("<h2>That didn't work</h2><p>Check your signal and try again.</p>") }
}

/* ---------- drawing ---------- */
const TABS = [['today', 'Today'], ['train', 'Train'], ['food', 'Food'], ['stats', 'Progress']]
function render(keep) {
  const moved = S.get('prefs') && E.toPushPull(prefs()); if (moved) S.put('prefs', 'prefs', moved)
  const y = view.scrollTop, w = active()
  if (!profile() || ui.draft) { ui.draft ||= {}; ui.q ??= 0; tabs.hidden = true; document.body.className = ''; view.innerHTML = vQuiz() }
  else if (w && ui.lift) { tabs.hidden = true; document.body.className = 'lift'; view.innerHTML = vLift(w) }
  else { ui.lift = false; document.body.className = ''; tabs.hidden = false; tabs.innerHTML = TABS.map(([k, t]) => `<button data-a="tab:${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${I[k]}${t}</button>`).join(''); view.innerHTML = { today: vToday, train: vTrain, food: vFood, stats: vStats }[ui.tab]() }
  view.scrollTop = keep === false ? 0 : y; if (!sheet.open) mount()
  if (profile() && !ui.draft && !w && !prefs().toured && !sheet.open) { S.put('prefs', 'prefs', { ...prefs(), toured: 1 }); tour() }
}
const readDials = () => { const w = $('#w'), r = $('#r'); if (w) ui.v.w = num(w.value) ?? ui.v.w; if (r) ui.v.r = Math.round(num(r.value) ?? ui.v.r) }
const A = {
  import: () => importSheet(), readtext: () => readText($('#ptext').value), impsave: impSave, readagain: () => readAI(), readhere: () => readHere(), impback: () => reviewSheet(), keyimport: () => { ui.keyFor = 'import'; keySheet() },
  impedit: editImp, impok: k => { const [a, b] = k.split('.'); ui.imp[a].items[b].ok = 1; reviewStay() }, impdrop: a => { ui.imp.splice(+a, 1); ui.imp.length ? reviewSheet() : (ui.imp = null, importSheet()) }, impall: () => { ui.impAll = 1; reviewStay() },
  impnext: () => { let el = sheet.querySelector('.fix,[data-day]'); if (!el) { ui.impAll = 1; reviewSheet(); el = sheet.querySelector('.fix,[data-day]') } el?.scrollIntoView({ block: 'center' }) },
  report: () => reportSheet(), ache: (k, a, d) => { if (a === 'yes') { setProfile({ hurts: [...new Set([...(profile().hurts || []), k])] }); setPref({ ache: { ...prefs().ache, [k]: { since: TODAY(), d: TODAY() } } }) } else setPref({ fine: { ...prefs().fine, [k + d]: 1 } }); reportSheet(ui.foot); toast(a === 'yes' ? "Those lifts are out. I'll ask again next time." : 'Good.') },
  still: (k, a) => { const { [k]: was, ...rest } = prefs().ache || {}; if (a === 'yes') setPref({ ache: { ...rest, [k]: { ...was, d: TODAY() } } }); else { setPref({ ache: rest, back: { ...prefs().back, [k]: TODAY() } }); setProfile({ hurts: (profile().hurts || []).filter(x => x !== k) }) } render(); toast(a === 'yes' ? 'Still working around it.' : 'Good. Those lifts are back, a little lighter to start.') },
  impundo: () => { const ids = ui.impIds; ids.forEach(S.del); sheet.close(); render(); toast('Taken back out', () => ids.forEach(S.undel)) },
  usemine: () => { const was = prefs(); ui.mine.forEach(x => setSpot(x.slot, x.to)); sheet.close(); render(); toast('Your lifts are in the plan', () => S.put('prefs', 'prefs', was)) },
  supers: v => { setPref({ supersets: !!+v }); render(); toast(+v ? 'Supersets are on for short workouts' : 'No supersets') }, recap: () => recapSheet(),
  nudge: (a, id) => { const was = prefs(), n = E.nudges(E.session(E.today(ctx(), atHome()).plan, planCtx('A')), planCtx('A')), x = [n.up, n.form].find(y => y?.lift === id); if (!x) return render(); S.put('prefs', 'prefs', { ...was, nudge: { ...was.nudge, [id]: { a, d: TODAY(), from: x.now, ...(a === 'up' || a === 'light' ? { w: x.w } : {}) } } }); render(); toast({ up: `${x.w} it is.`, no: `Staying at ${x.now}`, good: "Good. I won't ask again for a while.", light: `${x.w} today. Slow and clean.` }[a], () => S.put('prefs', 'prefs', was)) },
  costco: () => { S.put('prefs', 'prefs', { ...prefs(), costco: prefs().costco === false }); settings() },
  close: () => sheet.close(), settings, tab: k => { ui.tab = k; ui.foodDay = TODAY(); render(false) }, moreideas: () => { ui.idea += 3; render() }, allpast: () => { ui.allPast = 1; render() },
  preview: previewSheet, show: showLift, edit: editSheet, tour,
  usual: k => { if (+k) localStorage.usual = TODAY(); else delete localStorage.usual; render(); if (sheet.open) sheet.close() },

  erm: (k, i) => { const x = planOf(k); if (x.length < 2) return toast('Keep at least one lift.'); setPlan(k, x.filter((_, j) => j !== +i)); editSheet(k) },
  eup: (k, i) => { const x = planOf(k); x.splice(i - 1, 0, x.splice(i, 1)[0]); setPlan(k, x); editSheet(k) },
  esets: (k, i, n) => { setPlan(k, planOf(k).map((x, j) => j === +i ? { ...x, sets: Math.min(8, Math.max(1, (x.sets || 3) + +n)) } : x)); editSheet(k) },
  eswap: (k, i) => pickSheet(k, +i), eadd: k => pickSheet(k, planOf(k).length),
  eput: (k, i, id) => { const x = planOf(k); x[i] = x[i] ? { ...x[i], lift: id } : { slot: null, main: false, lift: id, sets: 3 }; setPlan(k, x); editSheet(k) },
  ereset: k => { const was = prefs().plans[k]; setPlan(k, null); editSheet(k); toast('Back to the suggested plan', () => { setPlan(k, was); if (sheet.open) editSheet(k) }) },
  form: id => { if (!sheet.open) { readDials(); ui.bad = id; return render() } const h = sheet.querySelector('[data-stage]'); h.dataset.bad = id; sheet.querySelectorAll('[data-a^="form:"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === (id ? 'form:' + id : 'form::'))); mount() },
  begin: k => { if (active()) return A.resume(); const { missing, ...plan } = E.session(k, planCtx(k)), w = { id: S.uid(), d: TODAY(), start: Date.now(), done: false, ...plan, time: +forToday('time') || profile().minutes || 60, v: 2 }; save(w); ui.v = null; ui.lift = true; ui.rest = 0; sheet.close(); render(false); awake() },
  resume: () => { ui.lift = true; ui.v = null; if (sheet.open) sheet.close(); render(false); awake() }, leave: () => { ui.lift = false; wake?.release?.(); render(false) },
  goto: i => { const w = active(), s = w.items[i].sets.findIndex(x => !x.ok); pick(w, +i, s < 0 ? 0 : s); render(false) }, set: s => { pick(active(), ui.i, +s); render() }, addset: () => { const w = active(); w.items[ui.i].sets.push({}); w.items[ui.i].count = 1; save(w); pick(w, ui.i, w.items[ui.i].sets.length - 1); render() },
  alerttest: () => alertTest(), alertoff: async () => { await AL.stop(); restSheet() },
  alerton: async () => { const m = $('#amsg'); try { if (await AL.start()) { restSheet(); alertTest() } else m.textContent = 'Notices are off for Clean Plates. Turn them on in your iPhone settings, under Notifications.' } catch (e) { console.warn(e); m.textContent = "That didn't work. Check your signal and try again." } },
  warmoff: () => open('<h2>Remove warm ups</h2><p>Any you already did stay in your workout.</p><div class="two"><button data-a="warmno:lift">Just this lift</button><button data-a="warmno:all">Every lift from now on</button></div><p class="mute">You can still add your own. To get mine back, tap Warm up, then Suggest warm ups again.</p>'),
  warmno: k => { const w = active(); if (k === 'all') { setPref({ nowarm: true }); w.nowarm = true } else w.items[ui.i].nowarm = true; save(w); sheet.close(); render() }, warmon: () => { const w = active(); setPref({ nowarm: null }); delete w.nowarm; delete w.items[ui.i].nowarm; save(w); sheet.close(); render() }, ding: () => { bellOn(); ding() },
  warmadd: () => warmSheet(), warmedit: i => warmSheet(+i), warmdid: (a, r) => { const id = active().id, i = ui.i, was = active().items[i].warm; setWarm(l => [...l, { w: +a, r: +r }]); if (!$('[data-a^=warmdid]')) toast('Warm up done', () => { const w = active(); if (w?.id !== id) return; if (was) w.items[i].warm = was; else delete w.items[i].warm; save(w); render() }) }, warmdel: i => setWarm(l => l.filter((_, j) => j !== +i)),
  dropset: () => { if (sheet.open) sheet.close(); const w = active(), i = ui.i, x = w.items[i], [gone] = x.sets.splice(ui.s, 1), at = ui.s; x.count = 1; save(w); const n = x.sets.findIndex(s => !s.ok); if (n < 0) { const z = E.nextSet(w); z ? pick(w, ...z) : pick(w, i, x.sets.length - 1) } else pick(w, i, n); render(); toast(`${w.circuit ? 'Round' : 'Set'} ${at + 1} removed`, () => { const y = active(); if (!y || y.id !== w.id) return; y.items[i].sets.splice(at, 0, gone); save(y); pick(y, i, at); render() }) },
  say: (a, w, r) => {
    const id = active().items[ui.i].lift, kind = ui.g.kind, was = prefs().say?.[id], no = kind === 'up' ? (a === 'less' ? (was?.no || 0) + 1 : 0) : kind === 'wait' && a === 'same' ? was?.no || 0 : 0
    setPref({ say: { ...prefs().say, [id]: { a, w: +w, r: +r, d: TODAY(), no } } }); const now = active(); if (kind === 'guess') { now.items[ui.i].guess = E.e1rm(ui.g.w, ui.g.r, 1); save(now) } pick(now, ui.i, ui.s); render()
  },
  step: (w, r) => { const a = active(); a.items[ui.i].asked = ui.s; save(a); if (+w) { ui.v.w = +w; ui.v.r = +r } render() },
  whyplan: whyPlan, reps: repsSheet, like: (a, b) => { const w = active(), id = w.items[ui.i].lift, { reps: _, ...rest } = prefs().like?.[id] || {}; setPref({ like: { ...prefs().like, [id]: +a ? { ...rest, reps: [+a, +b] } : rest }, say: { ...prefs().say, [id]: undefined } }); sheet.close(); if (!w.items[ui.i].sets[ui.s]?.ok) { const at = !w.items[ui.i].sets.some(s => s.ok); pick(w, ui.i, ui.s); if (!at) newReps() } render(); toast(+a ? `${a} to ${b} reps on ${low(E.LIFT[id].name)} from now on` : 'I\'ll pick the reps') },
  keepsets: (k, id, n) => { if (prefs().plans?.[k]) setPlan(k, planOf(k).map(x => x.lift === id ? { ...x, sets: +n } : x)); else setPref({ like: { ...prefs().like, [id]: { ...prefs().like?.[id], sets: +n } } }); $('#keepsets')?.remove(); toast(`${n} ${+n === 1 ? "set" : "sets"} of ${low(E.LIFT[id].name)} from now on`) },
  dw: d => { readDials(); const w = active(), l = E.LIFT[w.items[ui.i].lift], own = w.place === 'home' ? E.own(l, profile()) : null, by = l.unit === 'cable' && ui.v.w < 30 ? 2.5 : Math.min(5, E.jump(l, ui.v.w, ctx(w.place)) || 5); if (own?.length) { const o = +d > 0 ? own.find(x => x > ui.v.w) : [...own].reverse().find(x => x < ui.v.w); ui.v.w = o ?? ui.v.w; newReps(); return render() } else ui.v.w = Math.max(0, ui.v.w + d * by); newReps(); render() },
  dr: d => { readDials(); ui.v.r = Math.max(0, ui.v.r + +d); ui.v.typed = true; render() }, left: k => { readDials(); ui.v.left = ui.v.left === +k ? null : +k; render() },
  log: () => {
    readDials(); const w = active(), x = w.items[ui.i], was = x.sets[ui.s]?.ok, i = ui.i; if (!(ui.v.r > 0)) return toast('Enter how many reps you did.')
    if (ui.g?.kind === 'guess' && ui.g.w && !x.sets.some(s => s.ok)) x.guess = E.e1rm(ui.g.w, ui.g.r, 1) // kept to learn how close the guesses are
    if (!w.items.some(y => y.sets.some(z => z.ok))) { w.start = Date.now(); w.d = TODAY() } // it counts from the first set, not from when it was opened
    x.sets[ui.s] = { w: ui.v.w, r: ui.v.r, left: ui.v.left, ok: 1 }; w.last = Date.now(); save(w)
    bellOn()
    if (!was) { const n = E.after(w, i); if (n) { const wait = E.restFor(w, i); ui.rest = wait ? Date.now() + wait * 1000 : 0; ui.rang = false; pick(w, ...n) } else { ui.rest = 0; pick(w, i, ui.s); setTimeout(allDone, 0) } }
    render(ui.i === i ? undefined : false)
  },
  restadd: n => { ui.rest = Math.max(Date.now(), Math.max(ui.rest, Date.now()) + n * 1000); if (n > 0) ui.rang = false; $('#clock').textContent = clock() },
  rests: k => { const w = k ? null : active(), s = w || E.session(k, planCtx(k)); ui.rs = { k, r: { ...E.REST, ...s.rest }, own: !!prefs().rest }; restSheet() },
  rs: (x, n) => { const r = ui.rs.r; r[x] = Math.min(x === 'm' ? 300 : 360, Math.max(x === 'm' ? 0 : 30, r[x] + +n)); ui.rs.own = true; restSheet() },
  rsfit: () => { const { s, mins } = restJob(); ui.rs.r = E.fitRest(s, mins); ui.rs.own = false; restSheet() },
  rssave: () => { const { r, own } = ui.rs; setPref({ rest: own ? r : null }); const w = active(); if (w && !w.circuit) { w.rest = r; save(w) } sheet.close(); render(); toast(own ? 'Saved. Your timer uses these now.' : 'Rests fit your time again') }, restoff: () => { ui.rest = 0; render() },
  swap: () => swapSheet(active()), hurts: () => { const w = active(); S.put('pain', S.uid(), { d: TODAY(), lift: w.items[ui.i].lift }); swapSheet(w, true) },
  swapto: id => { const w = active(), x = w.items[ui.i], ok = x.sets.filter(s => s.ok), rest = x.sets.length - ok.length; if ($('#always')?.checked) setSpot(x.slot, id); if (ok.length) { x.sets = ok; w.items.splice(++ui.i, 0, { slot: x.slot, main: x.main, lift: id, sets: Array.from({ length: Math.max(1, rest) }, () => ({})) }) } else { x.lift = id; delete x.warm; delete x.nowarm; x.sets = x.sets.map(() => ({})) } save(w); pick(w, ui.i, 0); sheet.close(); render(false) },
  droplift: () => { const w = active(), x = w.items[ui.i], ok = x.sets.filter(s => s.ok); if (ok.length) x.sets = ok; else if (w.items.length > 1) w.items.splice(ui.i, 1); save(w); const n = E.nextSet(w) || [0, 0]; pick(w, ...n); sheet.close(); render(false) },
  addlift: () => { const c = ctx(active().place), free = l => !active().items.some(i => i.lift === l.id); open(`<h2>Add a lift</h2>${liftFind}${liftList(anyLift(c, free, E.sorePlaces(c.pains, c.today)), 'putlift')}`) },
  putlift: id => { const w = active(); w.items.push({ slot: null, lift: id, sets: [{}, {}, {}] }); save(w); pick(w, w.items.length - 1, 0); sheet.close(); render(false) },
  finish: () => { const w = active(), n = w.items.reduce((s, i) => s + i.sets.filter(x => x.ok).length, 0), left = E.nextSet(w); if (!n) return open('<h2>Nothing logged</h2><p>Close this workout without saving it?</p><button class="wide bad" data-a="discard">Close it</button>'); if (left && !ui.sure) return open(`<h2>Finish early?</h2><p>You have sets left. What you logged will be saved.</p><button class="go wide" data-a="finishnow">Finish</button>`); A.finishnow() },
  finishnow: () => { const w = active(); w.items = w.items.map(i => ({ ...i, sets: i.sets.filter(s => s.ok) })).filter(i => i.sets.length); w.done = true; if (!w.last && Date.now() - w.start > 6 * 36e5) { w.d = TODAY(); w.start = w.last = Date.now() } w.end = Math.min(Date.now(), (w.last || Date.now()) + 18e5, w.start + 3 * 36e5); save(w); ui.lift = false; ui.rest = 0; ui.tab = 'today'; wake?.release?.(); render(false); finishSheet(w) },
  discard: () => { S.del(active().id); ui.lift = false; ui.rest = 0; sheet.close(); render(false) },
  past: id => { const w = S.get(id); open(`<h2>${esc(w.title || E.doneName(w))}</h2><p class="mute">${nice(w.d)}</p>${w.note ? `<p>${esc(w.note)}</p>` : ''}${w.items.map(i => `<div class="row"><span><b>${E.LIFT[i.lift]?.name || i.lift}</b>${i.warm?.length ? `<small>Warm up: ${i.warm.map(s => `${s.w} × ${s.r}`).join(', ')}</small>` : ''}</span><span class="num" style="white-space:normal;text-align:right">${i.sets.map(s => setText(E.LIFT[i.lift] || {}, s)).join('<br>')}</span></div>`).join('')}${(w.also || []).map(i => `<div class="row"><span><b>${esc(i.name)}</b></span><span class="num" style="white-space:normal;text-align:right">${esc(R.saySets(i.sets) || 'No sets written')}</span></div>`).join('')}<button class="link bad" data-a="delpast:${id}">Delete workout</button>`) },
  delpast: id => { S.del(id); sheet.close(); render(); toast('Workout deleted', () => S.undel(id)) },
  fresh: k => { const f = E.freshLift(ctx()); if (k === 'try') setSpot(f.slot, f.lift); if (k === 'back') setSpot(f.slot, f.was); S.put('fresh', 'fresh-' + f.week, { ...f, state: k }); render(); toast({ try: 'Added to your plan', skip: 'Skipped. A new one comes Monday.', keep: 'Kept in your plan', back: 'Your old lift is back' }[k]) },
  stepsetup: () => stepSetup(), stepfresh: () => stepSetup(true), shortcuts: () => { location.href = 'shortcuts://' },
  stepsoff: () => { const was = prefs(); setPref({ stepsOff: 1 }); render(); toast('OK. It stays in Settings if you change your mind.', () => S.put('prefs', 'prefs', was)) },
  stepcheck: async () => { const m = $('#stepmsg'); m.textContent = 'Checking…'; await S.sync(); const n = S.get('steps-' + TODAY())?.n; if (m.isConnected) m.textContent = n == null ? 'Nothing yet. Press play in the Shortcuts app, then check again.' : `It works. Your iPhone sent ${n0(n)} steps today.` },
  weighskip: () => { const was = prefs(); setPref({ weighSkip: TODAY() }); render(); toast("Skipped. I'll ask next week.", () => S.put('prefs', 'prefs', was)) },
  cals: n => { const p = profile(); setProfile({ ...(p.kcalGoal ? { kcalGoal: p.kcalGoal + +n } : { kcalAdj: (p.kcalAdj || 0) + +n }), kcalAdjDay: TODAY() }); render() },
  weigh: () => open(`<h2>Weight</h2><form data-f="weigh">${field('Pounds', 'w', S.list('weight').sort((a, b) => a.d < b.d ? 1 : -1)[0]?.w ?? profile().weight, 'inputmode="decimal" required', 'Mornings, before you eat, work best.')}<button class="go wide">Save</button></form>`),
  tick: id => { const l = S.list('supplog').find(x => x.supp === id && x.d === TODAY()); l ? S.del(l.id) : S.put('supplog', `log-${id}-${TODAY()}`, { supp: id, d: TODAY() }); render() },
  idea: name => { const i = (ui.ideaList || []).find(x => x.name === name); ui.foodDay = TODAY(); if (i) amountSheet({ name: i.name, per: i.own ? 'Same as last time' : `1 serving, ${i.min} min`, how: i.own ? '' : i.how, kcal: i.kcal, p: i.p, c: i.c, f: i.f }) },
  foodday: n => { ui.foodDay = E.addDays(ui.foodDay, +n); render() }, scan: scanSheet, type: () => typeSheet(),
  photo: () => { const s = ui.snap; s?.res ? guessSheet() : snapSheet() }, nopic: i => { keepSnap(); snap().pics.splice(+i, 1); snapSheet() }, snapedit: () => snapSheet(), snapnew: () => { ui.snap = newSnap(); snapSheet() },
  answer: (i, j) => again((m, r, s) => { m.answer(r, +i, +j); s.ans[r.qs[i].q] = r.qs[i].a[j].t }), piece: (id, d) => again((m, r, s) => { const x = r.items.find(y => String(y.id) === id), n = Math.max(0, m.pieces(x) + +d); m.setPieces(r, id, n); s.ans[`How many ${x.unit || x.name}`] = String(n) }),
  reguess: () => { const s = snap(), t = $('#fixit').value.trim(); if (!t && !Object.keys(s.ans).length) return $('#snapmsg').textContent = 'Tell it what to look for first.'; if (t) s.v.note = [s.v.note, t].filter(Boolean).join('. '); guessFood(sheet.querySelector('[data-a=reguess]')) },
  noitem: i => { const s = snap(), top = sheet.scrollTop; s.meal = +picked(sheet, 'meal'); s.res.items.splice(+i, 1); if (!s.res.items.length) { s.res = null; return snapSheet() } guessSheet(); sheet.scrollTop = top },
  addguess: async () => { const meal = +picked(sheet, 'meal'), t = await gsum(), r = v => Math.round(v), n = snap().res.name; if (!(t.kcal > 0)) return $('#snapmsg').textContent = 'Nothing to add yet.'; eat({ name: n, per: `Photo guess, about ${r(t.g)} g of food`, kcal: r(t.kcal), p: r(t.p), c: r(t.c), f: r(t.f) }, 1, meal); ui.snap = null; sheet.close(); render() },
  boxsize: () => { const n = num($('#boxoz').value) || snap().res.box.oz, s = snap(); s.v.size = `${n} oz`; guessFood(sheet.querySelector('[data-a=boxsize]')) },
  keyoff: () => { S.setPhotoKey(''); localStorage.removeItem('gemini-model'); settings() }, keyset: () => { ui.keyFor = ''; keySheet() },
  byhand: () => { ui.copy = { ask: ASK }; open(`<h2>Ask Claude in a chat</h2><p>Send Claude a photo of your plate with this message:</p><code>${ASK}</code><button class="wide" data-a="copytext:ask">Copy message</button><p style="margin-top:14px">Then paste the reply into the search box here. Photo estimates often come out low, so mention oil, butter and sauces.</p>`) },
  copytext: async k => { const b = ui.btn; try { await navigator.clipboard.writeText(ui.copy[k]); if (b) { const was = b.textContent; if (was !== 'Copied') { b.textContent = 'Copied'; b.classList.add('done'); setTimeout(() => { b.textContent = was; b.classList.remove('done') }, 2500) } } } catch { sheet.querySelectorAll('details').forEach(d => { d.open = true }); toast('Press and hold the text to copy it') } },
  quick: i => { eat(quick[i]); render() }, pickfood: i => found[i].parts ? mixSheet(found[i]) : amountSheet(found[i]), part: (i, d) => { const x = ui.mix.parts[i]; x.n = Math.max(0, x.n + d * x.step); mixSum() },
  addmix: () => { const { parts, ...f } = total(ui.mix.name, ui.mix.parts); if (!f.kcal) return toast('Add at least one part.'); eat(f, 1, +picked(sheet, 'meal')); sheet.close(); render() }, editfood: id => { const f = S.get(id), x = f.x || 1; amountSheet({ name: f.name, per: f.per, kcal: f.kcal / x, p: f.p / x, c: f.c / x, f: f.f / x }, f) },
  dx: d => { ui.x = Math.max(.25, (num($('#x').value) ?? ui.x) + d * (ui.x < 1 || (ui.x === 1 && d < 0) ? .25 : .5)); $('#x').value = ui.x; xsum() },
  addfood: () => { const meal = +picked(sheet, 'meal'), f = ui.f, x = ui.x = num($('#x').value) || 1, e = ui.edit; if (e) S.put('food', e.id, { ...e, x, meal, kcal: Math.round(f.kcal * x), p: Math.round(f.p * x), c: Math.round(f.c * x), f: Math.round(f.f * x) }); else eat(f, x, meal); sheet.close(); render() },
  delfood: () => { const id = ui.edit.id; S.del(id); sheet.close(); render(); toast('Deleted', () => S.undel(id)) },
  copy: k => { const y = E.addDays(ui.foodDay, -1), ids = S.list('food').filter(f => f.d === y && f.meal === +k).map(({ id, ...f }, i) => { const n = S.uid(); S.put('food', n, { ...f, d: ui.foodDay, t: Date.now() + i }); return n }); render(); toast('Copied', () => ids.forEach(S.del)) },
  savemeal: k => open(`<h2>Save as one meal</h2><form data-f="meal"><input type="hidden" name="k" value="${k}">${field('Name', 'name', 'My ' + MEALS[k].toLowerCase(), 'required maxlength="60"')}<button class="go wide">Save</button></form>`),
  newsupp: () => suppForm(), supp: suppSheet, editsupp: id => suppForm(S.get(id)), delsupp: id => { S.del(id); sheet.close(); render(); toast('Deleted', () => S.undel(id)) }, delnote: (n, id) => { S.del(n); suppSheet(id) },
  water: () => waterSheet(), bottle: () => { waterSheet(); $('[name=size]').focus() },
  drink: n => { const id = S.uid(); S.put('water', id, { d: TODAY(), oz: +n, t: Date.now() }); localStorage.waterAsk = Date.now(); if (sheet.open) sheet.close(); render(); toast(`Added ${oz(+n)} oz. ${oz(waterSum())} of ${waterGoal()} today.`, () => S.del(id)) },
  drinkother: () => { open(`<h2>How much?</h2><form data-f="drink">${field('Ounces', 'oz', '', 'inputmode="decimal" required')}<button class="go wide">Add</button></form>`); $('[name=oz]').focus() },
  undrink: id => { S.del(id); waterSheet(); toast('Deleted', () => { S.undel(id); if (sheet.open) waterSheet() }) },
  gear: gearSheet, gym: gymSheet, shots: () => shotSheet(), newshot: () => newShot(), compare: () => compareSheet(), bigshot: id => bigShot(id),
  saveshot: async () => { const s = ui.shot, d = $('#shotday').value || TODAY(); if (!s?.src) return; try { await P.put({ id: S.uid(), d: d > TODAY() ? TODAY() : d, src: s.src, t: Date.now() }) } catch (e) { console.warn(e); return $('#shotmsg').textContent = "Your phone didn't save that. It may be out of space." } ui.shot = null; await countShots(); render(); shotSheet(); toast('Saved on this phone') },
  delshot: async id => { const p = (await P.all()).find(x => x.id === id); await P.del(id); await countShots(); render(); shotSheet(); toast('Deleted', async () => { await P.put(p); await countShots(); render(); if (sheet.open) shotSheet() }) },
  sendshot: async id => { const p = (await P.all()).find(x => x.id === id), bin = Uint8Array.from(atob(p.src.split(',')[1]), c => c.charCodeAt(0)), f = new File([bin], `progress-${p.d}.jpg`, { type: 'image/jpeg' }); if (navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).catch(() => {}); const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) },
  goals: goalSheet, autogoals: () => { setProfile({ proGoal: null, kcalGoal: null, fatGoal: null, kcalAdj: 0 }); sheet.close(); render(); toast('Back to the suggested goals') },
  autosteps: on => { setProfile(+on ? { stepsAuto: true, steps: null } : { stepsAuto: false }); if (sheet.open) sheet.close(); render(); toast(+on ? 'Your calories follow your steps now' : 'OK. Your calories stay on your own answers') },
  savegoals: () => {
    const k = Math.round(num($('#gkcal').value) || 0), g = Math.round(num($('#gpro').value) || 0), fat = Math.round(num($('#gfat').value) || 0), T = E.targets(fuel()), no = m => { $('#goalmsg').textContent = m }
    if (k < 1200 || k > 6000) return no('Calories should be between 1,200 and 6,000.'); if (g < 50 || g > 350) return no('Protein should be between 50 and 350 g.'); if (g * 4 > k * .5) return no("That's more than half your calories from protein. Raise calories or lower protein.")
    if (fat < 20 || fat > 300) return no('Fat should be between 20 and 300 g.'); if (fat !== T.f && g * 4 + fat * 9 > k) return no('Protein and fat add up to more than your calories. Lower one, or raise calories.')
    setProfile({ proGoal: g === T.sug ? null : g, ...(k !== T.kcal ? { kcalGoal: k === T.auto ? null : k, kcalAdj: 0, kcalAdjDay: TODAY() } : {}), ...(fat !== T.f ? { fatGoal: fat } : {}) }); sheet.close(); render(); toast('Goals saved')
  },
  requiz: () => { ui.draft = { ...profile() }; ui.q = 0; sheet.close(); render(false) }, qback: () => { if (ui.q) { ui.q--; render(false) } else if (profile()) { ui.draft = null; render(false) } else account() },
  account: () => account(), forgot: () => forgot(sheet.querySelector('form[data-f=account] [name=email]')?.value || localStorage.confirm || ''), tapped: () => tapped(), mailsheet: () => ui.cred ? mailSheet() : account('Tapped the link in the confirmation email? Sign in here and your backup turns on.'),
  mailagain: async () => { const m = $('#mmsg'); m.textContent = 'Sending…'; const { error } = await S.sb.auth.resend({ type: 'signup', email: localStorage.confirm, options: { emailRedirectTo: location.origin + location.pathname } }); if (m.isConnected) m.textContent = error ? 'It could not send right now. Wait an hour, then try again.' : 'Sent. Look for the newest email.' }, signout: async () => { await S.sb.auth.signOut(); sheet.close(); toast('Signed out. Your data is still on this phone.') },
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S.dump(), null, 1)], { type: 'application/json' })); a.download = `clean-plates-${TODAY()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) },
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-chips] button'); if (c) { const box = c.parentNode; if ('many' in box.dataset) c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true'); else box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === c)); return }
  const b = e.target.closest('[data-a]'); if (!b) return; const [a, ...args] = b.dataset.a.split(':'); ui.btn = b; A[a]?.(...args)
})
document.addEventListener('input', e => { if (e.target.id === 'lq') return findLift(e.target.value); if (e.target.id === 'q') { clearTimeout(ui.qt); ui.qt = setTimeout(() => { const q = $('#q'); if (q) $('#res').innerHTML = results(q.value) }, 90) } if (e.target.dataset.g) { snap().res.items[e.target.dataset.g].g = Math.min(5000, Math.max(0, num(e.target.value) || 0)); gsum() } if (e.target.id === 'x') { ui.x = num(e.target.value) || 0; xsum() } })
document.addEventListener('change', async e => {
  if ('gym' in e.target.dataset) { const on = gymGear(e.target.value); e.target.form.querySelectorAll('[data-chips=gymHas] button').forEach(b => b.setAttribute('aria-pressed', on.includes(b.dataset.v))); return }
  if (e.target.id === 'shota' || e.target.id === 'shotb') { const top = sheet.scrollTop; await compareSheet($('#shota').value, $('#shotb').value); sheet.scrollTop = top; return }
  if (e.target.dataset.shotdate) { const p = (await P.all()).find(x => x.id === e.target.dataset.shotdate), d = e.target.value; if (p && d && d <= TODAY()) { await P.put({ ...p, d }); await countShots(); render(); toast('Date changed') } return }
  if (e.target.id === 'shotin') { const f = e.target.files[0], s = ui.shot; if (!f || !s) return; try { const { shrink } = await import('./snap.js'); s.src = (await shrink(f)).src; const t = E.day(new Date(f.lastModified || Date.now())); s.d = t < TODAY() ? t : TODAY() } catch (x) { return $('#shotmsg').textContent = x.message } if (sheet.open && $('#shotin')) { newShot(); ui.shot = s } return }
  if (e.target.id === 'pics') return readPics(e.target.files); if (e.target.id === 'snapin') return e.target.files.length && addPics(e.target.files); if (e.target.id === 'boxg') { const s = snap(), top = sheet.scrollTop; s.meal = +picked(sheet, 'meal'); s.res.box.g = Math.min(1500, Math.max(0, num(e.target.value) || 0)); return import('./snap.js').then(m => { m.fit(s.res, (num(s.v.wt) || 0) * m.GRAMS[s.v.unit || 'oz'], true); guessSheet(); sheet.scrollTop = top }) } if (e.target.id === 'ate') { snap().res.ate = +e.target.value; return gsum() } if (e.target.id === 'pfile') { e.target.files[0]?.text().then(readText); return } if (e.target.dataset.day) { const w = ui.imp[e.target.dataset.day]; if (e.target.value) { w.d = e.target.value > TODAY() ? TODAY() : e.target.value; w.ask = false; reviewStay() } return } if (e.target.dataset.odd) { const n = ui.odd[e.target.dataset.odd]; ui.oddOpen = 1; for (const i of ui.imp.flatMap(w => w.items)) if (!i.lift && i.name.toLowerCase() === n) i.lift = e.target.value || null; return reviewStay() } if (e.target.id === 'liftsel') { ui.chart = e.target.value; render() } if (e.target.id === 'w') { readDials(); newReps(); setTimeout(() => { const n = $('#r'); if (n && document.activeElement === n && n.value === n.defaultValue) { n.value = n.defaultValue = ui.v.r; n.select() } else if (document.activeElement !== n && ui.lift) render() }, 0) } if (e.target.id === 'r' && ui.v) ui.v.typed = true; const k = e.target.dataset.say, v = e.target.value; if (k === 'place') { if (v === 'home') localStorage.home = TODAY(); else delete localStorage.home } else if (k) localStorage[k] = v === (k === 'time' ? String(profile().minutes || 60) : 'good') ? '' : `${TODAY()}|${v}`; if (k) { e.target.blur(); render() } })
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, v = n => f.elements[n]?.value.trim(), k = f.dataset.f
  if (k === 'quiz') { const err = readQuiz(f); if (err) return toast(err); const mine = profile()?.kcalGoal && ui.draft.goal !== profile().goal; if (mine) ui.draft.kcalGoal = null; if (++ui.q < Q.length) return render(false); const d = ui.draft, had = profile(), wt = !had || had.weight !== d.weight; ui.draft = null; ui.q = 0; ui.tab = 'today'; S.put('profile', 'profile', d); if (wt) S.put('weight', 'weight-' + TODAY(), { d: TODAY(), w: d.weight }); return render(false) }
  if (k === 'warm') { const a = num(v('w')), r = Math.round(num(v('r')) || 0), i = f.dataset.i; if (!(a > 0 && a <= 1500 && r > 0 && r <= 100)) return toast('Check those numbers.'); return setWarm(l => i === '' ? [...l, { w: a, r }] : l.map((s, j) => j === +i ? { w: a, r } : s)) }
  if (k === 'drink') { const n = num(v('oz')); if (!(n > 0 && n <= 200)) return toast('Check that number.'); return A.drink(n) }
  if (k === 'water') {
    const n = num(v('size')), size = n && v('unit') === 'ml' ? n / 29.574 : n, goal = Math.round(num(v('goal')) || 0), no = m => { $('#watermsg').textContent = m }
    if (n && !(size >= 4 && size <= 200)) return no('Check the bottle size.'); if (!(goal >= 20 && goal <= 300)) return no('The goal should be between 20 and 300 oz.')
    setPref({ bottle: n ? { name: v('name').trim() || 'My water bottle', oz: oz(size) } : null, waterGoal: goal, waterEvery: +picked(f, 'every') }); sheet.close(); render(); return toast('Saved')
  }
  if (k === 'gym') { const d = { ...profile() }, err = readGym(f, d); if (err) return $('#gymmsg').textContent = err; S.put('profile', 'profile', d); sheet.close(); render(); return toast('Saved. Gym workouts use this now.') }
  if (k === 'gear') { const d = { ...profile(), home: picked(f, 'home'), barType: picked(f, 'barType') }, err = readGear(f, d); if (err) return $('#gearmsg').textContent = err; S.put('profile', 'profile', d); sheet.close(); render(); return toast('Saved. Home workouts use these now.') }
  if (k === 'weigh') { const w = num(v('w')); if (!(w >= 70 && w <= 600)) return toast('Check that number.'); S.put('weight', 'weight-' + TODAY(), { d: TODAY(), w }); setProfile({ weight: w }) }
  if (k === 'type') { const kcal = num(v('kcal')); if (kcal == null) return toast('Enter the calories.'); eat({ name: v('name'), per: '1 serving', kcal, p: num(v('p')) || 0, c: num(v('c')) || 0, f: num(v('f')) || 0, code: v('code') || null }) }
  if (k === 'impedit') return editedImp(f)
  if (k === 'snap') return guessFood($('#snapgo'))
  if (k === 'aikey') { const key = v('key').replace(/[^\x21-\x7e]/g, ''), b = f.querySelector('button'); if (!key) return; b.disabled = true; $('#kmsg').textContent = 'Checking it…'; try { const { models } = await import('./snap.js'); await models(key); S.setPhotoKey(key); toast('Photo reading is on'); if (sheet.open) ui.keyFor === 'import' ? importSheet() : snapSheet() } catch (x) { console.warn(x.message); b.disabled = false; const m = $('#kmsg'); if (m) m.textContent = x.message } return }
  if (k === 'code') { const c = v('code').replace(/\D/g, ''); if (c.length < 8) return toast('That number is too short.'); return look(c) }
  if (k === 'meal') { const t = E.sumFood(S.list('food').filter(x => x.d === ui.foodDay && x.meal === +v('k'))); S.put('saved', slug(v('name')), { name: v('name'), per: '1 meal', kcal: t.kcal, p: t.p, c: t.c, f: t.f, n: 3, meal: +v('k'), last: ui.foodDay }); toast('Saved. It is now in your usuals.') }
  if (k === 'supp') { if (v('end') && v('end') < v('start')) return toast('The stop date is before the start date.'); S.put('supp', v('id') || S.uid(), { name: v('name'), type: picked(f, 'type'), dose: v('dose'), start: v('start'), end: v('end') || null }) }
  if (k === 'suppnote') { if (v('text')) S.put('suppnote', S.uid(), { supp: v('supp'), d: TODAY(), t: Date.now(), text: v('text') }); return suppSheet(v('supp')) }
  if (k === 'forgot') {
    const email = v('email'), b = f.querySelector('button'), m = $('#fmsg'); b.disabled = true; m.textContent = 'One moment…'
    const { error } = await S.sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }); if (!m.isConnected) return
    if (error) { b.disabled = false; return void (m.textContent = /security purposes|seconds/i.test(error.message) ? 'We just sent one. Wait a minute, then try again.' : /rate limit/i.test(error.message) ? 'Too many emails went out just now. Wait an hour, then try again.' : 'It could not send right now. Check your signal and try again.') }
    return open(`<h2>Check your email</h2><p>If <b>${esc(email)}</b> has an account, a link is on its way.</p><ol><li>Tap the link in the email.</li><li>Pick a new password on the page that opens.</li><li>Come back here and sign in with it.</li></ol><button class="go wide" data-a="account">Sign in</button><p class="mute" style="margin-top:12px">Not there? Check spam. It can take a few minutes.</p>`)
  }
  if (k === 'newpass') {
    const b = f.querySelector('button'), m = $('#nmsg'); b.disabled = true; m.textContent = 'One moment…'
    const { error } = await S.sb.auth.updateUser({ password: f.elements.pass.value }); if (!m.isConnected) return
    if (error) { b.disabled = false; return void (m.textContent = /different from the old/i.test(error.message) ? "That's already your password. You can sign in with it." : error.message) }
    return open('<h2>Your password is changed</h2><p>Go back to Clean Plates on your home screen and sign in with the new one.</p><button class="go wide" data-a="close">Done</button>')
  }
  if (k === 'account') {
    const up = e.submitter?.value === 'up', msg = $('#amsg'), cred = { email: v('email'), password: f.elements.pass.value }; msg.textContent = 'One moment…'
    // Someone who already has an account often taps Make account. No email is sent for that, so try to sign them in first.
    let { data, error } = await S.sb.auth.signInWithPassword(cred)
    if (up && error) {
      ({ data, error } = await S.sb.auth.signUp({ ...cred, options: { emailRedirectTo: location.origin + location.pathname } }))
      if (!error && !data.session && data.user?.identities?.length === 0) return void (msg.textContent = 'You already have an account with this email, but the password is different. Try the one you used before, then tap Sign in.')
    }
    if (error && /not confirmed/i.test(error.message) || up && !error && !data.session) { ui.cred = cred; localStorage.confirm = cred.email; return mailSheet() }
    if (error) return void (msg.textContent = /invalid login/i.test(error.message) ? 'That email and password do not match.' : /rate limit/i.test(error.message) ? 'Too many emails went out just now. Wait an hour, then try again.' : error.message)
    return signedIn()
  }
  sheet.close(); render()
})
let day0 = TODAY(); document.addEventListener('visibilitychange', () => { if (!document.hidden && TODAY() !== day0) { day0 = ui.foodDay = TODAY(); render() } })
const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)
const counted = countShots()
await S.open(() => { if (!typing() && !(ui.draft && Object.keys(ui.draft).length)) { if (profile() && ui.draft) ui.draft = null; render() } if (sheet.open && $('#recap')) { const y = sheet.scrollTop; recapSheet(); sheet.scrollTop = y } })
await counted; render(); fromEmail(); if ('serviceWorker' in navigator) { const had = navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js'); navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !typing() && !sheet.open && !ui.lift && !ui.draft) location.reload() }) }
setInterval(maybeWater, 30000); setTimeout(() => { maybeRecap(); maybeWater() }, 1500); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { maybeRecap(); maybeWater() }, 800) })
document.addEventListener('touchstart', () => {}, { passive: true }) // iPhones only show a pressed button when something listens for touches

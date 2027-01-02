// Searches the food list that ships with the app, so it works with no signal.
const plain = s => ' ' + s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9%&]+/g, ' ').trim() + ' '
const stem = w => w.length < 4 ? w : w.replace(/ies$/, '').replace(/(sh|ch|x|o)es$/, '$1').replace(/([^s])s$/, '$1')
const row = l => { const [name, per, kcal, p, c, f, pop] = l.split('\t'); return { name, per, kcal: +kcal, p: +p, c: +c, f: +f, pop, ...(pop.endsWith('c') ? { costco: true } : {}) } }
export function index(text) { const rows = text.split('\n').filter(Boolean), keys = rows.map(l => plain(l.slice(0, l.indexOf('\t'))) + (l.endsWith('c') ? 'costco ' : '')); return { rows, keys, words: null } }
const near = (a, b) => { // one letter wrong, missing, extra, or two swapped
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; let x = a.length - 1, y = b.length - 1; while (x >= i && y >= i && a[x] === b[y]) { x--; y-- }
  return Math.max(x, y) - i <= 0 || (x - i === 1 && y - i === 1 && a[i] === b[y] && a[x] === b[i])
}
const vocab = ix => { const m = new Map(); for (const k of ix.keys) for (const w of k.trim().split(' ')) if (w.length > 3) m.set(w, (m.get(w) || 0) + 1); return [...m] }
const END = /^(s|es|y|ies)?\s/
/** `first` is what this person already eats and the basics, which win a tie. Returns {list, close}: close means nothing had every word. */
export function search(q, ix, first = [], max = 30, costco = false) {
  let ws = [...new Set(plain(q).trim().split(' ').filter(w => w && !/^(a|an|the|of|and|with|&)$/.test(w)))]; if (!ws.length) return { list: [], close: false }
  const own = first.map(f => plain(f.name)), keys = ix ? ix.keys : [], N = own.length + keys.length, key = i => i < own.length ? own[i] : keys[i - own.length]
  let st = ws.map(w => ' ' + stem(w)); const count = s => { let n = 0; for (let i = 0; i < N; i++) if (key(i).includes(s)) n++; return n }
  let df = st.map(count)
  if (df.includes(0) && ix) { // a word nobody has is probably a typo
    ix.words ||= vocab(ix)
    st = st.map((s, i) => { if (df[i] || ws[i].length < 4) return s; const fix = ix.words.filter(([w]) => near(ws[i], w) || near(stem(ws[i]), stem(w))).sort((a, b) => b[1] - a[1])[0]; return fix ? ' ' + stem(fix[0]) : s }); df = st.map(count); ws = st.map(s => s.trim())
  }
  const alt = st.map((s, i) => { // a rare word one letter off a common one: look for both
    if (!df[i] || df[i] > 8 || s.length < 6 || !ix) return null; ix.words ||= vocab(ix); const w = s.trim(), fix = ix.words.filter(([x, n]) => n >= 60 && near(w, stem(x))).sort((a, b) => b[1] - a[1])[0]; return fix && !(' ' + fix[0]).startsWith(s) ? ' ' + stem(fix[0]) : null
  })
  const idf = df.map(d => d ? Math.log(1 + N / d) : 0), full = (1 << st.length) - 1, whole = st.map(s => s.trim()).join(' '), hits = []
  for (let i = 0; i < N; i++) {
    const k = key(i); let set = 0, sc = 0; for (let j = 0; j < st.length; j++) { let s = st[j], at = k.indexOf(s); if (alt[j]) { const b = k.indexOf(alt[j]); if (b >= 0) { at = b; s = alt[j]; sc += 4 } } if (at < 0) continue; set |= 1 << j; sc += idf[j] * 3; let a = at, end = false; while (a >= 0 && !end) { end = END.test(k.slice(a + s.length)); if (!end) a = k.indexOf(s, a + 1) } if (end) sc += 6; if (at === 0) sc += 3 }
    if (!set) continue
    const pop = i < own.length ? null : ix.rows[i - own.length].slice(ix.rows[i - own.length].lastIndexOf('\t') + 1), n = k.length - 2
    sc += i < own.length ? 17 : pop === '' ? (st.length < 3 && k.indexOf(st[0]) === 0 ? 7 : 1) + (/ raw /.test(k) ? 3 : 0) - (/ (canned|powder|dehydrated|infant|frozen) /.test(k) && !/canned|powder|frozen|dehydrated/.test(q) ? 4 : 0) : parseInt(pop) / 12 + (pop.endsWith('c') && costco ? 16 : 0) - (/\t100 g\t/.test(ix.rows[i - own.length]) ? 2 : 0)
    if (k.startsWith(' ' + whole)) sc += 3; hits.push([i, sc - Math.max(0, n - whole.length) * .09, set])
  }
  const get = ([i]) => i < own.length ? first[i] : row(ix.rows[i - own.length]), sort = a => a.sort((x, y) => y[1] - x[1])
  const all = hits.filter(h => h[2] === full); if (all.length || !hits.length) return { list: sort(all).slice(0, max).map(get), close: false }
  // Nothing has every word, so show the best of each near miss: the right brand, and the right kind.
  const weak = ws.map(w => ws.length > 2 && /^(everything|plain|original|classic|homemade|fresh|regular|style|large|small|on|in|from)$/.test(w) ? .2 : 1), worth = s => idf.reduce((t, x, j) => t + (s >> j & 1 ? x * weak[j] : 0), 0), sets = [...new Set(hits.map(h => h[2]))].sort((a, b) => worth(b) - worth(a)), keep = []; for (const s of sets) if (worth(s) >= worth(full) * .4 && keep.length < 3 && !keep.some(k => (k & s) === s)) keep.push(s)
  const groups = keep.map(s => sort(hits.filter(h => h[2] === s))), list = []; for (let i = 0; i < 10; i++) for (const g of groups) if (g[i]) list.push(get(g[i])); return { list: list.slice(0, max), close: true }
}

// Shortcuts writes numbers the way the phone's region does, one line per day: "6,543", "6543 count", "6.543,2".
export function readSteps(text) {
  const all = String(text || '').split(/\n|;/).map(l => l.match(/\d[\d.,'\u00a0\u202f ]*/)?.[0].trim().replace(/[\s.,']+$/, '')).filter(Boolean).map(s => {
    const m = s.match(/^(\d{1,3}(?:[.,'\s]\d{3})+)([.,]\d+)?$/); return Math.round(m ? +m[1].replace(/\D/g, '') : +s.replace(',', '.').replace(/[^\d.]/g, ''))
  }).filter(Number.isFinite)
  if (!all.length) return { say: 'Almost there. Tap the very end of the address in your shortcut and add Health Samples.' }
  if (all.length > 3) return { say: 'Almost there. In Find Health Samples, set Group by to Day.' }
  return { n: Math.max(...all) }
}

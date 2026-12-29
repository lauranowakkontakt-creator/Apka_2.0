// Data wpisywana z klawiatury: „15.03.2027” ⇄ 'yyyy-MM-dd'.

/**
 * Dawne pole daty zapisywało niedopisany rok: 0027 zamiast 2027. Taki rok
 * poprawiamy, a inne sprzed 1900 (np. 0202) traktujemy jak brak daty.
 */
export function naprawRok(iso) {
  const d = String(iso || '')
  if (/^00\d\d-/.test(d)) return `20${d.slice(2)}`
  return /^\d{4}-/.test(d) && d < '1900' ? '' : d
}

/** 'yyyy-MM-dd' → „dd.mm.rrrr” (pusty tekst, gdy to nie data). */
export function naTekst(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(naprawRok(iso))
  return m ? `${m[3]}.${m[2]}.${m[1]}` : ''
}

/**
 * Tekst → 'yyyy-MM-dd' albo null, gdy to jeszcze nie jest cała, istniejąca data.
 * `krotkiRok`: przyjmij też „27” jako 2027 (dopiero po wyjściu z pola — wcześniej
 * „20” to początek roku, a nie rok 2020).
 */
export function zTekstu(tekst, { krotkiRok = false } = {}) {
  const t = String(tekst || '').trim()
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t)
  const pl = /^(\d{1,2})[.,/\- ]+(\d{1,2})[.,/\- ]+(\d{4}|\d{2})$/.exec(t) || /^(\d{2})(\d{2})(\d{4})$/.exec(t)
  if (!iso && !pl) return null
  let [d, m, r] = iso ? [iso[3], iso[2], iso[1]] : pl.slice(1)
  if (r.length === 2) { if (!krotkiRok) return null; r = `20${r}` }
  const [dn, mn, rn] = [Number(d), Number(m), Number(r)]
  if (rn < 1900 || mn < 1 || mn > 12 || dn < 1 || dn > new Date(rn, mn, 0).getDate()) return null
  return `${r}-${String(mn).padStart(2, '0')}-${String(dn).padStart(2, '0')}`
}

/** Kropki wstawiane same przy pisaniu na końcu; poprawek w środku nie rusza. */
export function zKropkami(tekst) {
  return String(tekst)
    .replace(/^(\d{2})(\d{2})(\d{1,4})$/, '$1.$2.$3')
    .replace(/^(\d{2})(\d{1,2})$/, '$1.$2')
    .replace(/^(\d{1,2}\.\d{2})(\d{1,4})$/, '$1.$2')
}

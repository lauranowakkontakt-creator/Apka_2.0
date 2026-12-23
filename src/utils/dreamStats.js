// Co najczęściej wraca w snach danego roku: symbole, osoby, emocje.

/**
 * @param {(sen) => string[]} idsZeSnu  które id bierzemy ze snu (sen liczy się raz na id)
 * @param {(id) => object}    opis      dane pozycji; skasowane (brak opisu) pomijamy
 * @returns ranking malejąco: [{ nazwa, kolor, wartosc }]
 */
export function zliczWSnach(sny, rok, idsZeSnu, opis) {
  const ile = new Map()
  for (const sen of sny) {
    if (!sen.date?.startsWith(String(rok))) continue
    for (const id of new Set(idsZeSnu(sen) || [])) ile.set(id, (ile.get(id) || 0) + 1)
  }
  return [...ile]
    .map(([id, wartosc]) => ({ wartosc, dane: opis(id) }))
    .filter(p => p.dane)
    .map(({ wartosc, dane }) => ({ nazwa: dane.label || dane.name || 'Bez nazwy', kolor: dane.color, wartosc }))
    .sort((a, b) => b.wartosc - a.wartosc || a.nazwa.localeCompare(b.nazwa, 'pl'))
}

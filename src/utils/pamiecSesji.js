// Kto był ostatnio zalogowany na tym urządzeniu.
//
// Firebase przy każdym starcie pyta serwer, czy konto nadal istnieje, i dopiero
// potem mówi, kto jest zalogowany. Na słabej sieci to długie sekundy kręciołka.
// Znając ostatnią osobę, apka rysuje się od razu, a odpowiedź serwera tylko to
// potwierdza. Dostępu to nie daje: dane i tak pilnują sesja Firebase i reguły bazy.

const KLUCZ = 'apka_osoba'
const POLA = ['uid', 'displayName', 'photoURL', 'email']

const pamiecPrzegladarki = () => {
  try { return globalThis.localStorage } catch { return null }
}

/** Same dane do wyświetlenia — bez obiektu SDK i jego tokenów. */
export const daneOsoby = (u) => (u?.uid ? Object.fromEntries(POLA.map(k => [k, u[k] ?? null])) : null)

export const taSamaOsoba = (a, b) => POLA.every(k => (a?.[k] ?? null) === (b?.[k] ?? null))

export function odczytajOsobe(pamiec = pamiecPrzegladarki()) {
  try { return daneOsoby(JSON.parse(pamiec?.getItem(KLUCZ) ?? 'null')) } catch { return null }
}

export function zapamietajOsobe(osoba, pamiec = pamiecPrzegladarki()) {
  try {
    if (osoba) pamiec.setItem(KLUCZ, JSON.stringify(daneOsoby(osoba)))
    else pamiec.removeItem(KLUCZ)
  } catch { /* bez pamięci start jest po prostu wolniejszy */ }
}

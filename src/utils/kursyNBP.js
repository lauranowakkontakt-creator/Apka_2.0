import { DEFAULT_RATES, getOwnRates, zastosujUstawieniaWaluty, getCurrencyCode } from './currency.js'

// Kursy średnie NBP (tabela A) — publiczne API bez klucza. Zapytanie nie niesie
// żadnych danych użytkownika.
export const ADRES_NBP = 'https://api.nbp.pl/api/exchangerates/tables/A?format=json'

const KLUCZ_AUTO = 'app_fx_auto'
const KLUCZ_DZIEN = 'app_fx_dzien'

/** Kursy walut znanych apce z odpowiedzi NBP; rzuca, gdy to nie jest tabela kursów. */
export function kursyZTabeli(odpowiedz) {
  const wiersze = odpowiedz?.[0]?.rates
  if (!Array.isArray(wiersze)) throw new Error('Nieznany format tabeli NBP')
  const kursy = {}
  for (const { code, mid } of wiersze) {
    if (code in DEFAULT_RATES && code !== 'PLN' && Number(mid) > 0) kursy[code] = Number(mid)
  }
  if (!Object.keys(kursy).length) throw new Error('Tabela NBP bez znanych walut')
  return { kursy, dzien: odpowiedz[0].effectiveDate || null }
}

export async function pobierzKursyNBP(pobierz = fetch) {
  const odp = await pobierz(ADRES_NBP, { signal: AbortSignal.timeout(10_000) })
  if (!odp.ok) throw new Error(`NBP odpowiedział ${odp.status}`)
  return kursyZTabeli(await odp.json())
}

/** Wpisuje kursy z NBP do ustawień. Zwraca true, gdy coś się zmieniło. */
export const zastosujKursyNBP = (kursy) =>
  zastosujUstawieniaWaluty({ code: getCurrencyCode(), rates: { ...getOwnRates(), ...kursy } })

// Bez decyzji użytkownika automat działa tylko tam, gdzie nikt nie wpisał
// własnych kursów — ręcznie ustawionych nie nadpisujemy.
export function czyKursyAuto() {
  try {
    const wybor = localStorage.getItem(KLUCZ_AUTO)
    if (wybor) return wybor === '1'
  } catch { return false }
  return Object.keys(getOwnRates()).length === 0
}

export function ustawKursyAuto(wlaczone) {
  try { localStorage.setItem(KLUCZ_AUTO, wlaczone ? '1' : '0') } catch { /* tryb prywatny */ }
}

export const dzienKursow = () => {
  try { return localStorage.getItem(KLUCZ_DZIEN) } catch { return null }
}

export function zapamietajDzienKursow(dzien) {
  try { localStorage.setItem(KLUCZ_DZIEN, dzien) } catch { /* tryb prywatny */ }
}

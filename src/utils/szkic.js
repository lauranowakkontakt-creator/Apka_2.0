// Szkice formularzy w pamięci przeglądarki.
//
// Długi wpis (sen, modlitwa) potrafił przepaść przez jeden zły ruch: dotknięcie
// tła okna, „wstecz" w telefonie albo odświeżenie karty. Formularz odkłada więc
// to, co wpisane, a po ponownym otwarciu zaczyna od tego miejsca.
//
// Szkic zostaje na tym urządzeniu i znika po udanym zapisie. Pełna albo
// zablokowana pamięć nie może wywrócić formularza — wtedy po prostu nie ma szkicu.

const PRZEDROSTEK = 'apka_szkic_'

const pamiecPrzegladarki = () => {
  try { return globalThis.localStorage } catch { return null }
}

export const kluczSzkicu = (uid, modul, id = 'nowy') => `${PRZEDROSTEK}${uid}_${modul}_${id}`

export function czytajSzkic(klucz, pamiec = pamiecPrzegladarki()) {
  try {
    const dane = JSON.parse(pamiec?.getItem(klucz) ?? 'null')
    return dane && typeof dane === 'object' && !Array.isArray(dane) ? dane : null
  } catch { return null }
}

export function zapiszSzkic(klucz, dane, pamiec = pamiecPrzegladarki()) {
  try { pamiec.setItem(klucz, JSON.stringify(dane)); return true } catch { return false }
}

export function usunSzkic(klucz, pamiec = pamiecPrzegladarki()) {
  try { pamiec.removeItem(klucz) } catch { /* brak pamięci = brak szkicu */ }
}

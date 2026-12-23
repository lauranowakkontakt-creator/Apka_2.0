// Czy wolno teraz przeskoczyć na nowy dzień (moduł montuje się od nowa).
// Nie wolno, gdy mogłoby to skasować coś niezapisanego: otwarte okno albo
// tekst w polu na ekranie. Nie wolno też w środku klikania — czekamy minutę
// bez ruchu; powrót do apki z tła liczy się jak bezczynność (Infinity).
export const MIN_BEZCZYNNOSC = 60_000

const POLA = '.content textarea, .content input[type=text], .content input:not([type]), .content input[type=number]'

export function moznaZmienicDzien(dokument, bezczynnosc) {
  if (bezczynnosc < MIN_BEZCZYNNOSC) return false
  if (dokument.querySelector('.modal-overlay')) return false
  return ![...dokument.querySelectorAll(POLA)].some(p => String(p.value ?? '').trim() !== '')
}

const POLA_TEKSTOWE = 'textarea, input:not([type]), input[type="text"], input[type="search"], input[type="number"]'

/** Czy przeładowanie strony niczego nie przerwie: żadnego okna ani wpisanego tekstu. */
export function moznaPrzeladowac(dokument) {
  if (dokument.querySelector('.modal-overlay, .drawer.open')) return false
  return ![...dokument.querySelectorAll(POLA_TEKSTOWE)].some(p => p.value)
}

// Błąd wczytania kodu modułu (leniwy import), a nie błąd w samym module.
//
// Po wydaniu nowej wersji stare pliki znikają z serwera, a otwarta karta dalej
// o nie prosi. „Spróbuj ponownie" nic nie da (React.lazy pamięta porażkę);
// pomaga tylko przeładowanie strony, które bierze nową wersję.
const WZOR = /dynamically imported module|importing a module script failed|unable to preload css|failed to load module script/i

export const bladWczytaniaModulu = (blad) => WZOR.test(String(blad?.message || blad || ''))

const KLUCZ = 'mw_przeladowanieModulu'
const ODSTEP = 5 * 60_000

// Samo przeładowanie najwyżej raz na 5 minut — żeby przy trwałym błędzie
// nie wpaść w pętlę. Bez sieci nie przeładowujemy: i tak by nie pomogło.
export function wolnoPrzeladowac(pamiec, teraz = Date.now(), online = true) {
  if (!online) return false
  try {
    const ostatnio = Number(pamiec.getItem(KLUCZ)) || 0
    if (teraz - ostatnio < ODSTEP) return false
    pamiec.setItem(KLUCZ, String(teraz))
    return true
  } catch { return false }
}

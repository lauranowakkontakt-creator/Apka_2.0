// Liczba na ikonie apki na ekranie głównym. Nie każda przeglądarka to umie
// (iPhone wymaga zgody na powiadomienia) — wtedy po prostu nic się nie dzieje.
export function ustawOdznake(ile, nav = navigator) {
  const wynik = ile > 0 ? nav.setAppBadge?.(ile) : nav.clearAppBadge?.()
  wynik?.catch(() => {})
}

// Data z pola <input type="date"> („rrrr-mm-dd") jako południe czasu lokalnego.
//
// `new Date('2026-07-01')` to północ UTC, czyli na zachód od Greenwich jeszcze
// poprzedni dzień. Południe lokalne zostaje tym samym dniem w każdej strefie
// (tak samo zapisują import z banku i płatności regularne).
// Puste pole albo data, której nie ma w kalendarzu → null; formularz ma wtedy
// poprosić o datę. Timestamp.fromDate(Invalid Date) nie zgłasza błędu, tylko
// zapisuje NaN — taka transakcja nie należała do żadnego miesiąca, a saldo
// konta i tak się zmieniało.
export function dataLokalna(tekst) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(tekst ?? ''))
  if (!m) return null
  const [r, mies, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (r < 1900) return null
  const data = new Date(r, mies - 1, d, 12)
  return data.getMonth() === mies - 1 && data.getDate() === d ? data : null
}

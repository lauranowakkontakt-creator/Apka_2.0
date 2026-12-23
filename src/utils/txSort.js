// Czysta logika sortowania transakcji — BEZ zależności od Firebase.
// Listy transakcji pokazują najnowszą DATĘ transakcji na górze,
// a w obrębie tego samego dnia — ostatnio dodaną najpierw.

// Obsługuje Firestore Timestamp (.toMillis), Date (.getTime) i liczby.
// (dzień, nie godzina: ręczne wpisy, import i płatności auto zapisują różne
// godziny, a liczy się tylko dzień).
const millis = (v) => v?.toMillis?.() ?? v?.getTime?.() ?? (typeof v === 'number' ? v : 0)

const dzien = (v) => {
  const ms = millis(v)
  return ms ? new Date(ms).setHours(0, 0, 0, 0) : 0
}

export function sortTransactionsByDate(txs) {
  return [...txs].sort((a, b) =>
    dzien(b.date) - dzien(a.date) || millis(b.createdAt) - millis(a.createdAt)
  )
}

import { format, addMonths, startOfMonth, endOfMonth, differenceInCalendarDays, parseISO } from 'date-fns'
import { pl } from 'date-fns/locale'
import { amountStats, habitCompletionSummary, habitDoneDates, habitLifecycle, isRequiredHabit, lastTrace, rangeStats } from './habitLogic.js'
import { wgDniaTygodnia } from './analityka.js'

// Statystyki nawyków, które już się skończyły (ukończone i z archiwum).
//
// Liczymy je w ich własnych granicach — od startu do końca nawyku. Wliczone do
// bieżącego miesiąca wyglądałyby na pomijane dzień w dzień i psuły procenty.

const NAJWYZEJ_MIESIECY = 24
const dzien = (d) => format(d, 'yyyy-MM-dd')

export const czyZamkniety = (habit, dzis) => ['ended', 'archived'].includes(habitLifecycle(habit, dzis))

/** Granice nawyku: od startu (albo pierwszego odhaczenia) do ostatniego śladu. */
export function graniceNawyku(habit) {
  const pierwsze = habitDoneDates(habit)[0]
  const od = [habit?.startDate, pierwsze].filter(Boolean).sort()[0]
  const koniec = lastTrace(habit)
  return od && koniec && koniec >= od ? { od, do: koniec } : null
}

// Miesiąc po miesiącu: procent dla zwykłych nawyków, a dla wyzwań (bez planu
// nie ma procentu) — liczba zaliczeń względem najlepszego miesiąca.
function miesiaceNawyku(habit, granice, pauzy) {
  const daty = habitDoneDates(habit)
  const wynik = []
  for (let m = startOfMonth(parseISO(granice.od)); dzien(m) <= granice.do; m = addMonths(m, 1)) {
    const od = dzien(m) < granice.od ? granice.od : dzien(m)
    const ostatni = dzien(endOfMonth(m))
    const doKiedy = ostatni > granice.do ? granice.do : ostatni
    const zrobione = daty.filter(d => d >= od && d <= doKiedy).length
    const pct = isRequiredHabit(habit) ? rangeStats([habit], pauzy, od, doKiedy).pct : null
    wynik.push({ klucz: format(m, 'yyyy-MM'), etykieta: format(m, 'LLL yy', { locale: pl }), zrobione, pct })
  }
  const max = Math.max(1, ...wynik.map(m => m.zrobione))
  return wynik.slice(-NAJWYZEJ_MIESIECY).map(m => ({ ...m, poziom: m.pct ?? Math.round((m.zrobione / max) * 100) }))
}

/** Pełny obraz jednego zamkniętego nawyku; null, gdy nie zostawił śladu. */
export function statystykiZamknietego(habit, pauzy = []) {
  const granice = graniceNawyku(habit)
  if (!granice) return null
  const { total, best } = habitCompletionSummary(habit, pauzy)
  return {
    habit,
    ...granice,
    dni: differenceInCalendarDays(parseISO(granice.do), parseISO(granice.od)) + 1,
    zrobione: total,
    rekord: best,
    skutecznosc: isRequiredHabit(habit) ? rangeStats([habit], pauzy, granice.od, granice.do).pct : null,
    miesiace: miesiaceNawyku(habit, granice, pauzy),
    dniTygodnia: wgDniaTygodnia(habitDoneDates(habit).map(klucz => ({ klucz }))),
    miary: amountStats(habit),
  }
}

/** Dorobek wszystkich zamkniętych razem. */
export function podsumowanieZamknietych(lista) {
  if (!lista.length) return null
  const najwiekszy = (pole) => lista.reduce((n, s) => (s[pole] != null && (!n || s[pole] > n[pole]) ? s : n), null)
  const zProcentem = lista.filter(s => s.skutecznosc != null)
  const dniRazem = zProcentem.reduce((s, x) => s + x.dni, 0)
  return {
    ile: lista.length,
    zrobione: lista.reduce((s, x) => s + x.zrobione, 0),
    // Średnia ważona długością: rok nawyku znaczy więcej niż tydzień próby.
    skutecznosc: dniRazem ? Math.round(zProcentem.reduce((s, x) => s + x.skutecznosc * x.dni, 0) / dniRazem) : null,
    najskuteczniejszy: najwiekszy('skutecznosc'),
    najdluzszy: najwiekszy('dni'),
    rekord: najwiekszy('rekord'),
  }
}

export const SORTOWANIA = {
  nowe: { label: 'Ostatnio zakończone', wg: (a, b) => b.do.localeCompare(a.do) },
  skuteczne: { label: 'Najskuteczniejsze', wg: (a, b) => (b.skutecznosc ?? -1) - (a.skutecznosc ?? -1) },
  dlugie: { label: 'Najdłuższe', wg: (a, b) => b.dni - a.dni },
}

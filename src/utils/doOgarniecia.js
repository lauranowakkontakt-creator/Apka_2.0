import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import { terminyAuta } from './carLogic.js'
import { stanKopii } from './kopiaZapasowa.js'
import { dni } from './odmiana.js'
import { naleznePeriods } from './paymentLogic.js'

// „Do ogarnięcia” na Pulpicie: rzeczy, którym minął termin albo zaraz minie.
// To, co wypada dokładnie dziś, jest w agendzie — tu go nie powtarzamy.

const ileTemu = (data, dzis) => {
  const ile = differenceInCalendarDays(parseISO(dzis), parseISO(data))
  return ile === 1 ? 'wczoraj' : `${ile} ${dni(ile)} temu`
}

/**
 * @param dane { todos, payments, auto, ostatniaKopia } — ostatniaKopia:
 *   dzień 'yyyy-MM-dd', null = nigdy, undefined = jeszcze nie wiadomo
 * @returns {{ id, modul, etykieta, opis, pilne: boolean }[]} pilne najpierw
 */
export function doOgarniecia({ todos = [], payments = [], auto = {}, ostatniaKopia }, dzis) {
  const zadania = todos
    .filter(t => !t.done && t.dueDate && t.dueDate < dzis)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map(t => ({ id: `zadanie-${t.id}`, modul: 'todo', etykieta: t.title, opis: `termin ${ileTemu(t.dueDate, dzis)}`, pilne: true }))

  const platnosci = payments
    // Roczna bez daty startu nie ma terminu, więc nie może być po terminie.
    .filter(p => p.type === 'expense' && !p.autoAdd && (p.frequency !== 'yearly' || p.dateFrom))
    .flatMap(p => naleznePeriods(p, parseISO(dzis))
      .filter(n => n.biezacy && format(n.date, 'yyyy-MM-dd') < dzis)
      .map(n => ({
        id: `platnosc-${p.id}`, modul: 'budget', etykieta: p.name, pilne: true,
        opis: `nieodhaczona płatność, termin ${ileTemu(format(n.date, 'yyyy-MM-dd'), dzis)}`,
      })))

  const auta = terminyAuta(auto, dzis)
    .filter(t => t.stan === 'po' || t.stan === 'blisko')
    .map(t => ({ id: `auto-${t.pole}`, modul: 'auto', etykieta: t.label, opis: t.opis, pilne: t.stan === 'po' }))

  const kopia = ostatniaKopia === undefined ? null : stanKopii(ostatniaKopia, dzis)
  const kopie = kopia?.potrzebna
    ? [{ id: 'kopia', modul: null, etykieta: 'Zrób kopię danych', opis: `ostatnia: ${kopia.opis}`, pilne: false }]
    : []

  return [...zadania, ...platnosci, ...auta, ...kopie].sort((a, b) => Number(b.pilne) - Number(a.pilne))
}

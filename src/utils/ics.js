import { addDays, format, parseISO, startOfDay } from 'date-fns'
import { terminyWszystkich } from './carLogic.js'
import { dueDayInMonth, isPaymentOn } from './paymentLogic.js'

// Plik .ics: terminy z apki z alarmami, do wgrania w kalendarz telefonu.
// Telefon przypomina wtedy sam, także gdy apka jest zamknięta.
//
// Każdy wpis ma stały UID, więc ponowne wgranie aktualizuje, a nie dubluje
// (o ile kalendarz tego pilnuje — Apple i Google tak robią).

const data = (d) => format(d, 'yyyyMMdd')
const tekst = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')

// Linie dłuższe niż 75 bajtów trzeba łamać; liczymy bajty, bo „ą” ma dwa.
export function zlam(linia) {
  const koder = new TextEncoder()
  const czesci = []
  let biezaca = '', bajty = 0
  for (const znak of linia) {
    const n = koder.encode(znak).length
    if (bajty + n > 74) { czesci.push(biezaca); biezaca = ''; bajty = 0 }
    biezaca += znak; bajty += n
  }
  return [...czesci, biezaca].join('\r\n ')
}

// „Co miesiąc 31.” w krótszym miesiącu = jego ostatni dzień, tak jak w apce.
const dniMiesiaca = (dzien) => dzien <= 28
  ? `BYMONTHDAY=${dzien}`
  : `BYMONTHDAY=${Array.from({ length: dzien - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1`

export function regula(powtarzanie, start, doKiedy) {
  const wzor = {
    daily: 'FREQ=DAILY',
    weekly: 'FREQ=WEEKLY',
    monthly: `FREQ=MONTHLY;${dniMiesiaca(start.getDate())}`,
    yearly: start.getMonth() === 1 && start.getDate() === 29 ? `FREQ=YEARLY;BYMONTH=2;${dniMiesiaca(29)}` : 'FREQ=YEARLY',
  }[powtarzanie]
  return wzor ? `RRULE:${wzor}${doKiedy ? `;UNTIL=${doKiedy.replaceAll('-', '')}T235959` : ''}` : null
}

function wpis({ uid, tytul, dzien, dzienDo, od, doGodziny, rrule, alarm, stempel }) {
  const start = parseISO(dzien)
  const godzina = (g) => `T${g.replace(':', '')}00`
  return [
    'BEGIN:VEVENT', `UID:${uid}@apka-2-0`, `DTSTAMP:${stempel}`,
    od ? `DTSTART:${data(start)}${godzina(od)}` : `DTSTART;VALUE=DATE:${data(start)}`,
    od
      ? (doGodziny && (doGodziny > od || dzienDo) ? `DTEND:${data(parseISO(dzienDo || dzien))}${godzina(doGodziny)}` : null)
      : `DTEND;VALUE=DATE:${data(addDays(parseISO(dzienDo || dzien), 1))}`,
    `SUMMARY:${tekst(tytul)}`, rrule,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${tekst(tytul)}`, `TRIGGER:${alarm}`, 'END:VALARM',
    'END:VEVENT',
  ].filter(Boolean)
}

const STYCZEN = new Date(2024, 0, 1) // miesiąc z 31 dniami
const ALARM = { godzinaPrzed: '-PT1H', rano: 'PT9H', tydzienPrzed: '-P7D' }

// Pierwszy dzień płatności od dziś (null, gdy w ciągu roku nie wypada).
function najblizszaPlatnosc(p, dzis) {
  for (let i = 0; i <= 366; i++) {
    const d = addDays(dzis, i)
    if (isPaymentOn(p, d)) return d
  }
  return null
}

/** @param dane { events, todos, payments, auto } @returns {{ tresc: string, ile: number }} */
export function zbudujIcs({ events = [], todos = [], payments = [], auto = {} }, teraz = new Date()) {
  const dzis = startOfDay(teraz)
  const dzisTekst = format(dzis, 'yyyy-MM-dd')
  const stempel = teraz.toISOString().replace(/[-:]|\.\d+/g, '')
  const trwa = (e) => (e.recurrence ? !e.recurUntil || e.recurUntil >= dzisTekst : (e.dateEnd || e.date) >= dzisTekst)

  const wydarzenia = events.filter(e => e.date && trwa(e)).map(e => ({
    uid: `wydarzenie-${e.id}`, tytul: e.personName ? `${e.title} · ${e.personName}` : e.title,
    dzien: e.date, dzienDo: e.dateEnd, od: e.startTime, doGodziny: e.endTime,
    rrule: regula(e.recurrence, parseISO(e.date), e.recurUntil), alarm: e.startTime ? ALARM.godzinaPrzed : ALARM.rano,
  }))
  const zadania = todos.filter(t => !t.done && t.dueDate >= dzisTekst).map(t => ({
    uid: `zadanie-${t.id}`, tytul: `Zadanie: ${t.title}`, dzien: t.dueDate, alarm: ALARM.rano,
  }))
  const platnosci = payments.flatMap(p => {
    const dzien = najblizszaPlatnosc(p, dzis)
    if (!dzien) return []
    const freq = p.frequency || 'monthly'
    // Reguła miesięczna idzie od ustawionego dnia (31.), a nie od najbliższego
    // terminu, który w krótkim miesiącu wypada wcześniej.
    const wzorzec = freq === 'monthly' ? new Date(2024, 0, dueDayInMonth(p, STYCZEN)) : dzien
    return [{
      uid: `platnosc-${p.id}`, tytul: `Płatność: ${p.name}`, dzien: format(dzien, 'yyyy-MM-dd'),
      rrule: regula(freq, wzorzec, p.dateTo), alarm: ALARM.rano,
    }]
  })
  const auta = terminyWszystkich(auto, dzisTekst).filter(t => t.data >= dzisTekst).map(t => ({
    uid: t.id, tytul: `Auto: ${t.label}`, dzien: t.data, alarm: ALARM.tydzienPrzed,
  }))

  const wpisy = [...wydarzenia, ...zadania, ...platnosci, ...auta]
  const linie = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Apka 2.0//PL', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Apka 2.0',
    ...wpisy.flatMap(w => wpis({ ...w, stempel })), 'END:VCALENDAR']
  return { tresc: linie.map(zlam).join('\r\n') + '\r\n', ile: wpisy.length }
}

import { test } from 'node:test'
import assert from 'node:assert/strict'

const { doOgarniecia } = await import('../src/utils/doOgarniecia.js')
const { stanKopii } = await import('../src/utils/kopiaZapasowa.js')
const { zbudujIcs, regula, zlam } = await import('../src/utils/ics.js')
const { isPaymentOn } = await import('../src/utils/paymentLogic.js')

const DZIS = '2026-12-23' // środa
const czynsz = { id: 'c', type: 'expense', name: 'Czynsz', frequency: 'monthly', dayOfMonth: 5, donePeriods: [] }

test('płatność tygodniowa i roczna mają swój dzień', () => {
  const na = (p, d) => isPaymentOn(p, new Date(d + 'T12:00:00'))
  assert.ok(na({ frequency: 'weekly' }, '2026-12-21') && !na({ frequency: 'weekly' }, '2026-12-22'))
  assert.ok(na({ frequency: 'weekly', dateFrom: '2026-12-02' }, DZIS), 'dzień tygodnia z daty startu')
  const oc = { frequency: 'yearly', dateFrom: '2024-02-29' }
  assert.ok(na(oc, '2026-02-28') && na(oc, '2028-02-29') && !na(oc, '2028-02-28'))
  assert.ok(!na({ frequency: 'yearly' }, '2026-01-01'), 'bez daty startu dnia nie znamy')
  assert.ok(!na({ frequency: 'yearly', dateFrom: '2027-05-01' }, '2026-05-01'), 'jeszcze nie obowiązuje')
  assert.ok(na(czynsz, '2026-12-05'))
})

test('do ogarnięcia: zaległe rzeczy, bez dzisiejszych i odhaczonych', () => {
  const lista = doOgarniecia({
    todos: [{ id: 1, title: 'Stare', dueDate: '2026-12-20' }, { id: 2, title: 'Dziś', dueDate: DZIS }, { id: 3, title: 'Zrobione', dueDate: '2026-12-01', done: true }, { id: 4, title: 'Bez daty' }],
    payments: [czynsz, { ...czynsz, id: 'ok', donePeriods: ['2026-12'] }, { ...czynsz, id: 'auto', autoAdd: true },
      { ...czynsz, id: 'wplyw', type: 'income' }, { ...czynsz, id: 'dzis', dayOfMonth: 23 }, { ...czynsz, id: 'rok', frequency: 'yearly' }],
    auto: { ocDo: '2027-01-05', przegladDo: '2026-12-01' },
    ostatniaKopia: null,
  }, DZIS)
  assert.deepEqual(lista.map(x => x.id), ['zadanie-1', 'platnosc-c', 'auto-przegladDo', 'auto-ocDo', 'kopia'])
  assert.deepEqual(lista.map(x => x.pilne), [true, true, true, false, false])
  assert.match(lista[0].opis, /3 dni temu/)
})

test('kopia: przypomina po 30 dniach, a przed wczytaniem milczy', () => {
  assert.equal(stanKopii('2026-11-24', DZIS).potrzebna, false)
  assert.equal(stanKopii('2026-11-23', DZIS).potrzebna, true)
  assert.equal(stanKopii(DZIS, DZIS).opis, 'dzisiaj')
  assert.deepEqual(doOgarniecia({}, DZIS), [])
})

test('ics: alarm, stały identyfikator, znaki specjalne i polskie litery', () => {
  const { tresc, ile } = zbudujIcs({
    events: [{ id: 'e1', title: 'Kino, lody; „Żółć”\nsala 2', date: DZIS, startTime: '18:00', endTime: '20:00' },
      { id: 'e2', title: 'Minione', date: '2026-01-01' }, { id: 'e3', title: 'Wyjazd', date: '2026-12-20', dateEnd: '2026-12-24' }],
    todos: [{ id: 't', title: 'Paczka', dueDate: '2026-12-24' }, { id: 'z', title: 'Bez terminu' }],
    auto: { ocDo: '2027-01-10' },
  }, new Date('2026-12-23T10:00:00'))
  assert.equal(ile, 4)
  assert.match(tresc, /UID:wydarzenie-e1@apka-2-0\r\n/)
  assert.match(tresc, /DTSTART:20261223T180000\r\nDTEND:20261223T200000/)
  assert.match(tresc, /SUMMARY:Kino\\, lody\\; „Żółć”\\nsala 2/)
  assert.match(tresc, /DTSTART;VALUE=DATE:20261220\r\nDTEND;VALUE=DATE:20261225/, 'koniec całodniowego jest wyłączny')
  assert.equal(tresc.match(/BEGIN:VALARM/g).length, 4)
  assert.ok(!tresc.includes('Minione'))
  assert.ok(tresc.split('\r\n').every(l => new TextEncoder().encode(l).length <= 75))
  assert.equal(zlam('ż'.repeat(100)).replaceAll('\r\n ', ''), 'ż'.repeat(100))
})

test('ics: powtarzanie zgodne z apką — 31. w krótkim miesiącu to ostatni dzień', () => {
  assert.equal(regula('monthly', new Date(2026, 0, 31), '2027-01-31'), 'RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1;UNTIL=20270131T235959')
  assert.equal(regula('monthly', new Date(2026, 0, 5)), 'RRULE:FREQ=MONTHLY;BYMONTHDAY=5')
  assert.equal(regula('yearly', new Date(2024, 1, 29)), 'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1')
  assert.equal(regula(null, new Date()), null)
  const luty = zbudujIcs({ payments: [{ ...czynsz, dayOfMonth: 31 }] }, new Date('2026-02-10T10:00:00')).tresc
  assert.match(luty, /DTSTART;VALUE=DATE:20260228/)
  assert.match(luty, /BYMONTHDAY=28,29,30,31;BYSETPOS=-1/)
  assert.equal(zbudujIcs({ payments: [{ ...czynsz, dateTo: '2025-01-01' }] }, new Date('2026-02-10')).ile, 0)
})

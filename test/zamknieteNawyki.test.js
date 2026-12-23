import { test } from 'node:test'
import assert from 'node:assert/strict'

const { czyZamkniety, graniceNawyku, statystykiZamknietego, podsumowanieZamknietych, SORTOWANIA } =
  await import('../src/utils/zamknieteNawyki.js')
const { poprzedniOkres } = await import('../src/utils/habitStats.js')
const { zliczWSnach } = await import('../src/utils/dreamStats.js')

const dni = (od, ile) => Array.from({ length: ile }, (_, i) => {
  const d = new Date(od + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10)
})
const CODZIENNIE = [0, 1, 2, 3, 4, 5, 6]
const nawyk = (x) => ({ id: 'a', name: 'A', frequencyDays: CODZIENNIE, completedDates: [], ...x })

test('zamknięty = po dacie końca albo w archiwum; trwający i planowany nie', () => {
  assert.ok(czyZamkniety({ endDate: '2026-01-01' }, '2026-01-02'))
  assert.ok(czyZamkniety({ archived: true }, '2026-01-02'))
  assert.ok(!czyZamkniety({ endDate: '2026-01-02' }, '2026-01-02'))
  assert.ok(!czyZamkniety({ startDate: '2026-02-01' }, '2026-01-02'))
})

test('skuteczność liczy się w granicach nawyku, a nie do dziś', () => {
  const s = statystykiZamknietego(nawyk({ startDate: '2025-01-01', endDate: '2025-01-10', completedDates: dni('2025-01-01', 8) }))
  assert.equal(s.dni, 10)
  assert.equal(s.zrobione, 8)
  assert.equal(s.rekord, 8)
  assert.equal(s.skutecznosc, 80)
})

test('przerwa nie obniża skuteczności', () => {
  const h = nawyk({ startDate: '2025-01-01', endDate: '2025-01-10', completedDates: dni('2025-01-01', 5) })
  const s = statystykiZamknietego(h, [{ from: '2025-01-06', to: '2025-01-10', reason: 'illness' }])
  assert.equal(s.skutecznosc, 100)
})

test('miesiące idą po kolei przez przełom roku i sumują się do całości', () => {
  const s = statystykiZamknietego(nawyk({ startDate: '2025-11-15', endDate: '2026-01-15', completedDates: dni('2025-11-20', 50) }))
  assert.deepEqual(s.miesiace.map(m => m.klucz), ['2025-11', '2025-12', '2026-01'])
  assert.equal(s.miesiace.reduce((n, m) => n + m.zrobione, 0), s.zrobione)
  assert.equal(s.miesiace[1].pct, 100)
})

test('wyzwanie nie ma procentu — słupki względem najlepszego miesiąca', () => {
  const s = statystykiZamknietego(nawyk({ optional: true, archived: true, completedDates: [...dni('2025-01-01', 10), ...dni('2025-02-01', 5)] }))
  assert.equal(s.skutecznosc, null)
  assert.deepEqual(s.miesiace.map(m => m.poziom), [100, 50])
})

test('nawyk bez śladu nie wchodzi do statystyk', () => {
  assert.equal(graniceNawyku(nawyk({ archived: true })), null)
  assert.equal(statystykiZamknietego(nawyk({ archived: true })), null)
  assert.equal(podsumowanieZamknietych([]), null)
})

test('podsumowanie: średnia ważona długością, rekordy wskazują właściwy nawyk', () => {
  const dlugi = statystykiZamknietego(nawyk({ name: 'Długi', startDate: '2025-01-01', endDate: '2025-03-31', completedDates: dni('2025-01-01', 45) }))
  const krotki = statystykiZamknietego(nawyk({ name: 'Krótki', startDate: '2025-05-01', endDate: '2025-05-10', completedDates: dni('2025-05-01', 10) }))
  const p = podsumowanieZamknietych([dlugi, krotki])
  assert.equal(p.ile, 2)
  assert.equal(p.skutecznosc, 55) // (50·90 + 100·10) / 100
  assert.equal(p.najskuteczniejszy.habit.name, 'Krótki')
  assert.equal(p.najdluzszy.habit.name, 'Długi')
  assert.equal(p.rekord.rekord, 45)
  assert.deepEqual([dlugi, krotki].sort(SORTOWANIA.nowe.wg).map(s => s.habit.name), ['Krótki', 'Długi'])
})

test('poprzedni okres: ten sam wycinek miesiąca, a pełny miesiąc do jego końca', () => {
  assert.deepEqual(poprzedniOkres('2026-12-01', '2026-12-12', 'month'), { start: '2026-11-01', end: '2026-11-12' })
  assert.deepEqual(poprzedniOkres('2026-02-01', '2026-02-28', 'month'), { start: '2026-01-01', end: '2026-01-31' })
  assert.deepEqual(poprzedniOkres('2026-01-01', '2026-06-10', 'year'), { start: '2025-01-01', end: '2025-06-10' })
})

test('ranking w snach: sen liczy się raz, skasowane symbole pomijamy', () => {
  const sny = [
    { date: '2026-01-01', symbolIds: ['a', 'a', 'b'] }, { date: '2026-02-01', symbolIds: ['a', 'skasowany'] },
    { date: '2025-01-01', symbolIds: ['b'] }, { symbolIds: ['b'] }, { date: '2026-03-01' },
  ]
  const opis = { a: { name: 'dom', color: '#111' }, b: { name: 'las' } }
  assert.deepEqual(zliczWSnach(sny, 2026, s => s.symbolIds, id => opis[id]),
    [{ nazwa: 'dom', kolor: '#111', wartosc: 2 }, { nazwa: 'las', kolor: undefined, wartosc: 1 }])
})

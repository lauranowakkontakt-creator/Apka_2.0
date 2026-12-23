import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

const pamiec = new Map()
globalThis.localStorage = { getItem: k => pamiec.get(k) ?? null, setItem: (k, v) => pamiec.set(k, String(v)), removeItem: k => pamiec.delete(k) }
beforeEach(() => pamiec.clear())

const b = await import('../src/utils/blokada.js')
const { szukaj, doIndeksu, uprosc, ZRODLA } = await import('../src/utils/szukaj.js')
const { moznaPrzeladowac } = await import('../src/utils/zmianaDnia.js')

test('PIN: zapisany tylko jako skrót, działa właściwy, wyłączenie czyści', async () => {
  assert.ok(await b.sprawdzPin('0000'), 'bez blokady nie ma czego sprawdzać')
  await b.ustawPin('4711')
  assert.ok(b.blokadaWlaczona())
  assert.ok(![...pamiec.values()].some(v => v.includes('4711')))
  assert.ok(await b.sprawdzPin('4711'))
  assert.ok(!(await b.sprawdzPin('4712')))
  b.wylaczBlokade()
  assert.ok(!b.blokadaWlaczona())
  await assert.rejects(b.ustawPin('12a4'))
})

test('PIN: po pięciu pomyłkach trzeba odczekać, także z dobrym PIN-em', async () => {
  await b.ustawPin('1234')
  const t = 1_000_000
  for (let i = 0; i < 5; i++) assert.ok(!(await b.sprawdzPin('9999', t)))
  assert.equal(b.ileCzekac(t), 30)
  assert.ok(!(await b.sprawdzPin('1234', t + 1000)))
  assert.ok(await b.sprawdzPin('1234', t + 31_000))
  assert.equal(b.ileCzekac(t + 31_000), 0)
  assert.deepEqual([4, 5, 6, 30].map(b.karaZaBledy), [0, 30_000, 60_000, 900_000])
})

test('uszkodzony zapis blokady nie zamyka apki na zawsze', () => {
  pamiec.set('apka_blokada', '{zepsute')
  assert.ok(!b.blokadaWlaczona())
})

const zrodlo = (k) => ZRODLA.find(z => z.kolekcja === k)
const INDEKS = [
  doIndeksu(zrodlo('dreams'), { id: 's1', title: 'Dom nad morzem', text: 'Żółta łódka', date: '2026-01-02' }),
  doIndeksu(zrodlo('todos'), { id: 'z1', title: 'Kupić łódkę', dueDate: '2025-01-01', subtasks: [{ title: 'zadzwonić' }] }),
  doIndeksu(zrodlo('transactions'), { id: 't1', category: 'Jedzenie', amount: 45.5, date: { toDate: () => new Date(2026, 2, 3) } }),
]

test('szukanie: bez ogonków i wielkości liter, wszystkie słowa, tytuł najpierw', () => {
  assert.equal(uprosc('ŻÓŁĆ Łódź'), 'zolc lodz')
  assert.deepEqual(szukaj(INDEKS, 'LODK').map(w => w.id), ['z1', 's1'])
  assert.deepEqual(szukaj(INDEKS, 'morzem zolta').map(w => w.id), ['s1'])
  assert.deepEqual(szukaj(INDEKS, 'zadzwonic').map(w => w.id), ['z1'])
  assert.equal(szukaj(INDEKS, 'jedz')[0].data, '2026-03-03')
  assert.deepEqual(szukaj(INDEKS, 'a'), [], 'jedna litera to za mało')
})

test('szukanie: pusty dokument z każdego źródła nie wywala indeksu', () => {
  for (const z of ZRODLA) assert.ok(doIndeksu(z, { id: 'x' }).tytul)
})

test('aktualizacja nie przeładowuje strony w trakcie pisania', () => {
  const strona = (okno, ...wartosci) => ({ querySelector: () => okno, querySelectorAll: () => wartosci.map(value => ({ value })) })
  assert.ok(moznaPrzeladowac(strona(null, '', '')))
  assert.ok(!moznaPrzeladowac(strona(null, '', 'piszę')))
  assert.ok(!moznaPrzeladowac(strona({})))
})

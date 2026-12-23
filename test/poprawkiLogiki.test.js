import { test } from 'node:test'
import assert from 'node:assert/strict'
import { format } from 'date-fns'
import { dataLokalna } from '../src/utils/dataLokalna.js'
import { odmiana, dni } from '../src/utils/odmiana.js'
import { moznaZmienicDzien } from '../src/utils/zmianaDnia.js'
import { bladWczytaniaModulu, wolnoPrzeladowac } from '../src/utils/bladModulu.js'
import { amountPLNPoEdycji } from '../src/utils/moneyFlow.js'
import { stalyWydatekMiesieczny, walutaPlatnosci } from '../src/utils/paymentLogic.js'
import { tithePool } from '../src/utils/titheLogic.js'
import { nextOccurrenceAfter, dzienMiesiaca } from '../src/utils/todoLogic.js'
import { sortTransactionsByDate } from '../src/utils/txSort.js'

const d = (x) => format(x, 'yyyy-MM-dd')

test('dataLokalna — ten sam dzień lokalnie, a puste i nieistniejące daty to null', () => {
  const x = dataLokalna('2026-07-01')
  assert.equal(d(x), '2026-07-01')
  assert.equal(x.getHours(), 12)
  for (const zla of ['', null, undefined, '2026-02-30', '2026-13-01', '0026-07-01', 'abc']) assert.equal(dataLokalna(zla), null, String(zla))
})

test('odmiana — trzy polskie formy, z wyjątkiem 12–14', () => {
  const z = (n) => odmiana(n, 'zadanie', 'zadania', 'zadań')
  assert.deepEqual([0, 1, 2, 4, 5, 12, 14, 21, 22, 112, 122].map(z),
    ['zadań', 'zadanie', 'zadania', 'zadania', 'zadań', 'zadań', 'zadań', 'zadań', 'zadania', 'zadań', 'zadania'])
  assert.equal(dni(1), 'dzień'); assert.equal(dni(2), 'dni')
})

test('moznaZmienicDzien — nie kasuje wpisywanego tekstu ani otwartego okna', () => {
  const dok = ({ okno = null, pola = [] } = {}) => ({ querySelector: () => okno, querySelectorAll: () => pola.map(value => ({ value })) })
  assert.equal(moznaZmienicDzien(dok(), Infinity), true)
  assert.equal(moznaZmienicDzien(dok({ pola: ['', '  '] }), Infinity), true)
  assert.equal(moznaZmienicDzien(dok({ pola: ['', 'piszę'] }), Infinity), false)
  assert.equal(moznaZmienicDzien(dok({ okno: {} }), Infinity), false)
  assert.equal(moznaZmienicDzien(dok(), 5_000), false, 'w trakcie klikania czekamy')
})

test('bladWczytaniaModulu — rozpoznaje brak pliku po nowym wydaniu, nie zwykłe błędy', () => {
  assert.ok(bladWczytaniaModulu(new TypeError('Failed to fetch dynamically imported module: https://x/a.js')))
  assert.ok(bladWczytaniaModulu(new TypeError('error loading dynamically imported module')))
  assert.ok(bladWczytaniaModulu(new TypeError('Importing a module script failed.')))
  assert.ok(!bladWczytaniaModulu(new TypeError("Cannot read properties of undefined (reading 'x')")))
})

test('wolnoPrzeladowac — raz na 5 minut i tylko z siecią', () => {
  const m = new Map()
  const pamiec = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }
  const t = 1_800_000_000_000
  assert.equal(wolnoPrzeladowac(pamiec, t, false), false)
  assert.equal(wolnoPrzeladowac(pamiec, t), true)
  assert.equal(wolnoPrzeladowac(pamiec, t + 1000), false)
  assert.equal(wolnoPrzeladowac(pamiec, t + 6 * 60_000), true)
})

test('amountPLNPoEdycji — kwota w zł idzie za zmianą kwoty i waluty', () => {
  const stara = { amount: 100, currency: 'EUR', amountPLN: 430 }
  assert.equal(amountPLNPoEdycji(stara, { amount: 50, currency: 'EUR' }), 215)
  assert.equal(amountPLNPoEdycji(stara, { amount: 100, currency: 'EUR' }), undefined)
  assert.equal(amountPLNPoEdycji(stara, { amount: 100, currency: 'USD' }), null)
  assert.equal(amountPLNPoEdycji({ amount: 10, currency: 'EUR' }, { amount: 20, currency: 'EUR' }), undefined)
})

test('stalyWydatekMiesieczny — tygodniowe i roczne rozłożone, zakończone pominięte, waluta konta', () => {
  const konta = [{ id: 'pl', currency: 'PLN' }, { id: 'eu', currency: 'EUR' }]
  const dzis = new Date(2026, 6, 14)
  const p = (o) => ({ type: 'expense', frequency: 'monthly', accountId: 'pl', amount: 100, ...o })
  assert.equal(stalyWydatekMiesieczny([p()], konta, dzis), 100)
  assert.equal(stalyWydatekMiesieczny([p({ frequency: 'yearly', amount: 1200 })], konta, dzis), 100)
  assert.equal(stalyWydatekMiesieczny([p({ frequency: 'weekly', amount: 12 })], konta, dzis), 52)
  assert.equal(stalyWydatekMiesieczny([p({ dateTo: '2026-01-01' }), p({ type: 'income' })], konta, dzis), 0)
  assert.equal(stalyWydatekMiesieczny([p({ accountId: 'eu', amount: 10 })], konta, dzis), 43)
  assert.equal(walutaPlatnosci({ accountId: 'eu' }, konta), 'EUR')
  assert.equal(walutaPlatnosci({ accountId: null }, konta), 'PLN')
})

test('tithePool — przychód w euro liczy się po kursie, nie jeden do jednego', () => {
  assert.equal(tithePool([
    { type: 'income', tithe: true, amount: 100, currency: 'EUR' },
    { type: 'income', tithe: true, amount: 100, currency: 'PLN' },
  ]).base, 530)
})

test('zadanie „co miesiąc" z 31. po lutym wraca na 31.', () => {
  const luty = nextOccurrenceAfter(new Date(2026, 0, 31), 'monthly', new Date(2026, 0, 31))
  assert.equal(d(luty), '2026-02-28')
  const dzien = dzienMiesiaca(new Date(2026, 0, 31), null)
  assert.equal(d(nextOccurrenceAfter(luty, 'monthly', new Date(2026, 1, 28), dzien)), '2026-03-31')
  // Ręcznie przestawiony termin ma pierwszeństwo przed zapamiętanym dniem
  assert.equal(d(nextOccurrenceAfter(new Date(2026, 2, 15), 'monthly', new Date(2026, 2, 15), 31)), '2026-04-15')
})

test('w obrębie dnia decyduje chwila dodania, a nie godzina zapisana w dacie', () => {
  const wynik = sortTransactionsByDate([
    { id: 'import-poludnie', date: new Date(2026, 6, 13, 12), createdAt: new Date(2026, 6, 13, 8) },
    { id: 'reczna-pozniej', date: new Date(2026, 6, 13, 2), createdAt: new Date(2026, 6, 13, 20) },
  ])
  assert.deepEqual(wynik.map(t => t.id), ['reczna-pozniej', 'import-poludnie'])
})

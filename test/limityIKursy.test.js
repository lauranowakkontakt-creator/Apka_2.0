import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

const pamiec = new Map()
globalThis.localStorage = { getItem: k => pamiec.get(k) ?? null, setItem: (k, v) => pamiec.set(k, String(v)), removeItem: k => pamiec.delete(k) }
beforeEach(() => pamiec.clear())

const { odczytajLimity, limityDoZapisu, stanLimitow } = await import('../src/utils/limityKategorii.js')
const { kursyZTabeli, pobierzKursyNBP, zastosujKursyNBP, czyKursyAuto, ustawKursyAuto } = await import('../src/utils/kursyNBP.js')
const { getRates, setRate, setCurrencyCode } = await import('../src/utils/currency.js')

const KAT = [{ id: 'jedzenie', label: 'Jedzenie' }, { id: 'auto', label: 'Auto' }]
const wydatek = (categoryId, amount, x) => ({ type: 'expense', categoryId, amount, ...x })

test('limity: stan ok / blisko / ponad, bez przychodów i przelewów', () => {
  const tx = [wydatek('jedzenie', 850), wydatek('auto', 101), wydatek('jedzenie', 500, { type: 'income' }), wydatek('jedzenie', 500, { transferTo: 'x' })]
  const stan = stanLimitow({ jedzenie: 1000, auto: 100 }, tx, KAT)
  assert.deepEqual(stan.map(s => [s.id, s.pct, s.stan]), [['auto', 101, 'ponad'], ['jedzenie', 85, 'blisko']])
  assert.equal(stan[1].zostalo, 150)
  assert.equal(stanLimitow({ auto: 100 }, [wydatek('auto', 100)], KAT)[0].stan, 'blisko', 'równo w limicie to jeszcze nie przekroczenie')
  assert.deepEqual(stanLimitow({ skasowana: 100 }, tx, KAT), [])
})

test('limity: waluta obca przelicza się po kursie, a limit po zmianie waluty głównej', () => {
  assert.equal(stanLimitow({ auto: 1000 }, [wydatek('auto', 100, { currency: 'EUR' })], KAT)[0].wydane, 430)
  setCurrencyCode('EUR')
  assert.deepEqual(odczytajLimity({ limits: { auto: 430 }, currency: 'PLN' }), { auto: 100 })
})

test('limity: puste pole kasuje limit, błędne zgłaszamy zamiast zgadywać', () => {
  const { dokument, bledne } = limityDoZapisu({ a: '1 200,50', b: ' ', c: 'abc', d: '0' })
  assert.deepEqual(dokument, { limits: { a: 1200.5 }, currency: 'PLN' })
  assert.deepEqual(bledne, ['c', 'd'])
  assert.deepEqual(odczytajLimity(undefined), {})
  assert.deepEqual(odczytajLimity({ limits: { a: 'x', b: -1, c: 5 } }), { c: 5 })
})

const TABELA = [{ effectiveDate: '2026-12-22', rates: [{ code: 'EUR', mid: 4.21 }, { code: 'USD', mid: 3.6 }, { code: 'THB', mid: 0.1 }] }]

test('NBP: bierze tylko znane waluty, odrzuca śmieci', async () => {
  assert.deepEqual(kursyZTabeli(TABELA), { kursy: { EUR: 4.21, USD: 3.6 }, dzien: '2026-12-22' })
  for (const zle of [null, {}, [], [{ rates: [] }], [{ rates: [{ code: 'EUR', mid: 0 }] }]]) assert.throws(() => kursyZTabeli(zle))
  await assert.rejects(pobierzKursyNBP(async () => ({ ok: false, status: 503 })), /503/)
  assert.equal((await pobierzKursyNBP(async () => ({ ok: true, json: async () => TABELA }))).kursy.EUR, 4.21)
})

test('NBP: automat nie rusza własnych kursów, dopóki nikt go nie włączy', () => {
  assert.ok(czyKursyAuto())
  setRate('EUR', 4.5)
  assert.ok(!czyKursyAuto())
  ustawKursyAuto(true)
  assert.ok(czyKursyAuto())
  assert.ok(zastosujKursyNBP({ EUR: 4.21 }))
  assert.equal(getRates().EUR, 4.21)
  assert.ok(!zastosujKursyNBP({ EUR: 4.21 }), 'te same kursy to nie zmiana')
})

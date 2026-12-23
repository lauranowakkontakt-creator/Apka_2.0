import { test } from 'node:test'
import assert from 'node:assert/strict'

const { polaSnu, senDoZapisu, maTresc, noweTagi, odepnijWTresci, znajdzSymbol } = await import('../src/utils/dreamRecord.js')
const { czytajSzkic, zapiszSzkic, usunSzkic, kluczSzkicu } = await import('../src/utils/szkic.js')
const { odczytajOsobe, zapamietajOsobe, taSamaOsoba } = await import('../src/utils/pamiecSesji.js')

const pamiec = () => {
  const m = new Map()
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }
}
const zepsuta = {
  getItem() { throw new Error('zablokowana') }, setItem() { throw new Error('pełna') }, removeItem() { throw new Error('zablokowana') },
}
const bezUndefined = (v) => {
  if (v === undefined) return false
  return v && typeof v === 'object' ? Object.values(v).every(bezUndefined) : true
}

test('sen do zapisu nigdy nie ma undefined — nawet ze starego, niepełnego wpisu', () => {
  for (const sen of [null, {}, { title: undefined, symbolIds: [undefined, 's1'], category: 'koszmar', kind: 'x' }]) {
    const dane = senDoZapisu(polaSnu(sen, '2026-12-23'))
    assert.ok(bezUndefined(dane), JSON.stringify(dane))
    assert.equal(dane.date, '2026-12-23')
  }
})

test('stary sen z jedną kategorią nie gubi jej przy edycji', () => {
  const dane = senDoZapisu(polaSnu({ title: 'A', category: 'koszmar', kind: 'k1' }, '2026-01-01'))
  assert.deepEqual(dane.categories, ['koszmar'])
  assert.equal(dane.category, 'koszmar')
  assert.deepEqual(dane.kinds, ['k1'])
})

test('symbole z treści łączą się z wybranymi z listy, bez powtórek', () => {
  const symbole = [{ id: 'a', name: 'stary dom' }, { id: 'b', name: 'drzewo', aliases: ['drzewa'] }]
  const pola = { ...polaSnu(null, '2026-01-01'), text: 'Za #stary dom rosły #drzewa', symbolIds: ['a'] }
  assert.deepEqual(senDoZapisu(pola, [], symbole).symbolIds, ['a', 'b'])
})

test('nowe tagi: tylko nieznane, bez numerów i krzyżyka w środku słowa', () => {
  const symbole = [{ id: 'a', name: 'stary dom' }]
  assert.deepEqual(noweTagi('#stary dom, #Most i #most, pokój #1, C#dur, #źródło', symbole), ['Most', 'źródło'])
  assert.deepEqual(noweTagi('', symbole), [])
})

test('odpięcie symbolu zdejmuje krzyżyk, ale nie rusza dłuższych słów', () => {
  const s = { name: 'dom', aliases: ['domy'] }
  assert.equal(odepnijWTresci('#dom, #Domy i #domek', s), 'dom, Domy i #domek')
})

test('symbol szukany po nazwie i formie, bez względu na wielkość liter', () => {
  const symbole = [{ id: 'b', name: 'Drzewo', aliases: ['drzewa'] }]
  assert.equal(znajdzSymbol(symbole, ' DRZEWA ')?.id, 'b')
  assert.equal(znajdzSymbol(symbole, 'las'), undefined)
})

test('sen bez tytułu i treści też ma co zapisać, jeśli jest opowieść albo mapa', () => {
  const puste = polaSnu(null, '2026-01-01')
  assert.equal(maTresc(puste), false)
  assert.equal(maTresc({ ...puste, text: '   ' }), false)
  assert.equal(maTresc({ ...puste, story: 'Dawno temu' }), true)
  assert.equal(maTresc({ ...puste, mindMap: { center: 'Morze', branches: [] } }), true)
  assert.equal(maTresc({ ...puste, diagram: [{ text: '', notes: [''] }] }), false)
})

test('szkic: zapis, odczyt, usunięcie i osobny klucz dla każdego snu', () => {
  const p = pamiec()
  const k = kluczSzkicu('u1', 'dream')
  assert.notEqual(k, kluczSzkicu('u1', 'dream', 'sen1'))
  assert.equal(zapiszSzkic(k, { text: 'a' }, p), true)
  assert.deepEqual(czytajSzkic(k, p), { text: 'a' })
  usunSzkic(k, p)
  assert.equal(czytajSzkic(k, p), null)
})

test('szkic: uszkodzony wpis i zablokowana pamięć nie wywracają formularza', () => {
  const p = pamiec()
  p.setItem('x', '{zepsute')
  p.setItem('y', '[1]')
  assert.equal(czytajSzkic('x', p), null)
  assert.equal(czytajSzkic('y', p), null)
  assert.equal(czytajSzkic('x', zepsuta), null)
  assert.equal(zapiszSzkic('x', {}, zepsuta), false)
  assert.doesNotThrow(() => usunSzkic('x', zepsuta))
})

test('pamięć osoby: tylko dane do wyświetlenia, bez tokenów', () => {
  const p = pamiec()
  zapamietajOsobe({ uid: 'u1', displayName: 'Ala', email: 'a@b.c', accessToken: 'tajne' }, p)
  const osoba = odczytajOsobe(p)
  assert.deepEqual(osoba, { uid: 'u1', displayName: 'Ala', photoURL: null, email: 'a@b.c' })
  assert.ok(taSamaOsoba(osoba, { ...osoba }))
  assert.ok(!taSamaOsoba(osoba, null))
  zapamietajOsobe(null, p)
  assert.equal(odczytajOsobe(p), null)
  assert.equal(odczytajOsobe(zepsuta), null)
})

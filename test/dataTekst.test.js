import { test } from 'node:test'
import assert from 'node:assert/strict'

const { naTekst, naprawRok, zTekstu, zKropkami } = await import('../src/utils/dataTekst.js')

test('data z klawiatury: kropki dochodzą same, rok wpisuje się cyfra po cyfrze', () => {
  let t = ''
  for (const c of '15032027') { t = zKropkami(t + c); if (t.length < 10) assert.equal(zTekstu(t), null, t) }
  assert.equal(t, '15.03.2027')
  assert.equal(zTekstu(t), '2027-03-15')
  assert.equal(naTekst('2027-03-15'), t)
})

test('data z klawiatury: różne zapisy i daty, których nie ma', () => {
  assert.equal(zTekstu('5.3.2027'), '2027-03-05')
  assert.equal(zTekstu('2027-03-15'), '2027-03-15')
  assert.equal(zTekstu('29.02.2028'), '2028-02-29')
  for (const zla of ['', '29.02.2027', '31.04.2027', '01.13.2027', '15.03.0202', 'abc', '15.03.27']) assert.equal(zTekstu(zla), null, zla)
  assert.equal(zTekstu('15.03.27', { krotkiRok: true }), '2027-03-15')
  assert.equal(naTekst(''), '')
})

test('ułomny rok ze starego pola: 0027 to 2027, reszta to brak daty', () => {
  assert.equal(naprawRok('0027-01-15'), '2027-01-15')
  assert.equal(naTekst('0027-01-15'), '15.01.2027')
  assert.equal(naprawRok('0202-01-15'), '')
  assert.equal(naprawRok('2027-01-15'), '2027-01-15')
  assert.equal(naprawRok(undefined), '')
})

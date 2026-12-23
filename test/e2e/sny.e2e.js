// Zapisywanie snu: wpisany tekst nie może przepaść, a symbole i osoby mają
// trafić do zapisanego snu niezależnie od tego, jak się je dodało.
// Uruchomienie: npm run e2e

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { uruchom, otworzModul, TELEFON } from './pomocnicze.js'

let ctx
before(async () => { ctx = await uruchom() })
after(async () => { await ctx?.zamknij() })

async function nowySen() {
  const karta = await otworzModul(ctx, 'dream', TELEFON)
  await karta.strona.locator('.hdr-btn[title="Zapisz sen"]:visible').click()
  await karta.strona.locator('.modal textarea').first().waitFor()
  return karta
}
const tresc = (strona) => strona.locator('.modal textarea').first()
const tytul = (strona) => strona.locator('.modal input[type=text]').first()
const okno = (strona) => strona.locator('.modal').count()
const zapisz = async (strona) => { await strona.locator('.modal .btn-save').last().click(); await strona.waitForTimeout(500) }

// Zapisany sen o danym tytule wraz z nazwami symboli — prosto z bazy demo.
const zBazy = (strona, tytulSnu) => strona.evaluate((t) => {
  const baza = JSON.parse(Object.values(localStorage).find(v => v.includes('/dreams"')))
  const kolekcja = (n) => Object.entries(baza).find(([k]) => k.endsWith('/' + n))?.[1] || {}
  const sen = Object.values(kolekcja('dreams')).find(d => d.title === t)
  return sen && { ...sen, symbole: (sen.symbolIds || []).map(id => kolekcja('dreamSymbols')[id]?.name) }
}, tytulSnu)

test('Enter w tytule nie zapisuje niedokończonego snu', async () => {
  const { strona, bledy } = await nowySen()
  await tytul(strona).fill('Sen z enterem')
  await tytul(strona).press('Enter')
  await strona.waitForTimeout(300)
  assert.equal(await okno(strona), 1, 'formularz się zamknął')
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('Zamknięcie okna przez przypadek nie kasuje wpisanego snu', async () => {
  const { strona, bledy } = await nowySen()
  await tresc(strona).fill('Długi opis, którego nie chcę stracić')
  await strona.waitForTimeout(600)
  await strona.locator('.modal-close').first().click()
  await strona.waitForTimeout(200)
  await strona.locator('.hdr-btn[title="Zapisz sen"]:visible').click()
  assert.equal(await tresc(strona).inputValue(), 'Długi opis, którego nie chcę stracić')
  await strona.reload({ waitUntil: 'networkidle' })
  await strona.waitForTimeout(500)
  await strona.locator('.hdr-btn[title="Zapisz sen"]:visible').click()
  assert.equal(await tresc(strona).inputValue(), 'Długi opis, którego nie chcę stracić', 'po odświeżeniu szkic zniknął')
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('Symbol wpisany z #, bez klikania podpowiedzi, jest przypięty do snu', async () => {
  const { strona, bledy } = await nowySen()
  await tytul(strona).fill('Sen z symbolem')
  await tresc(strona).pressSequentially('Szłam przez #zwodzony most i dalej', { delay: 5 })
  await zapisz(strona)
  assert.equal(await okno(strona), 0, 'sen się nie zapisał')
  const sen = await zBazy(strona, 'Sen z symbolem')
  assert.deepEqual(sen.symbole, ['zwodzony'])
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('Nowy symbol z podpowiedzi: jedno dotknięcie, a pisanie idzie dalej', async () => {
  const { strona, bledy } = await nowySen()
  await tytul(strona).fill('Sen z nowym symbolem')
  await tresc(strona).pressSequentially('Widziałam #latarnia', { delay: 5 })
  await strona.getByRole('button', { name: /Utwórz symbol/ }).tap()
  await strona.waitForTimeout(200)
  await strona.keyboard.type('nad morzem')
  await zapisz(strona)
  const sen = await zBazy(strona, 'Sen z nowym symbolem')
  assert.equal(sen.text, 'Widziałam #latarnia nad morzem')
  assert.deepEqual(sen.symbole, ['latarnia'])
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('Escape przy podpowiedziach zamyka tylko podpowiedzi', async () => {
  const { strona, bledy } = await nowySen()
  await tresc(strona).pressSequentially('Była tam #lat', { delay: 5 })
  await strona.keyboard.press('Escape')
  await strona.waitForTimeout(200)
  assert.equal(await okno(strona), 1, 'Escape zamknął cały formularz')
  assert.equal(await strona.getByRole('button', { name: /Utwórz symbol/ }).count(), 0)
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('Symbol z kilku słów dodaje się z pola Symbole, a odpięty znika ze snu', async () => {
  const { strona, bledy } = await nowySen()
  await tytul(strona).fill('Sen o domu')
  const pole = strona.locator('#dream-symbol')
  await pole.fill('dom nad jeziorem')
  await pole.press('Enter')
  await pole.fill('zbędny')
  await strona.getByRole('button', { name: /Dodaj „zbędny”/ }).tap()
  await strona.getByRole('button', { name: 'Odepnij symbol zbędny' }).tap()
  await zapisz(strona)
  const sen = await zBazy(strona, 'Sen o domu')
  assert.deepEqual(sen.symbole, ['dom nad jeziorem'])
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('Odmowa zapisu: komunikat w formularzu, treść zostaje, druga próba działa', async () => {
  const { strona } = await nowySen()
  await tytul(strona).fill('Sen odrzucony')
  await tresc(strona).fill('Ważna treść')
  const odmowa = (kod) => strona.evaluate(async (k) => (await import('/src/demo/firestore.js')).__odmawiajZapisow(k), kod)
  await odmowa('permission-denied')
  await zapisz(strona)
  assert.match(await strona.locator('.modal [role=alert]').innerText(), /odmówiła zapisu/)
  assert.equal(await tresc(strona).inputValue(), 'Ważna treść')
  await odmowa(null)
  await zapisz(strona)
  assert.equal(await okno(strona), 0)
  assert.equal((await zBazy(strona, 'Sen odrzucony')).text, 'Ważna treść')
  await strona.close()
})

test('Edycja snu: zapis zmian i „Cofnij” przywraca poprzednią wersję', async () => {
  const { strona, bledy } = await nowySen()
  await tytul(strona).fill('Sen do edycji')
  await tresc(strona).fill('Wersja pierwsza')
  await zapisz(strona)
  await strona.getByText('Sen do edycji').first().click()
  await strona.locator('button[title="Edytuj"], button:has-text("Edytuj")').first().click()
  await tresc(strona).fill('Wersja druga')
  await zapisz(strona)
  assert.equal((await zBazy(strona, 'Sen do edycji')).text, 'Wersja druga')
  await strona.getByRole('button', { name: 'Cofnij' }).click()
  await strona.waitForTimeout(400)
  assert.equal((await zBazy(strona, 'Sen do edycji')).text, 'Wersja pierwsza')
  assert.deepEqual(bledy, [])
  await strona.close()
})

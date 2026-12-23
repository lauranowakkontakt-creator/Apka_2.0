// Sytuacje, w których apka robiła po cichu coś innego, niż widać na ekranie:
// zmiana dnia przy otwartej apce, wyczyszczona data, konto podmienione
// w otwartym formularzu przelewu, kwoty widoczne mimo trybu prywatnego.
// Uruchomienie: npm run e2e

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { uruchom, otworzModul, KOMPUTER } from './pomocnicze.js'

let ctx
before(async () => { ctx = await uruchom() })
after(async () => { await ctx?.zamknij() })

const zMenu = async (strona, nazwa) => {
  await strona.locator('.budget-menu-btn:visible').click()
  await strona.locator('.budget-menu-item:visible', { hasText: nazwa }).click()
}

// Karta z zegarem, który da się przestawić.
async function kartaZZegarem(modul, chwila) {
  const strona = await ctx.przegladarka.newPage({ viewport: KOMPUTER })
  await strona.clock.install({ time: chwila })
  await strona.goto(ctx.adres, { waitUntil: 'networkidle' })
  await strona.evaluate(m => localStorage.setItem('mw_activeModule', m), modul)
  await strona.reload({ waitUntil: 'networkidle' })
  await strona.clock.runFor(1000)
  return strona
}
const wrocZTla = (strona) => strona.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')) })

test('Zmiana dnia: po powrocie do apki rano widać dzisiejszy dzień', async () => {
  const strona = await kartaZZegarem('home', new Date(2026, 6, 14, 23, 50))
  const data = strona.locator('.pulpit-hero-kicker')
  assert.match(await data.innerText(), /14 lip/i)
  await strona.clock.setSystemTime(new Date(2026, 6, 15, 7, 30))
  await wrocZTla(strona)
  await strona.clock.runFor(1000)
  assert.match(await data.innerText(), /15 lip/i, 'Pulpit został na wczorajszym dniu')
  await strona.close()
})

test('Zmiana dnia: otwarty formularz nie znika razem z wpisanym tekstem', async () => {
  const strona = await kartaZZegarem('todo', new Date(2026, 6, 14, 23, 50))
  await strona.locator('.hdr-btn[title="Nowe zadanie"]:visible').click()
  await strona.locator('.modal input[type=text]').first().fill('Pisane o północy')
  await strona.clock.setSystemTime(new Date(2026, 6, 15, 0, 5))
  await wrocZTla(strona)
  await strona.clock.runFor(1000)
  assert.equal(await strona.locator('.modal input[type=text]').first().inputValue(), 'Pisane o północy')
  await strona.close()
})

test('Transakcja bez daty: komunikat zamiast wiecznego „Zapisywanie…”', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'budget', KOMPUTER)
  await strona.getByText('Konta', { exact: true }).first().click()
  await strona.waitForTimeout(400)
  await strona.locator('[class*=account]').filter({ hasText: 'zł' }).first().click()
  await strona.waitForTimeout(400)
  await strona.getByText('+ Dodaj transakcję').click()
  const m = strona.locator('.modal').last()
  await m.locator('input[type=number]').first().fill('10')
  await m.getByText('Rozrywka', { exact: true }).click()
  await m.locator('input[type=date]').fill('')
  await m.locator('.btn-save').last().click()
  await strona.waitForTimeout(300)
  assert.match(await m.innerText(), /Wybierz datę/)
  assert.equal(await m.locator('.btn-save').last().isDisabled(), false, 'przycisk zapisu został zablokowany')
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('Przelew: wybrane konto nie przeskakuje, gdy w tle zmieni się saldo', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'budget', KOMPUTER)
  await zMenu(strona, 'Przelew')
  const zKonta = strona.locator('.modal select').first()
  await zKonta.waitFor()
  const opcje = await zKonta.locator('option').evaluateAll(o => o.map(x => x.value))
  await zKonta.selectOption(opcje[3])
  // Zmiana salda „z innego urządzenia” — ta sama baza demo, z której czyta apka
  await strona.evaluate(async (id) => {
    const fs = await import('/src/demo/firestore.js')
    const baza = Object.values(localStorage).find(v => v.includes('/accounts"'))
    const kolekcja = Object.keys(JSON.parse(baza)).find(k => k.endsWith('/accounts'))
    await fs.updateDoc(fs.doc(fs.getFirestore(), ...kolekcja.split('/'), id), { balance: 4321 })
  }, opcje[0])
  await strona.waitForTimeout(400)
  assert.match(await zKonta.innerText(), /4\s?321/, 'zmiana salda nie doszła do formularza')
  assert.equal(await zKonta.inputValue(), opcje[3], 'wybrane konto zostało podmienione')
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('Tryb prywatny ukrywa kwoty w płatnościach, długach i na Pulpicie', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'budget', KOMPUTER)
  await strona.evaluate(() => localStorage.setItem('mw_privateMode', 'true'))
  await strona.reload({ waitUntil: 'networkidle' })
  const KWOTA = /\d[\d\s]*,\d{2}\s?(zł|€|\$)/
  await zMenu(strona, 'Regularne płatności')
  await strona.waitForTimeout(500)
  assert.doesNotMatch(await strona.locator('.regular-payments').innerText(), KWOTA)
  await zMenu(strona, 'Dłużnicy')
  await strona.waitForTimeout(500)
  assert.doesNotMatch(await strona.locator('.modal').first().innerText(), KWOTA)
  await strona.evaluate(() => localStorage.setItem('mw_activeModule', 'home'))
  await strona.reload({ waitUntil: 'networkidle' })
  await strona.waitForTimeout(500)
  assert.doesNotMatch(await strona.locator('.pulpit').innerText(), KWOTA)
  assert.deepEqual(bledy, [])
  await strona.close()
})

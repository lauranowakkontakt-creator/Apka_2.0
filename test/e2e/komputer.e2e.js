// Układ na komputerze w niskim oknie: przewija się treść i lista modułów,
// nigdy cała strona, a menu ⋮ jest kryjące i mieści się na ekranie.
// Uruchomienie: npm run e2e

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { uruchom, otworzModul } from './pomocnicze.js'

const NISKIE_OKNO = { width: 1000, height: 480 }

let ctx
before(async () => { ctx = await uruchom() })
after(async () => { await ctx?.zamknij() })

test('Kółko myszy nad paskiem bocznym przewija listę modułów, nie stronę', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'budget', NISKIE_OKNO)
  for (const x of [100, 600]) {
    await strona.mouse.move(x, 300)
    await strona.mouse.wheel(0, 3000)
    await strona.waitForTimeout(300)
  }
  const stan = await strona.evaluate(() => ({
    strona: document.scrollingElement.scrollTop,
    lista: document.querySelector('.sidebar-nav').scrollTop,
    tresc: document.querySelector('.content').scrollTop,
  }))
  assert.equal(stan.strona, 0, 'przewinęła się cała strona')
  assert.ok(stan.lista > 0, 'lista modułów się nie przewija')
  assert.ok(stan.tresc > 0, 'treść się nie przewija')
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('Menu ⋮ jest nieprzezroczyste i mieści się w oknie', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'budget', NISKIE_OKNO)
  await strona.locator('.topbar .budget-menu-btn').click()
  const menu = await strona.locator('.budget-menu-dropdown:visible').evaluate(e => ({
    tlo: getComputedStyle(e).backgroundColor, dol: e.getBoundingClientRect().bottom,
  }))
  assert.match(menu.tlo, /^rgb\(/, `prześwitujące tło: ${menu.tlo}`)
  assert.ok(menu.dol <= NISKIE_OKNO.height, `menu wystaje poza okno: ${menu.dol}`)
  await strona.getByText('Import danych').click()
  assert.equal(await strona.locator('.budget-menu-dropdown').count(), 0)
  assert.deepEqual(bledy, [])
  await strona.close()
})

// Start i przeładowanie: znana osoba widzi apkę od razu, bez mignięcia logowaniem.
// (Ekranu po wylogowaniu nie da się tu sprawdzić: demo loguje się samo.)
// Uruchomienie: npm run e2e

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { uruchom, otworzModul, TELEFON } from './pomocnicze.js'

let ctx
before(async () => { ctx = await uruchom() })
after(async () => { await ctx?.zamknij() })

test('Po odświeżeniu apka wraca do tego samego modułu, bez ekranu logowania', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'dream', TELEFON)
  await strona.addInitScript(() => {
    window.widzianoLogowanie = false
    new MutationObserver(() => { if (document.querySelector('.login-screen')) window.widzianoLogowanie = true })
      .observe(document, { childList: true, subtree: true })
  })
  await strona.reload()
  await strona.locator('.app--dream').waitFor()
  assert.equal(await strona.evaluate(() => window.widzianoLogowanie), false)
  assert.deepEqual(bledy, [])
  await strona.close()
})

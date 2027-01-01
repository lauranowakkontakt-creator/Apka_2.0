// Biblia: zerowanie postępów kasuje odhaczone rozdziały, a notatek nie rusza.
// Uruchomienie: npm run e2e

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { uruchom, otworzModul } from './pomocnicze.js'

let ctx
before(async () => { ctx = await uruchom() })
after(async () => { await ctx?.zamknij() })

// Baza demo zapisuje się do localStorage — czytamy to, co naprawdę w niej zostało.
const baza = (strona) => strona.evaluate(() => {
  const b = JSON.parse(localStorage.getItem('apka_demo_db_v4'))
  const kolekcja = (nazwa) => b[Object.keys(b).find(k => k.endsWith(`/${nazwa}`))]
  return { postep: kolekcja('bible').progress, notatki: Object.keys(kolekcja('bibleNotes')).length }
})

test('Wyzerowanie postępów zostawia notatki przy rozdziałach i w zakładce', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'bible')
  const przed = await baza(strona)
  assert.ok(Object.keys(przed.postep.counts).length > 0 && Object.keys(przed.postep.notes).length > 0 && przed.notatki > 0)

  await strona.locator('.budget-menu-wrap button:visible').click()
  await strona.getByText('Wyzeruj postępy').click()
  await strona.getByRole('button', { name: 'Wyzeruj', exact: true }).click()
  await strona.getByText('Postępy wyzerowane').waitFor()
  await strona.waitForTimeout(400)

  const po = await baza(strona)
  assert.deepEqual(po.postep.counts, {})
  assert.deepEqual(po.postep.notes, przed.postep.notes)
  assert.equal(po.notatki, przed.notatki)
  assert.deepEqual(bledy, [])
  await strona.close()
})

// Test przeglądarkowy modułu Auto: tankowania, spalanie, naprawy, terminy.
// Uruchomienie: npm run e2e

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { uruchom, otworzModul, nakladanie, wystajeWBok, coWystaje, MALY_TELEFON, KOMPUTER } from './pomocnicze.js'

let ctx
before(async () => { ctx = await uruchom() })
after(async () => { await ctx?.zamknij() })

// Pusta baza: wynik spalania zależy wtedy tylko od tego, co wpisze test
async function pusteAuto(rozmiar) {
  const o = await otworzModul(ctx, 'auto', rozmiar)
  await o.strona.evaluate(() => { for (const k of Object.keys(localStorage)) if (k !== 'mw_activeModule') localStorage.removeItem(k) })
  await o.strona.evaluate(async () => { const m = await import('/src/demo/firestore.js'); m.__resetDemo({ empty: true }) })
  await o.strona.reload({ waitUntil: 'networkidle' })
  await o.strona.waitForTimeout(800)
  return o
}
async function tankuj(strona, { paliwo, litry, kwota, licznik, pelny = true }) {
  await strona.locator('.hdr-btn.accent:visible').first().click()
  if (paliwo) await strona.locator('.modal [role=tab]', { hasText: paliwo }).click()
  await strona.locator('#auto-litry').fill(litry)
  await strona.locator('#auto-kwota').fill(kwota)
  if (licznik) await strona.locator('#auto-licznik').fill(licznik)
  if (!pelny) await strona.locator('.modal .mood-switch', { hasText: 'Do pełna' }).click()
  await strona.locator('.modal .btn-save').click()
  await strona.waitForTimeout(400)
  assert.equal(await strona.locator('.modal-overlay').count(), 0, 'okno tankowania nie zamknęło się po zapisie')
}
const kafelek = (strona, etykieta) => strona.locator('.stat-tile', { hasText: etykieta }).locator('.stat-tile-value').innerText()

test('spalanie gazu i benzyny liczy się od pełna do pełna, osobno dla każdego paliwa', async () => {
  const { strona, bledy } = await pusteAuto(MALY_TELEFON)
  assert.equal(await kafelek(strona, 'Gaz'), '–', 'bez tankowań nie powinno być wyniku')
  await tankuj(strona, { paliwo: 'Gaz', litry: '40', kwota: '120', licznik: '100000' })
  await tankuj(strona, { paliwo: 'Benzyna', litry: '30', kwota: '195', licznik: '100000' })
  assert.equal(await kafelek(strona, 'Gaz'), '–', 'jedno tankowanie to za mało na wynik')
  await tankuj(strona, { paliwo: 'Gaz', litry: '19,5', kwota: '58,50', licznik: '100200', pelny: false })
  await tankuj(strona, { paliwo: 'Gaz', litry: '20,5', kwota: '61,50', licznik: '100400' })
  await tankuj(strona, { paliwo: 'Benzyna', litry: '4', kwota: '26', licznik: '100400' })

  assert.equal(await kafelek(strona, 'Gaz'), '10,0', '(19,5 + 20,5) l na 400 km')
  assert.equal(await kafelek(strona, 'Benzyna'), '1,0', '4 l na 400 km')
  assert.equal(await kafelek(strona, 'Koszt'), '36,5 zł', '(58,50 + 61,50 + 26) zł na 400 km')
  // wynik stoi przy tankowaniu, które zamknęło odcinek
  assert.match(await strona.locator('.auto-row', { hasText: '20,5 l' }).innerText(), /10,0\s*l\/100 km/)
  assert.deepEqual(await nakladanie(strona), [], 'lista tankowań: elementy nachodzą na siebie')
  assert.equal(await wystajeWBok(strona), false, `coś wystaje w bok: ${await coWystaje(strona)}`)

  // po odświeżeniu wszystko zostaje
  await strona.reload({ waitUntil: 'networkidle' }); await strona.waitForTimeout(700)
  assert.equal(await kafelek(strona, 'Gaz'), '10,0')
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('tankowanie: edycja zmienia wynik, usunięcie go zabiera', async () => {
  const { strona, bledy } = await pusteAuto(MALY_TELEFON)
  await tankuj(strona, { paliwo: 'Gaz', litry: '40', kwota: '120', licznik: '50000' })
  await tankuj(strona, { paliwo: 'Gaz', litry: '45', kwota: '135', licznik: '50500' })
  assert.equal(await kafelek(strona, 'Gaz'), '9,0')
  await strona.locator('.auto-row', { hasText: '45,0 l' }).locator('button[aria-label="Edytuj tankowanie"]').click()
  await strona.locator('#auto-litry').fill('50')
  await strona.locator('.modal .btn-save').click(); await strona.waitForTimeout(400)
  assert.equal(await kafelek(strona, 'Gaz'), '10,0')
  await strona.locator('.auto-row', { hasText: '50,0 l' }).locator('button[aria-label="Usuń tankowanie"]').click()
  await strona.waitForTimeout(400)   // usuwa od razu, bez pytania — jest tylko „Cofnij”
  assert.equal(await strona.locator('.modal-overlay').count(), 0, 'usunięcie tankowania nie powinno pytać')
  assert.equal(await kafelek(strona, 'Gaz'), '–')
  assert.equal(await strona.locator('.auto-row').count(), 1)
  // „Cofnij” przywraca dokładnie ten wpis
  await strona.getByRole('button', { name: 'Cofnij' }).click(); await strona.waitForTimeout(500)
  assert.equal(await strona.locator('.auto-row').count(), 2)
  assert.equal(await kafelek(strona, 'Gaz'), '10,0')
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('naprawa: dodanie widać na liście i w sumie', async () => {
  const { strona, bledy } = await pusteAuto(MALY_TELEFON)
  await strona.locator('[role=tab]', { hasText: 'Naprawy' }).click()
  await strona.locator('.btn-add-account').click()
  await strona.locator('#auto-n-tytul').fill('Wymiana oleju')
  await strona.locator('#auto-n-koszt').fill('350,50')
  await strona.locator('#auto-n-licznik').fill('120000')
  assert.deepEqual(await nakladanie(strona, '.modal'), [])
  await strona.locator('.modal .btn-save').click(); await strona.waitForTimeout(400)
  const wiersz = await strona.locator('.auto-row').first().innerText()
  assert.match(wiersz, /Wymiana oleju/)
  assert.match(wiersz, /350,50 zł/)
  assert.match(wiersz, /120\s000 km/)
  assert.match(await strona.locator('.auto-podsumowanie').innerText(), /Razem\s+350,50 zł/)
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('dane auta: zbliżający się termin OC ostrzega w module i na Pulpicie', async () => {
  const { strona, bledy } = await pusteAuto(MALY_TELEFON)
  const zaTydzien = new Date(Date.now() + 7 * 86400000).toLocaleDateString('sv-SE')
  await strona.locator('[role=tab]', { hasText: 'Auto' }).last().click()
  await strona.locator('#auto-nazwa').fill('Testowa Astra')
  await strona.locator('#auto-oc').fill(zaTydzien)
  await strona.locator('.auto-dane .btn-save').click(); await strona.waitForTimeout(500)
  assert.match(await strona.locator('.auto-alert').first().innerText(), /OC[\s\S]*za 7 dni/)
  assert.match(await strona.locator('.auto-karta-glowa').innerText(), /Testowa Astra/)
  // Tylko karta auta — przez chwilę po zapisie nad formularzem wisi komunikat „zapisano”
  assert.deepEqual(await nakladanie(strona, '.auto-karta'), [])

  await strona.evaluate(() => localStorage.setItem('mw_activeModule', 'home'))
  await strona.reload({ waitUntil: 'networkidle' }); await strona.waitForTimeout(800)
  assert.match(await strona.locator('.pulpit-card', { hasText: 'Auto' }).innerText(), /OC za 7 dni/)
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('wygląd na komputerze: nic nie nachodzi i nie wystaje (dane demo)', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'auto', KOMPUTER)
  for (const zakladka of ['Paliwo', 'Naprawy', 'Auto']) {
    await strona.locator('.content-inner [role=tab]', { hasText: zakladka }).last().click()
    await strona.waitForTimeout(250)
    assert.deepEqual(await nakladanie(strona), [], `${zakladka}: elementy nachodzą na siebie`)
    assert.equal(await wystajeWBok(strona), false, `${zakladka}: coś wystaje w bok`)
  }
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('auto na olej: bez pytania o paliwo, z rabatem i kolorem', async () => {
  const { strona, bledy } = await pusteAuto(MALY_TELEFON)
  await strona.locator('[role=tab]', { hasText: 'Auto' }).last().click()
  await strona.locator('#auto-nazwa').fill('Octavia')
  await strona.locator('.auto-dane [role=tab]', { hasText: 'Diesel' }).click()
  await strona.locator('.auto-nadwozie', { hasText: 'Kombi' }).click()
  await strona.locator('.auto-kolor[aria-label="czerwony"]').click()
  assert.equal(await wystajeWBok(strona), false, `coś wystaje w bok: ${await coWystaje(strona)}`)
  await strona.locator('.auto-dane .btn-save').click(); await strona.waitForTimeout(400)
  assert.equal(await strona.locator('.auto-chip .auto-sylwetka path').first().getAttribute('fill'), '#D7262E')

  await strona.locator('.hdr-btn.accent:visible').first().click()
  await strona.locator('.modal .mood-switch', { hasText: 'Rabat' }).click()
  assert.equal(await strona.locator('.modal [role=tab]', { hasText: 'Benzyna' }).count(), 0, 'przy dieslu nie pytamy o paliwo')
  await strona.locator('#auto-litry').fill('40')
  await strona.locator('#auto-cena').fill('6,50')
  await strona.locator('#auto-rabat').fill('0,30')
  assert.equal(await strona.locator('#auto-kwota').inputValue(), '248')
  assert.deepEqual(await nakladanie(strona, '.modal'), [])
  await strona.locator('.modal .btn-save').click(); await strona.waitForTimeout(400)
  await strona.locator('[role=tab]', { hasText: 'Paliwo' }).click()
  assert.match(await strona.locator('.auto-row').innerText(), /248,00 zł[\s\S]*ON[\s\S]*6,20 zł\/l[\s\S]*rabat 12,00 zł/)
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('dwa auta: osobne wpisy, zmiana głównego, usunięcie z wpisami', async () => {
  const { strona, bledy } = await pusteAuto(MALY_TELEFON)
  await tankuj(strona, { paliwo: 'Gaz', litry: '40', kwota: '120', licznik: '50000' })
  await strona.locator('.auto-chip.dodaj').click()
  await strona.locator('#auto-nazwa').fill('Drugie')
  await strona.locator('.auto-dane [role=tab]', { hasText: /^Benzyna$/ }).click()
  await strona.locator('.auto-dane .btn-save').click(); await strona.waitForTimeout(400)
  await strona.locator('.auto-glowne', { hasText: 'Ustaw jako główne' }).click(); await strona.waitForTimeout(300)

  // po ponownym wejściu otwiera się główne, a nowe tankowanie idzie do niego
  await strona.reload({ waitUntil: 'networkidle' }); await strona.waitForTimeout(700)
  assert.match(await strona.locator('.auto-chip.on').innerText(), /Drugie/)
  assert.equal(await strona.locator('.auto-row').count(), 0)
  await tankuj(strona, { litry: '30', kwota: '180', licznik: '9000' })
  assert.match(await strona.locator('.auto-row').innerText(), /30,0 l/)
  await strona.locator('.auto-chip', { hasText: 'Moje auto' }).click()
  assert.match(await strona.locator('.auto-row').innerText(), /40,0 l/)

  await strona.locator('.auto-chip', { hasText: 'Drugie' }).click()
  await strona.locator('[role=tab]', { hasText: 'Auto' }).last().click()
  await strona.getByRole('button', { name: 'Usuń to auto' }).click()
  await strona.locator('.modal').getByRole('button', { name: 'Usuń auto', exact: true }).click(); await strona.waitForTimeout(500)
  assert.equal(await strona.locator('.auto-chip:not(.dodaj)').count(), 1)
  await strona.locator('[role=tab]', { hasText: 'Paliwo' }).click()
  assert.match(await strona.locator('.auto-row').innerText(), /40,0 l/, 'wpisy pierwszego auta zostają')
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('data: rok da się wpisać z klawiatury, a niedokończona blokuje zapis', async () => {
  const { strona, bledy } = await pusteAuto(MALY_TELEFON)
  await strona.locator('[role=tab]', { hasText: 'Auto' }).last().click()
  await strona.locator('#auto-oc').pressSequentially('1503')
  await strona.locator('#auto-nazwa').fill('Astra')
  await strona.locator('.auto-dane .btn-save').click(); await strona.waitForTimeout(300)
  assert.match(await strona.locator('.pole-daty-blad').innerText(), /Wpisz całą datę/)
  assert.match(await strona.locator('.auto-termin').first().innerText(), /nie ustawiono/)
  // dotknięcie wypełnionego pola zaznacza całość, więc nową datę pisze się od razu
  await strona.locator('#auto-nazwa').click()
  await strona.locator('#auto-oc').click(); await strona.waitForTimeout(100)
  await strona.keyboard.type('15032031')
  assert.equal(await strona.locator('#auto-oc').inputValue(), '15.03.2031')
  // sam rok, poprawiony na końcu wpisanej daty
  await strona.locator('#auto-oc').press('Backspace')
  await strona.locator('#auto-oc').pressSequentially('2')
  await strona.locator('.auto-dane .btn-save').click(); await strona.waitForTimeout(400)
  assert.match(await strona.locator('.auto-termin', { hasText: 'OC' }).innerText(), /15 mar 2032/)
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('wąski telefon: napisy mieszczą się w przyciskach i zakładkach', async () => {
  for (const width of [320, 375]) {
    const { strona } = await otworzModul(ctx, 'auto', { width, height: 740 })
    await strona.locator('.content-inner [role=tab]', { hasText: 'Auto' }).last().click(); await strona.waitForTimeout(300)
    const zle = await strona.evaluate(() => [...document.querySelectorAll('.auto button, .auto .pole-daty input[type=text]')]
      .filter(b => { const r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), p = b.getBoundingClientRect()
        return b.scrollWidth > b.clientWidth + 1 || (t.width > 0 && (t.left < p.left - 1 || t.right > p.right + 1)) })
      .map(b => b.innerText || b.id))
    assert.deepEqual(zle, [], `${width}px`)
    await strona.close()
  }
})

test('zapis danych auta działa mimo ułomnego roku i liczby w roczniku ze starych danych', async () => {
  const { strona, bledy } = await pusteAuto(MALY_TELEFON)
  await strona.locator('[role=tab]', { hasText: 'Auto' }).last().click()
  // zapis bez zmian też odpowiada, zamiast stać wyszarzony
  await strona.locator('.auto-dane .btn-save').click(); await strona.waitForTimeout(400)
  assert.match(await strona.locator('body').innerText(), /Dane auta zapisane/)
  // podmiana na dane, jakie zostawiało dawne pole daty
  await strona.evaluate(() => {
    for (const k of Object.keys(localStorage)) {
      const v = localStorage.getItem(k)
      if (v.includes('/settings"')) {
        const o = JSON.parse(v)
        for (const kol of Object.keys(o)) if (o[kol].car) o[kol].car = { name: 'Astra', year: 2014, ocDo: '0031-01-15', przegladDo: '0202-01-15' }
        localStorage.setItem(k, JSON.stringify(o))
      }
    }
  })
  await strona.reload({ waitUntil: 'networkidle' }); await strona.waitForTimeout(700)
  await strona.locator('[role=tab]', { hasText: 'Auto' }).last().click()
  assert.equal(await strona.locator('#auto-oc').inputValue(), '15.01.2031')
  await strona.locator('.auto-kolor[aria-label="czerwony"]').click()
  // skrócony rok i zapis bez wychodzenia z pola (Enter)
  await strona.locator('#auto-ac').pressSequentially('15.03.31')
  await strona.locator('#auto-ac').press('Enter'); await strona.waitForTimeout(700)
  assert.match(await strona.locator('body').innerText(), /Dane auta zapisane/)
  assert.match(await strona.locator('.auto-termin', { hasText: 'AC' }).innerText(), /15 mar 2031/)
  await strona.reload({ waitUntil: 'networkidle' }); await strona.waitForTimeout(700)
  assert.equal(await strona.locator('.auto-chip path').first().getAttribute('fill'), '#D7262E')
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('statystyki: puste, a z danymi wykres reaguje na dotknięcie i nic nie wystaje', async () => {
  const pusta = await pusteAuto(MALY_TELEFON)
  await pusta.strona.locator('[role=tab]', { hasText: 'Statystyki' }).click()
  assert.match(await pusta.strona.locator('.list-empty').innerText(), /Nie ma jeszcze czego liczyć/)
  await pusta.strona.close()
  for (const rozmiar of [{ width: 320, height: 740 }, KOMPUTER]) {
    const { strona, bledy } = await otworzModul(ctx, 'auto', rozmiar)
    await strona.locator('.content-inner [role=tab]', { hasText: 'Statystyki' }).click(); await strona.waitForTimeout(500)
    assert.ok(await strona.locator('.linia-pole').count() >= 3)
    const pole = strona.locator('.linia-pole').first(), glowka = strona.locator('.linia-cap').first()
    const przed = await glowka.innerText()
    await pole.click({ position: { x: 2, y: 40 } })
    assert.notEqual(await glowka.innerText(), przed, 'dotknięcie pierwszego punktu nie zmieniło opisu')
    assert.deepEqual(await nakladanie(strona), [])
    assert.equal(await wystajeWBok(strona), false, `coś wystaje w bok: ${await coWystaje(strona)}`)
    assert.deepEqual(bledy, [])
    await strona.close()
  }
})

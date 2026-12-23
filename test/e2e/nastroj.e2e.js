// Test przeglądarkowy modułu Nastrój: prawdziwe kliknięcia w wersji demo.
// Uruchomienie: npm run e2e
//
// Każdy test sprawdza jedną rzecz, którą da się zepsuć niezauważenie:
// scenariusz, który użytkowniczka faktycznie robi, albo wygląd na telefonie.

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { format, subDays } from 'date-fns'
import { uruchom, otworzModul, nakladanie, wystajeWBok, coWystaje, przewin, TELEFON, MALY_TELEFON, KOMPUTER } from './pomocnicze.js'

let ctx
before(async () => { ctx = await uruchom() })
after(async () => { await ctx?.zamknij() })

// Dni sprzed ponad roku — dane demo sięgają ~2 miesięcy wstecz, więc te są puste.
const dzien = (n) => format(subDays(new Date(), n), 'yyyy-MM-dd')

// Otwiera formularz przez „+” i przełącza datę na dzień bez wpisu (wpis wstecz)
async function nowyDzien(strona, data) {
  await strona.locator('.hdr-btn.accent:visible').first().click()
  const pole = strona.locator('.mood-date input').first()
  await pole.fill(data); await pole.blur()
  await strona.waitForTimeout(150)
  // Dzień bez wpisu otwiera się od razu na nowej chwili
  assert.equal(await strona.locator('.mood-time input').count(), 1, 'nowy dzień powinien otworzyć formularz chwili')
}
const zapisz = (strona) => strona.locator('.mood-form-foot .mood-save').click()
const MIESIACE = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień']
// Przewija kalendarz nastroju (w przód albo w tył) do miesiąca daty i klika dzień
async function dzienWKalendarzu(strona, data) {
  const cel = new Date(data + 'T12:00:00')
  const celIdx = cel.getFullYear() * 12 + cel.getMonth()
  for (let i = 0; i < 40; i++) {
    const [mies, rok] = (await strona.locator('.mood-cal-title strong').innerText()).toLowerCase().split(/\s+/)
    const teraz = Number(rok) * 12 + MIESIACE.indexOf(mies)
    if (teraz === celIdx) break
    await strona.locator('.mood-cal-nav').nth(teraz > celIdx ? 0 : 1).click()
  }
  await strona.locator('.mood-cal-day', { hasText: new RegExp(`^${cel.getDate()}$`) }).first().click()
}

test('wpis wstecz trafia na wybrany dzień, a dzisiejszy wpis zostaje na miejscu', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'mood')
  // Najpierw dzisiejszy wpis (dane demo są losowe — dziś może go nie być)
  await strona.locator('.mood-quick button').nth(2).click()
  await zapisz(strona)
  const data = dzien(400)
  await nowyDzien(strona, data)
  await strona.locator('.mood-time input').fill('09:30')
  await strona.locator('.mood-face-btn').nth(4).click()
  await zapisz(strona)
  await dzienWKalendarzu(strona, data)
  const karta = strona.locator('.mood-day .mood-log')
  assert.equal(await karta.count(), 1, 'na wybranym dniu nie ma wpisu')
  assert.match(await karta.innerText(), /09:30/)
  // „+” otwierał dzisiejszy wpis — zmiana daty nie może go przenieść
  await dzienWKalendarzu(strona, format(new Date(), 'yyyy-MM-dd'))
  assert.equal(await strona.locator('.mood-day .mood-log').count(), 1, 'dzisiejszy wpis zniknął')
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('edycja wpisu: zmiana daty przenosi wpis na ten dzień, także przy zapisie od razu', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'mood')
  const stary = dzien(405), nowy = dzien(406)
  await nowyDzien(strona, stary)
  await strona.locator('.mood-time input').fill('08:15')
  await strona.locator('.mood-face-btn').nth(3).click()
  await zapisz(strona)
  await dzienWKalendarzu(strona, stary)
  await strona.locator('.mood-day .mood-log-open').first().click()
  const pole = strona.locator('.mood-date input').first()
  await pole.fill(nowy)
  // Zapis od razu po wyborze daty — bez wychodzenia z pola
  await strona.locator('.mood-form-foot .mood-save').click()
  await strona.waitForTimeout(200)
  await dzienWKalendarzu(strona, nowy)
  const karta = strona.locator('.mood-day .mood-log')
  assert.equal(await karta.count(), 1, 'wpis nie trafił na nowy dzień')
  assert.match(await karta.innerText(), /08:15/)
  await dzienWKalendarzu(strona, stary)
  assert.equal(await strona.locator('.mood-day .mood-log').count(), 0, 'wpis został na starym dniu')
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('edycja wpisu: przeniesienie na dzień z wpisem łączy chwile w jeden wpis', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'mood')
  const a = dzien(407), b = dzien(408)
  for (const [d, g] of [[a, '07:00'], [b, '21:00']]) {
    await nowyDzien(strona, d)
    await strona.locator('.mood-time input').fill(g)
    await strona.locator('.mood-face-btn').nth(2).click()
    await zapisz(strona)
  }
  await dzienWKalendarzu(strona, a)
  await strona.locator('.mood-day .mood-log-open').first().click()
  await strona.locator('.mood-date input').first().fill(b)
  assert.match(await strona.locator('.mood-day-bar-info').first().innerText(), /ma już wpis/)
  await strona.locator('.mood-form-foot .mood-save').click()
  await strona.waitForTimeout(200)
  await dzienWKalendarzu(strona, b)
  const karta = strona.locator('.mood-day .mood-log')
  assert.equal(await karta.count(), 1, 'dzień powinien mieć jeden wpis')
  const tekst = await karta.innerText()
  assert.match(tekst, /07:00/); assert.match(tekst, /21:00/)
  await dzienWKalendarzu(strona, a)
  assert.equal(await strona.locator('.mood-day .mood-log').count(), 0)
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('godzina wpisana ręcznie zapisuje się, także zmieniona w istniejącej chwili', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'mood')
  const d = dzien(409)
  await nowyDzien(strona, d)
  const pole = strona.locator('.mood-time input')
  await pole.click({ position: { x: 12, y: 15 } }) // segment godzin
  await strona.keyboard.type('1430')
  await strona.locator('.mood-face-btn').nth(1).click()
  await zapisz(strona)
  await dzienWKalendarzu(strona, d)
  assert.match(await strona.locator('.mood-day .mood-log').innerText(), /14:30/)
  // Zmiana godziny w zapisanej chwili
  await strona.locator('.mood-day .mood-log-open').first().click()
  await strona.locator('.mood-chwila-open').first().click()
  await strona.locator('.mood-time input').fill('16:45')
  await zapisz(strona)
  await strona.waitForTimeout(200)
  assert.match(await strona.locator('.mood-day .mood-log').innerText(), /16:45/)
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('dzień wpisu wpisany ręcznie nie wraca do dzisiejszego', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'mood', KOMPUTER)
  await strona.locator('.hdr-btn.accent:visible').first().click()
  const pole = strona.locator('.mood-date input').first()
  // Skasowanie fragmentu daty chwilowo opróżnia pole — wcześniej od razu wracała dzisiejsza.
  await pole.click({ position: { x: 30, y: 10 } })
  await strona.keyboard.press('Backspace')
  assert.equal(await pole.inputValue(), '', 'pole wróciło do dzisiejszej daty po skasowaniu fragmentu')
  const data = dzien(401)
  await pole.fill(data); await pole.blur(); await strona.waitForTimeout(150)
  assert.equal(await strona.locator('.mood-date input').first().inputValue(), data)
  // Niepełna data po wyjściu z pola wraca do obowiązującej, a formularz zostaje na tym dniu
  const pole2 = strona.locator('.mood-date input').first()
  await pole2.click({ position: { x: 30, y: 10 } })
  await strona.keyboard.press('Backspace'); await pole2.blur(); await strona.waitForTimeout(150)
  assert.equal(await strona.locator('.mood-date input').first().inputValue(), data)
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('dwie chwile jednego dnia: praca → złość rano, spotkanie → radość wieczorem', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'mood')
  const data = dzien(430)
  await nowyDzien(strona, data)
  // Rano
  await strona.locator('.mood-time input').fill('08:00')
  await strona.locator('.mood-face-btn').nth(1).click()
  await strona.locator('.emo-wheel g[role=button][aria-label^="Gniew"]').click()
  await strona.locator('.emo-level').nth(1).click()
  await strona.locator('.mood-part-head', { hasText: 'Co się działo' }).click()
  await strona.locator('.mood-chip', { hasText: /^praca$/ }).click()
  await strona.locator('.mood-foot-row .mood-btn-ghost').click()          // „Cały dzień”
  // Wieczór
  await strona.locator('.mood-chwila-add').click()
  await strona.locator('.mood-time input').fill('19:00')
  await strona.locator('.mood-face-btn').nth(4).click()
  await strona.locator('.emo-wheel g[role=button][aria-label^="Radość"]').click()
  await strona.locator('.emo-level').nth(1).click()
  await strona.locator('.mood-part-head', { hasText: 'Co się działo' }).click()
  await strona.locator('.mood-chip', { hasText: /^spotkanie$/ }).click()
  await zapisz(strona)

  await dzienWKalendarzu(strona, data)
  const chwile = strona.locator('.mood-day .mood-log-chwile li')
  assert.equal(await chwile.count(), 2, 'dzień powinien mieć dwie chwile w jednym wpisie')
  assert.equal(await strona.locator('.mood-day .mood-log').count(), 1, 'powstał drugi wpis zamiast chwili')
  const [rano, wieczor] = await chwile.allInnerTexts()
  assert.match(rano, /08:00[\s\S]*gniew[\s\S]*praca/)
  assert.match(wieczor, /19:00[\s\S]*radość[\s\S]*spotkanie/)
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('zmiana godziny chwili przestawia kolejność', async () => {
  const { strona } = await otworzModul(ctx, 'mood')
  const data = dzien(460)
  await nowyDzien(strona, data)
  await strona.locator('.mood-time input').fill('07:00')
  await strona.locator('.mood-face-btn').nth(2).click()
  await strona.locator('.mood-foot-row .mood-btn-ghost').click()
  await strona.locator('.mood-chwila-add').click()
  await strona.locator('.mood-time input').fill('12:00')
  await strona.locator('.mood-face-btn').nth(3).click()
  await strona.locator('.mood-foot-row .mood-btn-ghost').click()
  // Poranna chwila przesunięta na 22:00 — powinna spaść na koniec listy
  await strona.locator('.mood-chwila-open', { hasText: '07:00' }).click()
  await strona.locator('.mood-time input').fill('22:00')
  await strona.locator('.mood-foot-row .mood-btn-ghost').click()
  const godziny = await strona.locator('.mood-chwila-txt strong').allInnerTexts()
  assert.deepEqual(godziny.map(t => t.slice(0, 5)), ['12:00', '22:00'])
  await zapisz(strona)
  await strona.close()
})

test('spotkanie z osobą trafia do kalendarza, a wyłączone z niego znika', async () => {
  const { strona } = await otworzModul(ctx, 'mood')
  const data = dzien(490)
  await nowyDzien(strona, data)
  await strona.locator('.mood-face-btn').nth(3).click()
  await strona.locator('.mood-part-head', { hasText: 'Co się działo' }).click()
  await strona.locator('.mood-chip', { hasText: /^spotkanie$/ }).click()
  await strona.locator('.mood-part-head', { hasText: 'Z kim' }).click()
  const osoba = (await strona.locator('.mood-person').first().innerText()).trim()
  await strona.locator('.mood-person').first().click()
  await strona.locator('.mood-foot-row .mood-btn-ghost').click()
  await strona.locator('.mood-part-head', { hasText: 'Relacje' }).click()
  assert.ok(await strona.locator('.mood-switch input').isChecked(), '„spotkanie” powinno samo włączyć kalendarz')
  await zapisz(strona)

  // Wydarzenie sprawdzamy w danych demo — musi istnieć niezależnie od widoku kalendarza.
  const ileWBazie = () => strona.evaluate(async (o) => {
    const fs = await import('/src/demo/firestore.js')
    const snap = await fs.getDocs(fs.collection({}, 'users', 'demo-user', 'calendarEvents'))
    return snap.docs.filter(d => d.data().title === `Spotkanie: ${o}`).length
  }, osoba)
  assert.equal(await ileWBazie(), 1, 'brak spotkania w kalendarzu')

  await dzienWKalendarzu(strona, data)
  await strona.locator('.mood-day-add').click()
  await strona.locator('.mood-part-head', { hasText: 'Relacje' }).click()
  await strona.locator('.mood-switch').click()
  await zapisz(strona)
  assert.equal(await ileWBazie(), 0, 'po wyłączeniu spotkanie nadal jest w kalendarzu')
  await strona.close()
})

test('kolejny wpis tego samego dnia otwiera istniejący dzień, nie tworzy drugiego', async () => {
  const { strona } = await otworzModul(ctx, 'mood')
  await strona.locator('.mood-quick button').nth(1).click()
  await zapisz(strona)
  await strona.locator('.mood-quick button').nth(3).click()
  await zapisz(strona)
  assert.equal(await strona.locator('.mood-day .mood-log').count(), 1)
  await strona.close()
})

test('analiza: to, przy czym jest dobrze, ląduje w „pomaga”, a przy czym źle — w „szkodzi”', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'mood')
  // Dane demo nie mają „podróży” ani „natury” w ten sposób — dopisujemy po 4 wyraźne chwile
  const chwila = async (godz, buzka, czynnik) => {
    await strona.locator('.mood-time input').fill(godz)
    await strona.locator('.mood-face-btn').nth(buzka).click()
    await strona.locator('.mood-part-head', { hasText: 'Co się działo' }).click()
    await strona.locator('.mood-chip', { hasText: new RegExp(`^${czynnik}$`) }).click()
    await strona.locator('.mood-foot-row .mood-btn-ghost').click()
  }
  for (let d = 0; d < 4; d++) {
    await nowyDzien(strona, dzien(520 + d))
    await chwila('09:00', 4, 'podróż')
    await strona.locator('.mood-chwila-add').click()
    await chwila('15:00', 0, 'choroba')
    await zapisz(strona)
  }
  await strona.locator('.hdr-btn[aria-label="Analiza i statystyki"]:visible').first().click()
  await strona.waitForTimeout(400)
  const pomaga = await strona.locator('.wn-karta.plus').innerText()
  const szkodzi = await strona.locator('.wn-karta.minus').innerText()
  assert.match(pomaga, /podróż/, 'podróż (zawsze „świetnie”) nie trafiła do „pomaga”')
  assert.match(szkodzi, /choroba/, 'choroba (zawsze „okropny”) nie trafiła do „szkodzi”')
  assert.doesNotMatch(pomaga, /choroba/)
  assert.match(await strona.locator('.wn-head').innerText(), /Średnio|Brak wpisów/)
  assert.deepEqual(bledy, [])
  await strona.close()
})

// ── Wygląd: nic na siebie nie nachodzi i nic nie wystaje w bok ───────────────
const EKRANY = [
  ['Nastrój', async () => {}],
  ['Sen', async (s) => { await s.locator('.seg button', { hasText: 'Sen' }).click() }],
  ['Cykl', async (s) => { await s.locator('.seg button', { hasText: 'Cykl' }).click() }],
  ['Analiza', async (s) => { await s.locator('.hdr-btn[aria-label="Analiza i statystyki"]:visible').first().click() }],
  ['Formularz chwili', async (s) => {
    await s.locator('.hdr-btn.accent:visible').first().click()
    const nowa = s.locator('.mood-chwila-add')
    if (await nowa.count()) await nowa.click()
    await s.locator('.emo-wheel g[role=button]').nth(3).click()
  }],
  ['Formularz dnia', async (s) => {
    await s.locator('.hdr-btn.accent:visible').first().click()
    const wroc = s.locator('.mood-foot-row .mood-btn-ghost')
    if (await wroc.count()) { await s.locator('.mood-face-btn').nth(2).click(); await wroc.click() }
    for (const t of ['Relacje', 'Energia i ciało']) await s.locator('.mood-part-head', { hasText: t }).click()
  }],
]

for (const [rozmiar, nazwaR] of [[TELEFON, 'telefon'], [MALY_TELEFON, 'mały telefon'], [KOMPUTER, 'komputer']]) {
  for (const [ekran, wejdz] of EKRANY) {
    test(`wygląd · ${nazwaR} · ${ekran}`, async () => {
      const { strona, bledy } = await otworzModul(ctx, 'mood', rozmiar)
      await wejdz(strona)
      await strona.waitForTimeout(400)
      const zakres = (await strona.locator('.modal').count()) ? '.modal' : '.content, main, body'
      // Sprawdzamy kilka pozycji przewinięcia — nakładanie bywa dopiero niżej
      const problemy = new Set()
      for (let krok = 0; krok < 6; krok++) {
        for (const p of await nakladanie(strona, zakres)) problemy.add(p)
        const dalej = await przewin(strona)
        if (!dalej) break
        await strona.waitForTimeout(120)
      }
      assert.deepEqual([...problemy], [], 'elementy nachodzą na siebie')
      assert.equal(await wystajeWBok(strona), false, `strona wystaje w bok: ${(await coWystaje(strona)).join(', ')}`)
      assert.deepEqual(bledy, [])
      await strona.close()
    })
  }
}

test('sen: pobudka z godziną stoi w swoim miejscu nocy, „nie wiem” — w losowym', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'mood', MALY_TELEFON)
  await strona.locator('[role=tab]', { hasText: 'Sen' }).click()
  await strona.locator('.mood-btn-ghost', { hasText: 'Noc' }).click()
  await strona.locator('#sen-data').fill(dzien(2))
  await strona.locator('#sen-od').fill('23:00')
  await strona.locator('#sen-do').fill('07:00')
  await strona.locator('button[aria-label="Więcej pobudek"]').click()
  await strona.locator('button[aria-label="Więcej pobudek"]').click()
  await strona.locator('#sen-pobudka-0').fill('03:00')
  assert.equal(await strona.locator('.sleep-wake-nw.on').count(), 1, 'druga pobudka powinna zostać na „Nie wiem”')
  assert.deepEqual(await nakladanie(strona, '.modal'), [], 'formularz snu: elementy nachodzą na siebie')
  await strona.locator('.btn-save').click()
  await strona.waitForTimeout(500)
  // Lista pokazuje 4 najnowsze zapisy — przy losowych danych demo nasz może być niżej
  const starsze = strona.locator('.an-more', { hasText: 'Pokaż starsze' })
  if (await starsze.count()) await starsze.click()
  const wiersz = strona.locator('.sleep-row-main span', { hasText: '23:00–07:00' }).first()
  assert.match(await wiersz.innerText(), /pobudki: 2 \(03:00\)/)
  const kreski = await strona.evaluate(() => [...document.querySelectorAll('.sleep-night-bar[title="23:00–07:00"] i')].map(i => ({ left: parseFloat(i.style.left), nieznana: i.classList.contains('nieznana') })))
  const znana = kreski.find(k => !k.nieznana), losowa = kreski.find(k => k.nieznana)
  assert.equal(znana?.left, 50, '03:00 to połowa nocy 23:00–07:00')
  assert.ok(losowa && losowa.left > 0 && losowa.left < 100, 'pobudka bez godziny powinna stać gdzieś w środku nocy')
  assert.deepEqual(bledy, [])
  await strona.close()
})

// Dokumenty kolekcji z bazy demo — całe, żeby „Cofnij” dało się porównać co do pola.
const zBazy = (strona, kolekcja) => strona.evaluate(async (k) => {
  const fs = await import('/src/demo/firestore.js')
  const snap = await fs.getDocs(fs.collection({}, 'users', 'demo-user', k))
  return snap.docs.map(d => ({ id: d.id, ...JSON.parse(JSON.stringify(d.data())) })).sort((a, b) => a.id.localeCompare(b.id))
}, kolekcja)
const cofnij = (strona) => strona.locator('.toast-item').getByRole('button', { name: 'Cofnij' }).click()

test('usunięty wpis znika razem ze spotkaniem, a „Cofnij” przywraca oba', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'mood')
  const data = dzien(495)
  await nowyDzien(strona, data)
  await strona.locator('.mood-face-btn').nth(3).click()
  await strona.locator('.mood-part-head', { hasText: 'Co się działo' }).click()
  await strona.locator('.mood-chip', { hasText: /^spotkanie$/ }).click()
  await strona.locator('.mood-part-head', { hasText: 'Z kim' }).click()
  await strona.locator('.mood-person').first().click()
  await zapisz(strona)
  await dzienWKalendarzu(strona, data)
  const wpisy = await zBazy(strona, 'moodLogs'), wydarzenia = await zBazy(strona, 'calendarEvents')
  const wpis = wpisy.find(w => w.date === data)
  assert.ok(wpis?.eventId, 'wpis nie założył spotkania')

  await strona.locator('.mood-day').getByRole('button', { name: 'Usuń wpis' }).click()
  await strona.getByText('Usunięto wpis nastroju i spotkanie z kalendarza').waitFor()
  assert.ok(!(await zBazy(strona, 'moodLogs')).some(w => w.id === wpis.id), 'wpis został w bazie')
  assert.ok(!(await zBazy(strona, 'calendarEvents')).some(w => w.id === wpis.eventId), 'spotkanie zostało w kalendarzu')

  await cofnij(strona)
  await strona.locator('.mood-day .mood-log').waitFor()
  assert.deepEqual(await zBazy(strona, 'moodLogs'), wpisy)
  assert.deepEqual(await zBazy(strona, 'calendarEvents'), wydarzenia)

  // Spotkanie skasowane wcześniej w kalendarzu nie blokuje usunięcia ani nie „ożywa”.
  await strona.evaluate(async (id) => {
    const fs = await import('/src/demo/firestore.js')
    await fs.deleteDoc(fs.doc({}, 'users', 'demo-user', 'calendarEvents', id))
  }, wpis.eventId)
  await strona.locator('.mood-day').getByRole('button', { name: 'Usuń wpis' }).click()
  await cofnij(strona)
  await strona.locator('.mood-day .mood-log').waitFor()
  assert.deepEqual(await zBazy(strona, 'moodLogs'), wpisy)
  assert.ok(!(await zBazy(strona, 'calendarEvents')).some(w => w.id === wpis.eventId))
  assert.deepEqual(bledy, [])
  await strona.close()
})

test('Sen i Cykl: usunięty zapis wraca po „Cofnij”', async () => {
  const { strona, bledy } = await otworzModul(ctx, 'mood')
  for (const [zakladka, kolekcja, przycisk] of [['Sen', 'sleepLogs', 'Usuń zapis'], ['Cykl', 'cycleLogs', 'Usuń okres']]) {
    await strona.getByRole('tab', { name: zakladka }).click()
    const przed = await zBazy(strona, kolekcja)
    const kosz = strona.getByRole('button', { name: przycisk }).first()
    if (!(await kosz.isVisible().catch(() => false))) await strona.getByText('Historia', { exact: false }).first().click()
    await kosz.click()
    await strona.locator('.toast-item').getByRole('button', { name: 'Cofnij' }).waitFor()
    assert.equal((await zBazy(strona, kolekcja)).length, przed.length - 1, `${zakladka}: nic nie zniknęło`)
    await cofnij(strona)
    await strona.waitForTimeout(300)
    assert.deepEqual(await zBazy(strona, kolekcja), przed, `${zakladka}: nie wróciło to samo`)
  }
  assert.deepEqual(bledy, [])
  await strona.close()
})

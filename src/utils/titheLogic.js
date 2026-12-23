// Czysta logika Dziesięciny (patrz test/titheLogic.test.js).
//
// Jak to działa po zmianie:
//  * dziesięcinę włącza się w ustawieniach modułu i samemu ustawia procent,
//  * podstawy NIE liczymy z wybranych kategorii przychodu — przy każdym
//    przychodzie zaznacza się „wliczyć do dziesięciny" (pole `tithe: true`),
//  * zaznaczone przychody zbierają się w pulę; po oddaniu dziesięciny
//    dostają `titheSettledAt` i znikają z puli (zaczyna się od zera).

import { inPLN } from './moneyFlow.js'

export const DEFAULT_PERCENT = 10
export const TITHE_CATEGORY_ID = 'dziesiecina'
export const TITHE_CATEGORY = {
  id: TITHE_CATEGORY_ID, label: 'Dziesięcina', icon: 'IcCross', color: '#C97A55',
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100

// Ustawienia z Firestore bywają niepełne albo z ręcznie wpisanym procentem —
// domykamy je do sensownego zakresu, żeby UI nigdy nie dostał NaN.
export function normalizeTitheSettings(raw) {
  const pct = Number(raw?.percent)
  const carry = Number(raw?.carryOver)
  return {
    enabled: raw?.enabled === true,
    percent: Number.isFinite(pct) && pct > 0 && pct <= 100 ? pct : DEFAULT_PERCENT,
    // Reszta z poprzedniego rozliczenia: dodatnia = niedopłata do nadrobienia,
    // ujemna = nadpłata, która pomniejszy następną dziesięcinę.
    carryOver: Number.isFinite(carry) ? round2(carry) : 0,
  }
}

// Czy przychód wchodzi do puli: zaznaczony i jeszcze nierozliczony.
export const countsToTithe = (t) =>
  t?.type === 'income' && t?.tithe === true && !t?.titheSettledAt

// Pula: nierozliczone, zaznaczone przychody. Podstawa w walucie głównej —
// 100 € to nie 100 zł.
export function tithePool(transactions = []) {
  const items = transactions.filter(countsToTithe)
  return {
    items,
    count: items.length,
    base: round2(items.reduce((s, t) => s + inPLN(t), 0)),
  }
}

// Kwota do oddania przy danym procencie.
export const titheDue = (base, percent) =>
  round2((Number(base) || 0) * ((Number(percent) || 0) / 100))

// Do oddania łącznie: dziesięcina z puli plus reszta z poprzedniego razu.
// Nigdy poniżej zera — nadpłata nie zamienia się w „dług" aplikacji wobec Ciebie,
// tylko czeka w carryOver na kolejne rozliczenie.
export const titheTotalDue = (base, percent, carryOver = 0) =>
  Math.max(0, round2(titheDue(base, percent) + (Number(carryOver) || 0)))

// Reszta po wpłacie. Zapłacone mniej → dopłata zostaje na później;
// zapłacone więcej → ujemna reszta pomniejszy następną dziesięcinę.
// Dzięki temu niedopłata nie znika po cichu razem z wyczyszczoną pulą.
export const nextCarryOver = (due, paid) =>
  round2((Number(due) || 0) - (Number(paid) || 0))

// Ile już oddano z bieżącej puli (wpłaty po ostatnim rozliczeniu). Podajemy
// jawnie listę wydatków w kategorii dziesięcina — widok filtruje je po dacie.
export const sumPaid = (payments = []) =>
  round2(payments.reduce((s, t) => s + (Number(t.amount) || 0), 0))

// Postęp 0–100. Gdy nie ma z czego płacić, pokazujemy 0 — nie 100 —
// bo „nic do oddania" to nie to samo co „oddane".
export function titheProgress(due, paid) {
  if (!(due > 0)) return 0
  return Math.max(0, Math.min(100, Math.round((paid / due) * 100)))
}

// Kategoria „Dziesięcina" dopisuje się sama, gdy funkcja zostanie włączona —
// bez niej nie byłoby jak zaksięgować wpłaty.
export function ensureTitheCategory(categories = []) {
  return categories.some(c => c.id === TITHE_CATEGORY_ID)
    ? categories
    : [...categories, TITHE_CATEGORY]
}

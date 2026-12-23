import { isTransfer } from './categories.js'
import { convert, getCurrencyCode, parseAmount } from './currency.js'
import { inPLN } from './moneyFlow.js'

// Miesięczne limity wydatków na kategorie (settings/budgetLimits).
// Dokument: { limits: { [categoryId]: kwota }, currency: waluta tych kwot }.

/** Od tylu procent limitu pasek ostrzega. */
export const PROG_OSTRZEZENIA = 80

/** Limity z dokumentu w bieżącej walucie głównej; śmieci odpadają. */
export function odczytajLimity(dokument) {
  const waluta = dokument?.currency || 'PLN'
  return Object.fromEntries(Object.entries(dokument?.limits || {})
    .map(([id, v]) => [id, Math.round(convert(v, waluta) * 100) / 100])
    .filter(([, v]) => v > 0))
}

/** Dokument do zapisu z pól formularza ({ id: 'wpisany tekst' }). Puste = brak limitu. */
export function limityDoZapisu(pola) {
  const limits = {}
  const bledne = []
  for (const [id, tekst] of Object.entries(pola)) {
    if (!String(tekst).trim()) continue
    const kwota = parseAmount(tekst)
    if (kwota > 0) limits[id] = kwota
    else bledne.push(id)
  }
  return { dokument: { limits, currency: getCurrencyCode() }, bledne }
}

/**
 * Stan limitów dla transakcji jednego miesiąca, od najbardziej wykorzystanego.
 * @returns {{ id, nazwa, limit, wydane, zostalo, pct, stan: 'ok'|'blisko'|'ponad' }[]}
 */
export function stanLimitow(limity, transakcje, kategorie) {
  const wydane = {}
  for (const t of transakcje) {
    if (t.type !== 'expense' || isTransfer(t)) continue
    wydane[t.categoryId] = (wydane[t.categoryId] || 0) + inPLN(t)
  }
  return Object.entries(limity)
    .map(([id, limit]) => ({ kategoria: kategorie.find(k => k.id === id), id, limit, ile: wydane[id] || 0 }))
    .filter(l => l.kategoria) // limit skasowanej kategorii nie ma czego pilnować
    .map(({ kategoria, id, limit, ile }) => {
      const pct = Math.round((ile / limit) * 100)
      return {
        id, nazwa: kategoria.label, limit, wydane: ile, zostalo: limit - ile, pct,
        stan: ile > limit ? 'ponad' : pct >= PROG_OSTRZEZENIA ? 'blisko' : 'ok',
      }
    })
    .sort((a, b) => b.pct - a.pct || a.nazwa.localeCompare(b.nazwa, 'pl'))
}

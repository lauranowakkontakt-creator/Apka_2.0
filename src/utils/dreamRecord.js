import { bestPersonMatch, dreamCategoryIds, parseMentions, parseSymbols, symbolForms } from './dreamLogic.js'
import { cleanDiagram, cleanMindMap } from './dreamForms.js'
import { dreamKindIds } from './dreamJackson.js'

// Sen jako dane: co trzyma formularz i co trafia do bazy. Bez Firebase i Reacta.
//
// Jedna lista pól dla wszystkiego — formularza, szkicu, zapisu i „Cofnij".
// Wcześniej każde z tych miejsc wyliczało pola osobno i łatwo było któreś zgubić.

const TEKSTY = ['title', 'text', 'interpretation', 'context', 'mainElement', 'numbers',
  'application', 'story', 'storyMoral', 'spiral']
const WYBORY = ['position', 'origin', 'sphere', 'vividness', 'wakeTime']
const LISTY = ['emotions', 'peopleIds', 'symbolIds', 'atmosphere', 'elements', 'colors', 'beforeSleep']

const lista = (v) => (Array.isArray(v) ? v.filter(x => x != null) : [])

/** Komplet pól formularza z zapisanego snu (albo z niczego — wtedy pusty). */
export function polaSnu(sen, dzis) {
  const pola = { date: sen?.date || dzis }
  for (const k of [...TEKSTY, ...WYBORY]) pola[k] = sen?.[k] ?? ''
  for (const k of LISTY) pola[k] = lista(sen?.[k])
  pola.categories = lista(dreamCategoryIds(sen))
  pola.kinds = lista(dreamKindIds(sen))
  pola.mindMap = sen?.mindMap ?? null
  pola.diagram = lista(sen?.diagram)
  return pola
}

/** Czy jest co zapisywać — wystarczy dowolny opis snu, nie tylko tytuł i treść. */
export const maTresc = (pola) =>
  ['title', 'text', 'interpretation', 'story', 'spiral'].some(k => pola[k].trim()) ||
  !!cleanMindMap(pola.mindMap) || !!cleanDiagram(pola.diagram)?.length

/** Dokument do bazy: bez `undefined`, na które Firestore odpowiada błędem. */
export function senDoZapisu(pola, people = [], symbols = []) {
  const dane = { date: pola.date }
  for (const k of TEKSTY) dane[k] = pola[k].trim()
  for (const k of WYBORY) dane[k] = pola[k] || null
  for (const k of LISTY) dane[k] = [...new Set(pola[k])]
  return {
    ...dane,
    symbolIds: [...new Set([...pola.symbolIds, ...parseSymbols(pola.text, symbols)])],
    mentionIds: parseMentions(pola.text, people),
    categories: pola.categories,
    category: pola.categories[0] || null,
    kinds: pola.kinds,
    mindMap: cleanMindMap(pola.mindMap),
    diagram: cleanDiagram(pola.diagram),
  }
}

const TAG = /#([\p{L}\p{N}]+)/gu

/** Symbole wpisane ręcznie po krzyżyku, których nie ma jeszcze w spisie. */
export function noweTagi(text, symbols = []) {
  const formy = symbols.flatMap(symbolForms).map(f => f.toLowerCase())
  const nowe = new Map()
  for (const m of (text || '').matchAll(TAG)) {
    const slowo = m[1]
    if (!/\p{L}/u.test(slowo)) continue // „#1" to numer, nie symbol
    if (/[\p{L}\p{N}]/u.test(text[m.index - 1] || '')) continue // krzyżyk w środku słowa
    const reszta = text.slice(m.index + 1).toLowerCase()
    const znany = formy.some(f => reszta.startsWith(f) && !/[\p{L}\p{N}]/u.test(reszta[f.length] || ''))
    if (!znany && !nowe.has(slowo.toLowerCase())) nowe.set(slowo.toLowerCase(), slowo)
  }
  return [...nowe.values()]
}

/** Treść bez krzyżyka przy odpiętym symbolu — inaczej zapis przypiąłby go z powrotem. */
export function odepnijWTresci(text, symbol) {
  return symbolForms(symbol).sort((a, b) => b.length - a.length).reduce((t, f) => {
    const esc = f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return t.replace(new RegExp(`#(${esc})(?![\\p{L}\\p{N}])`, 'giu'), '$1')
  }, text)
}

/** Symbol o tej nazwie albo formie (bez względu na wielkość liter). */
export const znajdzSymbol = (symbols, nazwa) => {
  const n = (nazwa || '').trim().toLowerCase()
  return symbols.find(s => symbolForms(s).some(f => f.toLowerCase() === n))
}

/**
 * Czy wpisana forma (np. odmienione „Manueli") jest już rozpoznawana jako ta osoba.
 * Ksywkę zapisujemy tylko dla form, których dopasowanie nie zna.
 */
export function formaZnana(person, wpisane) {
  const m = bestPersonMatch(wpisane.toLowerCase(), [person])
  return !!m && m.len === wpisane.length
}

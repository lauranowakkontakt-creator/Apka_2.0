// Szukanie we wszystkich modułach naraz. Tu jest opis, gdzie szukać i jak
// podpisać wynik; pobieranie danych siedzi w SzukajWszedzie.jsx.

/** Małe litery bez ogonków: „Żółć” → „zolc”. */
export const uprosc = (s) => String(s ?? '').toLowerCase().replaceAll('ł', 'l').normalize('NFD').replace(/\p{M}/gu, '')

const dzienZ = (d) => {
  if (typeof d === 'string') return d
  const data = d?.toDate?.()
  return data ? `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}` : null
}

export const ZRODLA = [
  { kolekcja: 'transactions', modul: 'budget', tytul: d => d.description || d.category || 'Transakcja', pola: d => [d.description, d.category, d.subcategoryLabel, d.subsubcategoryLabel, d.amount] },
  { kolekcja: 'regularPayments', modul: 'budget', tytul: d => d.name, pola: d => [d.name, d.category] },
  { kolekcja: 'habits', modul: 'habits', tytul: d => d.name, pola: d => [d.name] },
  { kolekcja: 'todos', modul: 'todo', tytul: d => d.title, data: d => d.dueDate, pola: d => [d.title, d.note, ...(d.subtasks || []).map(s => s.title)] },
  { kolekcja: 'calendarEvents', modul: 'calendar', tytul: d => d.title, pola: d => [d.title, d.note, d.personName, d.who] },
  { kolekcja: 'prayerIntentions', modul: 'prayer', tytul: d => d.title, pola: d => [d.title, d.note, ...(d.tags || []), ...(d.checklist || []).map(p => p.text), ...(d.notes || []).map(n => n.text)] },
  { kolekcja: 'bibleNotes', modul: 'bible', tytul: d => d.text, pola: d => [d.text] },
  { kolekcja: 'calendarPeople', modul: 'people', tytul: d => d.name, pola: d => [d.name, d.note, d.info] },
  { kolekcja: 'dreams', modul: 'dream', tytul: d => d.title || d.text || 'Sen', pola: d => [d.title, d.text, d.interpretation] },
  { kolekcja: 'dreamSymbols', modul: 'dream', tytul: d => d.name, pola: d => [d.name, d.meaning] },
  { kolekcja: 'gratitude', modul: 'gratitude', tytul: d => d.text, pola: d => [d.text] },
  { kolekcja: 'remembrances', modul: 'wspomnik', tytul: d => d.title, pola: d => [d.title, d.text, d.verse] },
  { kolekcja: 'moodLogs', modul: 'mood', tytul: d => d.note || d.moodLabel || 'Nastrój', pola: d => [d.note, d.moodLabel, ...(d.emotions || []), ...(d.factors || [])] },
  { kolekcja: 'carRepairs', modul: 'auto', tytul: d => d.title, pola: d => [d.title, d.note] },
  { kolekcja: 'iplZabiegi', modul: 'ipl', tytul: d => d.note || 'Zabieg', pola: d => [d.note] },
]

export const MIN_ZNAKOW = 2

/** Dokument → pozycja indeksu z gotowym uproszczonym tekstem. */
export const doIndeksu = (zrodlo, dok) => ({
  id: dok.id, kolekcja: zrodlo.kolekcja, modul: zrodlo.modul,
  tytul: String(zrodlo.tytul(dok) || 'Bez nazwy'),
  data: dzienZ(zrodlo.data ? zrodlo.data(dok) : dok.date),
  tekst: uprosc(zrodlo.pola(dok).filter(p => p != null && p !== '').join(' \n ')),
})

/** Pozycje zawierające WSZYSTKIE wpisane słowa; trafienie w tytule wyżej, potem nowsze. */
export function szukaj(indeks, fraza) {
  const slowa = uprosc(fraza).split(/\s+/).filter(Boolean)
  if (slowa.join('').length < MIN_ZNAKOW) return []
  return indeks
    .filter(p => slowa.every(s => p.tekst.includes(s)))
    .map(p => ({ ...p, wTytule: slowa.every(s => uprosc(p.tytul).includes(s)) }))
    .sort((a, b) => Number(b.wTytule) - Number(a.wTytule) || (b.data || '').localeCompare(a.data || ''))
}

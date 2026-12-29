// Auto — czysta logika do testów: spalanie, koszty, terminy.
//
// Tankowanie: { date: 'yyyy-MM-dd', fuel: 'lpg' | 'pb' | 'on', liters, price
//               (zł za całość, już PO rabacie), odometer (km, może być null),
//               full: bool, carId, listPrice (cena z dystrybutora zł/l albo
//               null), discount (albo null), discountType }
// Naprawa:    { date, title, cost, odometer, carId }
//
// Auto na gaz jeździ na dwóch paliwach naraz (gaz + trochę benzyny na rozruch),
// więc każde paliwo liczymy osobno, ale na ten sam dystans: „9,8 l gazu
// i 0,9 l benzyny na 100 km”.

import { naprawRok } from './dataTekst.js'

export const PALIWA = [
  { id: 'lpg', label: 'Gaz (LPG)', krotko: 'LPG', color: '#5BB6D9' },
  { id: 'pb',  label: 'Benzyna',   krotko: 'Pb',  color: '#E0B15A' },
  { id: 'on',  label: 'Diesel',    krotko: 'ON',  color: '#8FB56A' },
]
export const paliwo = (id) => PALIWA.find(p => p.id === id) || PALIWA[0]

const liczba = (v) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v)
  return Number.isFinite(n) ? n : 0
}
const zLicznikiem = (t) => liczba(t?.odometer) > 0
// Kolejność jazdy: po liczniku, a przy tym samym liczniku — po dacie.
const poLiczniku = (a, b) => liczba(a.odometer) - liczba(b.odometer) || String(a.date).localeCompare(String(b.date))

// ── Auta ─────────────────────────────────────────────────────────────────────
// Wszystkie auta siedzą w jednym dokumencie settings/car:
//   { auta: { [id]: { name, kolor, nadwozie, naped, domyslne, … } }, glowne: id }
// Mapa, a nie tablica — zapis z `merge` rusza wtedy tylko zmienione auto.
// Dawniej było jedno auto z polami wprost w dokumencie. Taki dokument czytamy
// jako auto PIERWSZE i do niego należą też wpisy bez `carId`.
export const PIERWSZE = 'auto1'

export const NAPEDY = [
  { id: 'pb',  label: 'Benzyna',       paliwa: ['pb'] },
  { id: 'on',  label: 'Diesel',        paliwa: ['on'] },
  { id: 'lpg', label: 'Gaz (LPG)',     paliwa: ['lpg', 'pb'] },
]

const POLA_AUTA = ['name', 'plate', 'year', 'ocDo', 'przegladDo', 'acDo', 'notes']
const dawneAuto = (u) => Object.fromEntries(POLA_AUTA.filter(p => u?.[p]).map(p => [p, u[p]]))
const maAuta = (u) => Object.keys(u?.auta || {}).length > 0

const zDatami = (a) => ({ ...a, ...Object.fromEntries(['ocDo', 'przegladDo', 'acDo'].filter(p => a[p]).map(p => [p, naprawRok(a[p])])) })

/** Auta w kolejności dodania; zawsze co najmniej jedno. */
export function listaAut(ustawienia) {
  if (!maAuta(ustawienia)) return [zDatami({ id: PIERWSZE, ...dawneAuto(ustawienia) })]
  return Object.entries(ustawienia.auta)
    .map(([id, a]) => zDatami({ ...a, id }))
    .sort((a, b) => (a.dodano || 0) - (b.dodano || 0) || a.id.localeCompare(b.id))
}
export const nazwaAuta = (a) => a?.name || 'Moje auto'

/** Auto główne: wybrane przez użytkownika, a bez wyboru pierwsze z listy. */
export function glowneAuto(ustawienia) {
  const auta = listaAut(ustawienia)
  return auta.find(a => a.id === ustawienia?.glowne) || auta[0]
}

/** Do zapisu z `merge`: zmienione auto, a przy pierwszym zapisie także dawne. */
export function zapisAuta(ustawienia, id, dane) {
  const dawne = maAuta(ustawienia) || id === PIERWSZE ? {} : { [PIERWSZE]: { ...dawneAuto(ustawienia), dodano: 0 } }
  return { auta: { ...dawne, [id]: dane } }
}

/** Wpisy (tankowania albo naprawy) jednego auta. Bezpańskie idą do głównego. */
export function wpisyAuta(wpisy, autoId, ustawienia) {
  const idAut = new Set(listaAut(ustawienia).map(a => a.id))
  const glowne = glowneAuto(ustawienia).id
  return (wpisy || []).filter(w => {
    const id = w.carId || PIERWSZE
    return (idAut.has(id) ? id : glowne) === autoId
  })
}

/** Paliwa, które można wlać do auta. Bez ustawionego napędu — wszystkie. */
export function paliwaAuta(auto) {
  const naped = NAPEDY.find(n => n.id === auto?.naped)
  return naped ? naped.paliwa : PALIWA.map(p => p.id)
}

/** Paliwo zaznaczone na start w nowym tankowaniu. */
export function domyslnePaliwo(auto, ostatnie) {
  const mozliwe = paliwaAuta(auto)
  return [auto?.domyslne, ostatnie].find(p => mozliwe.includes(p)) || (auto?.naped ? mozliwe[0] : 'pb')
}

/** Paliwa do pokazania w statystykach: z napędu i z tego, co już wlano. */
export function paliwaWStatystykach(auto, tankowania) {
  const uzyte = new Set((tankowania || []).map(t => t.fuel))
  if (auto?.naped) paliwaAuta(auto).forEach(p => uzyte.add(p))
  return PALIWA.filter(p => !uzyte.size || uzyte.has(p.id))
}

// ── Rabat ────────────────────────────────────────────────────────────────────
export const RABATY = [
  { id: 'litr',    label: 'zł na litrze' },
  { id: 'kwota',   label: 'zł razem' },
  { id: 'procent', label: '%' },
]
const grosze = (n) => Math.round((n + Number.EPSILON) * 100) / 100

/** Ile złotych dał rabat (0, gdy go nie było albo nie da się policzyć). */
export function kwotaRabatu(t) {
  const r = liczba(t?.discount), l = liczba(t?.liters)
  if (r <= 0) return 0
  if (t.discountType === 'kwota') return grosze(r)
  if (t.discountType === 'procent') return grosze(liczba(t.listPrice) * l * r / 100)
  return grosze(r * l)
}

/** Do zapłaty z ceny na dystrybutorze i rabatu; null bez litrów lub ceny. */
export function doZaplaty(t) {
  const l = liczba(t?.liters), c = liczba(t?.listPrice)
  return l > 0 && c > 0 ? Math.max(0, grosze(grosze(l * c) - kwotaRabatu(t))) : null
}

/** Cena za litr tankowania (zł/l) albo null, gdy brakuje danych. */
export function cenaZaLitr(t) {
  const l = liczba(t?.liters), c = liczba(t?.price)
  return l > 0 && c > 0 ? c / l : null
}

/**
 * Spalanie jednego paliwa metodą „od pełna do pełna”.
 *
 * Zwraca { srednie, odcinki, szacunkowe, km, litry }:
 * - `odcinki`: dla każdego tankowania do pełna (poza pierwszym) — ile litrów
 *   wlano od poprzedniego pełnego baku i na ilu kilometrach. Tankowania
 *   „nie do pełna” po drodze doliczają się do najbliższego pełnego.
 * - `srednie`: wszystkie litry z odcinków / wszystkie kilometry × 100.
 * - `szacunkowe`: true, gdy pełnych tankowań jest mniej niż dwa i liczymy
 *   między pierwszym a ostatnim tankowaniem w ogóle (mniej dokładne, bo nie
 *   wiemy, ile zostało w baku).
 */
export function spalanie(tankowania, fuel) {
  const lista = (tankowania || []).filter(t => t.fuel === fuel && zLicznikiem(t) && liczba(t.liters) > 0).sort(poLiczniku)
  const pusto = { srednie: null, odcinki: [], szacunkowe: false, km: 0, litry: 0 }
  if (lista.length < 2) return pusto

  const pelne = lista.filter(t => t.full)
  const szacunkowe = pelne.length < 2
  const kotwice = szacunkowe ? [lista[0], lista[lista.length - 1]] : pelne

  const odcinki = []
  for (let i = 1; i < kotwice.length; i++) {
    const od = kotwice[i - 1], doo = kotwice[i]
    const km = liczba(doo.odometer) - liczba(od.odometer)
    if (km <= 0) continue
    // Litry wlane PO poprzedniej kotwicy, łącznie z bieżącą
    const litry = lista
      .filter(t => (poLiczniku(t, od) > 0 || t === doo) && poLiczniku(t, doo) <= 0 && t !== od)
      .reduce((s, t) => s + liczba(t.liters), 0)
    odcinki.push({ id: doo.id, date: doo.date, km, litry, na100: (litry / km) * 100 })
  }
  const km = odcinki.reduce((s, o) => s + o.km, 0)
  const litry = odcinki.reduce((s, o) => s + o.litry, 0)
  return { srednie: km > 0 ? (litry / km) * 100 : null, odcinki, szacunkowe, km, litry }
}

/** Spalanie przypisane do konkretnego tankowania (id → l/100 km) — do listy. */
export function spalaniePoTankowaniu(tankowania) {
  const mapa = {}
  for (const p of PALIWA) for (const o of spalanie(tankowania, p.id).odcinki) if (o.id) mapa[o.id] = o.na100
  return mapa
}

/**
 * Koszt paliwa na 100 km (wszystkie paliwa razem). Tankowania przy najniższym
 * stanie licznika tylko wyznaczają punkt startu, więc ich kosztu nie liczymy.
 */
export function kosztNa100(tankowania) {
  const lista = (tankowania || []).filter(zLicznikiem).sort(poLiczniku)
  if (lista.length < 2) return null
  const km = liczba(lista[lista.length - 1].odometer) - liczba(lista[0].odometer)
  if (km <= 0) return null
  // Wszystko zatankowane na starcie (ten sam licznik co pierwszy wpis) to punkt wyjścia
  const start = liczba(lista[0].odometer)
  const koszt = lista.filter(t => liczba(t.odometer) > start).reduce((s, t) => s + liczba(t.price), 0)
  return (koszt / km) * 100
}

/** Suma wydatków w miesiącu 'yyyy-MM' (tankowania albo naprawy). */
export function wydatkiMiesiaca(pozycje, miesiac, pole = 'price') {
  return (pozycje || []).filter(p => String(p.date || '').startsWith(miesiac)).reduce((s, p) => s + liczba(p[pole]), 0)
}

/** Najwyższy znany stan licznika z tankowań i napraw (albo null). */
export function ostatniLicznik(tankowania, naprawy) {
  const wszystkie = [...(tankowania || []), ...(naprawy || [])].map(x => liczba(x.odometer)).filter(n => n > 0)
  return wszystkie.length ? Math.max(...wszystkie) : null
}

/** Kilometry przejechane między pierwszym a ostatnim wpisem z licznikiem. */
export function przejechane(tankowania) {
  const l = (tankowania || []).filter(zLicznikiem).map(t => liczba(t.odometer))
  return l.length >= 2 ? Math.max(...l) - Math.min(...l) : 0
}

// ── Statystyki ───────────────────────────────────────────────────────────────
const jestData = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '')
const wgDaty = (a, b) => a.date.localeCompare(b.date)

/** Ceny za litr jednego paliwa w czasie (po rabacie): [{ id, date, v }]. */
export function cenyWCzasie(tankowania, fuel) {
  return (tankowania || []).filter(t => t.fuel === fuel && jestData(t.date) && cenaZaLitr(t))
    .map(t => ({ id: t.id, date: t.date, v: grosze(cenaZaLitr(t)) })).sort(wgDaty)
}

/** Spalanie jednego paliwa w czasie: [{ id, date, v, km }]. */
export function spalanieWCzasie(tankowania, fuel) {
  return spalanie(tankowania, fuel).odcinki.filter(o => jestData(o.date))
    .map(o => ({ id: o.id, date: o.date, v: o.na100, km: o.km })).sort(wgDaty)
}

/**
 * Kilometry rozłożone na dni: między dwoma odczytami licznika po równo, żeby
 * trasa z przełomu miesięcy nie wpadła w całości do jednego z nich.
 * Zwraca [{ klucz: 'yyyy-MM-dd', wartosc }]. Cofnięty licznik pomijamy.
 */
export function kilometryDni(tankowania, naprawy) {
  const odczyty = new Map()
  for (const w of [...(tankowania || []), ...(naprawy || [])]) {
    if (jestData(w.date) && zLicznikiem(w)) odczyty.set(w.date, Math.max(odczyty.get(w.date) || 0, liczba(w.odometer)))
  }
  const lista = [...odczyty].map(([date, km]) => ({ date, km })).sort(wgDaty)
  const out = []
  let od = lista[0]
  for (const doo of lista.slice(1)) {
    const km = doo.km - od.km
    if (km < 0) continue
    const start = Date.parse(od.date), ile = Math.round((Date.parse(doo.date) - start) / 86400000)
    for (let i = 1; i <= ile; i++) out.push({ klucz: new Date(start + i * 86400000).toISOString().slice(0, 10), wartosc: km / ile })
    od = doo
  }
  return out
}

/** Rok w liczbach: wydatki, litry, rabaty, kilometry i koszt jednego kilometra. */
export function rokAuta(tankowania, naprawy, rok) {
  const wRoku = (d) => String(d || '').startsWith(`${rok}-`)
  const t = (tankowania || []).filter(x => wRoku(x.date)), n = (naprawy || []).filter(x => wRoku(x.date))
  const suma = (lista, f) => lista.reduce((s, x) => s + f(x), 0)
  const paliwoZl = suma(t, x => liczba(x.price)), naprawyZl = suma(n, x => liczba(x.cost))
  const km = Math.round(suma(kilometryDni(tankowania, naprawy).filter(d => wRoku(d.klucz)), d => d.wartosc))
  return {
    paliwo: paliwoZl, naprawy: naprawyZl, razem: paliwoZl + naprawyZl, km, tankowan: t.length,
    litry: suma(t, x => liczba(x.liters)), rabaty: suma(t, kwotaRabatu),
    zaKm: km > 0 ? (paliwoZl + naprawyZl) / km : null,
  }
}

/**
 * Termin (OC, przegląd…): ile dni zostało i jak pilny jest.
 * stan: 'brak' (nie ustawiono) | 'ok' | 'blisko' (≤ 30 dni) | 'po' (minął).
 */
export function terminInfo(data, dzis) {
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return { stan: 'brak', dni: null, opis: 'nie ustawiono' }
  const ms = new Date(data + 'T12:00:00') - new Date(dzis + 'T12:00:00')
  const dni = Math.round(ms / 86400000)
  if (dni < 0) return { stan: 'po', dni, opis: dni === -1 ? 'minął wczoraj' : `minął ${-dni} dni temu` }
  if (dni === 0) return { stan: 'blisko', dni, opis: 'kończy się dziś' }
  if (dni === 1) return { stan: 'blisko', dni, opis: 'kończy się jutro' }
  return { stan: dni <= 30 ? 'blisko' : 'ok', dni, opis: `za ${dni} dni` }
}

/** Terminy auta z ustawień, najpilniejsze pierwsze. */
export const POLA_TERMINOW = [
  { pole: 'ocDo',       label: 'OC' },
  { pole: 'przegladDo', label: 'Przegląd' },
  { pole: 'acDo',       label: 'AC' },
]
const WAGA = { po: 0, blisko: 1, ok: 2, brak: 3 }
const najpilniejsze = (a, b) => WAGA[a.stan] - WAGA[b.stan] || (a.dni ?? 0) - (b.dni ?? 0)
export function terminyAuta(ustawienia, dzis) {
  return POLA_TERMINOW
    .map(p => ({ ...p, data: ustawienia?.[p.pole] || '', ...terminInfo(ustawienia?.[p.pole], dzis) }))
    .sort(najpilniejsze)
}

/** Terminy wszystkich aut; przy kilku autach etykieta mówi, którego dotyczą. */
export function terminyWszystkich(ustawienia, dzis) {
  const auta = listaAut(ustawienia)
  return auta.flatMap(a => terminyAuta(a, dzis).map(t => ({
    ...t, autoId: a.id,
    id: a.id === PIERWSZE ? `auto-${t.pole}` : `auto-${a.id}-${t.pole}`,
    label: auta.length > 1 ? `${t.label} (${nazwaAuta(a)})` : t.label,
  }))).sort(najpilniejsze)
}

/** „9,8” — liczba z jednym miejscem po przecinku, po polsku. */
export const fmt1 = (n) => (n == null ? '–' : n.toFixed(1).replace('.', ','))
/** „1 234,50 zł” */
export const fmtZl = (n) => `${liczba(n).toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`
/** „123 456 km” */
export const fmtKm = (n) => `${Math.round(liczba(n)).toLocaleString('pl-PL')} km`
export { liczba }

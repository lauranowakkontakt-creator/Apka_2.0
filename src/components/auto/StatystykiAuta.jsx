import { useMemo, useState } from 'react'
import { Kafle, MiesiaceRoku, Ranking, Sekcja, WyborRoku } from '../Analityka'
import { lataZDanych, miesiaceMinione, miesiaceRoku } from '../../utils/analityka'
import LiniaCzasu from './LiniaCzasu'
import { cenyWCzasie, spalanieWCzasie, kilometryDni, rokAuta, fmt1, fmtZl, fmtKm, liczba } from '../../utils/carLogic'

const ILE_PUNKTOW = 24
const fmt2 = (n) => n.toFixed(2).replace('.', ',')
const zlote = (n) => `${Math.round(n).toLocaleString('pl-PL')} zł`

// Statystyki jednego auta: najpierw trendy z ostatnich tankowań, pod nimi rok.
export default function StatystykiAuta({ tankowania, naprawy, paliwa }) {
  const teraz = new Date()
  const trendy = useMemo(() => paliwa.map(p => ({
    ...p, spalanie: spalanieWCzasie(tankowania, p.id).slice(-ILE_PUNKTOW), ceny: cenyWCzasie(tankowania, p.id).slice(-ILE_PUNKTOW),
  })), [paliwa, tankowania])
  const wydatki = useMemo(() => [
    ...tankowania.map(t => ({ klucz: t.date, wartosc: liczba(t.price) })), ...naprawy.map(n => ({ klucz: n.date, wartosc: liczba(n.cost) })),
  ].filter(w => w.klucz), [tankowania, naprawy])
  const kilometry = useMemo(() => kilometryDni(tankowania, naprawy), [tankowania, naprawy])
  const lata = useMemo(() => lataZDanych(wydatki.map(w => w.klucz)), [wydatki])
  const [rok, setRok] = useState(lata[0])
  const r = useMemo(() => rokAuta(tankowania, naprawy, rok), [tankowania, naprawy, rok])

  if (!wydatki.length) {
    return (
      <div className="list-empty">
        <p>Nie ma jeszcze czego liczyć</p>
        <p className="list-empty-hint">Dodaj tankowanie albo naprawę, a zobaczysz tu spalanie, ceny paliwa i koszty auta.</p>
      </div>
    )
  }

  const poprzedni = (wpisy) => { const m = miesiaceRoku(wpisy, rok - 1); return m.some(v => v > 0) ? m : undefined }
  const wspolne = { rok, minione: miesiaceMinione(rok, teraz), trwajacy: rok === teraz.getFullYear() ? teraz.getMonth() : null, odwrotnie: true }
  const doNapraw = naprawy.filter(n => String(n.date || '').startsWith(`${rok}-`) && liczba(n.cost) > 0)
    .map(n => ({ nazwa: n.title, wartosc: liczba(n.cost) })).sort((a, b) => b.wartosc - a.wartosc)
  const zeSpalaniem = trendy.filter(p => p.spalanie.length), zCenami = trendy.filter(p => p.ceny.length > 1)

  return (
    <div className="auto-staty">
      {zeSpalaniem.length === 0 && (
        <p className="auto-wskazowka">Wykres spalania pojawi się po trzech tankowaniach do pełna z wpisanym stanem licznika.</p>
      )}
      <div className="an-grid">
        {zeSpalaniem.map(p => {
          const naj = [...p.spalanie].sort((a, b) => a.v - b.v)
          return (
            <Sekcja key={p.id} tytul={`Spalanie · ${p.label}`}>
              {p.spalanie.length > 1
                ? <LiniaCzasu punkty={p.spalanie} kolor={p.color} jednostka="l/100 km" opis={`Spalanie, ${p.label}`} />
                : <p className="auto-wskazowka">Na razie jeden wynik: {fmt1(p.spalanie[0].v)} l/100 km. Po następnym pełnym baku zobaczysz wykres.</p>}
              {naj.length > 2 && <p className="auto-wskazowka" style={{ marginTop: 10 }}>Najmniej {fmt1(naj[0].v)}, najwięcej {fmt1(naj[naj.length - 1].v)} l/100 km.</p>}
            </Sekcja>
          )
        })}
        {zCenami.map(p => (
          <Sekcja key={p.id} tytul={`Cena za litr · ${p.label}`}>
            <LiniaCzasu punkty={p.ceny} kolor={p.color} fmt={fmt2} jednostka="zł/l" opis={`Cena za litr, ${p.label}`} />
          </Sekcja>
        ))}
      </div>

      <WyborRoku lata={lata} rok={rok} onChange={setRok} />
      <Kafle min={130} items={[
        { label: 'Auto kosztowało', value: zlote(r.razem), sub: 'paliwo i naprawy' },
        { label: 'Paliwo', value: zlote(r.paliwo), sub: `${fmt1(r.litry)} l · tankowań: ${r.tankowan}` },
        { label: 'Naprawy', value: zlote(r.naprawy) },
        { label: 'Przejechane', value: r.km ? fmtKm(r.km) : '–', sub: r.km ? null : 'potrzebny stan licznika' },
        r.zaKm != null && { label: 'Koszt 1 km', value: `${fmt2(r.zaKm)} zł`, sub: 'razem z naprawami' },
        r.rabaty > 0 && { label: 'Z rabatów', value: fmtZl(r.rabaty), sub: 'zostało w kieszeni' },
      ]} />
      <div className="an-grid">
        <Sekcja tytul="Wydatki miesiąc po miesiącu">
          <MiesiaceRoku {...wspolne} wartosci={miesiaceRoku(wydatki, rok)} poprzedni={poprzedni(wydatki)} fmt={zlote} />
        </Sekcja>
        {kilometry.length > 0 && (
          <Sekcja tytul="Kilometry miesiąc po miesiącu">
            <MiesiaceRoku {...wspolne} odwrotnie={false} wartosci={miesiaceRoku(kilometry, rok)} poprzedni={poprzedni(kilometry)} fmt={fmtKm} />
          </Sekcja>
        )}
        {doNapraw.length > 0 && <Sekcja tytul="Najdroższe naprawy"><Ranking pozycje={doNapraw} fmt={zlote} /></Sekcja>}
      </div>
    </div>
  )
}

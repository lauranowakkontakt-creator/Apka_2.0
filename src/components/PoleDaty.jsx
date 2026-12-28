import { useEffect, useRef, useState } from 'react'
import { IconCalendar } from './Icons'
import { naTekst, zTekstu, zKropkami } from '../utils/dataTekst'

// Wspólne pole daty: cyfry wpisuje się z klawiatury (kropki dochodzą same),
// a ikona obok otwiera kalendarz telefonu lub przeglądarki. Samo natywne pole
// na telefonie nie pozwalało wpisać roku i ucinało go w wąskich formularzach.
//
// `value` i `onChange` używają 'yyyy-MM-dd'; '' oznacza brak daty. Niedokończona
// data nie idzie dalej, a formularza z nią nie da się wysłać.
// `wymagana`: puste pole też blokuje zapis.
export default function PoleDaty({ id, value, onChange, min, max, wymagana = false, style, ...reszta }) {
  const wartosc = value || ''
  const [tekst, setTekst] = useState(() => naTekst(wartosc))
  const [ostatnia, setOstatnia] = useState(wartosc)
  const [dotkniete, setDotkniete] = useState(false)
  const pole = useRef(null)
  const klikniete = useRef(false)

  // Data zmieniona z zewnątrz (kalendarz, przycisk „Tydzień”…) — a nie pisaniem
  if (wartosc !== ostatnia) {
    setOstatnia(wartosc)
    if (zTekstu(tekst) !== (wartosc || null)) setTekst(naTekst(wartosc))
  }

  const sprawdz = (iso) => (!iso ? 'Wpisz całą datę, np. 15.03.2027'
    : min && iso < min ? `Najwcześniej ${naTekst(min)}`
      : max && iso > max ? `Najpóźniej ${naTekst(max)}` : '')
  const blad = tekst.trim() ? sprawdz(zTekstu(tekst)) : wymagana ? 'Wpisz datę' : ''
  useEffect(() => { pole.current?.setCustomValidity(blad) }, [blad])

  const przyjmij = (t, opcje) => {
    const iso = zTekstu(t, opcje)
    if (t.trim() ? !sprawdz(iso) : !wymagana) { if ((iso || '') !== wartosc) onChange(iso || '') }
    return iso
  }
  const pisz = (e) => {
    const t = e.target.value.length > tekst.length ? zKropkami(e.target.value) : e.target.value
    setDotkniete(false)
    setTekst(t)
    przyjmij(t)
  }
  const wyjdz = () => {
    klikniete.current = false
    setDotkniete(true)
    const iso = przyjmij(tekst, { krotkiRok: true })
    if (iso) setTekst(naTekst(iso))
  }
  // Pierwsze dotknięcie zaznacza całą datę: nową pisze się od razu, bez
  // kasowania. Drugie stawia kursor zwyczajnie, np. żeby poprawić sam rok.
  // Klik, a nie fokus, bo okna same ustawiają fokus na pierwszym polu.
  const zaznacz = (e) => { if (!klikniete.current) e.currentTarget.select(); klikniete.current = true }
  const otworz = (e) => { try { e.currentTarget.showPicker?.() } catch { /* kalendarz otworzy się sam */ } }

  return (
    <div className="pole-daty" style={style}>
      <input {...reszta} ref={pole} id={id} type="text" inputMode="numeric" autoComplete="off" className="form-input" placeholder="dd.mm.rrrr"
        maxLength={10} value={tekst} aria-invalid={dotkniete && !!blad} onChange={pisz} onBlur={wyjdz} onClick={zaznacz} />
      <span className="pole-daty-kalendarz">
        <IconCalendar size={17} />
        <input type="date" tabIndex={-1} aria-label="Wybierz z kalendarza" value={wartosc} min={min || undefined} max={max || undefined}
          onClick={otworz} onChange={e => { const v = e.target.value; if (v || !wymagana) { setTekst(naTekst(v)); onChange(v) } }} />
      </span>
      {dotkniete && blad && <small className="pole-daty-blad" role="alert">{blad}</small>}
    </div>
  )
}

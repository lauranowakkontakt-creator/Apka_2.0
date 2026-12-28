import { useState, useMemo } from 'react'
import { collection, doc, Timestamp } from 'firebase/firestore'
import { addDoc, updateDoc } from '../../utils/zapis'
import { db } from '../../firebase/config'
import SegTabs from '../SegTabs'
import { toast } from '../Toast'
import { IconClose } from '../Icons'
import WyborAuta from './WyborAuta'
import { TODAY } from './wspolne'
import {
  PALIWA, RABATY, listaAut, glowneAuto, wpisyAuta, paliwaAuta, domyslnePaliwo, spalaniePoTankowaniu, ostatniLicznik,
  kwotaRabatu, doZaplaty, fmt1, fmtZl, fmtKm, liczba,
} from '../../utils/carLogic'

const doPola = (n) => (n ? String(n).replace('.', ',') : '')

export default function FormularzTankowania({ user, wpis, auto, ustawienia, tankowania: wszystkie, onClose }) {
  const auta = listaAut(ustawienia)
  const [carId, setCarId] = useState(auto.id)
  const wybrane = auta.find(a => a.id === carId) || auto
  const tankowania = useMemo(() => wpisyAuta(wszystkie, carId, ustawienia), [wszystkie, carId, ustawienia])
  const ostatnie = tankowania[0]

  // null = paliwo domyślne auta; zmiana auta w nowym wpisie wraca do domyślnego
  const [wybranePaliwo, setFuel] = useState(wpis?.fuel || null)
  const fuel = wybranePaliwo || domyslnePaliwo(wybrane, ostatnie?.fuel)
  const paliwa = PALIWA.filter(p => paliwaAuta(wybrane).includes(p.id) || p.id === fuel)

  const [date, setDate]         = useState(wpis?.date || TODAY())
  const [liters, setLiters]     = useState(wpis ? doPola(wpis.liters) : '')
  const [listPrice, setListPrice] = useState(doPola(wpis?.listPrice))
  const [zRabatem, setZRabatem] = useState(liczba(wpis?.discount) > 0)
  const [discount, setDiscount] = useState(doPola(wpis?.discount))
  const [discountType, setDiscountType] = useState(wpis?.discountType || 'litr')
  // Kwota wpisana ręcznie wygrywa z wyliczoną; null = liczymy z ceny i rabatu
  const [kwotaReczna, setKwotaReczna] = useState(() => (wpis && doZaplaty(wpis) !== wpis.price ? doPola(wpis.price) : null))
  const [odometer, setOdometer] = useState(wpis?.odometer ? String(wpis.odometer) : '')
  const [full, setFull]         = useState(wpis ? !!wpis.full : true)
  const [note, setNote]         = useState(wpis?.note || '')
  const [saving, setSaving]     = useState(false)

  const litry = liczba(liters), licznik = Math.round(liczba(odometer)), rabat = zRabatem ? liczba(discount) : 0
  const cennik = { liters: litry, listPrice: liczba(listPrice) || null, discount: rabat > 0 ? rabat : null, discountType: rabat > 0 ? discountType : null }
  const wyliczona = doZaplaty(cennik)
  const price = kwotaReczna ?? doPola(wyliczona)
  const kwota = liczba(price), oszczednosc = kwotaRabatu(cennik)
  const przelicz = (ustaw) => (v) => { ustaw(v); setKwotaReczna(k => (liczba(listPrice) > 0 || ustaw === setListPrice ? null : k)) }

  const najwyzszy = ostatniLicznik(tankowania.filter(t => t.id !== wpis?.id), [])
  // Podgląd: spalanie od poprzedniego pełnego baku tego paliwa, zanim zapiszesz
  const podglad = useMemo(() => {
    if (!full || !litry || !licznik) return null
    const inne = tankowania.filter(t => t.id !== wpis?.id)
    return spalaniePoTankowaniu([...inne, { id: '__nowe', date, fuel, liters: litry, odometer: licznik, full: true }]).__nowe ?? null
  }, [tankowania, wpis, full, litry, licznik, date, fuel])

  const zapisz = async (e) => {
    e.preventDefault()
    if (!litry) { toast.error('Wpisz, ile litrów zatankowałaś'); return }
    if (rabat > 0 && discountType === 'procent' && !cennik.listPrice) { toast.error('Przy rabacie w % wpisz też cenę za litr'); return }
    setSaving(true)
    const dane = { ...cennik, carId, date, fuel, price: kwota, odometer: licznik || null, full, note: note.trim() }
    try {
      if (wpis) await updateDoc(doc(db, 'users', user.uid, 'carFuel', wpis.id), dane)
      else await addDoc(collection(db, 'users', user.uid, 'carFuel'), { ...dane, createdAt: Timestamp.now() })
      onClose()
    } catch { toast.error('Nie udało się zapisać'); setSaving(false) }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3>{wpis ? 'Edycja tankowania' : 'Nowe tankowanie'}</h3>
          <button type="button" className="modal-close" aria-label="Zamknij" onClick={onClose}><IconClose size={16} /></button>
        </div>
        <form className="form" onSubmit={zapisz}>
          {auta.length > 1 && (
            <WyborAuta auta={auta} aktywne={carId} glowne={glowneAuto(ustawienia).id}
              onChange={id => { setCarId(id); if (!wpis) setFuel(null) }} />
          )}
          {paliwa.length > 1 && <SegTabs items={paliwa.map(p => ({ id: p.id, label: p.label }))} active={fuel} onChange={setFuel} />}
          {!wybrane.naped && <p className="auto-wskazowka">W zakładce „Auto” możesz ustawić, na co jeździ auto. Wtedy nie będę pytać o paliwo.</p>}
          <div className="auto-form-2">
            <div className="form-group">
              <label htmlFor="auto-litry">Litry</label>
              <input id="auto-litry" type="text" inputMode="decimal" className="form-input" placeholder="np. 38,5" value={liters} onChange={e => przelicz(setLiters)(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="auto-cena">Cena za litr (zł)</label>
              <input id="auto-cena" type="text" inputMode="decimal" className="form-input" placeholder="np. 6,45" value={listPrice} onChange={e => przelicz(setListPrice)(e.target.value)} />
            </div>
          </div>
          <label className="mood-switch">
            <input type="checkbox" checked={zRabatem} onChange={e => przelicz(setZRabatem)(e.target.checked)} />
            <span className="mood-switch-ui" aria-hidden="true" />
            <span>Rabat<small>Cena za litr to ta z dystrybutora, bez rabatu</small></span>
          </label>
          {zRabatem && (
            <div className="form-group">
              <label htmlFor="auto-rabat">Ile rabatu</label>
              <SegTabs items={RABATY} active={discountType} onChange={przelicz(setDiscountType)} style={{ marginBottom: 8 }} />
              <input id="auto-rabat" type="text" inputMode="decimal" className="form-input"
                placeholder={{ litr: 'np. 0,30', kwota: 'np. 12', procent: 'np. 5' }[discountType]} value={discount} onChange={e => przelicz(setDiscount)(e.target.value)} />
            </div>
          )}
          <div className="form-group">
            <label htmlFor="auto-kwota">Zapłacono (zł)</label>
            <input id="auto-kwota" type="text" inputMode="decimal" className="form-input" placeholder="np. 115,00" value={price} onChange={e => setKwotaReczna(e.target.value)} />
          </div>
          {litry > 0 && kwota > 0 && (
            <div className="auto-form-info">
              {oszczednosc > 0 ? 'Po rabacie' : 'Cena'}: <b>{(kwota / litry).toFixed(2).replace('.', ',')} zł/l</b>
              {oszczednosc > 0 && <> · rabat <b>{fmtZl(oszczednosc)}</b></>}
            </div>
          )}
          <div className="auto-form-2">
            <div className="form-group">
              <label htmlFor="auto-licznik">Stan licznika (km)</label>
              <input id="auto-licznik" type="text" inputMode="numeric" className="form-input" placeholder={najwyzszy ? `ostatnio ${najwyzszy}` : 'np. 123456'} value={odometer} onChange={e => setOdometer(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="auto-data">Data</label>
              <input id="auto-data" type="date" className="form-input" value={date} max={TODAY()} onChange={e => setDate(e.target.value)} />
            </div>
          </div>
          <label className="mood-switch">
            <input type="checkbox" checked={full} onChange={e => setFull(e.target.checked)} />
            <span className="mood-switch-ui" aria-hidden="true" />
            <span>Do pełna<small>Spalanie liczy się między dwoma pełnymi bakami</small></span>
          </label>
          {podglad != null && (
            <div className="auto-form-wynik">Od ostatniego pełnego baku: <b>{fmt1(podglad)} l/100 km</b></div>
          )}
          {licznik > 0 && najwyzszy > 0 && licznik - najwyzszy > 1500 && (
            <p className="auto-wskazowka uwaga">Od ostatniego wpisu wychodzi {fmtKm(licznik - najwyzszy)}. Jeśli to pomyłka w liczniku, spalanie policzy się źle.</p>
          )}
          {licznik > 0 && najwyzszy > 0 && licznik < najwyzszy && date >= (ostatnie?.date || '') && (
            <p className="auto-wskazowka uwaga">Licznik jest niższy niż ostatnio ({fmtKm(najwyzszy)}) — sprawdź, czy dobrze wpisany.</p>
          )}
          {!licznik && <p className="auto-wskazowka">Bez stanu licznika tankowanie policzy się tylko do wydatków, nie do spalania.</p>}
          <div className="form-group">
            <label htmlFor="auto-notatka">Notatka (opcjonalnie)</label>
            <input id="auto-notatka" type="text" className="form-input" maxLength={120} placeholder="np. stacja, trasa" value={note} onChange={e => setNote(e.target.value)} />
          </div>
          <button type="submit" className="btn-save" disabled={saving}>{saving ? 'Zapisywanie…' : 'Zapisz'}</button>
        </form>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { collection, doc, Timestamp } from 'firebase/firestore'
import { addDoc, updateDoc } from '../../utils/zapis'
import { db } from '../../firebase/config'
import { toast } from '../Toast'
import { IconClose } from '../Icons'
import WyborAuta from './WyborAuta'
import { TODAY } from './wspolne'
import { listaAut, glowneAuto, wpisyAuta, ostatniLicznik, liczba } from '../../utils/carLogic'

export default function FormularzNaprawy({ user, wpis, auto, ustawienia, tankowania, naprawy, onClose }) {
  const auta = listaAut(ustawienia)
  const [carId, setCarId]       = useState(auto.id)
  const licznik = ostatniLicznik(wpisyAuta(tankowania, carId, ustawienia), wpisyAuta(naprawy, carId, ustawienia))
  const [title, setTitle]       = useState(wpis?.title || '')
  const [date, setDate]         = useState(wpis?.date || TODAY())
  const [cost, setCost]         = useState(wpis?.cost ? String(wpis.cost).replace('.', ',') : '')
  const [odometer, setOdometer] = useState(wpis?.odometer ? String(wpis.odometer) : '')
  const [note, setNote]         = useState(wpis?.note || '')
  const [saving, setSaving]     = useState(false)

  const zapisz = async (e) => {
    e.preventDefault()
    if (!title.trim()) { toast.error('Wpisz, co było robione'); return }
    setSaving(true)
    const dane = { carId, title: title.trim(), date, cost: liczba(cost), odometer: Math.round(liczba(odometer)) || null, note: note.trim() }
    try {
      if (wpis) await updateDoc(doc(db, 'users', user.uid, 'carRepairs', wpis.id), dane)
      else await addDoc(collection(db, 'users', user.uid, 'carRepairs'), { ...dane, createdAt: Timestamp.now() })
      onClose()
    } catch { toast.error('Nie udało się zapisać'); setSaving(false) }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3>{wpis ? 'Edycja naprawy' : 'Nowa naprawa lub serwis'}</h3>
          <button type="button" className="modal-close" aria-label="Zamknij" onClick={onClose}><IconClose size={16} /></button>
        </div>
        <form className="form" onSubmit={zapisz}>
          {auta.length > 1 && <WyborAuta auta={auta} aktywne={carId} glowne={glowneAuto(ustawienia).id} onChange={setCarId} />}
          <div className="form-group">
            <label htmlFor="auto-n-tytul">Co było robione</label>
            <input id="auto-n-tytul" type="text" className="form-input" maxLength={100} placeholder="np. Wymiana oleju i filtrów" value={title} onChange={e => setTitle(e.target.value)} />
          </div>
          <div className="auto-form-2">
            <div className="form-group">
              <label htmlFor="auto-n-koszt">Koszt (zł)</label>
              <input id="auto-n-koszt" type="text" inputMode="decimal" className="form-input" placeholder="np. 350" value={cost} onChange={e => setCost(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="auto-n-data">Data</label>
              <input id="auto-n-data" type="date" className="form-input" value={date} onChange={e => setDate(e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="auto-n-licznik">Stan licznika (km, opcjonalnie)</label>
            <input id="auto-n-licznik" type="text" inputMode="numeric" className="form-input" placeholder={licznik ? `ostatnio ${licznik}` : 'np. 123456'} value={odometer} onChange={e => setOdometer(e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="auto-n-notatka">Notatka (opcjonalnie)</label>
            <textarea id="auto-n-notatka" className="form-input" rows={3} maxLength={500} placeholder="Warsztat, części, co sprawdzić następnym razem…" value={note} onChange={e => setNote(e.target.value)} style={{ resize: 'vertical' }} />
          </div>
          <button type="submit" className="btn-save" disabled={saving}>{saving ? 'Zapisywanie…' : 'Zapisz'}</button>
        </form>
      </div>
    </div>
  )
}

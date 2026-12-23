import { useState } from 'react'
import { doc, Timestamp } from 'firebase/firestore'
import { db } from '../../firebase/config'
import { setDoc } from '../../utils/zapis'
import { getCurrencyCode } from '../../utils/currency'
import { limityDoZapisu } from '../../utils/limityKategorii'
import { log } from '../../utils/logger'
import { opisBleduZapisu } from '../../utils/polaczenie'
import { CatIcon, IconClose } from '../Icons'
import { toast } from '../Toast'

export default function LimityFormularz({ user, limity, kategorie, onClose }) {
  const [pola, setPola] = useState(() => Object.fromEntries(Object.entries(limity).map(([id, v]) => [id, String(v).replace('.', ',')])))
  const [bledne, setBledne] = useState([])
  const [zapisuje, setZapisuje] = useState(false)

  const zapisz = async (e) => {
    e.preventDefault()
    const wynik = limityDoZapisu(pola)
    setBledne(wynik.bledne)
    if (wynik.bledne.length) return
    setZapisuje(true)
    try {
      // Bez merge: wyczyszczone pole ma naprawdę skasować limit.
      await setDoc(doc(db, 'users', user.uid, 'settings', 'budgetLimits'), { ...wynik.dokument, updatedAt: Timestamp.now() })
      toast.success('Limity zapisane')
      onClose()
    } catch (blad) {
      log.blad('limity', 'nie udało się zapisać limitów', blad)
      toast.error(opisBleduZapisu(blad))
      setZapisuje(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-tall">
        <div className="modal-header">
          <h3>Limity wydatków</h3>
          <button type="button" aria-label="Zamknij" className="modal-close" onClick={onClose}><IconClose size={16} /></button>
        </div>
        <form className="form" onSubmit={zapisz} noValidate>
          <p className="an-note">Ile najwięcej chcesz wydać w miesiącu ({getCurrencyCode()}). Puste pole = bez limitu.</p>
          <div className="limity-pola">
            {kategorie.map(k => (
              <label key={k.id} className="limit-pole">
                <CatIcon categoryId={k.id} emoji={k.icon} size={16} />
                <span>{k.label}</span>
                <input type="text" inputMode="decimal" className="form-input" placeholder="—" value={pola[k.id] || ''}
                  aria-invalid={bledne.includes(k.id)} onChange={e => setPola(p => ({ ...p, [k.id]: e.target.value }))} />
              </label>
            ))}
          </div>
          {bledne.length > 0 && <p className="form-error" role="alert">Popraw zaznaczone kwoty — muszą być większe od zera.</p>}
          <button type="submit" className="btn-save" disabled={zapisuje}>{zapisuje ? 'Zapisuję…' : 'Zapisz limity'}</button>
        </form>
      </div>
    </div>
  )
}

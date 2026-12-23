import { useState } from 'react'
import { czyKursyAuto, dzienKursow, ustawKursyAuto } from '../../utils/kursyNBP'
import { getCurrencyCode } from '../../utils/currency'
import { odswiezKursyNBP } from '../../utils/useKursyNBP'
import { toast } from '../Toast'

export default function KursyNBP({ onZmiana }) {
  const [auto, setAuto] = useState(czyKursyAuto)
  const [pobiera, setPobiera] = useState(false)

  const pobierz = async () => {
    setPobiera(true)
    try {
      await odswiezKursyNBP(onZmiana)
      setAuto(true)
      toast.success('Kursy NBP pobrane')
    } catch { toast.error('NBP nie odpowiada. Zostają dotychczasowe kursy.') }
    setPobiera(false)
  }
  const przelacz = (wlaczone) => {
    ustawKursyAuto(wlaczone)
    setAuto(wlaczone)
    onZmiana(getCurrencyCode()) // wybór obowiązuje na wszystkich urządzeniach
    if (wlaczone) pobierz()
  }

  return (
    <div className="ust-blok">
      <label className="ust-przelacznik">
        <input type="checkbox" checked={auto} disabled={pobiera} onChange={e => przelacz(e.target.checked)} />
        <span>Kursy z NBP raz dziennie</span>
      </label>
      <button type="button" className="ust-btn" disabled={pobiera} onClick={pobierz}>{pobiera ? 'Pobieram…' : 'Pobierz teraz'}</button>
      <p className="ust-opis">{dzienKursow() ? `Ostatnio pobrane: ${dzienKursow()}.` : 'Jeszcze nie pobrane.'} Wpisany ręcznie kurs wyłącza automat.</p>
    </div>
  )
}

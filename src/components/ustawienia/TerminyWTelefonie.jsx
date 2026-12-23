import { useState } from 'react'
import { eksportujTerminyIcs } from '../../utils/dataExport'
import { log } from '../../utils/logger'
import { odmiana } from '../../utils/odmiana'
import { toast } from '../Toast'

export default function TerminyWTelefonie({ uid }) {
  const [trwa, setTrwa] = useState(false)
  const eksportuj = async () => {
    setTrwa(true)
    try {
      const ile = await eksportujTerminyIcs(uid)
      if (ile === 0) toast.info('Nie masz nadchodzących terminów')
      else if (ile) toast.success(`${ile} ${odmiana(ile, 'termin', 'terminy', 'terminów')} w pliku`)
    } catch (e) {
      log.blad('ics', 'eksport terminów nie powiódł się', e)
      toast.error('Nie udało się przygotować pliku')
    }
    setTrwa(false)
  }
  return (
    <div className="ust-blok">
      <button type="button" className="ust-btn" disabled={trwa} onClick={eksportuj}>{trwa ? 'Przygotowuję…' : 'Przenieś terminy do kalendarza telefonu'}</button>
      <p className="ust-opis">
        Wydarzenia, zadania z datą, płatności i terminy auta trafią do pliku, który otworzysz w kalendarzu.
        Telefon przypomni o nich sam, także przy zamkniętej apce. Po większych zmianach wyślij plik jeszcze raz.
      </p>
    </div>
  )
}

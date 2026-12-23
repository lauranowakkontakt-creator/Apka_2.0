import { useEffect } from 'react'
import { toast } from '../components/Toast'
import { moznaPrzeladowac } from './zmianaDnia'

// Przejście na nową wersję apki po publikacji.
//
// Service worker pobiera nową wersję w tle, ale otwarta strona dalej działa na
// starym kodzie — nowości widać było dopiero po drugim odświeżeniu. Teraz apka
// przeładowuje się sama, ale nigdy wtedy, gdy ktoś coś właśnie wpisuje.

const SWIEZY_START_MS = 10_000
const CO_ILE_SPRAWDZAC_MS = 30 * 60_000

export function useNowaWersja() {
  useEffect(() => {
    const sw = navigator.serviceWorker
    // Pierwsza instalacja też zmienia kontroler — to nie jest aktualizacja.
    if (!sw?.controller) return

    let czeka = false
    let sprawdzono = Date.now()
    const przeladuj = () => window.location.reload()

    const nowaGotowa = () => {
      if (czeka) return
      czeka = true
      if (performance.now() < SWIEZY_START_MS && moznaPrzeladowac(document)) { przeladuj(); return }
      toast.info('Jest nowa wersja apki', { duration: 15_000, action: { label: 'Odśwież', onClick: przeladuj } })
    }
    const zmianaWidocznosci = () => {
      if (document.hidden) {
        if (czeka && moznaPrzeladowac(document)) przeladuj()
        return
      }
      // Apka z ekranu głównego bywa otwarta całymi dniami, a przeglądarka sama
      // sprawdza aktualizacje tylko przy wczytaniu strony.
      if (Date.now() - sprawdzono < CO_ILE_SPRAWDZAC_MS) return
      sprawdzono = Date.now()
      sw.getRegistration().then(r => r?.update()).catch(() => {})
    }

    sw.addEventListener('controllerchange', nowaGotowa)
    document.addEventListener('visibilitychange', zmianaWidocznosci)
    return () => {
      sw.removeEventListener('controllerchange', nowaGotowa)
      document.removeEventListener('visibilitychange', zmianaWidocznosci)
    }
  }, [])
}

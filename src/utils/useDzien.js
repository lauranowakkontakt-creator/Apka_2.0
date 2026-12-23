import { useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import { moznaZmienicDzien } from './zmianaDnia'

const dzisiaj = () => format(new Date(), 'yyyy-MM-dd')

// Bieżący dzień, który sam przeskakuje po północy.
//
// PWA na telefonie potrafi wisieć w tle całą noc. Po powrocie moduły dalej
// miały wybrany wczorajszy dzień, więc nawyk, modlitwa albo wdzięczność
// zapisywały się pod wczorajszą datą. App używa tej wartości w `key` treści:
// nowy dzień = moduł startuje od nowa, z dzisiejszą datą.
export function useDzien() {
  const [dzien, setDzien] = useState(dzisiaj)
  const ostatniRuch = useRef(0)

  useEffect(() => {
    const ruch = () => { ostatniRuch.current = Date.now() }
    const sprawdz = (powrot) => {
      if (document.visibilityState === 'hidden') return
      const bezczynnosc = powrot ? Infinity : Date.now() - ostatniRuch.current
      if (moznaZmienicDzien(document, bezczynnosc)) setDzien(dzisiaj())
    }
    const powrot = () => sprawdz(true)
    const zegar = setInterval(() => sprawdz(false), 30_000)
    document.addEventListener('visibilitychange', powrot)
    window.addEventListener('pageshow', powrot)
    window.addEventListener('pointerdown', ruch, { passive: true })
    window.addEventListener('keydown', ruch)
    return () => {
      clearInterval(zegar)
      document.removeEventListener('visibilitychange', powrot)
      window.removeEventListener('pageshow', powrot)
      window.removeEventListener('pointerdown', ruch)
      window.removeEventListener('keydown', ruch)
    }
  }, [])

  return dzien
}

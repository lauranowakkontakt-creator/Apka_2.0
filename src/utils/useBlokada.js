import { useEffect, useLayoutEffect, useState } from 'react'
import { BLOKUJ_PO_MS, blokadaWlaczona } from './blokada'

/** Czy pokazać ekran PIN-u: od razu po starcie i po dłuższej chwili w tle. */
export function useBlokada(zalogowana) {
  const [zamknieta, setZamknieta] = useState(blokadaWlaczona)

  useEffect(() => {
    let ukrytaOd = null
    const zmiana = () => {
      if (document.hidden) { ukrytaOd = Date.now(); return }
      if (ukrytaOd && Date.now() - ukrytaOd >= BLOKUJ_PO_MS && blokadaWlaczona()) setZamknieta(true)
      ukrytaOd = null
    }
    document.addEventListener('visibilitychange', zmiana)
    return () => document.removeEventListener('visibilitychange', zmiana)
  }, [])

  // Apka pod spodem zostaje (nie ginie niedokończony wpis), ale jest niewidoczna
  // i nie da się jej dosięgnąć klawiaturą ani czytnikiem ekranu.
  const zablokowana = zalogowana && zamknieta
  useLayoutEffect(() => {
    if (!zablokowana) return undefined
    const root = document.getElementById('root')
    root.inert = true
    root.style.visibility = 'hidden'
    return () => { root.inert = false; root.style.visibility = '' }
  }, [zablokowana])

  return [zablokowana, () => setZamknieta(false)]
}

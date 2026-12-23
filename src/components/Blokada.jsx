import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { signOut } from 'firebase/auth'
import { auth } from '../firebase/config'
import { DLUGOSC_PIN, ileCzekac, sprawdzPin, wylaczBlokade } from '../utils/blokada'
import { log } from '../utils/logger'
import { IcLock } from './Icons'
import PolePin from './PolePin'

export default function Blokada({ onOdblokuj }) {
  const [pin, setPin] = useState('')
  const [czekaj, setCzekaj] = useState(ileCzekac)
  const [blad, setBlad] = useState(null)

  useEffect(() => {
    if (!czekaj) return undefined
    const zegar = setInterval(() => setCzekaj(ileCzekac()), 1000)
    return () => clearInterval(zegar)
  }, [czekaj])

  const wpisz = async (wartosc) => {
    setPin(wartosc); setBlad(null)
    if (wartosc.length < DLUGOSC_PIN) return
    if (await sprawdzPin(wartosc)) { onOdblokuj(); return }
    setPin(''); setBlad('Nieprawidłowy PIN'); setCzekaj(ileCzekac())
  }
  // PIN kasujemy dopiero po udanym wylogowaniu — inaczej byłby to sposób na
  // obejście blokady bez podawania hasła.
  const wyloguj = async () => {
    try { await signOut(auth); wylaczBlokade(); onOdblokuj() } catch (e) {
      log.blad('blokada', 'wylogowanie nie powiodło się', e)
      setBlad('Nie udało się wylogować. Sprawdź połączenie.')
    }
  }

  return createPortal(
    <div className="blokada" role="dialog" aria-modal="true" aria-label="Apka zablokowana">
      <IcLock size={30} />
      <h1>Podaj PIN</h1>
      <PolePin autoFocus aria-label="PIN" value={pin} onChange={wpisz} disabled={czekaj > 0} />
      <p className="form-error" role="alert">{czekaj > 0 ? `Za dużo prób. Spróbuj za ${czekaj} s.` : blad}</p>
      <button type="button" className="blokada-wyloguj" onClick={wyloguj}>Nie pamiętam PIN-u — wyloguj</button>
    </div>,
    document.body,
  )
}

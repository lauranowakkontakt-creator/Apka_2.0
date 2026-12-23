import { useState } from 'react'
import { blokadaWlaczona, DLUGOSC_PIN, poprawnyPin, sprawdzPin, ustawPin, wylaczBlokade } from '../../utils/blokada'
import PolePin from '../PolePin'
import { toast } from '../Toast'

export default function UstawieniaBlokady() {
  const [wlaczona, setWlaczona] = useState(blokadaWlaczona)
  const [pin, setPin] = useState('')
  const [powtorz, setPowtorz] = useState('')
  const [blad, setBlad] = useState(null)

  const zapisz = async (e) => {
    e.preventDefault()
    if (!poprawnyPin(pin)) return setBlad(`PIN musi mieć ${DLUGOSC_PIN} cyfry`)
    if (wlaczona) {
      if (!(await sprawdzPin(pin))) { setPin(''); return setBlad('To nie ten PIN') }
      wylaczBlokade()
    } else {
      if (pin !== powtorz) return setBlad('PIN-y się różnią')
      try { await ustawPin(pin) } catch { return setBlad('Nie udało się włączyć blokady na tym urządzeniu') }
    }
    toast.success(wlaczona ? 'Blokada wyłączona' : 'Blokada włączona')
    setWlaczona(!wlaczona); setPin(''); setPowtorz(''); setBlad(null)
  }

  return (
    <form className="ust-blok" onSubmit={zapisz} noValidate>
      <div className="ust-pola">
        <PolePin aria-label={wlaczona ? 'Obecny PIN' : 'Nowy PIN'} placeholder={wlaczona ? 'Obecny PIN' : 'Nowy PIN'} value={pin} onChange={setPin} />
        {!wlaczona && <PolePin aria-label="Powtórz PIN" placeholder="Powtórz" value={powtorz} onChange={setPowtorz} />}
      </div>
      {blad && <p className="form-error" role="alert">{blad}</p>}
      <button type="submit" className="ust-btn">{wlaczona ? 'Wyłącz blokadę' : 'Włącz blokadę'}</button>
      <p className="ust-opis">
        Apka zapyta o PIN po otwarciu i po 5 minutach w tle. Działa tylko na tym urządzeniu i chroni ekran, a nie szyfruje danych.
        Zapomniany PIN: wyloguj się na ekranie blokady i zaloguj ponownie.
      </p>
    </form>
  )
}

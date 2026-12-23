import { DLUGOSC_PIN } from '../utils/blokada'

/** Pole na PIN: klawiatura numeryczna, kropki zamiast cyfr, tylko cyfry. */
export default function PolePin({ value, onChange, ...reszta }) {
  return (
    <input type="password" inputMode="numeric" autoComplete="off" className="form-input pole-pin" maxLength={DLUGOSC_PIN}
      value={value} onChange={e => onChange(e.target.value.replace(/\D/g, ''))} {...reszta} />
  )
}

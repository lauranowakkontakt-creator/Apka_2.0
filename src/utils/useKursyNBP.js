import { useEffect } from 'react'
import { format } from 'date-fns'
import { getCurrencyCode } from './currency'
import { czyKursyAuto, dzienKursow, pobierzKursyNBP, ustawKursyAuto, zapamietajDzienKursow, zastosujKursyNBP } from './kursyNBP'
import { log } from './logger'

/** Pobiera kursy i wpisuje je do ustawień; rzuca, gdy NBP nie odpowiada. */
export async function odswiezKursyNBP(poZmianie) {
  const { kursy } = await pobierzKursyNBP()
  // Od teraz kursy są „własne”, więc zapamiętujemy, że pilnuje ich automat.
  ustawKursyAuto(true)
  zapamietajDzienKursow(format(new Date(), 'yyyy-MM-dd'))
  if (zastosujKursyNBP(kursy)) poZmianie(getCurrencyCode())
}

/** Raz dziennie, w tle. Bez sieci zostają dotychczasowe kursy. */
export function useKursyNBP(uid, dzien, poZmianie) {
  useEffect(() => {
    if (!uid || !czyKursyAuto() || dzienKursow() === dzien) return
    odswiezKursyNBP(poZmianie).catch(e => log.warn('waluta', 'nie udało się pobrać kursów NBP', { powod: e?.message }))
  }, [uid, dzien, poZmianie])
}

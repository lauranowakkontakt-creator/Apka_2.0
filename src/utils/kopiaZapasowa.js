import { differenceInCalendarDays, parseISO } from 'date-fns'
import { dni } from './odmiana.js'

// Przypominanie o kopii danych. Datę ostatniej trzyma settings/backup.

export const KOPIA_CO_ILE_DNI = 30

/** @param {string|null} ostatnia dzień ostatniej kopii 'yyyy-MM-dd' */
export function stanKopii(ostatnia, dzis) {
  if (!ostatnia) return { potrzebna: true, opis: 'jeszcze nie było' }
  const ile = Math.max(0, differenceInCalendarDays(parseISO(dzis), parseISO(ostatnia)))
  return { potrzebna: ile >= KOPIA_CO_ILE_DNI, opis: ile === 0 ? 'dzisiaj' : `${ile} ${dni(ile)} temu` }
}

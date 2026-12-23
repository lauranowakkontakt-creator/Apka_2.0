import { useEffect, useMemo, useState } from 'react'
import { doc } from 'firebase/firestore'
import { db } from '../firebase/config'
import { onSnapshot } from './subskrypcje'
import { bladSubskrypcji } from './polaczenie'
import { DEFAULT_EXPENSE_CATEGORIES } from './categories'
import { odczytajLimity } from './limityKategorii'

/** Limity wydatków i kategorie, których mogą dotyczyć (własne albo domyślne). */
export function useLimity(uid) {
  const [dokument, setDokument] = useState(null)
  const [kategorie, setKategorie] = useState(DEFAULT_EXPENSE_CATEGORIES)

  useEffect(() => {
    const subs = [
      onSnapshot(doc(db, 'users', uid, 'settings', 'budgetLimits'),
        d => setDokument(d.data() || null), bladSubskrypcji('settings/budgetLimits')),
      onSnapshot(doc(db, 'users', uid, 'settings', 'categories'),
        d => { if (d.data()?.expense?.length) setKategorie(d.data().expense) }, bladSubskrypcji('settings/categories')),
    ]
    return () => subs.forEach(u => u())
  }, [uid])

  const limity = useMemo(() => odczytajLimity(dokument), [dokument])
  return { limity, kategorie }
}

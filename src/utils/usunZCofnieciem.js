import { getDoc, getDocFromCache } from 'firebase/firestore'
import { deleteDoc, setDoc, writeBatch } from './zapis'
import { toast } from '../components/Toast'
import { log } from './logger'

// Usuwanie z „Cofnij" zamiast pytania „Usunąć?".
//
// Pytanie przed każdym usunięciem to dodatkowe kliknięcie przy każdym wpisie,
// a i tak nie chroni przed pomyłką — „Usuń" klika się odruchowo. Tutaj wpis
// znika od razu, a przez kilka sekund na dole jest przycisk „Cofnij", który
// odkłada go dokładnie w to samo miejsce (to samo id, ta sama treść).
//
// Tylko dla pojedynczych, samodzielnych wpisów. Usunięcia, które pociągają za
// sobą inne dane (konto, kategoria, osoba, nawyk z historią), dalej pytają.

export const CZAS_NA_COFNIECIE_MS = 6000

// Komunikat z przyciskiem „Cofnij"; `przywroc` ma odtworzyć usunięte dane.
export function pokazCofnij(opis, przywroc) {
  toast.info(opis, {
    duration: CZAS_NA_COFNIECIE_MS,
    action: {
      label: 'Cofnij',
      onClick: () => {
        Promise.resolve().then(przywroc).catch(e => {
          log.blad('cofnij', 'nie udało się przywrócić wpisu', e)
          toast.error('Nie udało się przywrócić wpisu')
        })
      },
    },
  })
}

// Treść wpisu z lokalnego cache (wpis jest na ekranie, więc tam jest) — bez
// czekania na sieć. `null`, gdy dokumentu nie ma albo nie da się go odczytać.
async function odczytaj(ref) {
  try {
    let snap
    try { snap = await getDocFromCache(ref) } catch { snap = await getDoc(ref) }
    return snap.exists() ? snap.data() : null
  } catch (e) {
    log.warn('cofnij', 'nie udało się odczytać wpisu przed usunięciem — nie da się go przywrócić', { kod: e?.code })
    return null
  }
}

// Usuwa dokument i pokazuje „Cofnij". `powiazane` to dokumenty, które istnieją
// tylko razem z tym wpisem (np. spotkanie w kalendarzu założone z wpisu
// nastroju): znikają i wracają jedną paczką, więc nigdy nie zostaje połowa.
export async function usunZCofnieciem(ref, opis = 'Usunięto', powiazane = []) {
  const refy = [ref, ...powiazane]
  const dane = await Promise.all(refy.map(odczytaj))
  const paczka = (zmien) => {
    const batch = writeBatch(ref.firestore)
    refy.forEach((r, i) => zmien(batch, r, dane[i]))
    return batch.commit()
  }
  try {
    await (powiazane.length ? paczka((b, r) => b.delete(r)) : deleteDoc(ref))
  } catch (e) {
    log.blad('cofnij', 'usuwanie nie powiodło się', e)
    toast.error('Nie udało się usunąć')
    return false
  }
  if (!dane[0]) toast.info(opis)
  else if (powiazane.length) pokazCofnij(opis, () => paczka((b, r, d) => { if (d) b.set(r, d) }))
  else pokazCofnij(opis, () => setDoc(ref, dane[0]))
  return true
}

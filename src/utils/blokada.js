// Blokada ekranu PIN-em. Chroni przed kimś, kto weźmie do ręki odblokowany
// telefon; NIE szyfruje danych. PIN zostaje na urządzeniu — zapisujemy tylko
// jego skrót z solą, liczony celowo wolno.

const KLUCZ = 'apka_blokada'
export const DLUGOSC_PIN = 4
export const BLOKUJ_PO_MS = 5 * 60_000
const PROB_BEZ_KARY = 5
const RUNDY = 200_000

const naHex = (bajty) => [...new Uint8Array(bajty)].map(b => b.toString(16).padStart(2, '0')).join('')
const zHex = (hex) => new Uint8Array(hex.match(/../g).map(h => parseInt(h, 16)))

async function skrot(pin, sol) {
  const klucz = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  return naHex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: zHex(sol), iterations: RUNDY }, klucz, 256))
}

function odczytaj() {
  try {
    const b = JSON.parse(localStorage.getItem(KLUCZ))
    return b?.sol && b?.skrot ? b : null
  } catch { return null }
}
const zapisz = (b) => localStorage.setItem(KLUCZ, JSON.stringify(b))

export const poprawnyPin = (pin) => new RegExp(`^\\d{${DLUGOSC_PIN}}$`).test(pin)
export const blokadaWlaczona = () => odczytaj() !== null

export async function ustawPin(pin) {
  if (!poprawnyPin(pin)) throw new Error('PIN musi mieć 4 cyfry')
  const sol = naHex(crypto.getRandomValues(new Uint8Array(16)))
  zapisz({ sol, skrot: await skrot(pin, sol), bledy: 0, czekajDo: 0 })
}

export function wylaczBlokade() {
  try { localStorage.removeItem(KLUCZ) } catch { /* tryb prywatny */ }
}

/** Ile sekund trzeba odczekać po serii pomyłek (0 = można próbować). */
export const ileCzekac = (teraz = Date.now()) => Math.max(0, Math.ceil(((odczytaj()?.czekajDo || 0) - teraz) / 1000))

/** Po piątej pomyłce każda kolejna podwaja przerwę: 30 s, 1 min, 2 min… do 15 min. */
export const karaZaBledy = (bledy) =>
  bledy < PROB_BEZ_KARY ? 0 : Math.min(15 * 60_000, 30_000 * 2 ** (bledy - PROB_BEZ_KARY))

export async function sprawdzPin(pin, teraz = Date.now()) {
  const b = odczytaj()
  if (!b) return true
  if (ileCzekac(teraz) > 0) return false
  const ok = await skrot(pin, b.sol) === b.skrot
  const bledy = ok ? 0 : (b.bledy || 0) + 1
  zapisz({ ...b, bledy, czekajDo: ok ? 0 : teraz + karaZaBledy(bledy) })
  return ok
}

import { useEffect, useMemo, useState } from 'react'
import { collection, getDocs, getDocsFromCache } from 'firebase/firestore'
import { format, parseISO } from 'date-fns'
import { pl } from 'date-fns/locale'
import { db } from '../firebase/config'
import { log } from '../utils/logger'
import { MODULE_ACCENTS } from '../utils/moduleColors'
import { doIndeksu, MIN_ZNAKOW, szukaj, uprosc, ZRODLA } from '../utils/szukaj'
import { IconClose, IconSearch } from './Icons'

// Szukanie w całej apce. Najpierw to, co telefon już ma (od razu i bez sieci);
// resztę historii pobieramy dopiero na życzenie, bo bywa duża.

const NA_EKRANIE = 60
const fmtDzien = (d) => { try { return format(parseISO(d), 'd MMM yyyy', { locale: pl }) } catch { return '' } }

async function wczytaj(uid, pobierz) {
  const wyniki = await Promise.allSettled(ZRODLA.map(async z =>
    (await pobierz(collection(db, 'users', uid, z.kolekcja))).docs.map(d => doIndeksu(z, { id: d.id, ...d.data() }))))
  const nieudane = wyniki.filter(w => w.status === 'rejected')
  if (nieudane.length) log.blad('szukaj', 'część danych się nie wczytała', nieudane[0].reason, { ile: nieudane.length })
  return { indeks: wyniki.flatMap(w => w.value || []), pelny: !nieudane.length }
}

export default function SzukajWszedzie({ uid, modules, onOtworz, onClose }) {
  const [fraza, setFraza] = useState('')
  const [indeks, setIndeks] = useState(null)
  const [cala, setCala] = useState('nie') // 'nie' | 'trwa' | 'tak' | 'blad'

  useEffect(() => {
    let zyje = true
    wczytaj(uid, getDocsFromCache).then(w => { if (zyje) setIndeks(i => i || w.indeks) })
    return () => { zyje = false }
  }, [uid])

  const calaBaza = async () => {
    setCala('trwa')
    const w = await wczytaj(uid, getDocs)
    if (w.pelny) setIndeks(w.indeks)
    setCala(w.pelny ? 'tak' : 'blad')
  }

  const wyniki = useMemo(() => (indeks ? szukaj(indeks, fraza) : []), [indeks, fraza])
  const widoczne = new Map(modules.filter(m => !m.hidden).map(m => [m.id, m]))
  const trafienia = wyniki.filter(w => widoczne.has(w.modul))
  const zaKrotka = uprosc(fraza).replace(/\s/g, '').length < MIN_ZNAKOW

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-tall szukaj">
        <div className="modal-header">
          <h3>Szukaj w całej apce</h3>
          <button type="button" aria-label="Zamknij" className="modal-close" onClick={onClose}><IconClose size={16} /></button>
        </div>
        <label className="szukaj-pole">
          <IconSearch size={16} />
          <input type="search" className="form-input" autoFocus aria-label="Szukana fraza" placeholder="Sen, zadanie, wydatek, osoba…"
            value={fraza} onChange={e => setFraza(e.target.value)} />
        </label>
        <div className="szukaj-wyniki" aria-live="polite">
          {trafienia.slice(0, NA_EKRANIE).map(w => {
            const m = widoczne.get(w.modul)
            return (
              <button type="button" key={`${w.kolekcja}-${w.id}`} className="szukaj-wynik" style={{ '--kolor': MODULE_ACCENTS[w.modul] }} onClick={() => onOtworz(w)}>
                <span className="szukaj-ikona"><m.Icon size={15} /></span>
                <span className="szukaj-tytul">{w.tytul}</span>
                <span className="szukaj-meta">{m.label}{w.data ? ` · ${fmtDzien(w.data)}` : ''}</span>
              </button>
            )
          })}
          {trafienia.length > NA_EKRANIE && <p className="an-note">Pokazuję {NA_EKRANIE} z {trafienia.length} — dopisz słowo, żeby zawęzić.</p>}
          {!zaKrotka && indeks && !trafienia.length && <p className="an-note">Nic nie pasuje do „{fraza.trim()}”.</p>}
        </div>
        {!zaKrotka && cala !== 'tak' && (
          <button type="button" className="ust-btn" disabled={cala === 'trwa'} onClick={calaBaza}>{cala === 'trwa' ? 'Pobieram…' : 'Szukaj też w starszych wpisach'}</button>
        )}
        {cala === 'blad' && <p className="form-error" role="alert">Nie udało się pobrać całej historii. Sprawdź połączenie.</p>}
      </div>
    </div>
  )
}

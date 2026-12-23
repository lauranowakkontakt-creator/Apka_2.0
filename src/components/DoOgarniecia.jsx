import { useState } from 'react'
import { MODULE_ACCENTS } from '../utils/moduleColors'
import { IconBell, IconChevronRight } from './Icons'

const OD_RAZU = 4

/** Karta zaległości na Pulpicie; bez zaległości nie ma jej wcale. */
export default function DoOgarniecia({ pozycje, onOtworz }) {
  const [wszystkie, setWszystkie] = useState(false)
  if (!pozycje.length) return null
  return (
    <section className="ogarnij" aria-label="Do ogarnięcia">
      <div className="ogarnij-head"><IconBell size={13} /> Do ogarnięcia <span>{pozycje.length}</span></div>
      {(wszystkie ? pozycje : pozycje.slice(0, OD_RAZU)).map(z => (
        <button type="button" key={z.id} className={`ogarnij-row${z.pilne ? ' pilne' : ''}`} onClick={() => onOtworz(z)}>
          <i style={{ background: MODULE_ACCENTS[z.modul] || 'var(--primary)' }} />
          <span className="ogarnij-main"><b>{z.etykieta}</b><small>{z.opis}</small></span>
          <IconChevronRight size={14} />
        </button>
      ))}
      {pozycje.length > OD_RAZU && (
        <button type="button" className="an-more" onClick={() => setWszystkie(w => !w)}>{wszystkie ? 'Pokaż mniej' : `Pokaż wszystkie (${pozycje.length})`}</button>
      )}
    </section>
  )
}

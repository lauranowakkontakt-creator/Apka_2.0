import { useMemo } from 'react'
import { stanLimitow } from '../../utils/limityKategorii'

// Pasek na każdą kategorię z limitem — w miesiącu pokazanym na ekranie.
// Bez żadnego limitu sekcji nie ma; ustawia się je w menu Finansów.

export default function LimityKategorii({ limity, kategorie, transakcje, money, kolorKat, onEdit }) {
  const stany = useMemo(() => stanLimitow(limity, transakcje, kategorie), [limity, transakcje, kategorie])
  if (!stany.length) return null
  return (
    <div className="rev-section">
      <div className="rev-section-head">
        <span className="rev-section-title">Limity na miesiąc</span>
        <button className="rev-section-link" onClick={onEdit}>Zmień</button>
      </div>
      <div className="rev-card limity">
        {stany.map(l => (
          <div key={l.id} className={`limit ${l.stan}`} style={{ '--kolor': kolorKat(l.id, l.nazwa) }}>
            <div className="limit-top">
              <span className="limit-nazwa">{l.nazwa}</span>
              <span className="limit-kwoty">{money(l.wydane)} <small>z {money(l.limit)}</small></span>
            </div>
            <div className="limit-tor" role="progressbar" aria-label={`Limit: ${l.nazwa}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, l.pct)}>
              <div style={{ width: `${Math.min(100, l.pct)}%` }} />
            </div>
            <span className="limit-opis">
              {l.stan === 'ponad' ? `Przekroczony o ${money(-l.zostalo)}` : `Zostało ${money(l.zostalo)}`} · {l.pct}%
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

import { useState } from 'react'
import { fmt1 } from '../../utils/carLogic'
import { dzien } from './wspolne'

// Jedna wartość w czasie. Dotknięcie lub najechanie wybiera najbliższy punkt,
// a jego liczby stoją nad wykresem (dymki na telefonie zasłania palec).
export default function LiniaCzasu({ punkty, kolor, fmt = fmt1, jednostka, opis }) {
  const [sel, setSel] = useState(null)
  const wartosci = punkty.map(p => p.v)
  const srednia = wartosci.reduce((a, b) => a + b, 0) / wartosci.length
  const min = Math.min(...wartosci), max = Math.max(...wartosci)
  // Zapas co najmniej 2% wartości: różnica paru groszy ma wyglądać na małą
  const zapas = Math.max((max - min) * 0.15, max * 0.02) || 1
  const od = Date.parse(punkty[0].date), dni = Date.parse(punkty[punkty.length - 1].date) - od
  const x = (p, i) => (dni > 0 ? (Date.parse(p.date) - od) / dni : i / (punkty.length - 1)) * 100
  const y = (v) => 100 - ((v - min + zapas) / (max - min + 2 * zapas)) * 100
  const podpisyY = y(min) - y(max) > 14 ? [min, max] : [max]
  const i = sel != null && punkty[sel] ? sel : punkty.length - 1
  const p = punkty[i]
  const roznica = Math.round((p.v / srednia - 1) * 100)

  const wybierz = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * 100
    let naj = 0
    punkty.forEach((q, j) => { if (Math.abs(x(q, j) - px) < Math.abs(x(punkty[naj], naj) - px)) naj = j })
    setSel(naj)
  }

  return (
    <div>
      <div className="linia-cap" aria-live="polite">
        <b>{fmt(p.v)}</b><span>{jednostka}</span><span>{dzien(p.date)}</span>
        <span>{roznica === 0 ? 'tyle co średnio' : `${Math.abs(roznica)}% ${roznica > 0 ? 'powyżej' : 'poniżej'} średniej`} ({fmt(srednia)})</span>
      </div>
      <div className="linia-pole" role="img" onPointerMove={wybierz} onPointerDown={wybierz} onPointerLeave={e => { if (e.pointerType === 'mouse') setSel(null) }}
        aria-label={`${opis}: od ${fmt(min)} do ${fmt(max)} ${jednostka}, średnio ${fmt(srednia)}`}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {podpisyY.map(v => <line key={v} x1="0" x2="100" y1={y(v)} y2={y(v)} stroke="var(--border)" vectorEffect="non-scaling-stroke" />)}
          <line x1="0" x2="100" y1={y(srednia)} y2={y(srednia)} stroke="var(--text-muted)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          <line x1={x(p, i)} x2={x(p, i)} y1="0" y2="100" stroke="var(--border-strong)" vectorEffect="non-scaling-stroke" />
          <polyline points={punkty.map((q, j) => `${x(q, j)},${y(q.v)}`).join(' ')} fill="none" stroke={kolor} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {podpisyY.map(v => <span key={v} className="linia-y" style={{ top: `${y(v)}%` }}>{fmt(v)}</span>)}
        <i className="linia-punkt" style={{ left: `${x(p, i)}%`, top: `${y(p.v)}%`, background: kolor }} />
      </div>
      <div className="linia-x"><span>{dzien(punkty[0].date)}</span><span>{dzien(punkty[punkty.length - 1].date)}</span></div>
    </div>
  )
}

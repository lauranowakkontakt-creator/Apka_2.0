import { useMemo, useState } from 'react'
import { DniTygodnia, Kafle } from '../Analityka'
import { Ring } from '../ChartPrimitives'
import { CatIcon, IconChevronDown, IconFlame } from '../Icons'
import HabitTimeline from './HabitTimeline'
import { formatAmount, isOptionalHabit } from '../../utils/habitLogic'
import { habitPeriodLabel } from '../../utils/habitStats'
import { dni, odmiana } from '../../utils/odmiana'
import { podsumowanieZamknietych, SORTOWANIA, statystykiZamknietego } from '../../utils/zamknieteNawyki'

// Statystyki zakończonych nawyków: dorobek razem, oś czasu i karta każdego
// z rozwijaną historią. Zarządzanie (wznów, schowaj) jest w „Ukończone i archiwum".

const trwanie = (ile) => {
  const mies = Math.round(ile / 30.4)
  return mies < 2 ? `${ile} ${dni(ile)}` : `${mies} ${odmiana(mies, 'miesiąc', 'miesiące', 'miesięcy')}`
}

export default function HabitClosedStats({ habits, pauses }) {
  const [sort, setSort] = useState('nowe')
  const [otwarty, setOtwarty] = useState(null)
  const lista = useMemo(() => habits.map(h => statystykiZamknietego(h, pauses)).filter(Boolean), [habits, pauses])
  const razem = useMemo(() => podsumowanieZamknietych(lista), [lista])

  if (!razem) return (
    <div className="list-empty">
      <p>Nie masz jeszcze zakończonych nawyków</p>
      <p className="list-empty-hint">Gdy nawyk dojdzie do daty zakończenia albo schowasz go do archiwum, zobaczysz tu, jak Ci poszło.</p>
    </div>
  )

  return (
    <>
      <Kafle min={155} items={[
        { label: 'Zakończonych', value: razem.ile, sub: odmiana(razem.ile, 'nawyk', 'nawyki', 'nawyków') },
        { label: 'Odhaczeń łącznie', value: razem.zrobione.toLocaleString('pl-PL') },
        razem.skutecznosc != null && { label: 'Średnia skuteczność', value: `${razem.skutecznosc}%`, color: 'var(--accent)' },
        { label: 'Rekord serii', value: `${razem.rekord.rekord} ${dni(razem.rekord.rekord)}`, sub: razem.rekord.habit.name },
        { label: 'Najdłużej', value: trwanie(razem.najdluzszy.dni), sub: razem.najdluzszy.habit.name },
        razem.najskuteczniejszy && lista.length > 1 && { label: 'Najskuteczniejszy', value: `${razem.najskuteczniejszy.skutecznosc}%`, sub: razem.najskuteczniejszy.habit.name },
      ]} />

      {lista.length > 1 && <div className="card card-pad"><HabitTimeline habits={lista.map(s => s.habit)} /></div>}

      {lista.length > 1 && (
        <div className="chip-row" role="group" aria-label="Kolejność">
          {Object.entries(SORTOWANIA).map(([id, s]) => (
            <button type="button" key={id} className={`chip${sort === id ? ' active' : ''}`} aria-pressed={sort === id} onClick={() => setSort(id)}>{s.label}</button>
          ))}
        </div>
      )}

      <div className="closed-habits">
        {[...lista].sort(SORTOWANIA[sort].wg).map(s => (
          <KartaNawyku key={s.habit.id} s={s} otwarta={otwarty === s.habit.id}
            onToggle={() => setOtwarty(o => (o === s.habit.id ? null : s.habit.id))} />
        ))}
      </div>
    </>
  )
}

function KartaNawyku({ s, otwarta, onToggle }) {
  const kolor = s.habit.color || 'var(--accent)'
  return (
    <section className="card closed-habit" style={{ '--kolor': kolor }}>
      <button type="button" className="closed-habit-head" aria-expanded={otwarta} onClick={onToggle}>
        {s.skutecznosc != null
          ? <Ring value={s.skutecznosc} size={56} thickness={6} color={kolor} />
          : <span className="closed-habit-icon"><CatIcon categoryId={null} emoji={s.habit.emoji} size={22} /></span>}
        <span className="closed-habit-main">
          <span className="closed-habit-name">{s.habit.name}</span>
          <span className="closed-habit-sub">
            {isOptionalHabit(s.habit) && 'wyzwanie · '}{habitPeriodLabel(s.od, s.do)} · {trwanie(s.dni)}
          </span>
          <span className="closed-habit-nums">
            <span>{s.zrobione}× zrobione</span>
            {s.rekord > 0 && <span className="seria"><IconFlame size={11} /> {s.rekord} {dni(s.rekord)}</span>}
            {s.miary?.total > 0 && <span className="miara">{formatAmount(s.miary.total, s.miary.unit)}</span>}
          </span>
        </span>
        <IconChevronDown size={15} className={`closed-habit-chev${otwarta ? ' open' : ''}`} />
      </button>
      {otwarta && (
        <div className="closed-habit-body">
          <p className="an-det-h">{s.skutecznosc != null ? 'Skuteczność miesiąc po miesiącu' : 'Zaliczenia miesiąc po miesiącu'}</p>
          <div className="closed-months">
            {s.miesiace.map(m => (
              <div key={m.klucz} className="closed-month" role="img" aria-label={`${m.etykieta}: ${m.pct != null ? `${m.pct}%, ` : ''}${m.zrobione} razy`}>
                <span className="closed-month-val">{m.pct != null ? `${m.pct}%` : m.zrobione}</span>
                <div className="closed-month-track"><div style={{ height: `${m.poziom}%` }} /></div>
                <span className="closed-month-lbl">{m.etykieta}</span>
              </div>
            ))}
          </div>
          <p className="an-det-h">W które dni wychodziło najczęściej</p>
          <DniTygodnia wartosci={s.dniTygodnia} kolor={kolor} />
          {s.miary && (
            <Kafle min={110} items={[
              { label: 'Średnio w dniu', value: formatAmount(s.miary.avg, s.miary.unit) },
              { label: 'Dni z pełnym celem', value: `${s.miary.fullDays}/${s.miary.days}` },
              s.miary.best && { label: 'Najlepszy dzień', value: formatAmount(s.miary.best.value, s.miary.unit) },
            ]} />
          )}
        </div>
      )}
    </section>
  )
}

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import PersonBubble from '../PersonBubble'
import { IconPlus, IconTag } from '../Icons'
import { detectTrigger, nameStem, personForms, symbolMatchesQuery } from '../../utils/dreams'
import { formaZnana, znajdzSymbol } from '../../utils/dreamRecord'

// Treść snu z podpowiedziami: osoby po znaku małpy, symbole po krzyżyku.
//
// Podpowiedzi nie zabierają polu fokusu (onMouseDown): na telefonie schowanie
// klawiatury przesuwało listę w trakcie dotknięcia i palec trafiał obok.

const NA_LISCIE = 6
const KOLOR_SYMBOLU = '#5BB6D9'

export default function DreamTextField({ text, setText, people, symbols, onPickPerson, onPickSymbol, onCreateSymbol }) {
  const pole = useRef(null)
  const lista = useRef(null)
  const [trigger, setTrigger] = useState(null) // { type:'person'|'symbol', query, start }
  const [kursor, setKursor] = useState(null)

  const zmiana = (e) => {
    const val = e.target.value
    setText(val)
    setTrigger(detectTrigger(val.slice(0, e.target.selectionStart), symbols))
  }

  const osoby = useMemo(() => {
    if (trigger?.type !== 'person') return []
    const q = trigger.query.toLowerCase()
    // Też odmiany: „Manueli" po małpie trafia w osobę „Manuela" (przez rdzeń imienia).
    return people.filter(p => !q || personForms(p).some(f => {
      const fl = f.toLowerCase()
      return fl.includes(q) || q.startsWith(fl) || q.startsWith(nameStem(fl).toLowerCase())
    })).slice(0, NA_LISCIE)
  }, [trigger, people])

  const pasujace = useMemo(() => (
    trigger?.type === 'symbol' ? symbols.filter(s => symbolMatchesQuery(s, trigger.query)).slice(0, NA_LISCIE) : []
  ), [trigger, symbols])

  const nowy = trigger?.type === 'symbol' ? trigger.query.trim() : ''
  const moznaUtworzyc = !!nowy && !znajdzSymbol(symbols, nowy)
  const otwarte = osoby.length > 0 || pasujace.length > 0 || moznaUtworzyc

  // Lista rozwija się pod polem, czyli często za krawędzią okna albo pod klawiaturą.
  useEffect(() => { if (otwarte) lista.current?.scrollIntoView({ block: 'nearest' }) }, [otwarte])

  // Wstawia tekst w miejsce fragmentu [od, do) i zostawia kursor tuż za nim.
  const wstaw = (co, od, koniec) => {
    const cur = pole.current.value
    setText(cur.slice(0, od) + co + cur.slice(koniec))
    setKursor(od + co.length)
  }

  const wstawTag = (znak, nazwa) => {
    const cur = pole.current.value
    const koniec = trigger.start + 1 + trigger.query.length
    // Wstawka kończy się spacją — bez podwójnej.
    wstaw(`${znak}${nazwa} `, trigger.start, cur[koniec] === ' ' ? koniec + 1 : koniec)
    setTrigger(null)
  }

  // Przyciski pod polem: na telefonie # i małpa siedzą głęboko w klawiaturze.
  const zacznijTag = (znak) => {
    const { value, selectionStart: gdzie } = pole.current
    const co = (gdzie > 0 && !/\s/.test(value[gdzie - 1]) ? ' ' : '') + znak
    wstaw(co, gdzie, gdzie)
    setTrigger({ type: znak === '#' ? 'symbol' : 'person', query: '', start: gdzie + co.length - 1 })
  }

  const wybierzOsobe = (p) => {
    const wpisane = trigger.query.trim()
    onPickPerson(p, wpisane)
    wstawTag('@', wpisane || (p.name || '').trim().split(/\s+/)[0])
  }
  const wybierzSymbol = (s) => { onPickSymbol(s); wstawTag('#', s.name) }

  useLayoutEffect(() => {
    if (kursor == null || !pole.current) return
    pole.current.focus()
    pole.current.setSelectionRange(kursor, kursor)
    setKursor(null)
  }, [kursor])

  // Escape zamyka najpierw podpowiedzi, dopiero następny — okno (useModalA11y).
  const naKlawisz = (e) => {
    if (e.key === 'Escape' && trigger) { e.preventDefault(); setTrigger(null) }
  }

  return (
    <div className="dream-text">
      <textarea ref={pole} id="dream-text" className="form-input" value={text} onChange={zmiana} onKeyDown={naKlawisz}
        rows={6} placeholder="Opisz, co Ci się śniło. Osobę oznaczysz znakiem @, a symbol znakiem #."
        style={{ resize: 'vertical', minHeight: 130, lineHeight: 1.6 }} />

      {otwarte && (
        <div ref={lista} className="dream-suggest" onMouseDown={e => e.preventDefault()}>
          {osoby.map(p => {
            const wpisane = trigger.query.trim()
            return (
              <button type="button" key={p.id} className="dream-suggest-item" onClick={() => wybierzOsobe(p)}>
                <PersonBubble title person={p} size={26} />
                <span>{p.name}</span>
                {wpisane && !formaZnana(p, wpisane) && (
                  <span className="dream-suggest-note"><IconPlus size={10} /> zapisz „{wpisane}”</span>
                )}
              </button>
            )
          })}
          {pasujace.map(s => (
            <button type="button" key={s.id} className="dream-suggest-item" onClick={() => wybierzSymbol(s)}>
              <span className="dream-suggest-icon" style={{ '--kolor': s.color || KOLOR_SYMBOLU }}><IconTag size={14} /></span>
              <span>#{s.name}</span>
            </button>
          ))}
          {moznaUtworzyc && (
            <button type="button" className="dream-suggest-item new" onClick={() => wybierzSymbol(onCreateSymbol(nowy))}>
              <span className="dream-suggest-icon"><IconPlus size={14} /></span>
              <span>Utwórz symbol „{nowy}”</span>
            </button>
          )}
        </div>
      )}

      <div className="dream-text-tools" onMouseDown={e => e.preventDefault()}>
        <button type="button" onClick={() => zacznijTag('@')} disabled={people.length === 0}>@ osoba</button>
        <button type="button" onClick={() => zacznijTag('#')}># symbol</button>
      </div>
      {trigger?.type === 'person' && people.length === 0 && (
        <p className="dream-hint">Brak osób w bazie. Dodaj je w module „Osoby”.</p>
      )}
    </div>
  )
}

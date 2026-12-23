import { useMemo, useState } from 'react'
import { Chip } from './wspolne'
import { IconClose, IconPlus } from '../Icons'
import { symbolMatchesQuery } from '../../utils/dreams'
import { znajdzSymbol } from '../../utils/dreamRecord'

// Symbole snu wybierane z listy, bez wpisywania krzyżyka w treść. Tylko tak da
// się dodać nowy symbol z kilku słów („stary dom") — w treści spacja kończy tag.

const NA_LISCIE = 8

export default function SymbolPicker({ symbols, symbolIds, onPick, onUnpin, onCreate }) {
  const [szukane, setSzukane] = useState('')
  const nazwa = szukane.trim()

  const przypiete = symbolIds.map(id => symbols.find(s => s.id === id)).filter(Boolean)
  const wolne = useMemo(
    () => (nazwa ? symbols.filter(s => !symbolIds.includes(s.id) && symbolMatchesQuery(s, nazwa)).slice(0, NA_LISCIE) : []),
    [symbols, symbolIds, nazwa],
  )
  const istniejacy = znajdzSymbol(symbols, nazwa)

  const wybierz = (s) => { onPick(s); setSzukane('') }
  const naKlawisz = (e) => {
    if (e.key !== 'Enter' || !nazwa) return
    e.preventDefault()
    wybierz(istniejacy || onCreate(nazwa))
  }

  return (
    <div className="form-group">
      <label htmlFor="dream-symbol">Symbole <span className="label-note">— {przypiete.length ? 'dotknij, żeby odpiąć' : 'wpisz nazwę, może mieć kilka słów'}</span></label>
      {przypiete.length > 0 && (
        <div className="chip-row">
          {przypiete.map(s => (
            <button type="button" key={s.id} className="chip-btn" aria-label={`Odepnij symbol ${s.name}`} onClick={() => onUnpin(s)}>
              <Chip color={s.color || '#5BB6D9'} active>{s.name} <IconClose size={11} /></Chip>
            </button>
          ))}
        </div>
      )}
      <input id="dream-symbol" type="search" className="form-input" value={szukane} maxLength={60}
        onChange={e => setSzukane(e.target.value)} onKeyDown={naKlawisz} placeholder="Dodaj symbol, np. stary dom" />
      {nazwa && (
        <div className="chip-row">
          {wolne.map(s => (
            <button type="button" key={s.id} className="chip-btn" onClick={() => wybierz(s)}>
              <Chip color={s.color || '#5BB6D9'}>#{s.name}</Chip>
            </button>
          ))}
          {!istniejacy && (
            <button type="button" className="chip-btn new" onClick={() => wybierz(onCreate(nazwa))}>
              <IconPlus size={11} /> Dodaj „{nazwa}”
            </button>
          )}
        </div>
      )}
    </div>
  )
}

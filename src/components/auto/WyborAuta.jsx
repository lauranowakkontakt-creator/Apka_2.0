import SylwetkaAuta from './SylwetkaAuta'
import { IconPlus, IconStar } from '../Icons'
import { nazwaAuta } from '../../utils/carLogic'

// Rząd aut do wyboru, w kolorach lakieru; gwiazdka = auto główne.
export default function WyborAuta({ auta, aktywne, glowne, onChange, onDodaj }) {
  return (
    <div className="auto-wybor" role="group" aria-label="Wybór auta">
      {auta.map(a => (
        <button key={a.id} type="button" className={`auto-chip${a.id === aktywne ? ' on' : ''}`} aria-pressed={a.id === aktywne}
          style={a.kolor ? { '--auto-kolor': a.kolor } : undefined} onClick={() => onChange(a.id)}>
          <SylwetkaAuta nadwozie={a.nadwozie} kolor={a.kolor} />
          <span>{nazwaAuta(a)}</span>
          {auta.length > 1 && a.id === glowne && <IconStar size={14} aria-label="główne" />}
        </button>
      ))}
      {onDodaj && (
        <button type="button" className={`auto-chip dodaj${aktywne ? '' : ' on'}`} onClick={onDodaj}>
          <IconPlus size={15} /> <span>Dodaj auto</span>
        </button>
      )}
    </div>
  )
}

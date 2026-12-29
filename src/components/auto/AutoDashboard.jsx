import { useState, useEffect, useMemo } from 'react'
import { collection, query, orderBy, doc } from 'firebase/firestore'
import { onSnapshot } from '../../utils/subskrypcje'
import { db } from '../../firebase/config'
import { usunZCofnieciem } from '../../utils/usunZCofnieciem'
import useFallbackTimeout from '../../utils/useFallbackTimeout'
import { bladSubskrypcji } from '../../utils/polaczenie'
import SegTabs from '../SegTabs'
import StatTiles from '../StatTiles'
import { IconPlus, IconEdit, IconTrash } from '../Icons'
import FormularzTankowania from './FormularzTankowania'
import FormularzNaprawy from './FormularzNaprawy'
import DaneAuta from './DaneAuta'
import StatystykiAuta from './StatystykiAuta'
import WyborAuta from './WyborAuta'
import { TODAY, dzien } from './wspolne'
import {
  paliwo, spalanie, spalaniePoTankowaniu, kosztNa100, cenaZaLitr, wydatkiMiesiaca, kwotaRabatu,
  ostatniLicznik, przejechane, terminyAuta, terminyWszystkich, listaAut, glowneAuto, wpisyAuta, paliwaWStatystykach,
  fmt1, fmtZl, fmtKm, liczba,
} from '../../utils/carLogic'

// Auto: tankowania (benzyna, diesel, gaz) z liczeniem spalania, naprawy oraz
// dane aut (kolor, paliwo, OC, przegląd). Aut może być kilka: na górze wybiera
// się oglądane, a po wejściu otwiera się główne — do niego idą też nowe wpisy.
//
// Spalanie liczymy „od pełna do pełna”, osobno dla każdego paliwa — auto na
// gaz pali jedno i drugie naraz. Cała matematyka siedzi w utils/carLogic.js.

const ZAKLADKI = [
  { id: 'paliwo',  label: 'Paliwo' },
  { id: 'naprawy', label: 'Naprawy' },
  { id: 'staty',   label: 'Statystyki' },
  { id: 'auto',    label: 'Auto' },
]

export default function AutoDashboard({ user, setHeaderExtras }) {
  const [wszystkieTankowania, setTankowania] = useState([])
  const [wszystkieNaprawy, setNaprawy]       = useState([])
  const [ustawienia, setUstawienia] = useState(null) // null = jeszcze nie wczytane
  const [loading, setLoading]       = useState(true)
  useFallbackTimeout(() => { setLoading(false); setUstawienia(u => u || {}) })
  const [wybrane, setWybrane]       = useState(null) // null = główne
  const [dodawanie, setDodawanie]   = useState(false)
  const [tab, setTab]               = useState('paliwo')
  const [okno, setOkno]             = useState(null) // { typ: 'paliwo' | 'naprawa', wpis? }

  useEffect(() => {
    const baza = ['users', user.uid]
    const subs = [
      onSnapshot(query(collection(db, ...baza, 'carFuel'), orderBy('date', 'desc')), s => {
        setTankowania(s.docs.map(d => ({ id: d.id, ...d.data() }))); setLoading(false)
      }, bladSubskrypcji('carFuel', { przyBledzie: () => setLoading(false) })),
      onSnapshot(query(collection(db, ...baza, 'carRepairs'), orderBy('date', 'desc')),
        s => setNaprawy(s.docs.map(d => ({ id: d.id, ...d.data() }))), bladSubskrypcji('carRepairs')),
      onSnapshot(doc(db, ...baza, 'settings', 'car'), s => setUstawienia(s.data() || {}),
        bladSubskrypcji('settings/car', { przyBledzie: () => setUstawienia(u => u || {}) })),
    ]
    return () => subs.forEach(u => u())
  }, [user.uid])

  useEffect(() => {
    setHeaderExtras?.(
      <button className="hdr-btn accent" title="Nowe tankowanie" aria-label="Nowe tankowanie" onClick={() => setOkno({ typ: 'paliwo' })}>
        <IconPlus size={17} />
      </button>
    )
    return () => setHeaderExtras?.(null)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const dzis = TODAY()
  const miesiac = dzis.slice(0, 7)
  const auta = useMemo(() => listaAut(ustawienia), [ustawienia])
  const glowne = glowneAuto(ustawienia)
  const auto = auta.find(a => a.id === wybrane) || glowne
  const tankowania = useMemo(() => wpisyAuta(wszystkieTankowania, auto.id, ustawienia), [wszystkieTankowania, auto.id, ustawienia])
  const naprawy = useMemo(() => wpisyAuta(wszystkieNaprawy, auto.id, ustawienia), [wszystkieNaprawy, auto.id, ustawienia])
  const spalania = useMemo(
    () => paliwaWStatystykach(auto, tankowania).map(p => ({ ...p, ...spalanie(tankowania, p.id) })), [auto, tankowania])
  const poTankowaniu = useMemo(() => spalaniePoTankowaniu(tankowania), [tankowania])
  const koszt100 = useMemo(() => kosztNa100(tankowania), [tankowania])
  const terminy = useMemo(() => terminyAuta(auto, dzis), [auto, dzis])
  const pilne = useMemo(() => terminyWszystkich(ustawienia, dzis).filter(t => t.stan === 'po' || t.stan === 'blisko'), [ustawienia, dzis])

  if (loading || !ustawienia) return <div className="list-loading">Ładowanie...</div>

  const wybierz = (id) => { setWybrane(id); setDodawanie(false) }
  const rabaty = tankowania.filter(t => String(t.date || '').startsWith(miesiac)).reduce((s, t) => s + kwotaRabatu(t), 0)
  const usun = async (kolekcja, wpis, opis) => {
    await usunZCofnieciem(doc(db, 'users', user.uid, kolekcja, wpis.id), opis)
  }

  return (
    <div className="auto" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {pilne.length > 0 && (
        <div className="auto-alerty">
          {pilne.map(t => (
            <button key={t.id} type="button" className={`auto-alert ${t.stan}`} onClick={() => { wybierz(t.autoId); setTab('auto') }}>
              <strong>{t.label}</strong>
              <span>{t.opis} · {dzien(t.data)}</span>
            </button>
          ))}
        </div>
      )}

      <WyborAuta auta={auta} aktywne={dodawanie ? null : auto.id} glowne={glowne.id} onChange={wybierz}
        onDodaj={() => { setDodawanie(true); setTab('auto') }} />

      <StatTiles tiles={[
        ...spalania.map(p => ({ label: `${p.id === 'lpg' ? 'Gaz' : p.label} l/100 km`, value: fmt1(p.srednie), color: p.color })),
        ...(spalania.length < 3 ? [{ label: 'Koszt 100 km', value: koszt100 == null ? '–' : `${fmt1(koszt100)} zł` }] : []),
      ]} />

      <SegTabs items={ZAKLADKI} active={tab} onChange={id => { setTab(id); setDodawanie(false) }} />

      {tab === 'paliwo' && (
        <>
          <div className="auto-podsumowanie">
            <span>W tym miesiącu <b>{fmtZl(wydatkiMiesiaca(tankowania, miesiac))}</b></span>
            {rabaty > 0 && <span>Z rabatów <b>{fmtZl(rabaty)}</b></span>}
            {przejechane(tankowania) > 0 && <span>Przejechane <b>{fmtKm(przejechane(tankowania))}</b></span>}
          </div>
          {spalania.some(p => p.szacunkowe) && (
            <p className="auto-wskazowka">Spalanie jest na razie szacunkowe. Dokładny wynik pojawi się po dwóch tankowaniach „do pełna” z wpisanym stanem licznika.</p>
          )}
          {tankowania.length === 0 ? (
            <div className="list-empty">
              <p>Brak tankowań</p>
              <p className="list-empty-hint">Dodaj pierwsze przyciskiem „+”. Żeby apka policzyła spalanie, tankuj do pełna i wpisuj stan licznika.</p>
            </div>
          ) : (
            <div className="auto-lista">
              {tankowania.map(t => {
                const p = paliwo(t.fuel), cena = cenaZaLitr(t), rabat = kwotaRabatu(t), na100 = poTankowaniu[t.id]
                return (
                  <div key={t.id} className="auto-row">
                    <i style={{ background: p.color }} />
                    <div className="auto-row-main">
                      <strong>{fmt1(liczba(t.liters))} l · {fmtZl(t.price)}</strong>
                      <span>
                        {p.krotko} · {dzien(t.date)}
                        {cena ? ` · ${cena.toFixed(2).replace('.', ',')} zł/l` : ''}
                        {rabat > 0 ? ` · rabat ${fmtZl(rabat)}` : ''}
                        {liczba(t.odometer) > 0 ? ` · ${fmtKm(t.odometer)}` : ''}
                        {t.full ? ' · do pełna' : ''}
                      </span>
                      {t.note && <span className="auto-row-note">{t.note}</span>}
                    </div>
                    {na100 != null && <em className="auto-row-wynik" style={{ color: p.color }}>{fmt1(na100)}<small>l/100 km</small></em>}
                    <div className="auto-row-akcje">
                      <button type="button" className="t-btn" aria-label="Edytuj tankowanie" onClick={() => setOkno({ typ: 'paliwo', wpis: t })}><IconEdit size={13} /></button>
                      <button type="button" className="t-btn delete" aria-label="Usuń tankowanie" onClick={() => usun('carFuel', t, 'Usunięto tankowanie')}><IconTrash size={13} /></button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {tab === 'naprawy' && (
        <>
          <button type="button" className="btn-add-account" onClick={() => setOkno({ typ: 'naprawa' })}>
            <IconPlus size={15} style={{ verticalAlign: '-3px', marginRight: 4 }} /> Dodaj naprawę lub serwis
          </button>
          <div className="auto-podsumowanie">
            <span>W tym roku <b>{fmtZl(wydatkiMiesiaca(naprawy, dzis.slice(0, 4), 'cost'))}</b></span>
            <span>Razem <b>{fmtZl(naprawy.reduce((s, n) => s + liczba(n.cost), 0))}</b></span>
          </div>
          {naprawy.length === 0 ? (
            <div className="list-empty">
              <p>Brak napraw</p>
              <p className="list-empty-hint">Zapisuj tu naprawy, wymiany oleju, opon i przeglądy — z datą, kosztem i stanem licznika.</p>
            </div>
          ) : (
            <div className="auto-lista">
              {naprawy.map(n => (
                <div key={n.id} className="auto-row">
                  <i style={{ background: 'var(--accent)' }} />
                  <div className="auto-row-main">
                    <strong>{n.title}</strong>
                    <span>{dzien(n.date)}{liczba(n.cost) > 0 ? ` · ${fmtZl(n.cost)}` : ''}{liczba(n.odometer) > 0 ? ` · ${fmtKm(n.odometer)}` : ''}</span>
                    {n.note && <span className="auto-row-note">{n.note}</span>}
                  </div>
                  <div className="auto-row-akcje">
                    <button type="button" className="t-btn" aria-label="Edytuj naprawę" onClick={() => setOkno({ typ: 'naprawa', wpis: n })}><IconEdit size={13} /></button>
                    <button type="button" className="t-btn delete" aria-label="Usuń naprawę" onClick={() => usun('carRepairs', n, 'Usunięto naprawę')}><IconTrash size={13} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'staty' && <StatystykiAuta key={auto.id} tankowania={tankowania} naprawy={naprawy} paliwa={spalania} />}

      {tab === 'auto' && (
        <DaneAuta key={dodawanie ? 'nowe' : auto.id} user={user} ustawienia={ustawienia} auto={dodawanie ? null : auto}
          terminy={terminy} tankowania={tankowania} naprawy={naprawy} onZapisane={wybierz} />
      )}

      {okno?.typ === 'paliwo' && (
        <FormularzTankowania user={user} wpis={okno.wpis} auto={auto} ustawienia={ustawienia} tankowania={wszystkieTankowania} onClose={() => setOkno(null)} />
      )}
      {okno?.typ === 'naprawa' && (
        <FormularzNaprawy user={user} wpis={okno.wpis} auto={auto} ustawienia={ustawienia}
          tankowania={wszystkieTankowania} naprawy={wszystkieNaprawy} onClose={() => setOkno(null)} />
      )}
    </div>
  )
}

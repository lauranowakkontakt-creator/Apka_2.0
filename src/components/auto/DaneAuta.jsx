import { useState } from 'react'
import { doc, deleteField } from 'firebase/firestore'
import { setDoc, updateDoc, writeBatch } from '../../utils/zapis'
import { db } from '../../firebase/config'
import { log } from '../../utils/logger'
import SegTabs from '../SegTabs'
import { confirmDialog } from '../ConfirmModal'
import { toast } from '../Toast'
import { IconStar, IconTrash } from '../Icons'
import SylwetkaAuta from './SylwetkaAuta'
import { NADWOZIA, LAKIERY, dzien } from './wspolne'
import {
  NAPEDY, PALIWA, listaAut, glowneAuto, nazwaAuta, zapisAuta, paliwaAuta, domyslnePaliwo, ostatniLicznik, fmtKm,
} from '../../utils/carLogic'

// Dane i wygląd jednego auta. `auto` = null oznacza dodawanie nowego.
export default function DaneAuta({ user, ustawienia, auto, terminy, tankowania, naprawy, onZapisane }) {
  const [f, setF] = useState(null) // null = pokazujemy zapisane; obiekt = edycja
  const [saving, setSaving] = useState(false)
  const v = f || auto || {}
  const zmien = (pole) => (e) => setF({ ...v, [pole]: e.target.value })
  const ustaw = (pole, wartosc) => setF({ ...v, [pole]: wartosc })
  const ref = doc(db, 'users', user.uid, 'settings', 'car')
  const auta = listaAut(ustawienia)
  const glowne = auto && glowneAuto(ustawienia).id === auto.id
  const licznik = auto ? ostatniLicznik(tankowania, naprawy) : null

  const zapisz = async (e) => {
    e.preventDefault()
    if (!auto && !(v.name || '').trim()) { toast.error('Wpisz nazwę auta'); return }
    setSaving(true)
    const id = auto?.id || `a${Date.now().toString(36)}`
    const dane = {
      name: (v.name || '').trim(), plate: (v.plate || '').trim().toUpperCase(), year: (v.year || '').trim(),
      ocDo: v.ocDo || '', przegladDo: v.przegladDo || '', acDo: v.acDo || '', notes: (v.notes || '').trim(),
      kolor: v.kolor || '', nadwozie: v.nadwozie || '', naped: v.naped || '', domyslne: v.naped ? domyslnePaliwo(v) : '',
      dodano: auto ? auto.dodano || 0 : Date.now(),
    }
    try {
      await setDoc(ref, zapisAuta(ustawienia, id, dane), { merge: true })
      setF(null)
      toast.success(auto ? 'Dane auta zapisane' : 'Auto dodane')
      if (!auto) onZapisane(id)
    } catch { toast.error('Nie udało się zapisać') }
    setSaving(false)
  }

  const ustawGlowne = async () => {
    try {
      await setDoc(ref, { glowne: auto.id }, { merge: true })
      toast.success(`Główne auto: ${nazwaAuta(auto)}`)
    } catch { toast.error('Nie udało się zapisać') }
  }

  const usun = async () => {
    const ok = await confirmDialog({
      title: `Usunąć auto ${nazwaAuta(auto)}?`,
      message: `Znikną też jego wpisy: tankowania (${tankowania.length}) i naprawy (${naprawy.length}). Tego nie da się cofnąć.`,
      confirmLabel: 'Usuń auto',
    })
    if (!ok) return
    setSaving(true)
    try {
      // Najpierw wpisy, na końcu auto: przerwane usuwanie można po prostu powtórzyć
      const refy = [...tankowania.map(t => ['carFuel', t.id]), ...naprawy.map(n => ['carRepairs', n.id])]
      for (let i = 0; i < refy.length; i += 400) {
        const paczka = writeBatch(db)
        refy.slice(i, i + 400).forEach(([kolekcja, id]) => paczka.delete(doc(db, 'users', user.uid, kolekcja, id)))
        await paczka.commit()
      }
      await updateDoc(ref, { [`auta.${auto.id}`]: deleteField(), ...(glowne ? { glowne: deleteField() } : {}) })
      toast.success('Auto usunięte')
      onZapisane(null)
    } catch (e) {
      log.blad('auto', 'usuwanie auta nie powiodło się', e)
      toast.error('Nie udało się usunąć auta'); setSaving(false)
    }
  }

  return (
    <>
      <div className="card auto-karta">
        <div className="auto-karta-glowa">
          <SylwetkaAuta nadwozie={v.nadwozie} kolor={v.kolor} szerokosc={84} />
          <div>
            <strong>{auto ? nazwaAuta(auto) : v.name || 'Nowe auto'}</strong>
            <span>{[auto?.plate, auto?.year, licznik ? fmtKm(licznik) : ''].filter(Boolean).join(' · ') || 'Uzupełnij dane poniżej'}</span>
          </div>
        </div>
        {auto && (
          <div className="auto-terminy">
            {terminy.map(t => (
              <div key={t.pole} className={`auto-termin ${t.stan}`}>
                <span>{t.label}</span>
                <strong>{t.stan === 'brak' ? '–' : dzien(t.data)}</strong>
                <em>{t.opis}</em>
              </div>
            ))}
          </div>
        )}
        {auto && auta.length > 1 && (glowne
          ? <p className="auto-wskazowka">To jest główne auto. Otwiera się jako pierwsze i do niego trafiają nowe tankowania i naprawy.</p>
          : <button type="button" className="btn-add-account auto-glowne" onClick={ustawGlowne}><IconStar size={15} /> Ustaw jako główne</button>
        )}
      </div>

      <form className="form card auto-dane" onSubmit={zapisz}>
        <div className="form-group">
          <label htmlFor="auto-nazwa">Auto</label>
          <input id="auto-nazwa" type="text" className="form-input" maxLength={60} placeholder="np. Opel Astra" value={v.name || ''} onChange={zmien('name')} />
        </div>
        <div className="form-group">
          <label>Na co jeździ</label>
          <SegTabs items={NAPEDY} active={v.naped} onChange={id => setF({ ...v, naped: id, domyslne: '' })} />
        </div>
        {v.naped && paliwaAuta(v).length > 1 && (
          <div className="form-group">
            <label>Domyślnie tankuję</label>
            <SegTabs items={PALIWA.filter(p => paliwaAuta(v).includes(p.id))} active={domyslnePaliwo(v)} onChange={id => ustaw('domyslne', id)} />
          </div>
        )}
        <div className="form-group">
          <label>Nadwozie</label>
          <div className="auto-nadwozia">
            {NADWOZIA.map(n => (
              <button key={n.id} type="button" className={`auto-nadwozie${v.nadwozie === n.id ? ' on' : ''}`} aria-pressed={v.nadwozie === n.id} onClick={() => ustaw('nadwozie', n.id)}>
                <SylwetkaAuta nadwozie={n.id} kolor={v.kolor} />
                {n.label}
              </button>
            ))}
          </div>
        </div>
        <div className="form-group">
          <label>Kolor</label>
          <div className="auto-kolory">
            {LAKIERY.map(([hex, nazwa]) => (
              <button key={hex} type="button" title={nazwa} aria-label={nazwa} aria-pressed={v.kolor === hex}
                className={`auto-kolor${v.kolor === hex ? ' on' : ''}`} style={{ background: hex }} onClick={() => ustaw('kolor', hex)} />
            ))}
          </div>
        </div>
        <div className="auto-form-2">
          <div className="form-group">
            <label htmlFor="auto-rej">Nr rejestracyjny</label>
            <input id="auto-rej" type="text" className="form-input" maxLength={12} placeholder="np. WA 12345" value={v.plate || ''} onChange={zmien('plate')} />
          </div>
          <div className="form-group">
            <label htmlFor="auto-rok">Rocznik</label>
            <input id="auto-rok" type="text" inputMode="numeric" className="form-input" maxLength={4} placeholder="np. 2014" value={v.year || ''} onChange={zmien('year')} />
          </div>
        </div>
        <div className="auto-form-2">
          <div className="form-group">
            <label htmlFor="auto-oc">OC ważne do</label>
            <input id="auto-oc" type="date" className="form-input" value={v.ocDo || ''} onChange={zmien('ocDo')} />
          </div>
          <div className="form-group">
            <label htmlFor="auto-przeglad">Przegląd ważny do</label>
            <input id="auto-przeglad" type="date" className="form-input" value={v.przegladDo || ''} onChange={zmien('przegladDo')} />
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="auto-ac">AC ważne do (opcjonalnie)</label>
          <input id="auto-ac" type="date" className="form-input" value={v.acDo || ''} onChange={zmien('acDo')} />
        </div>
        <div className="form-group">
          <label htmlFor="auto-uwagi">Notatki (opcjonalnie)</label>
          <textarea id="auto-uwagi" className="form-input" rows={3} maxLength={800} placeholder="Ubezpieczyciel i nr polisy, rozmiar opon, olej…" value={v.notes || ''} onChange={zmien('notes')} style={{ resize: 'vertical' }} />
        </div>
        <button type="submit" className="btn-save" disabled={saving || !f}>{saving ? 'Zapisywanie…' : !auto ? 'Dodaj auto' : f ? 'Zapisz dane auta' : 'Zapisane'}</button>
        {auto && auta.length > 1 && (
          <button type="button" className="btn-add-account auto-glowne" disabled={saving} onClick={usun}><IconTrash size={14} /> Usuń to auto</button>
        )}
      </form>
    </>
  )
}

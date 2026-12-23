import PersonBubble from '../PersonBubble'
import { db } from '../../firebase/config'
import { personForms } from '../../utils/dreams'
import { formaZnana, maTresc, noweTagi, odepnijWTresci, polaSnu, senDoZapisu } from '../../utils/dreamRecord'
import { czytajSzkic, kluczSzkicu, usunSzkic, zapiszSzkic } from '../../utils/szkic'
import { opisBleduZapisu } from '../../utils/polaczenie'
import { log } from '../../utils/logger'
import { IconClose } from '../Icons'
import { toast } from '../Toast'
import { Chip, TODAY } from './wspolne'
import DreamTextField from './DreamTextField'
import DreamWriteModes from './DreamWriteModes'
import SymbolPicker from './SymbolPicker'
import { circleOf } from '../../utils/personCircles'
import {
  GUIDE_QUESTIONS, appendQuestion, hasJacksonFields, numberMeanings, NUMBER_CAVEAT,
  DREAM_POSITIONS, DREAM_SPHERES, DREAM_ORIGINS, DREAM_KINDS, DREAM_VIVIDNESS, DREAM_ATMOSPHERE,
  DREAM_COLORS, DREAM_ELEMENTS, BEFORE_SLEEP,
} from '../../utils/dreamJackson'
import { Timestamp, arrayUnion, collection, doc } from 'firebase/firestore'
import { addDoc, updateDoc } from '../../utils/zapis'
import { useEffect, useMemo, useState } from 'react'

// Formularz snu: pisanie i edycja. Wszystkie pola siedzą w jednym obiekcie
// (`pola`, patrz utils/dreamRecord.js) — ten sam obiekt jest szkicem, który
// przeżywa zamknięcie okna i odświeżenie strony.

export default function DreamForm({ user, categories, emotions: emotionList, people, symbols, onCreateSymbol, editData, onClose }) {
  const klucz = kluczSzkicu(user.uid, 'dream', editData?.id)
  // Formularz bez zmian — punkt odniesienia dla szkicu i dla „Cofnij".
  const [czyste] = useState(() => polaSnu(editData, TODAY()))
  const [szkic] = useState(() => czytajSzkic(klucz))
  const [zeSzkicu, setZeSzkicu] = useState(!!szkic)
  const [pola, setPola] = useState(() => (szkic ? { ...czyste, ...szkic } : czyste))
  const zmienione = useMemo(() => JSON.stringify(pola) !== JSON.stringify(czyste), [pola, czyste])

  const {
    title, date, text, interpretation, peopleIds, symbolIds, emotions, categories: cats, position, origin, kinds,
    sphere, atmosphere, elements, context, story, storyMoral, mindMap, diagram, spiral, wakeTime, vividness,
    colors, mainElement, numbers, beforeSleep, application,
  } = pola

  const [localSymbols, setLocalSymbols] = useState([]) // symbole utworzone w tej sesji
  const [saving, setSaving]     = useState(false)
  const [blad, setBlad]         = useState('')
  const [showGuide, setShowGuide] = useState(false)
  // Pola wg metody Jacksona — sekcja zwinięta przy szybkim zapisie, rozwinięta gdy sen je ma.
  const [showMore, setShowMore] = useState(() => hasJacksonFields(pola))
  const [showModes, setShowModes] = useState(!!(story || mindMap || diagram.length || spiral))
  const [openGroup, setOpenGroup] = useState(null)
  const [personQuery, setPersonQuery] = useState('')
  const [showAllPeople, setShowAllPeople] = useState(false)

  const ustaw = (pole, wartosc) =>
    setPola(p => ({ ...p, [pole]: typeof wartosc === 'function' ? wartosc(p[pole]) : wartosc }))
  const przelacz = (pole, id) =>
    ustaw(pole, lista => (lista.includes(id) ? lista.filter(x => x !== id) : [...lista, id]))
  const dodaj = (pole, id) => ustaw(pole, lista => (lista.includes(id) ? lista : [...lista, id]))

  // Szkic idzie do pamięci przy każdej zmianie, bez opóźnienia: karta w telefonie
  // potrafi zniknąć w dowolnej chwili, a to najwyżej kilka kilobajtów.
  useEffect(() => {
    if (zmienione) zapiszSzkic(klucz, pola)
    else usunSzkic(klucz)
  }, [klucz, pola, zmienione])

  const zacznijOdNowa = () => { setPola(czyste); setZeSzkicu(false) }

  // Pełny katalog symboli widoczny w formularzu (z bazy + utworzone teraz)
  const allSymbols = useMemo(
    () => [...new Map([...localSymbols, ...symbols].map(s => [s.id, s])).values()],
    [symbols, localSymbols],
  )

  const utworzSymbol = (nazwa) => {
    const symbol = onCreateSymbol(nazwa)
    setLocalSymbols(prev => [...prev, symbol])
    return symbol
  }

  const odepnijSymbol = (symbol) => setPola(p => ({
    ...p, symbolIds: p.symbolIds.filter(id => id !== symbol.id), text: odepnijWTresci(p.text, symbol),
  }))

  // Nowa odmiana imienia zostaje przy osobie jako ksywka — następnym razem od razu pasuje.
  const oznaczOsobe = (p, wpisane) => {
    dodaj('peopleIds', p.id)
    if (wpisane && !formaZnana(p, wpisane)) {
      updateDoc(doc(db, 'users', user.uid, 'calendarPeople', p.id), { aliases: arrayUnion(wpisane) })
        .catch(err => log.blad('sny', 'nie zapisano formy imienia', err))
    }
  }

  const zapiszNowy = (dane) =>
    addDoc(collection(db, 'users', user.uid, 'dreams'), { ...dane, createdAt: Timestamp.now() })

  const zapiszZmiany = async (dane) => {
    const ref = doc(db, 'users', user.uid, 'dreams', editData.id)
    await updateDoc(ref, dane)
    const poprzedni = { ...senDoZapisu(czyste), mentionIds: editData.mentionIds ?? [], symbolIds: czyste.symbolIds }
    toast.success('Zapisano zmiany', {
      duration: 6000,
      action: {
        label: 'Cofnij',
        onClick: async () => {
          try {
            await updateDoc(ref, { ...poprzedni, updatedAt: Timestamp.now() })
            toast.info('Przywrócono poprzednią wersję')
          } catch { toast.error('Nie udało się cofnąć') }
        },
      },
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (saving) return
    if (!maTresc(pola)) { setBlad('Wpisz tytuł albo treść snu, żeby było co zapisać.'); return }
    setBlad('')
    setSaving(true)
    try {
      // Symbol wpisany ręcznie (bez dotknięcia podpowiedzi) też ma trafić do spisu.
      const nowe = noweTagi(text, allSymbols).map(utworzSymbol)
      const dane = { ...senDoZapisu({ ...pola, date: date || TODAY() }, people, [...allSymbols, ...nowe]), updatedAt: Timestamp.now() }
      await (editData ? zapiszZmiany(dane) : zapiszNowy(dane))
      usunSzkic(klucz)
      onClose()
    } catch (err) {
      log.blad('sny', 'zapis snu odrzucony', err)
      setBlad(`${opisBleduZapisu(err)} Wpisana treść jest bezpieczna w szkicu na tym urządzeniu.`)
      setSaving(false)
    }
  }

  // Enter w polu jednolinijkowym nie zapisuje niedokończonego snu.
  const bezEntera = (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault() }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !zmienione && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3>{editData ? 'Edytuj sen' : 'Nowy sen'}</h3>
          <button aria-label="Zamknij" className="modal-close" onClick={onClose}><IconClose size={16} /></button>
        </div>
        <form onSubmit={handleSubmit} onKeyDown={bezEntera} className="form">
          {zeSzkicu && (
            <div className="draft-note" role="status">
              <span>Przywrócono niezapisany szkic.</span>
              <button type="button" onClick={zacznijOdNowa}>{editData ? 'Wróć do zapisanej wersji' : 'Zacznij od nowa'}</button>
            </div>
          )}
          <div className="form-group">
            <label>Tytuł snu</label>
            <input type="text" className="form-input" value={title} onChange={e => ustaw('title', e.target.value)}
              maxLength={120} placeholder="np. Lot nad miastem, Spotkanie z babcią..." autoFocus />
          </div>

          <div className="form-group">
            <label>Data</label>
            <input type="date" className="form-input" value={date} onChange={e => ustaw('date', e.target.value)} max={TODAY()} />
          </div>

          <div className="form-group">
            <label htmlFor="dream-text">Treść snu</label>
            <DreamTextField text={text} setText={v => ustaw('text', v)} people={people} symbols={allSymbols}
              onPickPerson={oznaczOsobe} onPickSymbol={s => dodaj('symbolIds', s.id)} onCreateSymbol={utworzSymbol} />
          </div>

          <SymbolPicker symbols={allSymbols} symbolIds={symbolIds} onCreate={utworzSymbol}
            onPick={s => dodaj('symbolIds', s.id)} onUnpin={odepnijSymbol} />

          <div className="form-group">
            <label>Kategoria snu <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— można wybrać kilka</span></label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {categories.map(c => (
                <Chip key={c.id} color={c.color} active={cats.includes(c.id)}
                  onClick={() => przelacz('categories', c.id)}>
                  {c.label}
                </Chip>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Emocje po obudzeniu <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— można wybrać kilka</span></label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {emotionList.map(em => (
                <Chip key={em.id} color={em.color} active={emotions.includes(em.id)}
                  onClick={() => przelacz('emotions', em.id)}>
                  {em.label}
                </Chip>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Osoby, które brały udział w śnie <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— {peopleIds.length > 0 ? `wybrano ${peopleIds.length}` : 'możesz też wpisać @ w treści'}</span></label>
            {people.length === 0 ? (
              <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
                Brak osób — dodaj je w module „Osoby", a pojawią się tutaj i po wpisaniu @.
              </p>
            ) : (
              <>
                {/* Wybrane osoby — zawsze widoczne */}
                {peopleIds.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {people.filter(p => peopleIds.includes(p.id)).map(p => (
                      <button type="button" key={p.id} onClick={() => przelacz('peopleIds', p.id)} style={personChip(p, true)}>
                        <PersonBubble title person={p} size={22} />{p.name}<IconClose size={11} />
                      </button>
                    ))}
                  </div>
                )}
                <input type="search" className="form-input" value={personQuery} onChange={e => setPersonQuery(e.target.value)}
                  placeholder="Szukaj osoby…" />
                {/* Podpowiedzi: przy wpisywaniu dopasowania ze wszystkich, inaczej bliscy; zawsze zwinięte do kilku */}
                {(() => {
                  const q = personQuery.trim().toLowerCase()
                  const pool = people.filter(p => !peopleIds.includes(p.id) &&
                    (q ? personForms(p).some(f => f.toLowerCase().includes(q)) || (p.name || '').toLowerCase().includes(q)
                       : showAllPeople || circleOf(p) === 'close'))
                  const list = showAllPeople || q ? pool : pool.slice(0, 8)
                  return (
                    <>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8, maxHeight: showAllPeople ? 220 : undefined, overflowY: showAllPeople ? 'auto' : undefined }}>
                        {list.map(p => (
                          <button type="button" key={p.id} onClick={() => { przelacz('peopleIds', p.id); setPersonQuery('') }} style={personChip(p, false)}>
                            <PersonBubble title person={p} size={22} />{p.name}
                          </button>
                        ))}
                        {list.length === 0 && <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Nikogo nie znaleziono</span>}
                      </div>
                      {!q && pool.length > 8 && (
                        <button type="button" onClick={() => setShowAllPeople(v => !v)} style={{ background: 'none', border: 'none', padding: '6px 0 0', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 600, color: 'var(--accent)' }}>
                          {showAllPeople ? 'Zwiń listę' : `Pokaż wszystkich (${people.filter(p => !peopleIds.includes(p.id)).length})`}
                        </button>
                      )}
                    </>
                  )
                })()}
              </>
            )}
          </div>

          <button type="button" onClick={() => setShowMore(v => !v)} style={{
            alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0, cursor: 'pointer',
            fontFamily: 'inherit', fontSize: 13, fontWeight: 600, color: 'var(--accent)',
          }}>
            {showMore ? 'Ukryj szczegóły snu' : 'Szczegóły snu: pozycja, kolory, liczby, kategorie'}
          </button>

          {showMore && (
            <>
              <div className="form-group">
                <label>Gdzie jestem w śnie <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— to mówi, o kim jest sen</span></label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {DREAM_POSITIONS.map(o => (
                    <Chip key={o.id} color="#9B7CF0" active={position === o.id}
                      onClick={() => ustaw('position', position === o.id ? '' : o.id)}>{o.label}</Chip>
                  ))}
                </div>
                {position && <p style={hintStyle}>{DREAM_POSITIONS.find(o => o.id === position)?.hint}</p>}
              </div>

              <div className="form-group">
                <label>Główny element <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— kto lub co jest w centrum uwagi</span></label>
                <input type="text" className="form-input" value={mainElement} maxLength={120}
                  onChange={e => ustaw('mainElement', e.target.value)} placeholder="np. zamknięte drzwi, powódź, dziecko..." />
              </div>

              <div className="form-group">
                <label>Sfera snu</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {DREAM_SPHERES.map(o => (
                    <Chip key={o.id} color="#5BB6D9" active={sphere === o.id}
                      onClick={() => ustaw('sphere', sphere === o.id ? '' : o.id)}>{o.label}</Chip>
                  ))}
                </div>
                {sphere && <p style={hintStyle}>{DREAM_SPHERES.find(o => o.id === sphere)?.hint}</p>}
              </div>

              <div className="form-group">
                <label>Barwa obrazu</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {DREAM_VIVIDNESS.map(o => (
                    <Chip key={o.id} color="#7C8AF0" active={vividness === o.id}
                      onClick={() => ustaw('vividness', vividness === o.id ? '' : o.id)}>{o.label}</Chip>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label>Wyraźne kolory</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {DREAM_COLORS.map(c => (
                    <Chip key={c.id} color={c.color} active={colors.includes(c.id)}
                      onClick={() => przelacz('colors', c.id)}>{c.label}</Chip>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label>Wydźwięk snu</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {DREAM_ATMOSPHERE.map(o => (
                    <Chip key={o.id} color="#E0B15A" active={atmosphere.includes(o.id)}
                      onClick={() => przelacz('atmosphere', o.id)}>{o.label}</Chip>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label>Co pojawiło się w śnie <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— dotknij grupy</span></label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {DREAM_ELEMENTS.map(g => {
                    const n = elements.filter(e => e.startsWith(g.id + ':')).length
                    return (
                      <Chip key={g.id} color="#5FBF98" active={openGroup === g.id || n > 0}
                        onClick={() => setOpenGroup(openGroup === g.id ? null : g.id)}>
                        {g.label}{n > 0 ? ` (${n})` : ''}
                      </Chip>
                    )
                  })}
                </div>
                {openGroup && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8, padding: 10, borderRadius: 10, background: 'var(--surface2)', border: '1px solid var(--border)' }}>
                    {DREAM_ELEMENTS.find(g => g.id === openGroup).items.map(item => {
                      const key = openGroup + ':' + item
                      return (
                        <Chip key={key} color="#5FBF98" active={elements.includes(key)}
                          onClick={() => przelacz('elements', key)}>{item}</Chip>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="form-group">
                <label>Liczby <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— wpisz, a pokażę znaczenie z tabeli</span></label>
                <input type="text" className="form-input" value={numbers} maxLength={80}
                  onChange={e => ustaw('numbers', e.target.value)} placeholder="np. 3, 12, 2010" />
                {numberMeanings(numbers).length > 0 && (
                  <div style={hintStyle}>
                    {numberMeanings(numbers).map(m => `${m.n} = ${m.meaning}`).join(' · ')}
                    <br />{NUMBER_CAVEAT}
                  </div>
                )}
              </div>

              <div className="form-group">
                <label>Skąd może być ten sen</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {DREAM_ORIGINS.map(o => (
                    <Chip key={o.id} color={o.color} active={origin === o.id}
                      onClick={() => ustaw('origin', origin === o.id ? '' : o.id)}>{o.label}</Chip>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label>Kategorie snu <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— może być kilka</span></label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {DREAM_KINDS.map(o => (
                    <Chip key={o.id} color={o.color} active={kinds.includes(o.id)}
                      onClick={() => przelacz('kinds', o.id)}>{o.label}</Chip>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label>Przed snem <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— gniew, pycha i alkohol osłabiają pamięć snów</span></label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {BEFORE_SLEEP.map(o => (
                    <Chip key={o.id} color="#D98B5F" active={beforeSleep.includes(o.id)}
                      onClick={() => przelacz('beforeSleep', o.id)}>{o.label}</Chip>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label>Godzina przebudzenia <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— najlepsza pora na zapis to 4:00–5:00</span></label>
                <input type="time" className="form-input" value={wakeTime} onChange={e => ustaw('wakeTime', e.target.value)} />
              </div>

              <div className="form-group">
                <label>Kontekst <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— nad czym Bóg teraz pracuje, o co się modlę</span></label>
                <textarea className="form-input" value={context} onChange={e => ustaw('context', e.target.value)}
                  rows={2} placeholder="Co dzieje się w moim życiu w tym czasie..."
                  style={{ resize: 'vertical', minHeight: 56, lineHeight: 1.6 }} />
              </div>
            </>
          )}

          <button type="button" onClick={() => setShowModes(v => !v)} style={{
            alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0, cursor: 'pointer',
            fontFamily: 'inherit', fontSize: 13, fontWeight: 600, color: 'var(--accent)',
          }}>
            {showModes ? 'Ukryj zapis rozszerzony' : 'Zapis rozszerzony: opowieść, mapa myśli, diagram, spirala'}
          </button>
          {showModes && (
            <DreamWriteModes dreamText={text}
              story={story} setStory={v => ustaw('story', v)} storyMoral={storyMoral} setStoryMoral={v => ustaw('storyMoral', v)}
              mindMap={mindMap} setMindMap={v => ustaw('mindMap', v)} diagram={diagram} setDiagram={v => ustaw('diagram', v)}
              spiral={spiral} setSpiral={v => ustaw('spiral', v)} />
          )}

          <div className="form-group">
            <label>Interpretacja <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— opcjonalnie</span></label>
            <textarea className="form-input" value={interpretation} onChange={e => ustaw('interpretation', e.target.value)}
              rows={4} placeholder="Co ten sen może oznaczać? Twoje przemyślenia, skojarzenia..."
              style={{ resize: 'vertical', minHeight: 90, lineHeight: 1.6 }} />
            <button type="button" onClick={() => setShowGuide(v => !v)} style={{
              marginTop: 8, background: 'none', border: 'none', padding: 0, cursor: 'pointer',
              fontFamily: 'inherit', fontSize: 12, fontWeight: 600, color: 'var(--accent)',
            }}>
              {showGuide ? 'Ukryj pytania pomocnicze' : 'Pytania pomocnicze do interpretacji'}
            </button>
            {showGuide && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Dotknij pytania, a wstawi się do interpretacji.</span>
                {GUIDE_QUESTIONS.map((g, i) => (
                  <div key={g.id}>
                    {(i === 0 || GUIDE_QUESTIONS[i - 1].group !== g.group) && (
                      <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '.16em', textTransform: 'uppercase', margin: '6px 0 4px' }}>{g.group}</div>
                    )}
                    <button type="button" onClick={() => ustaw('interpretation', cur => appendQuestion(cur, g.q))} style={{
                      width: '100%', textAlign: 'left', padding: '8px 10px', borderRadius: 10, cursor: 'pointer',
                      fontFamily: 'inherit', fontSize: 12, lineHeight: 1.5, color: 'var(--text-sub)',
                      background: 'var(--surface2)', border: '1px solid var(--border)',
                    }}>{g.q}</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {showMore && (
            <div className="form-group">
              <label>Zastosowanie <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— co mam z tym zrobić</span></label>
              <textarea className="form-input" value={application} onChange={e => ustaw('application', e.target.value)}
                rows={3} placeholder="Modlitwa, rozmowa, decyzja, a może poczekać..."
                style={{ resize: 'vertical', minHeight: 70, lineHeight: 1.6 }} />
            </div>
          )}

          {blad && <p className="form-error" role="alert">{blad}</p>}
          <button type="submit" className="btn-save" disabled={saving}>
            {saving ? 'Zapisywanie...' : editData ? 'Zapisz zmiany' : 'Zapisz sen'}
          </button>
        </form>
      </div>
    </div>
  )
}

// Pigułka osoby w wyborze uczestników snu.
const personChip = (p, on) => ({
  display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px 4px 4px', borderRadius: 999,
  cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 500,
  border: `1px solid ${on ? (p.color || 'var(--accent)') : 'var(--border)'}`,
  background: on ? (p.color || 'var(--accent)') + '1e' : 'var(--surface2)',
  color: on ? (p.color || 'var(--accent)') : 'var(--text-sub)',
})

const hintStyle = { margin: '6px 0 0', fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }

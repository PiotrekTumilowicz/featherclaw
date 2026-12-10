/**
 * GM: podgląd/edycja bohatera (szablon + wiele klas → computeStats).
 * Dane w `pas-snow-characters-v1` — osobno od makiety sesji.
 */
import { useEffect, useState } from 'react'
import {
  SKILL_LABELS,
  computeStats,
  loadCharactersState,
  saveCharactersState,
  type CharactersState,
  type Hero,
} from './characters'

type Props = {
  hidden?: boolean
}

export function CharacterPanel({ hidden }: Props) {
  const [state, setState] = useState<CharactersState>(() =>
    typeof localStorage === 'undefined'
      ? { templates: [], classes: [], heroes: [] }
      : loadCharactersState(),
  )
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')
  const [draftTemplate, setDraftTemplate] = useState('human')
  const [draftClasses, setDraftClasses] = useState<string[]>([])

  useEffect(() => {
    saveCharactersState(state)
  }, [state])

  const selected = state.heroes.find((h) => h.id === selectedId) ?? null
  const stats = selected
    ? computeStats(selected, state.templates, state.classes)
    : null

  function createHero() {
    const id = 'hero-' + Date.now()
    const hero: Hero = {
      id,
      name: draftName.trim() || 'Nowy bohater',
      templateId: draftTemplate,
      classIds: [...draftClasses],
    }
    setState((s) => ({ ...s, heroes: [...s.heroes, hero] }))
    setSelectedId(id)
    setDraftName('')
  }

  function toggleClass(id: string) {
    setDraftClasses((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  function applyDraftToSelected() {
    if (!selected) return
    setState((s) => ({
      ...s,
      heroes: s.heroes.map((h) =>
        h.id === selected.id
          ? {
              ...h,
              name: draftName.trim() || h.name,
              templateId: draftTemplate,
              classIds: [...draftClasses],
            }
          : h,
      ),
    }))
  }

  useEffect(() => {
    if (!selected) return
    setDraftName(selected.name)
    setDraftTemplate(selected.templateId)
    setDraftClasses([...selected.classIds])
  }, [selectedId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (hidden) return null

  const playableClasses = state.classes.filter((c) => c.id !== 'nowoprzybyly')

  return (
    <div className="panel character-panel">
      <h2>Bohaterowie (GM)</h2>
      <p className="hint">
        Bestiariusz = szablon; klasy sumują się; „Nowoprzybyły” (−20) zawsze.
      </p>

      <label>
        Istniejący bohater
        <select
          value={selectedId ?? ''}
          onChange={(e) => setSelectedId(e.target.value || null)}
        >
          <option value="">— nowy —</option>
          {state.heroes.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
      </label>

      <label>
        Imię
        <input
          value={draftName}
          maxLength={50}
          onChange={(e) => setDraftName(e.target.value)}
        />
      </label>

      <label>
        Szablon (bestiariusz)
        <select
          value={draftTemplate}
          onChange={(e) => setDraftTemplate(e.target.value)}
        >
          {state.templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>

      <fieldset className="class-picks">
        <legend>Klasy (wiele naraz)</legend>
        {playableClasses.map((c) => (
          <label key={c.id}>
            <input
              type="checkbox"
              checked={draftClasses.includes(c.id)}
              onChange={() => toggleClass(c.id)}
            />
            {c.name}
          </label>
        ))}
      </fieldset>

      {selected ? (
        <button type="button" onClick={applyDraftToSelected}>
          Zapisz zmiany bohatera
        </button>
      ) : (
        <button type="button" onClick={createHero}>
          Utwórz bohatera
        </button>
      )}

      {stats ? (
        <div className="computed-stats">
          <h3>Wyliczone atrybuty</h3>
          <ul>
            <li>Siła: {stats.attributes.sila}</li>
            <li>Zręczność: {stats.attributes.zrecznosc}</li>
            <li>Inteligencja: {stats.attributes.inteligencja}</li>
            <li>Charyzma: {stats.attributes.charyzma}</li>
          </ul>
          <h3>Umiejętności</h3>
          {Object.keys(stats.skills).length === 0 ? (
            <p>Brak</p>
          ) : (
            <ul>
              {Object.entries(stats.skills).map(([name, rank]) => (
                <li key={name}>
                  {name}: {SKILL_LABELS[rank]} ({rank})
                </li>
              ))}
            </ul>
          )}
          <small>
            Klasy w sumie: {stats.appliedClassIds.join(', ')}
          </small>
        </div>
      ) : null}
    </div>
  )
}

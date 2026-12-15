/**
 * GM: karty Gustaw / Imogen + NPC / potwory.
 * Zapis lokalny + sync na serwer (żeby czwartek nie ginął w przeglądarce).
 */
import { useEffect, useState, type FormEvent } from 'react'
import { authHeaders } from '../site/authSession'
import {
  NEWCOMER_CLASS_ID,
  SKILL_LABELS,
  computeStats,
  loadCharactersState,
  saveCharactersState,
  type Attributes,
  type CharactersState,
  type ClassModifier,
  type Hero,
  type SkillRank,
} from './characters'

type Props = {
  hidden?: boolean
}

const ATTR_LABELS: { key: keyof Attributes; label: string }[] = [
  { key: 'sila', label: 'Siła' },
  { key: 'zrecznosc', label: 'Zręczność' },
  { key: 'inteligencja', label: 'Inteligencja' },
  { key: 'charyzma', label: 'Charyzma' },
]

export function CharacterPanel({ hidden }: Props) {
  const [state, setState] = useState<CharactersState>(() =>
    typeof localStorage === 'undefined'
      ? { templates: [], classes: [], heroes: [] }
      : loadCharactersState(),
  )
  const [selectedId, setSelectedId] = useState<string | null>('hero-gustaw')
  const [syncMsg, setSyncMsg] = useState('')
  const [skillName, setSkillName] = useState('')
  const [skillRank, setSkillRank] = useState<SkillRank>(1)
  const [npcDraft, setNpcDraft] = useState({
    name: '',
    templateId: 'bandyta',
    role: 'npc' as 'npc' | 'monster',
  })
  const [classDraft, setClassDraft] = useState({
    name: '',
    description: '',
    sila: 0,
    zrecznosc: 0,
    inteligencja: 0,
    charyzma: 0,
    skillName: '',
    skillBonus: 1,
  })

  useEffect(() => {
    saveCharactersState(state)
  }, [state])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch('/api/pas-snow/characters', {
          headers: authHeaders(),
        })
        if (!res.ok) return
        const data = (await res.json()) as { charactersJson?: string | null }
        if (!data.charactersJson || cancelled) return
        const parsed = JSON.parse(data.charactersJson) as CharactersState
        if (parsed?.heroes && parsed.templates) {
          setState(parsed)
          saveCharactersState(parsed)
          setSyncMsg('Wczytano karty z serwera.')
        }
      } catch {
        /* offline / gość */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const selected = state.heroes.find((h) => h.id === selectedId) ?? null
  const stats = selected
    ? computeStats(selected, state.templates, state.classes)
    : null
  const playableClasses = state.classes.filter((c) => c.id !== 'nowoprzybyly')

  function patchSelected(patch: Partial<Hero>) {
    if (!selected) return
    setState((s) => ({
      ...s,
      heroes: s.heroes.map((h) =>
        h.id === selected.id ? { ...h, ...patch } : h,
      ),
    }))
  }

  function setOverride(key: keyof Attributes, value: number) {
    if (!selected) return
    patchSelected({
      attributeOverrides: {
        ...(selected.attributeOverrides ?? {}),
        [key]: value,
      },
    })
  }

  function addSkill(e: FormEvent) {
    e.preventDefault()
    if (!selected || !skillName.trim()) return
    patchSelected({
      skillOverrides: {
        ...(selected.skillOverrides ?? {}),
        [skillName.trim().toLowerCase()]: skillRank,
      },
    })
    setSkillName('')
  }

  function slugifyClassId(name: string) {
    const base = name
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    return base || 'klasa'
  }

  function createClass(e: FormEvent) {
    e.preventDefault()
    const name = classDraft.name.trim()
    if (!name) return
    let id = slugifyClassId(name)
    if (id === NEWCOMER_CLASS_ID || state.classes.some((c) => c.id === id)) {
      id = id + '-' + Date.now().toString(36)
    }
    const skills: Record<string, number> = {}
    const skillKey = classDraft.skillName.trim().toLowerCase()
    if (skillKey) {
      skills[skillKey] = classDraft.skillBonus
    }
    const attrs: Partial<Attributes> = {}
    for (const key of ATTR_LABELS.map((a) => a.key)) {
      const n = Number(classDraft[key]) || 0
      if (n !== 0) attrs[key] = n
    }
    const next: ClassModifier = {
      id,
      name,
      description: classDraft.description.trim(),
      attributes: attrs,
      skills,
    }
    setState((s) => ({ ...s, classes: [...s.classes, next] }))
    setClassDraft({
      name: '',
      description: '',
      sila: 0,
      zrecznosc: 0,
      inteligencja: 0,
      charyzma: 0,
      skillName: '',
      skillBonus: 1,
    })
    setSyncMsg(`Dodano klasę „${name}”. Zapisz na serwer.`)
  }

  function removeClass(classId: string) {
    if (classId === NEWCOMER_CLASS_ID) return
    setState((s) => ({
      ...s,
      classes: s.classes.filter((c) => c.id !== classId),
      heroes: s.heroes.map((h) => ({
        ...h,
        classIds: h.classIds.filter((id) => id !== classId),
      })),
    }))
  }

  function createNpc(e: FormEvent) {
    e.preventDefault()
    const name = npcDraft.name.trim()
    if (!name) return
    const id = 'npc-' + Date.now()
    const hero: Hero = {
      id,
      name,
      templateId: npcDraft.templateId,
      classIds: [],
      role: npcDraft.role,
      tokenKey: name.slice(0, 1).toUpperCase(),
      hp: npcDraft.role === 'monster' ? 25 : 15,
      hpMax: npcDraft.role === 'monster' ? 25 : 15,
      notes: '',
      attributeOverrides: {},
      skillOverrides: {},
    }
    setState((s) => ({ ...s, heroes: [...s.heroes, hero] }))
    setSelectedId(id)
    setNpcDraft((d) => ({ ...d, name: '' }))
  }

  async function pushToServer() {
    setSyncMsg('')
    try {
      const res = await fetch('/api/pas-snow/characters', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ charactersJson: JSON.stringify(state) }),
      })
      const data = (await res.json()) as { error?: string }
      if (!res.ok) {
        setSyncMsg(data.error || 'Nie udało się zapisać na serwer')
        return
      }
      setSyncMsg('Zapisano karty na serwerze — gracze je zobaczą.')
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : 'błąd sieci')
    }
  }

  if (hidden) return null

  return (
    <div className="panel character-panel ps-character-panel">
      <h2>Karty postaci (GM)</h2>
      <p className="hint">
        Gustaw = Piter, Imogen = Imogen. Uzupełnij atrybuty / HP / notatki, potem
        „Zapisz na serwer”. NPC i potwory dodajesz poniżej — potem wrzuć pionek
        w panelu Pionek.
      </p>

      <div className="ps-char-toolbar">
        <label>
          Karta
          <select
            value={selectedId ?? ''}
            onChange={(e) => setSelectedId(e.target.value || null)}
          >
            {state.heroes.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
                {h.role ? ` · ${h.role}` : ''}
                {h.accountNick ? ` (${h.accountNick})` : ''}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => void pushToServer()}>
          Zapisz na serwer
        </button>
        {syncMsg ? <small className="ps-feedback-msg">{syncMsg}</small> : null}
      </div>

      {selected ? (
        <div className="ps-char-card">
          <label>
            Imię
            <input
              value={selected.name}
              maxLength={50}
              onChange={(e) => patchSelected({ name: e.target.value })}
            />
          </label>
          <label>
            Konto (nick BezaSpace)
            <input
              value={selected.accountNick ?? ''}
              maxLength={24}
              placeholder="Piter / Imogen"
              onChange={(e) =>
                patchSelected({ accountNick: e.target.value || undefined })
              }
            />
          </label>
          <label>
            Pionek (1–3 znaki)
            <input
              value={selected.tokenKey ?? ''}
              maxLength={3}
              onChange={(e) =>
                patchSelected({ tokenKey: e.target.value.toUpperCase() })
              }
            />
          </label>
          <label>
            Rola
            <select
              value={selected.role ?? 'player'}
              onChange={(e) =>
                patchSelected({
                  role: e.target.value as Hero['role'],
                })
              }
            >
              <option value="player">Gracz</option>
              <option value="npc">NPC</option>
              <option value="monster">Potwór</option>
            </select>
          </label>
          <label>
            Szablon (bestiariusz)
            <select
              value={selected.templateId}
              onChange={(e) => patchSelected({ templateId: e.target.value })}
            >
              {state.templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="class-picks">
            <legend>Klasy</legend>
            {playableClasses.length === 0 ? (
              <p className="ps-muted-note">Brak klas — dodaj poniżej.</p>
            ) : (
              playableClasses.map((c) => {
                const mods = ATTR_LABELS.map(({ key, label }) => {
                  const n = c.attributes[key]
                  if (!n) return null
                  return `${label} ${n > 0 ? '+' : ''}${n}`
                }).filter(Boolean)
                return (
                  <div key={c.id} className="ps-class-row">
                    <label>
                      <input
                        type="checkbox"
                        checked={selected.classIds.includes(c.id)}
                        onChange={() => {
                          const next = selected.classIds.includes(c.id)
                            ? selected.classIds.filter((x) => x !== c.id)
                            : [...selected.classIds, c.id]
                          patchSelected({ classIds: next })
                        }}
                      />
                      <span>
                        <strong>{c.name}</strong>
                        {mods.length ? (
                          <small className="ps-class-mods">
                            {' '}
                            · {mods.join(', ')}
                          </small>
                        ) : null}
                      </span>
                    </label>
                    <button
                      type="button"
                      className="ps-class-remove"
                      title="Usuń klasę z listy"
                      onClick={() => removeClass(c.id)}
                    >
                      Usuń
                    </button>
                  </div>
                )
              })
            )}
          </fieldset>

          <div className="ps-char-hp">
            <label>
              HP
              <input
                type="number"
                value={selected.hp ?? 0}
                onChange={(e) =>
                  patchSelected({ hp: Number(e.target.value) || 0 })
                }
              />
            </label>
            <label>
              HP max
              <input
                type="number"
                value={selected.hpMax ?? 0}
                onChange={(e) =>
                  patchSelected({ hpMax: Number(e.target.value) || 0 })
                }
              />
            </label>
          </div>

          <fieldset className="ps-char-attrs">
            <legend>Atrybuty na karcie (MG wpisuje finalne)</legend>
            {ATTR_LABELS.map(({ key, label }) => (
              <label key={key}>
                {label}
                <input
                  type="number"
                  value={
                    selected.attributeOverrides?.[key] ??
                    stats?.attributes[key] ??
                    0
                  }
                  onChange={(e) =>
                    setOverride(key, Number(e.target.value) || 0)
                  }
                />
              </label>
            ))}
          </fieldset>

          <form className="ps-char-skill-form" onSubmit={addSkill}>
            <label>
              Umiejętność
              <input
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
                placeholder="np. tropienie"
              />
            </label>
            <label>
              Ranga
              <select
                value={skillRank}
                onChange={(e) =>
                  setSkillRank(Number(e.target.value) as SkillRank)
                }
              >
                {([0, 1, 2, 3, 4] as SkillRank[]).map((r) => (
                  <option key={r} value={r}>
                    {SKILL_LABELS[r]} ({r})
                  </option>
                ))}
              </select>
            </label>
            <button type="submit">Dodaj umiejętność</button>
          </form>

          <label className="ps-form-span">
            Notatki na karcie
            <textarea
              rows={4}
              value={selected.notes ?? ''}
              onChange={(e) => patchSelected({ notes: e.target.value })}
              placeholder="Tło postaci, ekwipunek, cele…"
            />
          </label>

          {stats ? (
            <div className="computed-stats">
              <h3>Podgląd karty</h3>
              <ul>
                <li>
                  HP: {selected.hp ?? '—'} / {selected.hpMax ?? '—'}
                </li>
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
            </div>
          ) : null}
        </div>
      ) : null}

      <form className="ps-class-create note-form" onSubmit={createClass}>
        <h3>Dodaj klasę</h3>
        <p className="hint">
          Klasa = modyfikatory (można mieć kilka naraz). Po dodaniu zaznacz ją na
          karcie postaci i zapisz na serwer.
        </p>
        <label>
          Nazwa
          <input
            required
            value={classDraft.name}
            maxLength={40}
            placeholder="np. Mag, Kleryk…"
            onChange={(e) =>
              setClassDraft((d) => ({ ...d, name: e.target.value }))
            }
          />
        </label>
        <label className="ps-form-span">
          Opis
          <input
            value={classDraft.description}
            maxLength={120}
            placeholder="Krótko, co daje ta klasa"
            onChange={(e) =>
              setClassDraft((d) => ({ ...d, description: e.target.value }))
            }
          />
        </label>
        <fieldset className="ps-char-attrs">
          <legend>Modyfikatory atrybutów</legend>
          {ATTR_LABELS.map(({ key, label }) => (
            <label key={key}>
              {label}
              <input
                type="number"
                value={classDraft[key]}
                onChange={(e) =>
                  setClassDraft((d) => ({
                    ...d,
                    [key]: Number(e.target.value) || 0,
                  }))
                }
              />
            </label>
          ))}
        </fieldset>
        <div className="ps-char-skill-form">
          <label>
            Umiejętność (opcjonalnie)
            <input
              value={classDraft.skillName}
              placeholder="np. magia"
              onChange={(e) =>
                setClassDraft((d) => ({ ...d, skillName: e.target.value }))
              }
            />
          </label>
          <label>
            Bonus rangi
            <input
              type="number"
              min={0}
              max={4}
              value={classDraft.skillBonus}
              onChange={(e) =>
                setClassDraft((d) => ({
                  ...d,
                  skillBonus: Number(e.target.value) || 0,
                }))
              }
            />
          </label>
        </div>
        <button type="submit">Dodaj klasę</button>
      </form>

      <form className="ps-npc-create note-form" onSubmit={createNpc}>
        <h3>Dodaj NPC / potwora</h3>
        <label>
          Nazwa
          <input
            required
            value={npcDraft.name}
            maxLength={50}
            onChange={(e) =>
              setNpcDraft((d) => ({ ...d, name: e.target.value }))
            }
          />
        </label>
        <label>
          Typ
          <select
            value={npcDraft.role}
            onChange={(e) =>
              setNpcDraft((d) => ({
                ...d,
                role: e.target.value as 'npc' | 'monster',
              }))
            }
          >
            <option value="npc">NPC</option>
            <option value="monster">Potwór</option>
          </select>
        </label>
        <label>
          Szablon
          <select
            value={npcDraft.templateId}
            onChange={(e) =>
              setNpcDraft((d) => ({ ...d, templateId: e.target.value }))
            }
          >
            {state.templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Dodaj kartę</button>
      </form>
    </div>
  )
}

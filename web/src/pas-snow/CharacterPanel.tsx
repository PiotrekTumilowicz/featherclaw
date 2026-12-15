/**
 * GM: karty Gustaw / Imogen + NPC / potwory + klasy / szablony.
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
  type BestiaryTemplate,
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

type SkillDraftRow = { name: string; value: number }

type ClassDraft = {
  name: string
  description: string
  sila: number
  zrecznosc: number
  inteligencja: number
  charyzma: number
  skills: SkillDraftRow[]
}

type TemplateDraft = {
  name: string
  description: string
  sila: number
  zrecznosc: number
  inteligencja: number
  charyzma: number
  skills: SkillDraftRow[]
}

const EMPTY_CLASS_DRAFT: ClassDraft = {
  name: '',
  description: '',
  sila: 0,
  zrecznosc: 0,
  inteligencja: 0,
  charyzma: 0,
  skills: [],
}

const EMPTY_TEMPLATE_DRAFT: TemplateDraft = {
  name: '',
  description: '',
  sila: 100,
  zrecznosc: 100,
  inteligencja: 100,
  charyzma: 100,
  skills: [],
}

function skillsToRows(skills: Record<string, number>): SkillDraftRow[] {
  return Object.entries(skills).map(([name, value]) => ({
    name,
    value: Number(value) || 0,
  }))
}

function rowsToSkillMap(rows: SkillDraftRow[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const row of rows) {
    const key = row.name.trim().toLowerCase()
    if (!key) continue
    out[key] = Number(row.value) || 0
  }
  return out
}

function rowsToSkillRanks(rows: SkillDraftRow[]): Record<string, SkillRank> {
  const out: Record<string, SkillRank> = {}
  for (const row of rows) {
    const key = row.name.trim().toLowerCase()
    if (!key) continue
    const n = Number(row.value) || 0
    out[key] = (n <= 0 ? 0 : n >= 4 ? 4 : n) as SkillRank
  }
  return out
}

function slugifyId(name: string, fallback: string) {
  const base = name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return base || fallback
}

function uniqueId(
  base: string,
  taken: (id: string) => boolean,
  reserved?: string,
) {
  let id = base
  if ((reserved && id === reserved) || taken(id)) {
    id = base + '-' + Date.now().toString(36)
  }
  return id
}

function classToDraft(c: ClassModifier): ClassDraft {
  return {
    name: c.name,
    description: c.description,
    sila: c.attributes.sila ?? 0,
    zrecznosc: c.attributes.zrecznosc ?? 0,
    inteligencja: c.attributes.inteligencja ?? 0,
    charyzma: c.attributes.charyzma ?? 0,
    skills: skillsToRows(c.skills),
  }
}

function draftToClass(id: string, draft: ClassDraft): ClassModifier {
  const attributes: Partial<Attributes> = {}
  for (const { key } of ATTR_LABELS) {
    const n = Number(draft[key]) || 0
    if (n !== 0) attributes[key] = n
  }
  return {
    id,
    name: draft.name.trim(),
    description: draft.description.trim(),
    attributes,
    skills: rowsToSkillMap(draft.skills),
  }
}

function templateToDraft(t: BestiaryTemplate): TemplateDraft {
  return {
    name: t.name,
    description: t.description,
    sila: t.attributes.sila,
    zrecznosc: t.attributes.zrecznosc,
    inteligencja: t.attributes.inteligencja,
    charyzma: t.attributes.charyzma,
    skills: skillsToRows(t.skills),
  }
}

function draftToTemplate(id: string, draft: TemplateDraft): BestiaryTemplate {
  return {
    id,
    name: draft.name.trim(),
    description: draft.description.trim(),
    attributes: {
      sila: Number(draft.sila) || 0,
      zrecznosc: Number(draft.zrecznosc) || 0,
      inteligencja: Number(draft.inteligencja) || 0,
      charyzma: Number(draft.charyzma) || 0,
    },
    skills: rowsToSkillRanks(draft.skills),
  }
}

function formatAttrMods(attrs: Partial<Attributes>) {
  return ATTR_LABELS.map(({ key, label }) => {
    const n = attrs[key]
    if (!n) return null
    return `${label} ${n > 0 ? '+' : ''}${n}`
  }).filter(Boolean)
}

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
  const [classSkillName, setClassSkillName] = useState('')
  const [classSkillBonus, setClassSkillBonus] = useState(1)
  const [templateSkillName, setTemplateSkillName] = useState('')
  const [templateSkillRank, setTemplateSkillRank] = useState<SkillRank>(1)
  const [npcDraft, setNpcDraft] = useState({
    name: '',
    templateId: 'bandyta',
    role: 'npc' as 'npc' | 'monster',
  })
  const [classDraft, setClassDraft] = useState<ClassDraft>(EMPTY_CLASS_DRAFT)
  const [editingClassId, setEditingClassId] = useState<string | null>(null)
  const [templateDraft, setTemplateDraft] =
    useState<TemplateDraft>(EMPTY_TEMPLATE_DRAFT)
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(
    null,
  )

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
  const playableClasses = state.classes.filter((c) => c.id !== NEWCOMER_CLASS_ID)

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
    const key = skillName.trim().toLowerCase()
    patchSelected({
      skillOverrides: {
        ...(selected.skillOverrides ?? {}),
        [key]: skillRank,
      },
    })
    setSkillName('')
    setSkillRank(1)
    setSyncMsg(`Dodano umiejętność „${key}”. Zapisz na serwer.`)
  }

  function setSkillOverride(name: string, rank: SkillRank) {
    if (!selected) return
    patchSelected({
      skillOverrides: {
        ...(selected.skillOverrides ?? {}),
        [name]: rank,
      },
    })
  }

  function removeSkillOverride(name: string) {
    if (!selected) return
    const next = { ...(selected.skillOverrides ?? {}) }
    delete next[name]
    patchSelected({ skillOverrides: next })
    setSyncMsg(`Usunięto umiejętność „${name}”. Zapisz na serwer.`)
  }

  function addClassDraftSkill() {
    const name = classSkillName.trim().toLowerCase()
    if (!name) return
    setClassDraft((d) => {
      const without = d.skills.filter((s) => s.name !== name)
      return { ...d, skills: [...without, { name, value: classSkillBonus }] }
    })
    setClassSkillName('')
    setClassSkillBonus(1)
  }

  function addTemplateDraftSkill() {
    const name = templateSkillName.trim().toLowerCase()
    if (!name) return
    setTemplateDraft((d) => {
      const without = d.skills.filter((s) => s.name !== name)
      return {
        ...d,
        skills: [...without, { name, value: templateSkillRank }],
      }
    })
    setTemplateSkillName('')
    setTemplateSkillRank(1)
  }

  function removeDraftSkill(which: 'class' | 'template', name: string) {
    if (which === 'class') {
      setClassDraft((d) => ({
        ...d,
        skills: d.skills.filter((s) => s.name !== name),
      }))
    } else {
      setTemplateDraft((d) => ({
        ...d,
        skills: d.skills.filter((s) => s.name !== name),
      }))
    }
  }

  function startEditClass(c: ClassModifier) {
    if (c.id === NEWCOMER_CLASS_ID) return
    setEditingClassId(c.id)
    setClassDraft(classToDraft(c))
    setSyncMsg(`Edycja klasy „${c.name}”.`)
  }

  function cancelClassEdit() {
    setEditingClassId(null)
    setClassDraft(EMPTY_CLASS_DRAFT)
    setClassSkillName('')
    setClassSkillBonus(1)
  }

  function saveClass(e: FormEvent) {
    e.preventDefault()
    const name = classDraft.name.trim()
    if (!name) return

    if (editingClassId) {
      const next = draftToClass(editingClassId, classDraft)
      setState((s) => ({
        ...s,
        classes: s.classes.map((c) =>
          c.id === editingClassId ? next : c,
        ),
      }))
      setSyncMsg(`Zaktualizowano klasę „${name}”. Zapisz na serwer.`)
      cancelClassEdit()
      return
    }

    const id = uniqueId(
      slugifyId(name, 'klasa'),
      (cand) => state.classes.some((c) => c.id === cand),
      NEWCOMER_CLASS_ID,
    )
    setState((s) => ({
      ...s,
      classes: [...s.classes, draftToClass(id, classDraft)],
    }))
    setClassDraft(EMPTY_CLASS_DRAFT)
    setSyncMsg(`Dodano klasę „${name}”. Zapisz na serwer.`)
  }

  function duplicateClass(classId: string) {
    const src = state.classes.find((c) => c.id === classId)
    if (!src || src.id === NEWCOMER_CLASS_ID) return
    const id = uniqueId(
      slugifyId(src.name, 'klasa') + '-kopia',
      (cand) => state.classes.some((c) => c.id === cand),
      NEWCOMER_CLASS_ID,
    )
    const copy: ClassModifier = {
      ...structuredClone(src),
      id,
      name: src.name + ' (kopia)',
    }
    setState((s) => ({ ...s, classes: [...s.classes, copy] }))
    setEditingClassId(id)
    setClassDraft(classToDraft(copy))
    setSyncMsg(`Zduplikowano klasę „${src.name}”. Zapisz na serwer.`)
  }

  function removeClass(classId: string) {
    if (classId === NEWCOMER_CLASS_ID) return
    if (editingClassId === classId) cancelClassEdit()
    setState((s) => ({
      ...s,
      classes: s.classes.filter((c) => c.id !== classId),
      heroes: s.heroes.map((h) => ({
        ...h,
        classIds: h.classIds.filter((id) => id !== classId),
      })),
    }))
    setSyncMsg('Usunięto klasę. Zapisz na serwer.')
  }

  function startEditTemplate(t: BestiaryTemplate) {
    setEditingTemplateId(t.id)
    setTemplateDraft(templateToDraft(t))
    setSyncMsg(`Edycja szablonu „${t.name}”.`)
  }

  function cancelTemplateEdit() {
    setEditingTemplateId(null)
    setTemplateDraft(EMPTY_TEMPLATE_DRAFT)
    setTemplateSkillName('')
    setTemplateSkillRank(1)
  }

  function saveTemplate(e: FormEvent) {
    e.preventDefault()
    const name = templateDraft.name.trim()
    if (!name) return

    if (editingTemplateId) {
      const next = draftToTemplate(editingTemplateId, templateDraft)
      setState((s) => ({
        ...s,
        templates: s.templates.map((t) =>
          t.id === editingTemplateId ? next : t,
        ),
      }))
      setSyncMsg(`Zaktualizowano szablon „${name}”. Zapisz na serwer.`)
      cancelTemplateEdit()
      return
    }

    const id = uniqueId(slugifyId(name, 'szablon'), (cand) =>
      state.templates.some((t) => t.id === cand),
    )
    setState((s) => ({
      ...s,
      templates: [...s.templates, draftToTemplate(id, templateDraft)],
    }))
    setTemplateDraft(EMPTY_TEMPLATE_DRAFT)
    setSyncMsg(`Dodano szablon „${name}”. Zapisz na serwer.`)
  }

  function duplicateTemplate(templateId: string) {
    const src = state.templates.find((t) => t.id === templateId)
    if (!src) return
    const id = uniqueId(
      slugifyId(src.name, 'szablon') + '-kopia',
      (cand) => state.templates.some((t) => t.id === cand),
    )
    const copy: BestiaryTemplate = {
      ...structuredClone(src),
      id,
      name: src.name + ' (kopia)',
    }
    setState((s) => ({ ...s, templates: [...s.templates, copy] }))
    setEditingTemplateId(id)
    setTemplateDraft(templateToDraft(copy))
    setSyncMsg(`Zduplikowano szablon „${src.name}”. Zapisz na serwer.`)
  }

  function removeTemplate(templateId: string) {
    const inUse = state.heroes.some((h) => h.templateId === templateId)
    if (inUse) {
      setSyncMsg('Szablon jest używany na karcie — zmień szablon na kartach.')
      return
    }
    if (editingTemplateId === templateId) cancelTemplateEdit()
    setState((s) => ({
      ...s,
      templates: s.templates.filter((t) => t.id !== templateId),
    }))
    setSyncMsg('Usunięto szablon. Zapisz na serwer.')
  }

  function duplicateHero() {
    if (!selected) return
    const id = 'hero-' + Date.now().toString(36)
    const copy: Hero = {
      ...structuredClone(selected),
      id,
      name: selected.name + ' (kopia)',
      accountNick: undefined,
      tokenKey: (selected.tokenKey || selected.name.slice(0, 1)).toUpperCase(),
    }
    setState((s) => ({ ...s, heroes: [...s.heroes, copy] }))
    setSelectedId(id)
    setSyncMsg(`Zduplikowano kartę „${selected.name}”. Zapisz na serwer.`)
  }

  function removeHero() {
    if (!selected) return
    if (selected.role === 'player' && state.heroes.filter((h) => h.role === 'player').length <= 1) {
      setSyncMsg('Zostaw przynajmniej jedną kartę gracza.')
      return
    }
    const id = selected.id
    setState((s) => ({
      ...s,
      heroes: s.heroes.filter((h) => h.id !== id),
    }))
    setSelectedId((prev) => {
      if (prev !== id) return prev
      const rest = state.heroes.filter((h) => h.id !== id)
      return rest[0]?.id ?? null
    })
    setSyncMsg('Usunięto kartę. Zapisz na serwer.')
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
    setSyncMsg(`Dodano kartę „${name}”. Zapisz na serwer.`)
  }

  async function pushToServer() {
    setSyncMsg('Zapisuję…')
    try {
      const res = await fetch('/api/pas-snow/characters', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ charactersJson: JSON.stringify(state) }),
      })
      const raw = await res.text()
      let data: { error?: string; ok?: boolean } = {}
      try {
        data = raw ? (JSON.parse(raw) as typeof data) : {}
      } catch {
        setSyncMsg(
          res.ok
            ? 'serwer zwrócił nie-JSON'
            : `błąd serwera (HTTP ${res.status})`,
        )
        return
      }
      if (!res.ok) {
        setSyncMsg(
          data.error ||
            (res.status === 401
              ? 'nie zalogowany — zaloguj się jako LuKo'
              : `Nie udało się zapisać (${res.status})`),
        )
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
        Edytuj / duplikuj karty, klasy i szablony lokalnie, potem „Zapisz na
        serwer”.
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
        <button type="button" onClick={duplicateHero} disabled={!selected}>
          Duplikuj kartę
        </button>
        <button
          type="button"
          className="ps-char-danger"
          onClick={removeHero}
          disabled={!selected}
        >
          Usuń kartę
        </button>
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
            <legend>Klasy na karcie</legend>
            {playableClasses.length === 0 ? (
              <p className="ps-muted-note">Brak klas — dodaj poniżej.</p>
            ) : (
              playableClasses.map((c) => {
                const mods = formatAttrMods(c.attributes)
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
                    <div className="ps-row-actions">
                      <button
                        type="button"
                        className="ps-class-remove"
                        onClick={() => startEditClass(c)}
                      >
                        Edytuj
                      </button>
                      <button
                        type="button"
                        className="ps-class-remove"
                        onClick={() => duplicateClass(c.id)}
                      >
                        Kopia
                      </button>
                      <button
                        type="button"
                        className="ps-class-remove"
                        onClick={() => removeClass(c.id)}
                      >
                        Usuń
                      </button>
                    </div>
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

          <section className="ps-char-skills">
            <h3>Umiejętności postaci</h3>
            <p className="hint">
              Dodaj dowolną liczbę umiejętności na kartę (ranga 0–4). Potem
              Zapisz na serwer.
            </p>
            {Object.keys(selected.skillOverrides ?? {}).length === 0 ? (
              <p className="ps-muted-note">Brak ręcznych umiejętności na karcie.</p>
            ) : (
              <ul className="ps-skill-list">
                {Object.entries(selected.skillOverrides ?? {}).map(
                  ([name, rank]) => (
                    <li key={name} className="ps-skill-row">
                      <strong>{name}</strong>
                      <select
                        value={rank}
                        aria-label={`Ranga ${name}`}
                        onChange={(e) =>
                          setSkillOverride(
                            name,
                            Number(e.target.value) as SkillRank,
                          )
                        }
                      >
                        {([0, 1, 2, 3, 4] as SkillRank[]).map((r) => (
                          <option key={r} value={r}>
                            {SKILL_LABELS[r]} ({r})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="ps-class-remove"
                        onClick={() => removeSkillOverride(name)}
                      >
                        Usuń
                      </button>
                    </li>
                  ),
                )}
              </ul>
            )}
            <form className="ps-char-skill-form" onSubmit={addSkill}>
              <label>
                Nowa umiejętność
                <input
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  placeholder="np. tropienie, magia…"
                  maxLength={40}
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
          </section>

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
              <h3>Umiejętności (łącznie)</h3>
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

      <form className="ps-class-create note-form" onSubmit={saveClass}>
        <h3>{editingClassId ? 'Edytuj klasę' : 'Dodaj klasę'}</h3>
        <p className="hint">
          Klasa = modyfikatory (można mieć kilka naraz). Zmiany lokalne — potem
          Zapisz na serwer.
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
        <div className="ps-char-skills">
          <h4>Umiejętności klasy</h4>
          {classDraft.skills.length === 0 ? (
            <p className="ps-muted-note">Brak — dodaj poniżej.</p>
          ) : (
            <ul className="ps-skill-list">
              {classDraft.skills.map((row) => (
                <li key={row.name} className="ps-skill-row">
                  <strong>{row.name}</strong>
                  <span>+{row.value}</span>
                  <button
                    type="button"
                    className="ps-class-remove"
                    onClick={() => removeDraftSkill('class', row.name)}
                  >
                    Usuń
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="ps-char-skill-form">
            <label>
              Nowa umiejętność
              <input
                value={classSkillName}
                onChange={(e) => setClassSkillName(e.target.value)}
                placeholder="np. magia, tropienie…"
                maxLength={40}
              />
            </label>
            <label>
              Bonus rangi
              <select
                value={classSkillBonus}
                onChange={(e) => setClassSkillBonus(Number(e.target.value) || 0)}
              >
                {[0, 1, 2, 3, 4].map((r) => (
                  <option key={r} value={r}>
                    +{r}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" onClick={addClassDraftSkill}>
              Dodaj umiejętność
            </button>
          </div>
        </div>
        <div className="ps-form-actions">
          <button type="submit">
            {editingClassId ? 'Zapisz klasę' : 'Dodaj klasę'}
          </button>
          {editingClassId ? (
            <button type="button" onClick={cancelClassEdit}>
              Anuluj
            </button>
          ) : null}
        </div>
      </form>

      <section className="ps-template-manage note-form">
        <h3>Szablony (bestiariusz)</h3>
        <ul className="ps-entity-list">
          {state.templates.map((t) => (
            <li key={t.id} className="ps-class-row">
              <span>
                <strong>{t.name}</strong>
                <small className="ps-class-mods">
                  {' '}
                  · S{t.attributes.sila} Zr{t.attributes.zrecznosc} Int
                  {t.attributes.inteligencja} Cha{t.attributes.charyzma}
                </small>
              </span>
              <div className="ps-row-actions">
                <button
                  type="button"
                  className="ps-class-remove"
                  onClick={() => startEditTemplate(t)}
                >
                  Edytuj
                </button>
                <button
                  type="button"
                  className="ps-class-remove"
                  onClick={() => duplicateTemplate(t.id)}
                >
                  Kopia
                </button>
                <button
                  type="button"
                  className="ps-class-remove"
                  onClick={() => removeTemplate(t.id)}
                >
                  Usuń
                </button>
              </div>
            </li>
          ))}
        </ul>

        <form onSubmit={saveTemplate}>
          <h4>{editingTemplateId ? 'Edytuj szablon' : 'Dodaj szablon'}</h4>
          <label>
            Nazwa
            <input
              required
              value={templateDraft.name}
              maxLength={40}
              onChange={(e) =>
                setTemplateDraft((d) => ({ ...d, name: e.target.value }))
              }
            />
          </label>
          <label className="ps-form-span">
            Opis
            <input
              value={templateDraft.description}
              maxLength={120}
              onChange={(e) =>
                setTemplateDraft((d) => ({
                  ...d,
                  description: e.target.value,
                }))
              }
            />
          </label>
          <fieldset className="ps-char-attrs">
            <legend>Atrybuty bazowe</legend>
            {ATTR_LABELS.map(({ key, label }) => (
              <label key={key}>
                {label}
                <input
                  type="number"
                  value={templateDraft[key]}
                  onChange={(e) =>
                    setTemplateDraft((d) => ({
                      ...d,
                      [key]: Number(e.target.value) || 0,
                    }))
                  }
                />
              </label>
            ))}
          </fieldset>
          <div className="ps-char-skills">
            <h4>Umiejętności szablonu</h4>
            {templateDraft.skills.length === 0 ? (
              <p className="ps-muted-note">Brak — dodaj poniżej.</p>
            ) : (
              <ul className="ps-skill-list">
                {templateDraft.skills.map((row) => (
                  <li key={row.name} className="ps-skill-row">
                    <strong>{row.name}</strong>
                    <span>
                      {SKILL_LABELS[
                        (row.value <= 0
                          ? 0
                          : row.value >= 4
                            ? 4
                            : row.value) as SkillRank
                      ]}{' '}
                      ({row.value})
                    </span>
                    <button
                      type="button"
                      className="ps-class-remove"
                      onClick={() => removeDraftSkill('template', row.name)}
                    >
                      Usuń
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="ps-char-skill-form">
              <label>
                Nowa umiejętność
                <input
                  value={templateSkillName}
                  onChange={(e) => setTemplateSkillName(e.target.value)}
                  placeholder="np. ugryzienie…"
                  maxLength={40}
                />
              </label>
              <label>
                Ranga
                <select
                  value={templateSkillRank}
                  onChange={(e) =>
                    setTemplateSkillRank(Number(e.target.value) as SkillRank)
                  }
                >
                  {([0, 1, 2, 3, 4] as SkillRank[]).map((r) => (
                    <option key={r} value={r}>
                      {SKILL_LABELS[r]} ({r})
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={addTemplateDraftSkill}>
                Dodaj umiejętność
              </button>
            </div>
          </div>
          <div className="ps-form-actions">
            <button type="submit">
              {editingTemplateId ? 'Zapisz szablon' : 'Dodaj szablon'}
            </button>
            {editingTemplateId ? (
              <button type="button" onClick={cancelTemplateEdit}>
                Anuluj
              </button>
            ) : null}
          </div>
        </form>
      </section>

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

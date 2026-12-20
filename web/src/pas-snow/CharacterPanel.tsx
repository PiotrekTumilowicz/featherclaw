/**
 * GM: karty Gustaw / Imogen + NPC / potwory + rasy + klasy.
 * Zapis lokalny + sync na serwer (żeby czwartek nie ginął w przeglądarce).
 */
import { useEffect, useState, type FormEvent } from 'react'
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
import {
  notifyCharactersUpdated,
  pullCharactersFromServer,
  pushCharactersToServer,
} from './charactersApi'
import { AvatarPicker } from './AvatarPicker'

type Props = {
  hidden?: boolean
  /** Otwórz od razu kartę pionka ze stołu (tokenKey G/I/…). */
  selectTokenKey?: string | null
  /** Nazwa z rosteru, gdy pionek nie ma jeszcze karty. */
  selectTokenName?: string | null
  /** Po zmianie ekwipunku na karcie — rodzic loguje / syncuje sesję. */
  onInventoryChange?: (info: {
    hero: Hero
    previous: string[]
    next: string[]
    added: string[]
  }) => void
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

export function CharacterPanel({
  hidden,
  selectTokenKey,
  selectTokenName,
  onInventoryChange,
}: Props) {
  const [state, setState] = useState<CharactersState>(() =>
    typeof localStorage === 'undefined'
      ? { templates: [], classes: [], heroes: [] }
      : loadCharactersState(),
  )
  const [selectedId, setSelectedId] = useState<string | null>('hero-gustaw')
  const [syncMsg, setSyncMsg] = useState('')
  const [inventoryDraft, setInventoryDraft] = useState('')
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
      const parsed = await pullCharactersFromServer()
      if (!parsed || cancelled) return
      setState(parsed)
      setSyncMsg('Wczytano karty z serwera.')
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Ze stołu: „Edytuj” → ta sama karta co pionek.
  useEffect(() => {
    if (!selectTokenKey) return
    const key = selectTokenKey.toUpperCase()
    const match =
      state.heroes.find(
        (h) => (h.tokenKey || '').toUpperCase() === key,
      ) ?? null
    if (match) setSelectedId(match.id)
  }, [selectTokenKey, state.heroes])

  function bindTokenCard() {
    if (!selectTokenKey) return
    const key = selectTokenKey.toUpperCase()
    if (state.heroes.some((h) => (h.tokenKey || '').toUpperCase() === key)) {
      return
    }
    const id = 'hero-bind-' + key.toLowerCase() + '-' + Date.now().toString(36)
    const hero: Hero = {
      id,
      name: (selectTokenName || key).trim() || key,
      templateId: 'human',
      classIds: [],
      tokenKey: key,
      role: 'npc',
      hp: 10,
      hpMax: 10,
      inventory: [],
    }
    const next = { ...state, heroes: [...state.heroes, hero] }
    setState(next)
    setSelectedId(id)
    notifyCharactersUpdated(next)
    setSyncMsg(`Powiązano kartę NPC z pionkiem ${key}. Zapisz na serwer.`)
  }

  const selected = state.heroes.find((h) => h.id === selectedId) ?? null
  const stats = selected
    ? computeStats(selected, state.templates, state.classes)
    : null
  const playableClasses = state.classes.filter((c) => c.id !== NEWCOMER_CLASS_ID)

  useEffect(() => {
    setInventoryDraft((selected?.inventory ?? []).join('\n'))
  }, [selected?.id, selected?.inventory])

  function patchSelected(patch: Partial<Hero>) {
    if (!selected) return
    setState((s) => ({
      ...s,
      heroes: s.heroes.map((h) =>
        h.id === selected.id ? { ...h, ...patch } : h,
      ),
    }))
  }

  function patchSelectedAndPush(
    patch: Partial<Hero>,
    okMsg: string,
  ) {
    if (!selected) return
    setState((s) => {
      const next: CharactersState = {
        ...s,
        heroes: s.heroes.map((h) =>
          h.id === selected.id ? { ...h, ...patch } : h,
        ),
      }
      saveCharactersState(next)
      void (async () => {
        const result = await pushCharactersToServer(next)
        setSyncMsg(result.ok ? okMsg : result.error)
      })()
      return next
    })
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
    const removals = (selected.skillRemovals ?? []).filter((n) => n !== key)
    patchSelectedAndPush(
      {
        skillOverrides: {
          ...(selected.skillOverrides ?? {}),
          [key]: skillRank,
        },
        skillRemovals: removals,
      },
      `Dodano „${key}” — gracze widzą bez odświeżania.`,
    )
    setSkillName('')
    setSkillRank(1)
  }

  function setSkillOverride(name: string, rank: SkillRank) {
    if (!selected) return
    const removals = (selected.skillRemovals ?? []).filter((n) => n !== name)
    patchSelectedAndPush(
      {
        skillOverrides: {
          ...(selected.skillOverrides ?? {}),
          [name]: rank,
        },
        skillRemovals: removals,
      },
      `Zaktualizowano „${name}” na żywo.`,
    )
  }

  function removeSkill(name: string) {
    if (!selected) return
    const nextOverrides = { ...(selected.skillOverrides ?? {}) }
    delete nextOverrides[name]
    const removals = Array.from(
      new Set([...(selected.skillRemovals ?? []), name]),
    )
    patchSelectedAndPush(
      {
        skillOverrides: nextOverrides,
        skillRemovals: removals,
      },
      `Odebrano „${name}” — gracze widzą bez odświeżania.`,
    )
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
    setSyncMsg(`Edycja rasy „${t.name}”.`)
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
      setSyncMsg(`Zaktualizowano rasę „${name}”. Zapisz na serwer.`)
      cancelTemplateEdit()
      return
    }

    const id = uniqueId(slugifyId(name, 'rasa'), (cand) =>
      state.templates.some((t) => t.id === cand),
    )
    setState((s) => ({
      ...s,
      templates: [...s.templates, draftToTemplate(id, templateDraft)],
    }))
    setTemplateDraft(EMPTY_TEMPLATE_DRAFT)
    setSyncMsg(`Dodano rasę „${name}”. Zapisz na serwer.`)
  }

  function duplicateTemplate(templateId: string) {
    const src = state.templates.find((t) => t.id === templateId)
    if (!src) return
    const id = uniqueId(
      slugifyId(src.name, 'rasa') + '-kopia',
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
    setSyncMsg(`Zduplikowano rasę „${src.name}”. Zapisz na serwer.`)
  }

  function removeTemplate(templateId: string) {
    const inUse = state.heroes.some((h) => h.templateId === templateId)
    if (inUse) {
      setSyncMsg('Rasa jest używana na karcie — zmień rasę na kartach.')
      return
    }
    if (editingTemplateId === templateId) cancelTemplateEdit()
    setState((s) => ({
      ...s,
      templates: s.templates.filter((t) => t.id !== templateId),
    }))
    setSyncMsg('Usunięto rasę. Zapisz na serwer.')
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
    const next = { ...state, heroes: [...state.heroes, copy] }
    setState(next)
    setSelectedId(id)
    notifyCharactersUpdated(next)
    setSyncMsg(`Zduplikowano kartę „${selected.name}”. Zapisz na serwer.`)
  }

  function removeHero() {
    if (!selected) return
    if (selected.role === 'player' && state.heroes.filter((h) => h.role === 'player').length <= 1) {
      setSyncMsg('Zostaw przynajmniej jedną kartę gracza.')
      return
    }
    const id = selected.id
    const next = {
      ...state,
      heroes: state.heroes.filter((h) => h.id !== id),
    }
    setState(next)
    setSelectedId((prev) => {
      if (prev !== id) return prev
      return next.heroes[0]?.id ?? null
    })
    notifyCharactersUpdated(next)
    setSyncMsg('Usunięto kartę. Zapisz na serwer.')
  }

  function createNpc(e: FormEvent) {
    e.preventDefault()
    const name = npcDraft.name.trim()
    if (!name) return
    const id = 'npc-' + Date.now()
    const used = new Set(
      state.heroes.map((h) => (h.tokenKey || h.name.slice(0, 1)).toUpperCase()),
    )
    let tokenKey = name.slice(0, 1).toUpperCase() || 'N'
    if (used.has(tokenKey)) {
      const two = name.replace(/\s+/g, '').slice(0, 2).toUpperCase()
      if (two.length === 2 && !used.has(two)) {
        tokenKey = two
      } else {
        for (let i = 2; i < 100; i++) {
          const cand = `${tokenKey}${i}`
          if (!used.has(cand)) {
            tokenKey = cand
            break
          }
        }
      }
    }
    const hero: Hero = {
      id,
      name,
      templateId: npcDraft.templateId,
      classIds: [],
      role: npcDraft.role,
      tokenKey,
      hp: npcDraft.role === 'monster' ? 25 : 15,
      hpMax: npcDraft.role === 'monster' ? 25 : 15,
      notes: '',
      attributeOverrides: {},
      skillOverrides: {},
    }
    const next = { ...state, heroes: [...state.heroes, hero] }
    setState(next)
    setSelectedId(id)
    setNpcDraft((d) => ({ ...d, name: '' }))
    notifyCharactersUpdated(next)
    setSyncMsg(
      `Dodano kartę „${name}” (${tokenKey}). Zapisz na serwer — potem Postacie na mapie.`,
    )
  }

  async function pushToServer() {
    setSyncMsg('Zapisuję…')
    const result = await pushCharactersToServer(state)
    setSyncMsg(
      result.ok
        ? 'Zapisano karty na serwerze — gracze je zobaczą bez odświeżania.'
        : result.error,
    )
  }

  if (hidden) return null

  return (
    <div className="panel character-panel ps-character-panel">
      <h2>Karty postaci (GM)</h2>
      <p className="hint">
        Rasa (nie tylko człowiek) + klasy + karty. Umiejętności lecą na serwer
        od razu; resztę zapisz przyciskiem poniżej.
      </p>
      {selectTokenKey &&
      !state.heroes.some(
        (h) =>
          (h.tokenKey || '').toUpperCase() === selectTokenKey.toUpperCase(),
      ) ? (
        <p className="hint">
          Pionek {selectTokenKey}
          {selectTokenName ? ` · ${selectTokenName}` : ''} nie ma karty.{' '}
          <button type="button" onClick={bindTokenCard}>
            Powiąż kartę NPC
          </button>
        </p>
      ) : null}

      <div className="ps-char-toolbar">
        <label className="ps-char-toolbar-pick">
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
        <div className="ps-char-toolbar-actions">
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
        </div>
        {syncMsg ? (
          <p className="ps-char-toolbar-msg" role="status">
            {syncMsg}
          </p>
        ) : null}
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
            Konto (nick)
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
            Podpis na mapie (1–3 znaki)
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
          <AvatarPicker
            value={selected.avatarId}
            onChange={(avatarId) =>
              patchSelected(
                avatarId ? { avatarId } : { avatarId: undefined },
              )
            }
          />
          <label>
            Rasa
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
              MG dodaje i odbiera umiejętności — zapis na serwer idzie od razu,
              gracze widzą zmianę bez odświeżania (poll ~4s).
            </p>
            {!stats || Object.keys(stats.skills).length === 0 ? (
              <p className="ps-muted-note">Brak umiejętności na karcie.</p>
            ) : (
              <ul className="ps-skill-list">
                {Object.entries(stats.skills).map(([name, rank]) => (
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
                      onClick={() => removeSkill(name)}
                    >
                      Odbierz
                    </button>
                  </li>
                ))}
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

          <label className="ps-char-notes">
            Ekwipunek (widzi gracz)
            <textarea
              rows={5}
              value={inventoryDraft}
              onChange={(e) => setInventoryDraft(e.target.value)}
              onBlur={() => {
                if (!selected) return
                const next = inventoryDraft
                  .split('\n')
                  .map((line) => line.trim())
                  .filter(Boolean)
                const previous = selected.inventory ?? []
                const same =
                  previous.length === next.length &&
                  previous.every((item, i) => item === next[i])
                if (same) return
                const added = next.filter((item) => !previous.includes(item))
                const heroNext = { ...selected, inventory: next }
                patchSelectedAndPush(
                  { inventory: next },
                  'Ekwipunek zapisany — gracze widzą bez odświeżania.',
                )
                onInventoryChange?.({
                  hero: heroNext,
                  previous,
                  next,
                  added,
                })
              }}
              placeholder={'Jeden przedmiot w wierszu\nnp. Latarnia × 1'}
            />
          </label>

          <label className="ps-char-notes">
            Notatki na karcie
            <textarea
              rows={4}
              value={selected.notes ?? ''}
              onChange={(e) => patchSelected({ notes: e.target.value })}
              placeholder="Tło postaci, cele sesji…"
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

      <section className="ps-template-manage note-form">
        <h3>Rasy</h3>
        <p className="hint">
          Nie każdy jest człowiekiem — dodaj elfa, krasnoluda, bestię… Rasa =
          bazowe atrybuty i umiejętności.
        </p>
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
          <h4>{editingTemplateId ? 'Edytuj rasę' : 'Dodaj rasę'}</h4>
          <label>
            Nazwa
            <input
              required
              value={templateDraft.name}
              maxLength={40}
              placeholder="np. Elf, Krasnolud, Goblin…"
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
            <legend>Atrybuty bazowe rasy</legend>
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
            <h4>Umiejętności rasy</h4>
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
              {editingTemplateId ? 'Zapisz rasę' : 'Dodaj rasę'}
            </button>
            {editingTemplateId ? (
              <button type="button" onClick={cancelTemplateEdit}>
                Anuluj
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <form className="ps-class-create note-form" onSubmit={saveClass}>
        <h3>{editingClassId ? 'Edytuj klasę' : 'Dodaj klasę'}</h3>
        <p className="hint">
          Klasa = zawód / archetyp (wojownik, złodziej…) — osobno od rasy.
          Można mieć kilka naraz. Potem Zapisz na serwer.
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
          Rasa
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

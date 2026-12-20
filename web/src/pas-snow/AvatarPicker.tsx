import { useState } from 'react'
import catalog from './catalog.json'
import './avatars.css'

export function avatarUrl(id: string | undefined, type: 'portrait' | 'token') {
  return catalog.some((item) => item.id === id)
    ? '/pas-snow-assets/' + id + '-' + type + '.svg'
    : undefined
}

export function defaultAvatarIdForToken(tokenKey: string): string | undefined {
  if (tokenKey === 'G') return 'gustaw'
  if (tokenKey === 'I') return 'imogen'
  return undefined
}

/** Portret: przypisanie MG → lokalny portret konta → domyślny G/I → brak. */
export function resolveHeroPortraitSrc(opts: {
  avatarId?: string
  localSrc?: string
  tokenKey?: string
}): string | undefined {
  const assigned = avatarUrl(opts.avatarId, 'portrait')
  if (assigned) return assigned
  if (opts.localSrc) return opts.localSrc
  return avatarUrl(defaultAvatarIdForToken(opts.tokenKey || ''), 'portrait')
}

export function resolveHeroTokenSrc(opts: {
  avatarId?: string
  tokenKey?: string
}): string | undefined {
  return (
    avatarUrl(opts.avatarId, 'token') ??
    avatarUrl(defaultAvatarIdForToken(opts.tokenKey || ''), 'token')
  )
}

// Wywołaj w formularzu MG. onChange aktualizuje tylko szkic karty.
export function AvatarPicker({
  value,
  onChange,
  disabled = false,
}: {
  value?: string
  onChange: (id: string | undefined) => void
  disabled?: boolean
}) {
  const [query, setQuery] = useState('')
  const selected = catalog.find((a) => a.id === value)
  const list = catalog.filter((a) =>
    (a.label + ' ' + a.category)
      .toLocaleLowerCase('pl')
      .includes(query.trim().toLocaleLowerCase('pl')),
  )
  return (
    <fieldset className="ps-avatars" disabled={disabled}>
      <legend>Portret i pionek</legend>
      {selected && (
        <div>
          <img alt="Portret" src={avatarUrl(value, 'portrait')} />
          <img alt="Pionek" src={avatarUrl(value, 'token')} />
          {selected.label}
        </div>
      )}
      <input
        type="search"
        aria-label="Szukaj avatara"
        placeholder="Nazwa lub grupa"
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
      />
      <button type="button" onClick={() => onChange(undefined)}>
        Przywróć domyślny
      </button>
      <div className="ps-avatar-grid">
        {list.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={a.id === value}
            onClick={() => onChange(a.id)}
          >
            <img alt="" src={avatarUrl(a.id, 'portrait')} />
            <span>{a.label}</span>
          </button>
        ))}
      </div>
      {!list.length && <p>Brak wyników.</p>}
    </fieldset>
  )
}

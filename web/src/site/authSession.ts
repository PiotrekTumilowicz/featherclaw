/** Wspólny klucz sesji z lobby (`App.tsx`) i `/edit`. */
export const TOKEN_KEY = 'fc-token'
export const LEGACY_TOKEN_KEY = 'fc_token'

export function readToken(): string | null {
  const current = localStorage.getItem(TOKEN_KEY)
  if (current) return current
  const legacy = localStorage.getItem(LEGACY_TOKEN_KEY)
  if (legacy) {
    localStorage.setItem(TOKEN_KEY, legacy)
    localStorage.removeItem(LEGACY_TOKEN_KEY)
    return legacy
  }
  return null
}

export function persistToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.removeItem(LEGACY_TOKEN_KEY)
    return
  }
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(LEGACY_TOKEN_KEY)
}

export function authHeaders(): HeadersInit {
  const t = readToken()
  const h: Record<string, string> = { 'Content-Type': 'application/json' }
  if (t) {
    h.Authorization = `Bearer ${t}`
    // Fallback gdy proxy ucina Authorization.
    h['X-FC-Token'] = t
  }
  return h
}

export type GameMembership = {
  gameId: string
  role: 'player' | 'gm'
}

export type AuthUser = {
  name: string
  isAdmin: boolean
  /** MG Pas Snów (rola w tej grze, nie „MG całej strony”). */
  isGm: boolean
  memberships: GameMembership[]
}

export async function fetchMe(): Promise<AuthUser | null> {
  const t = readToken()
  if (!t) return null
  try {
    const res = await fetch('/api/me', { headers: authHeaders() })
    if (!res.ok) {
      persistToken(null)
      return null
    }
    const data = (await res.json()) as {
      user?: {
        name?: string
        isAdmin?: boolean
        isGm?: boolean
        memberships?: Array<{ gameId?: string; role?: string }>
      }
    }
    if (!data.user?.name) return null
    const isAdmin = Boolean(data.user.isAdmin)
    const memberships: GameMembership[] = Array.isArray(data.user.memberships)
      ? data.user.memberships
          .filter((m) => typeof m?.gameId === 'string')
          .map((m) => ({
            gameId: String(m.gameId),
            role: m.role === 'gm' ? 'gm' : 'player',
          }))
      : []
    return {
      name: data.user.name,
      isAdmin,
      isGm: Boolean(data.user.isGm) || isAdmin,
      memberships,
    }
  } catch {
    return null
  }
}

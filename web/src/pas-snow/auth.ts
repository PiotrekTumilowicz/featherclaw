/**
 * Lokalne konto prototypu Pas Snów (localStorage).
 * Insight: pod BezaSpace docelowo wspólne /api/login + fc-token;
 * teraz osobny magazyn, żeby preview :4180 działał bez backendu.
 */

export const AUTH_USERS_KEY = 'pas-snow-auth-users'
export const AUTH_SESSION_KEY = 'pas-snow-auth-session'

export type AuthUser = { name: string }

type StoredUser = { name: string; passHash: string }

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function loadUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(AUTH_USERS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as StoredUser[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveUsers(users: StoredUser[]) {
  localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(users))
}

export function readSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AuthUser
    if (!parsed?.name) return null
    return { name: parsed.name }
  } catch {
    return null
  }
}

function writeSession(user: AuthUser | null) {
  if (!user) {
    localStorage.removeItem(AUTH_SESSION_KEY)
    return
  }
  localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user))
}

export async function register(
  name: string,
  password: string,
): Promise<{ ok: true; user: AuthUser } | { ok: false; error: string }> {
  const nick = name.trim()
  if (nick.length < 2) return { ok: false, error: 'nick min. 2 znaki' }
  if (password.length < 4) return { ok: false, error: 'hasło min. 4 znaki' }
  const users = loadUsers()
  if (users.some((u) => u.name.toLowerCase() === nick.toLowerCase())) {
    return { ok: false, error: 'nick zajęty' }
  }
  const passHash = await sha256(password)
  users.push({ name: nick, passHash })
  saveUsers(users)
  const user = { name: nick }
  writeSession(user)
  return { ok: true, user }
}

export async function login(
  name: string,
  password: string,
): Promise<{ ok: true; user: AuthUser } | { ok: false; error: string }> {
  const nick = name.trim()
  const users = loadUsers()
  const found = users.find((u) => u.name.toLowerCase() === nick.toLowerCase())
  if (!found) return { ok: false, error: 'nieznany nick' }
  const passHash = await sha256(password)
  if (passHash !== found.passHash) return { ok: false, error: 'złe hasło' }
  const user = { name: found.name }
  writeSession(user)
  return { ok: true, user }
}

export function logout() {
  writeSession(null)
}

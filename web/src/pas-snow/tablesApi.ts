import { authHeaders } from '../site/authSession'

export type PasSnowTable = {
  id: string
  title: string
  gmName: string
  role: 'gm' | 'player' | 'admin'
  players: string[]
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  const raw = await res.text()
  try {
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
  } catch {
    return { error: res.ok ? 'serwer zwrócił nie-JSON' : `HTTP ${res.status}` }
  }
}

export async function fetchPasSnowTables(): Promise<{
  tables: PasSnowTable[]
  accounts: string[]
}> {
  const res = await fetch('/api/pas-snow/tables', { headers: authHeaders() })
  const data = await readJson(res)
  if (!res.ok) {
    throw new Error(String(data.error || `HTTP ${res.status}`))
  }
  const tables = Array.isArray(data.tables) ? (data.tables as PasSnowTable[]) : []
  const accounts = Array.isArray(data.accounts)
    ? data.accounts.map((n) => String(n))
    : []
  return { tables, accounts }
}

export async function fetchTableAccounts(): Promise<string[]> {
  const res = await fetch('/api/pas-snow/tables/accounts', {
    headers: authHeaders(),
  })
  const data = await readJson(res)
  if (!res.ok) throw new Error(String(data.error || `HTTP ${res.status}`))
  return Array.isArray(data.accounts) ? data.accounts.map((n) => String(n)) : []
}

export async function createPasSnowTable(title: string, gmName: string) {
  const res = await fetch('/api/pas-snow/tables', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ title, gmName }),
  })
  const data = await readJson(res)
  if (!res.ok) throw new Error(String(data.error || `HTTP ${res.status}`))
  return data.table as PasSnowTable
}

export async function saveTablePlayers(players: string[]) {
  const res = await fetch('/api/pas-snow/tables/players', {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ players }),
  })
  const data = await readJson(res)
  if (!res.ok) throw new Error(String(data.error || `HTTP ${res.status}`))
  return Array.isArray(data.players) ? data.players.map((n) => String(n)) : []
}

export async function assignTableGm(gmName: string) {
  const res = await fetch('/api/pas-snow/tables/gm', {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ gmName }),
  })
  const data = await readJson(res)
  if (!res.ok) throw new Error(String(data.error || `HTTP ${res.status}`))
  return String(data.gmName || gmName)
}

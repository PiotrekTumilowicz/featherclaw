/** Role Pas Snów — MG ma Konrad (+ admin). */

export const PAS_SNOW_GM_NICKS = ['konrad', 'luko', 'admin'] as const

export function nickIsGm(name: string | null | undefined): boolean {
  if (!name) return false
  const n = name.trim().toLowerCase()
  return (PAS_SNOW_GM_NICKS as readonly string[]).includes(n)
}

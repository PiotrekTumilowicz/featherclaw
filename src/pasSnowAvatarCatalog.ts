/** Stałe ID galerii wyglądów Pas Snów v4 (portret + pionek). */
export const PAS_SNOW_AVATAR_IDS = [
  "gustaw",
  "imogen",
  "cultist",
  "captain",
  "guard",
  "herbalist",
  "smith",
  "innkeeper",
  "merchant",
  "witch",
  "hunter",
  "priestess",
  "pirate",
  "alchemist",
  "dwarf",
  "elf",
  "knight",
  "queen",
  "monk",
  "bard",
  "necromancer",
  "oracle",
  "bandit",
  "druid",
  "wolf",
  "spider",
  "ghost",
  "slime",
  "bat",
  "skeleton",
  "goblin",
  "dragon",
] as const;

const AVATAR_ID_SET = new Set<string>(PAS_SNOW_AVATAR_IDS);

export function isPasSnowAvatarId(id: string): boolean {
  return AVATAR_ID_SET.has(id);
}

/** Odrzuć nieznane ID, URL i dane binarne. Brak pola jest poprawny. */
export function assertPasSnowAvatarIds(charactersJson: string): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(charactersJson);
  } catch {
    throw new Error("zły JSON postaci");
  }
  if (!parsed || typeof parsed !== "object") return;
  const heroes = (parsed as { heroes?: unknown }).heroes;
  if (!Array.isArray(heroes)) return;
  for (const hero of heroes) {
    if (!hero || typeof hero !== "object") continue;
    if (!("avatarId" in hero)) continue;
    const avatarId = (hero as { avatarId?: unknown }).avatarId;
    if (avatarId == null || avatarId === "") continue;
    if (typeof avatarId !== "string" || !isPasSnowAvatarId(avatarId)) {
      throw new Error("nieznany wygląd postaci");
    }
  }
}

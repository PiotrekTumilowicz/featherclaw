import type { Role, Team } from "./types.js";

const TEAM: Record<Role, Team> = {
  merlin: "good",
  percival: "good",
  servant: "good",
  assassin: "evil",
  morgana: "evil",
  mordred: "evil",
  oberon: "evil",
  minion: "evil",
};

export const ALL_ROLES: Role[] = [
  "merlin",
  "percival",
  "servant",
  "assassin",
  "morgana",
  "mordred",
  "oberon",
  "minion",
];

export function roleDeckLabel(deck: Role[]): string {
  return deck.join(", ");
}

export function validateRoleDeck(deck: Role[], maxPlayers: number): void {
  if (deck.length !== maxPlayers) {
    throw new Error(
      `Talía musi mieć ${maxPlayers} ról (jest ${deck.length})`,
    );
  }
  for (const role of deck) {
    if (!ALL_ROLES.includes(role)) {
      throw new Error(`Nieznana rola: ${role}`);
    }
  }
}

export function rolesForPlayerCount(n: number): Role[] {
  const table: Record<number, Role[]> = {
    5: ["merlin", "servant", "servant", "assassin", "minion"],
    6: ["merlin", "servant", "servant", "servant", "assassin", "minion"],
    7: ["merlin", "percival", "servant", "servant", "assassin", "morgana", "oberon"],
    8: ["merlin", "percival", "servant", "servant", "servant", "assassin", "morgana", "minion"],
    9: ["merlin", "percival", "servant", "servant", "servant", "servant", "assassin", "morgana", "mordred"],
    10: ["merlin", "percival", "servant", "servant", "servant", "servant", "assassin", "morgana", "mordred", "oberon"],
  };
  const roles = table[n];
  if (!roles) throw new Error(`No role table for ${n} players`);
  return roles;
}

export function teamOf(role: Role): Team {
  return TEAM[role];
}

export function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

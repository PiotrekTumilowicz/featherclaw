import type { GameState, Player, PlayerId, Role } from "./types.js";

export type SeenPlayer = { id: PlayerId; name: string; appearsAs: string };

/** Co widzi gracz o danej roli (Avalon info). */
export function visionFor(state: GameState, viewerId: PlayerId): SeenPlayer[] {
  const me = state.players.find((p) => p.id === viewerId);
  if (!me?.role) return [];

  const others = state.players.filter((p) => p.id !== viewerId);

  switch (me.role) {
    case "merlin":
      // Sees evil except Mordred
      return others
        .filter((p) => p.team === "evil" && p.role !== "mordred")
        .map((p) => tag(p, "evil"));
    case "percival":
      // Sees Merlin + Morgana, but not which is which
      return others
        .filter((p) => p.role === "merlin" || p.role === "morgana")
        .map((p) => tag(p, "merlin_or_morgana"));
    case "assassin":
    case "morgana":
    case "mordred":
    case "minion":
      // Evil (not Oberon) see other evil except Oberon
      return others
        .filter((p) => p.team === "evil" && p.role !== "oberon")
        .map((p) => tag(p, "evil"));
    case "oberon":
    case "servant":
    default:
      return [];
  }
}

function tag(p: Player, appearsAs: string): SeenPlayer {
  return { id: p.id, name: p.name, appearsAs };
}

export function roleLabel(role: Role): string {
  return role;
}

import type { GameState, PlayerId } from "./types.js";

export function assassinGuess(state: GameState, assassinId: PlayerId, targetId: PlayerId): GameState {
  if (state.phase !== "assassin") throw new Error("Not in assassin phase");
  const assassin = state.players.find((p) => p.id === assassinId);
  if (!assassin || assassin.role !== "assassin") throw new Error("Only assassin can guess");
  const target = state.players.find((p) => p.id === targetId);
  if (!target) throw new Error("Unknown target");
  const hit = target.role === "merlin";
  return { ...state, phase: "ended", winner: hit ? "evil" : "good" };
}

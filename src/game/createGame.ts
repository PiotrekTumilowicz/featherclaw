import type { GameState, Player } from "./types.js";

export function createGame(players: Player[]): GameState {
  if (players.length < 5 || players.length > 10) {
    throw new Error("Avalon needs 5–10 players");
  }
  return {
    phase: "lobby",
    players: players.map((p) => ({ ...p })),
    leaderIndex: 0,
    missionIndex: 0,
    proposedTeam: [],
    teamVotes: {},
    missionVotes: {},
    missionResults: [null, null, null, null, null],
    rejectStreak: 0,
  };
}

import type { GameState, Role } from "./types.js";
import { rolesForPlayerCount, shuffle, teamOf } from "./roles.js";

export function startGame(state: GameState, roleDeck?: Role[]): GameState {
  if (state.phase !== "lobby") throw new Error("Can only start from lobby");
  const source =
    roleDeck && roleDeck.length === state.players.length
      ? roleDeck
      : rolesForPlayerCount(state.players.length);
  const roles = shuffle(source);
  const players = state.players.map((p, i) => {
    const role = roles[i] as Role;
    return { ...p, role, team: teamOf(role) };
  });
  return {
    ...state,
    players,
    phase: "team_propose",
    leaderIndex: 0,
    proposedTeam: [],
    teamVotes: {},
    missionVotes: {},
  };
}

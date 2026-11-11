import type { GameState, PlayerId } from "./types.js";
import { missionSize } from "./missionSize.js";

export function proposeTeam(state: GameState, leaderId: PlayerId, team: PlayerId[]): GameState {
  if (state.phase !== "team_propose") throw new Error("Not in team_propose");
  const leader = state.players[state.leaderIndex];
  if (!leader || leader.id !== leaderId) throw new Error("Only current leader can propose");
  const need = missionSize(state.players.length, state.missionIndex);
  if (team.length !== need) throw new Error(`Need exactly ${need} players`);
  const ids = new Set(state.players.map((p) => p.id));
  if (new Set(team).size !== team.length) throw new Error("Duplicate players");
  for (const id of team) if (!ids.has(id)) throw new Error(`Unknown player ${id}`);
  return { ...state, proposedTeam: [...team], teamVotes: {}, phase: "team_vote" };
}

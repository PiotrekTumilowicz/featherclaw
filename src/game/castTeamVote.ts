import type { GameState, PlayerId } from "./types.js";

export function castTeamVote(
  state: GameState,
  playerId: PlayerId,
  vote: "approve" | "reject",
): GameState {
  if (state.phase !== "team_vote") throw new Error("Not in team_vote");
  if (!state.players.some((p) => p.id === playerId)) throw new Error("Unknown player");
  if (state.teamVotes[playerId]) throw new Error("Already voted");

  const teamVotes = { ...state.teamVotes, [playerId]: vote };
  const allVoted = state.players.every((p) => teamVotes[p.id]);
  if (!allVoted) return { ...state, teamVotes };

  const approvals = Object.values(teamVotes).filter((v) => v === "approve").length;
  const approved = approvals > state.players.length / 2;

  if (approved) {
    return { ...state, teamVotes, rejectStreak: 0, phase: "mission", missionVotes: {} };
  }

  const rejectStreak = state.rejectStreak + 1;
  if (rejectStreak >= 5) {
    return { ...state, teamVotes, rejectStreak, phase: "ended", winner: "evil" };
  }

  const leaderIndex = (state.leaderIndex + 1) % state.players.length;
  return {
    ...state,
    teamVotes: {},
    proposedTeam: [],
    rejectStreak,
    leaderIndex,
    phase: "team_propose",
  };
}

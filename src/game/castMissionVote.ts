import type { GameState, PlayerId } from "./types.js";

function failsRequired(playerCount: number, missionIndex: number): number {
  // Avalon: 4th mission (index 3) needs 2 fails when 7+ players
  if (missionIndex === 3 && playerCount >= 7) return 2;
  return 1;
}

export function castMissionVote(
  state: GameState,
  playerId: PlayerId,
  vote: "success" | "fail",
): GameState {
  if (state.phase !== "mission") throw new Error("Not in mission");
  if (!state.proposedTeam.includes(playerId)) throw new Error("Not on mission team");
  if (state.missionVotes[playerId]) throw new Error("Already voted");

  const player = state.players.find((p) => p.id === playerId);
  if (!player) throw new Error("Unknown player");
  // Good cannot play fail (Avalon rule)
  if (player.team === "good" && vote === "fail") {
    throw new Error("Good players cannot fail a mission");
  }

  const missionVotes = { ...state.missionVotes, [playerId]: vote };
  const allVoted = state.proposedTeam.every((id) => missionVotes[id]);
  if (!allVoted) return { ...state, missionVotes };

  const failCount = Object.values(missionVotes).filter((v) => v === "fail").length;
  const failed = failCount >= failsRequired(state.players.length, state.missionIndex);
  const result = failed ? "fail" : "success";
  const missionResults = [...state.missionResults];
  missionResults[state.missionIndex] = result;

  const successes = missionResults.filter((r) => r === "success").length;
  const fails = missionResults.filter((r) => r === "fail").length;

  if (fails >= 3) {
    return { ...state, missionVotes, missionResults, phase: "ended", winner: "evil" };
  }
  if (successes >= 3) {
    // Assassin phase later; for now good wins immediately
    return { ...state, missionVotes, missionResults, phase: "ended", winner: "good" };
  }

  const leaderIndex = (state.leaderIndex + 1) % state.players.length;
  return {
    ...state,
    missionVotes: {},
    proposedTeam: [],
    teamVotes: {},
    missionResults,
    missionIndex: state.missionIndex + 1,
    leaderIndex,
    rejectStreak: 0,
    phase: "team_propose",
  };
}

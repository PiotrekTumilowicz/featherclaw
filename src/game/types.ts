/** Fazy partii — jak w Avalon. */
export type Phase =
  | "lobby"
  | "night"       // rozdanie ról (u nas: start)
  | "team_propose"
  | "team_vote"
  | "mission"
  | "assassin"    // opcjonalny finał Avalon
  | "ended";

export type Team = "good" | "evil";

/** Role Avalon (skin Birds/Cats później). */
export type Role =
  | "merlin"
  | "percival"
  | "servant"
  | "assassin"
  | "morgana"
  | "mordred"
  | "oberon"
  | "minion";

export type PlayerId = string;

export interface Player {
  id: PlayerId;
  name: string;
  role?: Role;
  team?: Team;
}

export interface GameState {
  phase: Phase;
  players: Player[];
  leaderIndex: number;
  missionIndex: number; // 0..4
  proposedTeam: PlayerId[];
  teamVotes: Record<PlayerId, "approve" | "reject">;
  missionVotes: Record<PlayerId, "success" | "fail">;
  missionResults: Array<"success" | "fail" | null>;
  rejectStreak: number;
  winner?: Team;
}

import { createGame } from "./game/createGame.js";
import { startGame } from "./game/startGame.js";
import { proposeTeam } from "./game/proposeTeam.js";
import { castTeamVote } from "./game/castTeamVote.js";

let s = startGame(createGame([
  { id: "1", name: "A" }, { id: "2", name: "B" }, { id: "3", name: "C" },
  { id: "4", name: "D" }, { id: "5", name: "E" },
]));
const leader = s.players[s.leaderIndex]!;
s = proposeTeam(s, leader.id, ["1", "2"]);
for (const id of ["1", "2", "3", "4", "5"]) {
  s = castTeamVote(s, id, id === "5" ? "reject" : "approve");
}
console.log(s.phase, "rejectStreak=", s.rejectStreak);

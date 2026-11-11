import { createGame } from "./game/createGame.js";
import { startGame } from "./game/startGame.js";
import { proposeTeam } from "./game/proposeTeam.js";
import { castTeamVote } from "./game/castTeamVote.js";
import { castMissionVote } from "./game/castMissionVote.js";
import { assassinGuess } from "./game/assassinGuess.js";

let s = startGame(createGame([
  { id: "1", name: "A" }, { id: "2", name: "B" }, { id: "3", name: "C" },
  { id: "4", name: "D" }, { id: "5", name: "E" },
]));

function passMission(team: string[]) {
  s = proposeTeam(s, s.players[s.leaderIndex]!.id, team);
  for (const p of s.players) s = castTeamVote(s, p.id, "approve");
  for (const id of team) s = castMissionVote(s, id, "success");
}

passMission(["1", "2"]);
passMission(["1", "2", "3"]);
passMission(["1", "2"]);
console.log("after 3 successes:", s.phase);
const assassin = s.players.find((p) => p.role === "assassin")!;
const merlin = s.players.find((p) => p.role === "merlin")!;
s = assassinGuess(s, assassin.id, merlin.id);
console.log("assassin hit merlin →", s.phase, s.winner);

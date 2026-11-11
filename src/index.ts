import { createGame } from "./game/createGame.js";
import { startGame } from "./game/startGame.js";
import { proposeTeam } from "./game/proposeTeam.js";
import { castTeamVote } from "./game/castTeamVote.js";
import { castMissionVote } from "./game/castMissionVote.js";

let s = startGame(createGame([
  { id: "1", name: "A" }, { id: "2", name: "B" }, { id: "3", name: "C" },
  { id: "4", name: "D" }, { id: "5", name: "E" },
]));
s = proposeTeam(s, s.players[s.leaderIndex]!.id, ["1", "2"]);
for (const id of ["1", "2", "3", "4", "5"]) s = castTeamVote(s, id, "approve");
s = castMissionVote(s, "1", "success");
s = castMissionVote(s, "2", "success");
console.log(s.phase, "missionIndex=", s.missionIndex, "results=", s.missionResults);

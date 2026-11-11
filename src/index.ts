import { createGame } from "./game/createGame.js";
import { startGame } from "./game/startGame.js";
import { proposeTeam } from "./game/proposeTeam.js";
import { missionSize } from "./game/missionSize.js";

const started = startGame(
  createGame([
    { id: "1", name: "A" },
    { id: "2", name: "B" },
    { id: "3", name: "C" },
    { id: "4", name: "D" },
    { id: "5", name: "E" },
  ]),
);
const need = missionSize(5, 0);
const leader = started.players[started.leaderIndex]!;
const next = proposeTeam(started, leader.id, ["1", "2"].slice(0, need));
console.log(next.phase, next.proposedTeam.join(","), "need=", need);

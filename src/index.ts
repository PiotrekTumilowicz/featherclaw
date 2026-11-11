import { createGame } from "./game/createGame.js";
import { startGame } from "./game/startGame.js";

const lobby = createGame([
  { id: "1", name: "A" },
  { id: "2", name: "B" },
  { id: "3", name: "C" },
  { id: "4", name: "D" },
  { id: "5", name: "E" },
]);
const started = startGame(lobby);
console.log(started.phase);
console.log(started.players.map((p) => `${p.name}:${p.role}/${p.team}`).join(", "));

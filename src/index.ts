import { createGame } from "./game/createGame.js";
const g = createGame([
  { id: "1", name: "A" }, { id: "2", name: "B" }, { id: "3", name: "C" },
  { id: "4", name: "D" }, { id: "5", name: "E" },
]);
console.log(g.phase, g.players.length);

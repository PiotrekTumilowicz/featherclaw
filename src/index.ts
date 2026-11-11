import { createGame } from "./game/createGame.js";
import { startGame } from "./game/startGame.js";
import { visionFor } from "./game/vision.js";

const s = startGame(createGame([
  { id: "1", name: "A" }, { id: "2", name: "B" }, { id: "3", name: "C" },
  { id: "4", name: "D" }, { id: "5", name: "E" },
]));
for (const p of s.players) {
  const v = visionFor(s, p.id);
  console.log(`${p.name}(${p.role}) sees:`, v.map((x) => `${x.name}:${x.appearsAs}`).join(", ") || "(nobody)");
}

/**
 * Testy integracji Pas Snów v4.
 * Nie resetuje bazy: przed testem API robi kopię SQLite i przywraca ją na końcu.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { checkTile } = await import("../dist/pasSnowTileValidate.js");
const { decodePng32 } = await import("../dist/pasSnowTileValidate.js");
const { assertPasSnowAvatarIds } = await import("../dist/pasSnowAvatarCatalog.js");

const tilesDir = path.join(root, "web/public/pas-snow-tiles");
const assetsDir = path.join(root, "web/public/pas-snow-assets");
const manifest = JSON.parse(
  fs.readFileSync(path.join(root, "web/src/pas-snow/tiles.json"), "utf8"),
);
const catalog = JSON.parse(
  fs.readFileSync(path.join(root, "web/src/pas-snow/catalog.json"), "utf8"),
);

assert.equal(manifest.length, 48);
assert.equal(new Set(manifest.map((e) => e.id)).size, 48);
for (const entry of manifest) {
  const png = fs.readFileSync(path.join(tilesDir, entry.id + ".png"));
  assert.equal(checkTile(png), true);
  assert.deepEqual(decodePng32(png), { width: 32, height: 32 });
  for (const [w, h] of [
    [16, 16],
    [32, 31],
    [31, 32],
    [64, 64],
  ]) {
    const bad = Buffer.from(png);
    bad.writeUInt32BE(w, 16);
    bad.writeUInt32BE(h, 20);
    assert.throws(() => checkTile(bad), /32 × 32/);
  }
}
assert.throws(() => checkTile(Buffer.alloc(100)));
assert.equal(catalog.length, 32);
assert.equal(fs.readdirSync(assetsDir).filter((f) => f.endsWith(".svg")).length, 64);

assert.doesNotThrow(() =>
  assertPasSnowAvatarIds(
    JSON.stringify({ heroes: [{ id: "hero-gustaw", name: "Gustaw" }] }),
  ),
);
assert.doesNotThrow(() =>
  assertPasSnowAvatarIds(
    JSON.stringify({ heroes: [{ id: "x", avatarId: "goblin" }] }),
  ),
);
assert.throws(
  () =>
    assertPasSnowAvatarIds(
      JSON.stringify({ heroes: [{ id: "x", avatarId: "https://evil" }] }),
    ),
  /nieznany wygląd/,
);
assert.throws(
  () =>
    assertPasSnowAvatarIds(
      JSON.stringify({ heroes: [{ id: "x", avatarId: "data:image/png;base64,xx" }] }),
    ),
  /nieznany wygląd/,
);

const dbPath = path.join(root, "data/featherclaw.db");
const backupPath = path.join(root, "data/featherclaw.db.v4-test-bak");
const hadDb = fs.existsSync(dbPath);
if (hadDb) fs.copyFileSync(dbPath, backupPath);

function restoreDb() {
  if (hadDb) fs.copyFileSync(backupPath, dbPath);
  else if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  if (fs.existsSync(backupPath)) fs.unlinkSync(backupPath);
}

const port = 3000;
let child = null;
try {
  const busy = await fetch(`http://127.0.0.1:${port}/api/health`);
  if (busy.ok) {
    restoreDb();
    throw new Error("port 3000 zajęty — nie uruchamiam testu API na cudzym procesie");
  }
} catch (err) {
  if (err instanceof Error && err.message.includes("port 3000")) throw err;
}
async function waitHealth() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("serwer testowy nie wstał");
}

async function api(pathname, opts = {}) {
  const res = await fetch(`http://127.0.0.1:${port}${pathname}`, opts);
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { res, data };
}

try {
  child = spawn("node", ["dist/server.js"], {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
  });
  await waitHealth();

  const gmName = "luko";
  const playerName = "v4player" + Date.now().toString(36);
  const password = "test-v4";
  let gm = await api("/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: gmName, password }),
  });
  if (!gm.res.ok) {
    gm = await api("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: gmName, password }),
    });
  }
  assert.equal(gm.res.ok, true, "konto MG testowe");
  const player = await api("/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: playerName, password }),
  });
  assert.equal(player.res.status, 201);

  const gmAuth = { Authorization: "Bearer " + gm.data.token };
  const playerAuth = { Authorization: "Bearer " + player.data.token };

  const oldCard = {
    templates: [],
    classes: [],
    heroes: [{ id: "hero-gustaw", name: "Gustaw", templateId: "human", classIds: [] }],
  };
  const saveOld = await api("/api/pas-snow/characters", {
    method: "PUT",
    headers: { ...gmAuth, "Content-Type": "application/json" },
    body: JSON.stringify({ charactersJson: JSON.stringify(oldCard) }),
  });
  assert.equal(saveOld.res.status, 200, "stara karta bez avatarId");

  const deny = await api("/api/pas-snow/characters", {
    method: "PUT",
    headers: { ...playerAuth, "Content-Type": "application/json" },
    body: JSON.stringify({ charactersJson: JSON.stringify(oldCard) }),
  });
  assert.equal(deny.res.status, 403, "gracz nie zapisuje kart");

  const unknown = await api("/api/pas-snow/characters", {
    method: "PUT",
    headers: { ...gmAuth, "Content-Type": "application/json" },
    body: JSON.stringify({
      charactersJson: JSON.stringify({
        heroes: [{ id: "hero-gustaw", avatarId: "not-a-look" }],
      }),
    }),
  });
  assert.equal(unknown.res.status, 400, "nieznane ID");

  const assigned = {
    heroes: [{ id: "hero-gustaw", name: "Gustaw", avatarId: "gustaw" }],
  };
  const saveAssigned = await api("/api/pas-snow/characters", {
    method: "PUT",
    headers: { ...gmAuth, "Content-Type": "application/json" },
    body: JSON.stringify({ state: assigned }),
  });
  assert.equal(saveAssigned.res.status, 200, "zapis MG obu formatów");

  const undone = {
    heroes: [{ id: "hero-gustaw", name: "Gustaw" }],
  };
  const undo = await api("/api/pas-snow/characters", {
    method: "PUT",
    headers: { ...gmAuth, "Content-Type": "application/json" },
    body: JSON.stringify({ charactersJson: JSON.stringify(undone) }),
  });
  assert.equal(undo.res.status, 200, "cofnięcie wyboru wyglądu");

  const first = await api("/api/pas-snow/characters", {
    method: "PUT",
    headers: { ...gmAuth, "Content-Type": "application/json" },
    body: JSON.stringify({
      charactersJson: JSON.stringify({
        heroes: [{ id: "hero-gustaw", avatarId: "imogen" }],
      }),
    }),
  });
  const second = await api("/api/pas-snow/characters", {
    method: "PUT",
    headers: { ...gmAuth, "Content-Type": "application/json" },
    body: JSON.stringify({
      charactersJson: JSON.stringify({
        heroes: [{ id: "hero-gustaw", avatarId: "goblin" }],
      }),
    }),
  });
  assert.equal(first.res.status, 200);
  assert.equal(second.res.status, 200);
  const read = await api("/api/pas-snow/characters", { headers: gmAuth });
  const stored = JSON.parse(read.data.charactersJson);
  assert.equal(stored.heroes[0].avatarId, "goblin", "ostatni zapis wygrywa");

  const png = fs.readFileSync(path.join(tilesDir, "ps-101.png"));
  const upload = await api("/api/pas-snow/map-assets", {
    method: "POST",
    headers: { ...gmAuth, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test snieg",
      layer: "terrain",
      pngBase64: png.toString("base64"),
    }),
  });
  assert.equal(upload.res.status, 200, "poprawny import 32x32");
  const customId = upload.data.custom.at(-1).id;

  const badPng = Buffer.from(png);
  badPng.writeUInt32BE(16, 16);
  const badUpload = await api("/api/pas-snow/map-assets", {
    method: "POST",
    headers: { ...gmAuth, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Zly",
      layer: "object",
      pngBase64: badPng.toString("base64"),
    }),
  });
  assert.equal(badUpload.res.status, 400, "odrzut złego rozmiaru");

  const playerUpload = await api("/api/pas-snow/map-assets", {
    method: "POST",
    headers: { ...playerAuth, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Gracz",
      layer: "object",
      pngBase64: png.toString("base64"),
    }),
  });
  assert.equal(playerUpload.res.status, 403);

  const hide = await api("/api/pas-snow/map-assets/hide", {
    method: "POST",
    headers: { ...gmAuth, "Content-Type": "application/json" },
    body: JSON.stringify({ id: "ps-101" }),
  });
  assert.equal(hide.res.status, 200);
  assert.ok(hide.data.hidden.includes("ps-101"));
  const restore = await api("/api/pas-snow/map-assets/restore", {
    method: "POST",
    headers: gmAuth,
  });
  assert.equal(restore.res.status, 200);
  assert.equal(restore.data.hidden.length, 0);

  const del = await api("/api/pas-snow/map-assets/" + customId, {
    method: "DELETE",
    headers: gmAuth,
  });
  assert.equal(del.res.status, 200);

  for (const item of catalog) {
    for (const kind of ["portrait", "token"]) {
      const res = await fetch(
        `http://127.0.0.1:${port}/pas-snow-assets/${item.id}-${kind}.svg`,
      );
      assert.equal(res.status, 200, item.id + "-" + kind);
    }
  }
  for (const entry of manifest) {
    const res = await fetch(
      `http://127.0.0.1:${port}/pas-snow-tiles/${entry.id}.png`,
    );
    assert.equal(res.status, 200, entry.id);
  }

  child.kill("SIGTERM");
  await new Promise((r) => setTimeout(r, 300));
  child = spawn("node", ["dist/server.js"], {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
  });
  await waitHealth();
  const after = await api("/api/pas-snow/characters", {
    headers: { Authorization: "Bearer " + gm.data.token },
  });
  // token może zniknąć po restarcie tylko jeśli sesje są w tej samej bazie — są.
  if (after.res.ok) {
    const again = JSON.parse(after.data.charactersJson);
    assert.equal(again.heroes[0].avatarId, "goblin", "odczyt po restarcie");
  } else {
    const login = await api("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: gmName, password }),
    });
    const again = await api("/api/pas-snow/characters", {
      headers: { Authorization: "Bearer " + login.data.token },
    });
    assert.equal(
      JSON.parse(again.data.charactersJson).heroes[0].avatarId,
      "goblin",
    );
  }

  console.log("OK: walidacja, zapis MG, odmowa gracza, biblioteka, restart");
} finally {
  if (child) child.kill("SIGTERM");
  restoreDb();
  const tileDir = path.join(root, "data/pas-snow-tiles");
  if (fs.existsSync(tileDir)) {
    for (const file of fs.readdirSync(tileDir)) {
      fs.unlinkSync(path.join(tileDir, file));
    }
  }
}

void require;

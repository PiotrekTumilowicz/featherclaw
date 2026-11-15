import http from "node:http";
import { WebSocketServer } from "ws";

// HTTP: odpowiada na zwykłe GET (przeglądarka / curl)
const server = http.createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("featherclaw serwer OK\n");
});

// WebSocket: ten sam port, inne „protokół” — długotrwałe połączenie
const wss = new WebSocketServer({ server });

wss.on("connection", (socket) => {
  console.log("klient WS połączony");
  socket.send("hello from featherclaw");
  socket.on("message", (data) => {
    console.log("od klienta:", data.toString());
  });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`HTTP+WS na http://localhost:${PORT}`);
});
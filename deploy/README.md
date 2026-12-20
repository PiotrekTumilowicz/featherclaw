# Deploy Featherclaw

Aktualna mapa strony, hosta i komend: [`docs/wiki.md`](../docs/wiki.md). Poniższy tekst z 2026-11-29 jest historyczny: SSH i tunel wtedy nie działały. Dziś działają.

Cel: `https://piotrtumilowicz.pl` → Cloudflare Tunnel → Pi `:3000` (API + WS + SPA).

## Blokery (stan 2026-11-29)

1. **SSH na Pi** (`devops@192.168.100.166`) — klucz Maca (`~/.ssh/id_rsa`) **nie jest** w `authorized_keys` na Pi. Ping OK, auth rejected.
2. **Cloudflare Tunnel** — nie skonfigurowany (brak tokenu/credentials w tym środowisku).
3. Bez (1)+(2) nie da się „wrzucić na domenę” z agenta.

## Co zrobić u siebie (raz)

```bash
# na Macu — skopiuj klucz na Pi (hasło devops):
ssh-copy-id devops@192.168.100.166

# na Pi:
mkdir -p ~/featherclaw && cd ~/featherclaw
# git clone / pull repo
docker compose -f deploy/docker-compose.yml up -d --build
# LAN smoke: http://192.168.100.166:3000

# Tunnel (Cloudflare Zero Trust):
cloudflared tunnel login
cloudflared tunnel create featherclaw
cloudflared tunnel route dns featherclaw piotrtumilowicz.pl
# config.yml ingress → http://127.0.0.1:3000
cloudflared tunnel run featherclaw
```

## Lokalnie (bez Pi)

```bash
cd web && npm run build && cd ..
npx tsc && node dist/server.js
# → http://localhost:3000 (serwuje web/dist)
```

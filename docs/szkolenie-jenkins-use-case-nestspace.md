# Jenkins — use case szkoleniowy (Nestspace / Featherclaw)

Jeden główny scenariusz pod trening CI/CD, osadzony w realnym stacku Nestspace (blog+portfolio + gra `/play`, deploy na Raspberry Pi).

---

## Rekomendacja główna

**Pipeline Jenkins: build frontu na PR/push → na `main` (lub tagu) deploy artefaktu na Pi po SSH.**

Odwzorowuje obecną pracę nad Nestspace: lokalnie budujesz `web/` (Vite), na Pi wrzucasz kod/dist selektywnym rsync i restartujesz kontener Docker Compose — **bez** `rsync --delete`, żeby nie skasować Pi-only `auth`/`db` ani volume z postami.

### Przebieg (etapy)

| Etap | Kiedy | Co robi |
|------|--------|---------|
| **Checkout** | zawsze | Kod z GitHub (webhook lub poll) |
| **Install + build** | PR i push | W `web/`: `npm ci` → `npm run build` (`tsc -b && vite build`) |
| **Typecheck (opcjonalnie)** | PR | Osobny stage np. `npx tsc --noEmit` w `web/` lub root — szybki fail |
| **Archive artifact** | po green build | Archiwum `web/dist/**` (Jenkins Archive / stash) |
| **Deploy** | tylko `main` lub tag `v*` | SSH na `devops@192.168.100.166`: rsync dist (lub `web/src`) → `docker compose -f deploy/docker-compose.yml up -d --build` |
| **Notify** | failure / po deployu | Mail, Slack lub status commit na GitHub |

### Dlaczego to dobre na szkolenie

- **Multi-stage pipeline** — jasny podział: build ≠ deploy; deploy gated branch/tagiem.
- **Agents / nodes** — agent z Node (build) vs agent z dostępem SSH do LAN Pi (deploy); albo jeden self-hosted agent w sieci domowej.
- **Credentials** — SSH private key / username w Jenkins Credentials (nie w Jenkinsfile w plaintext).
- **Artifacts** — `web/dist` jako dowód buildu; deploy z artefaktu, nie „z przypadkowego workspace”.
- **GitHub webhook** — PR checks + push do `main`; status commit widoczny przy review.
- **Failure notifications** — celowe zepsucie buildu (literówka w `package.json`) → alert.

### Szkic Jenkinsfile (orientacyjny)

```groovy
pipeline {
  agent none
  stages {
    stage('Build web') {
      agent { label 'node22' }  // lub any z Node
      steps {
        dir('web') {
          sh 'npm ci'
          sh 'npm run build'
        }
        archiveArtifacts artifacts: 'web/dist/**', fingerprint: true
      }
    }
    stage('Deploy Pi') {
      when { anyOf { branch 'main'; tag pattern: 'v*', comparator: 'GLOB' } }
      agent { label 'lan-deploy' }
      steps {
        withCredentials([sshUserPrivateKey(
          credentialsId: 'pi-devops-ssh',
          keyFileVariable: 'SSH_KEY',
          usernameVariable: 'SSH_USER'
        )]) {
          sh '''
            rsync -av -e "ssh -i $SSH_KEY -o StrictHostKeyChecking=accept-new" \
              web/dist/ ${SSH_USER}@192.168.100.166:~/featherclaw/web/dist/
            ssh -i $SSH_KEY ${SSH_USER}@192.168.100.166 \
              'cd ~/featherclaw && docker compose -f deploy/docker-compose.yml up -d --build'
          '''
        }
      }
    }
  }
  post {
    failure { echo 'Tu: powiadomienie (mail/Slack/GitHub status)' }
  }
}
```

*(Na szkoleniu wystarczy uproszczona wersja na jednym agencie — ważne są stages, `when`, credentials i artefakt.)*

---

## Ograniczenia środowiska (muszą wejść do briefu)

- **Self-hosted Pi** w LAN (`192.168.100.166`) — Jenkins musi mieć sieć do Pi albo osobny agent w domu; chmura publiczna bez VPN/tunelu nie dosięgnie IP prywatnego.
- **Domena** `piotrtumilowicz.pl` = Cloudflare Tunnel → Pi `:3000` — nie wystawiaj Jenkins ani SSH Pi na publiczny internet „na szybko”.
- **Sekrety** — klucze SSH, tokeny Cloudflare, hasła SQLite/admin: tylko Credentials Store / env na Pi; zero commitów do repo.
- **Deploy bez `--delete`** — pełne lustro katalogu już kiedyś wymazało pliki auth poza gitem; w pipeline zapisuj explicite „no delete”.
- **Posty runtime** (`data/posts.json` w volume) — deploy frontu/API nie powinien kasować volume `featherclaw-data`.

---

## Rozszerzenia opcjonalne (1–2)

### 1. Nightly smoke

Cron job (np. 03:00): `curl -fsS` na `https://piotrtumilowicz.pl/` i `/play` (oraz LAN `:3000` jeśli agent lokalny). Fail joba = powiadomienie. Proste wprowadzenie do scheduled pipelines i health checks bez deployu.

### 2. Promote postów dopiero po green build

Zasada procesowa + lekki gate: zmiany w `web/src/site/*` lub seedach przechodzą PR → Jenkins green → merge → dopiero wtedy `/edit` na produkcji albo ręczny „publish” postu. Opcjonalnie job „Promote content” ręczny (`input` step), uruchamiany po green `main`. Uczy separation of duties: build ≠ publikacja treści.

---

## Propozycja agendy szkolenia (skrót)

1. Co jest Nestspace vs Featherclaw (`/`, `/play`, `/edit`).
2. Ręczny flow: `npm ci && npm run build` → rsync → compose (bez Jenkins).
3. Ten sam flow w Jenkinsie (stages + credentials).
4. Webhook GitHub + czerwony build na celowym błędzie.
5. (Opcja) nightly curl lub promote po green.

---

## Kryterium sukcesu szkolenia

Uczestnik potrafi wskazać: *gdzie* buduje się `web`, *kiedy* wolno deployować na Pi, *jak* trzymać SSH w Credentials oraz *dlaczego* nie używać `rsync --delete` na tym hostcie.

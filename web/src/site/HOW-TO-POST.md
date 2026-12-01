# BezaSpace — jak dodać post

BezaSpace to blog i portfolio (nie strona jednej gry). Featherclaw to pierwszy wpis → `/play`.
Dawniej: Nestspace (ta sama strona, nowa nazwa marki).

1. Otwórz `/edit` (link **Edit** na stronie głównej).
2. Zaloguj się kontem **admin** (to samo SQLite auth co w lobby Featherclaw).
3. Wypełnij **tytuł** + excerpt/body.
4. Opcjonalnie podaj **link** do gry lub innego miejsca, np. `/play`.
5. Zostaw „Opublikowany” i kliknij **Dodaj**.

Wpisy trafiają do `data/posts.json` na serwerze (volume Dockera) — bez rebuildu frontu.
Strona główna czyta `GET /api/posts`. Edycja/usuwanie: `PUT` / `DELETE /api/posts/:id` (admin).

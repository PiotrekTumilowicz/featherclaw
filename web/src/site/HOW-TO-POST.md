# Nestspace — jak dodać post

1. Otwórz `/edit` (link **Edit** na stronie głównej).
2. Zaloguj się kontem **admin** (to samo SQLite auth co w Featherclaw).
3. Wypełnij **tytuł** + excerpt/body.
4. Opcjonalnie podaj **link** do gry, np. `/play`.
5. Zostaw „Opublikowany” i kliknij **Dodaj**.

Wpisy trafiają do `data/posts.json` na serwerze (volume Dockera) — bez rebuildu frontu.
Strona główna czyta `GET /api/posts`. Edycja/usuwanie: `PUT` / `DELETE /api/posts/:id` (admin).

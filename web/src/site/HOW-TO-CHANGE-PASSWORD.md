# Jak zmienić hasło (BezaSpace / Featherclaw)

1. Zaloguj się kontem SQLite (admin albo własne konto) — na BezaSpace `/` (Zaloguj w nagłówku), w lobby `/play` albo na `/edit`.
2. **BezaSpace `/`:** menu konta w nagłówku → **Zmień hasło** → obecne + nowe + potwierdzenie → **Zapisz hasło**.
3. **Lobby `/play`:** menu ☰ → **Zmień hasło** → obecne + nowe + potwierdzenie → **Zapisz hasło**.
4. **Edytor `/edit`:** po zalogowaniu formularz **Zmiana hasła** nad listą wpisów.
5. Serwer: `POST /api/change-password` z nagłówkiem `Authorization: Bearer <token>` i JSON `{ currentPassword, newPassword, confirmPassword }`. Stary hash jest weryfikowany (scrypt); plaintext nigdy nie trafia do logów.

Token sesji zostaje ważny po zmianie — nie musisz się wylogowywać. Ten sam klucz `fc-token` łączy `/`, `/play` i `/edit`.

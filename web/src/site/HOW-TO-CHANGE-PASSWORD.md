# Jak zmienić hasło (Nestspace / Featherclaw)

1. Zaloguj się kontem SQLite (admin albo własne konto z lobby `/play`).
2. **Lobby `/play`:** menu ☰ → **Zmień hasło** → obecne + nowe + potwierdzenie → **Zapisz hasło**.
3. **Edytor `/edit`:** po zalogowaniu formularz **Zmiana hasła** nad listą wpisów.
4. Serwer: `POST /api/change-password` z nagłówkiem `Authorization: Bearer <token>` i JSON `{ currentPassword, newPassword, confirmPassword }`. Stary hash jest weryfikowany (scrypt); plaintext nigdy nie trafia do logów.

Token sesji zostaje ważny po zmianie — nie musisz się wylogowywać.

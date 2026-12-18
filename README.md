# Лаб. N.4 — JWT-аутентификация (вариант 8: refresh-токен привязан к User-Agent), MSSQL

## Запуск

```
cp .env.example .env        # задайте JWT_SECRET (>= 32 символов) и DB_PASSWORD
docker-compose up --build
```

БД `test_lab4db` создаётся приложением при старте. Если задать `ADMIN_*`, будет создан администратор.

Сквозная проверка (сервер должен быть запущен):

```
JWT_SECRET=<тот же секрет> npm run smoke
```

## API

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| POST | /api/auth/signup | — | `{username, email, password}`, токены не выдаются |
| POST | /api/auth/signin | — | пара токенов; заменяет предыдущий refresh |
| POST | /api/auth/refresh | — | `{refreshToken}` -> новая пара, старый токен сразу недействителен |
| POST | /api/auth/logout | access | удаляет хеш refresh-токена |
| GET | /api/test/all | — | публичный |
| GET | /api/test/user | access | любой вошедший |
| GET | /api/test/admin | access + роль admin | только admin |

`signin` и `refresh` требуют заголовок `User-Agent`. Access передаётся как `Authorization: Bearer <token>`.

## Токены

- **Access**: JWT HS256, 15 минут, секрет из `JWT_SECRET`. Payload: `sub` (id), `username`, `roles`, `type: "access"`.
- **Refresh**: 48 случайных байт (base64url), 7 дней. В БД: SHA-256 хеш, срок действия и SHA-256 от User-Agent.
- Коды ошибок middleware: `TOKEN_MISSING`, `TOKEN_EXPIRED`, `TOKEN_INVALID`, `TOKEN_INVALID_TYPE`.

## Вариант 8: привязка к User-Agent

1. При `signin` хеш User-Agent сохраняется вместе с хешем refresh-токена.
2. При `refresh` User-Agent запроса сравнивается с сохранённым.
3. Если не совпал: ответ 401 `REFRESH_TOKEN_CLIENT_MISMATCH`, сохранённый токен стирается. Нужен новый `signin`.

Пример:

```
curl -X POST localhost:8080/api/auth/signin -H 'Content-Type: application/json' \
  -H 'User-Agent: client-A' -d '{"username":"admin","password":"Admin_12345"}'

# тот же refresh, но другой клиент -> 401 REFRESH_TOKEN_CLIENT_MISMATCH
curl -X POST localhost:8080/api/auth/refresh -H 'Content-Type: application/json' \
  -H 'User-Agent: client-B' -d '{"refreshToken":"<из ответа signin>"}'
```

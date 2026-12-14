# Kimon API

## Запуск в Docker (два образа: `kimon-db` и `kimon-api`)

1. Заполните `.env` (см. `.env.example`): `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, по желанию `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `API_PORT`.
2. `docker compose up --build`
3. API: http://localhost:3000, Swagger: http://localhost:3000/api-docs

- `kimon-db` — `postgres:16-alpine` + `SQL_schema.txt`, который применяется при первом запуске на пустом томе.
- `kimon-api` — Node 22, только prod-зависимости; к БД подключается по имени сервиса `db`. Стартует после успешного healthcheck БД.
- Данные лежат в томе `kimon_pgdata`. Пересоздать БД с нуля: `docker compose down -v`.

## Тесты

`npm test` (встроенный `node:test`, БД не нужна) или `npm run test:coverage`.

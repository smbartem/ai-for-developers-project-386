# AGENTS.md

Учебный проект Хекслета «Календарь звонков»: pnpm-workspace из `backend` (Fastify 5) и `frontend`
(React 19 + Vite 7 + react-router 8). Работает весь сценарий записи: календарь на 14 дней по 18
Слотов, создание и список Записей в SQLite (`node:sqlite`), страницы `/booking`,
`/booking/confirm`, `/booking/success` и `/admin`. API описан TypeSpec-контрактом; домен и БД уже
есть.

## Команды

- `pnpm check` — гейт CI (contract:check → lint → format:check → typecheck → test). Запускай перед
  завершением работы; `pnpm lint:fix` и `pnpm format` чинят большинство ошибок.
- `pnpm test` — Vitest в обоих пакетах (тесты API и страниц фронтенда). Один файл:
  `pnpm --filter frontend exec vitest run src/pages/HomePage.test.tsx`.
- `pnpm contract:build` — пересобирает `openapi/booking.openapi.json` и `types/api.d.ts` из
  `typespec/`; `contract:check` пересобирает их и падает при расхождении с закоммиченными.
  Сгенерированные артефакты коммитятся, вручную не правятся.
- `pnpm dev` — оба приложения (web на `:5173`, API на `:3000`); `pnpm dev:api` / `pnpm dev:web` —
  по отдельности. `pnpm start` работает только после `pnpm build`.
- Версии Node и pnpm зафиксированы (`.nvmrc`, `mise.toml`, `packageManager`): сначала `nvm use`
  или `mise install`. В Node 26 нет corepack — команда восстановления шима pnpm есть в `README.md`.
- `.npmrc` требует точных версий (`save-exact=true`): не расширяй диапазоны зависимостей.

## Архитектура

- `backend/src/app.ts` экспортирует `buildApp({ logger, now, dbPath })` — Fastify без `listen`,
  роуты с префиксом `/api`: `GET /api/health`, `GET /api/slots`, `GET`/`POST /api/bookings`.
  `now` и `dbPath` — швы для детерминированных тестов; по умолчанию `Date.now` и путь из
  `DATABASE_PATH`. `backend/src/server.ts` — единственная точка входа (listen, SIGINT/SIGTERM).
  В тестах используй `buildApp()` + `app.inject()` и никогда не импортируй `server.ts`: он займёт
  порт.
- Домен — `backend/src/domain/` (окно записи, сетка Слотов, московское время, валидация Гостя).
  Хранилище — `backend/src/db/`: SQLite через `node:sqlite`, WAL, одна миграция таблицы `bookings`,
  атомарная вставка с проверкой занятости. Артефакты контракта —
  `openapi/booking.openapi.json` и `types/api.d.ts`; типы API импортируй только как
  `import type { components } from '../../../types/api.js'`.
- Бэкенд — ESM с `module: NodeNext`: **в относительных импортах нужен суффикс `.js`**
  (`./routes/health.js`), хотя исходник — `.ts`.
- Vite в dev проксирует `/api` на `http://127.0.0.1:3000`, поэтому фронтенд ходит по относительным
  `/api/...` и CORS не нужен. Конфиг API — `backend/src/config.ts` (`PORT` / `HOST` /
  `DATABASE_PATH`; `.env` пока не загружается).
- Фронтенд: новые файлы клади только в `frontend/src` — иначе они не попадут в typecheck.
  Маршруты собираются в `AppRoutes.tsx`, `App.tsx` подключает `BrowserRouter`, страницы лежат в
  `pages/`, общие блоки — в `components/`, работа с API — в `api/`, календарь/даты/черновик — в
  `lib/`, стили — CSS Modules рядом с компонентом. `vite.config.ts` проверяется отдельным
  `tsconfig.node.json`.
- `pnpm build`: сначала фронтенд (`tsc --noEmit` + `vite build`), затем бэкенд
  (`tsc -p tsconfig.build.json` → `dist`, тесты исключены).

## Правила

- `.github/workflows/hexlet-check.yml` принадлежит Хекслету: не редактируй, не удаляй и не
  переименовывай его, а также не переименовывай репозиторий.
- Тексты UI, пользовательские сообщения и `README.md` — на русском.
- Один React-компонент на файл: выноси каждый компонент в отдельный файл в `components/` или
  `pages/`, не держи два компонента в одном модуле.
- TypeScript строгий: на бэкенде `noUncheckedIndexedAccess` (индексация даёт `undefined`), везде
  `verbatimModuleSyntax` (типы — через `import type`). Остальное — по конфигам ESLint/Prettier.

## Коммиты

Формат — [Conventional Commits](https://www.conventionalcommits.org/ru/): `type(scope): описание`.

- Тип и scope — по-английски, описание — по-русски, в повелительном наклонении, со строчной
  буквы, без точки в конце. Заголовок целиком — до 72 символов.
- Типы: `feat` (новая функциональность), `fix` (исправление), `docs` (документация), `style`
  (форматирование без изменения логики), `refactor` (перестройка без изменения поведения), `perf`
  (производительность), `test` (тесты), `build` (сборка и зависимости), `ci` (CI-конфиги), `chore`
  (рутина), `revert` (откат).
- Scope необязателен: `backend`, `frontend`, `docs`, `ci`, `deps`.
- Тело коммита — по желанию: что и зачем, по-русски, строки до 72 символов.
- Breaking change: `!` после типа/scope и футер `BREAKING CHANGE: <что сломалось>`.
- Ссылка на issue — футером: `Closes #12` или `Refs #12`.
- При squash-merge заголовок PR должен соответствовать этой же конвенции.
- Типы `update`, `fixes`, `wip` не используем; историю до этой договорённости не переписываем.

```text
feat(backend): добавить эндпоинт списка слотов
fix(frontend): не сбрасывать форму после ошибки
docs: описать переменные окружения
chore(deps): обновить fastify
feat(backend)!: изменить формат ответа /api/health

BREAKING CHANGE: поле status заменено на ok.

Closes #12
```

## Agent skills

### Issue tracker

Issues и спеки живут локальными markdown-файлами в `.scratch/` (каталог не версионируется). См.
`docs/agents/issue-tracker.md`.

### Triage statuses

Пять статусов triage по умолчанию: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`,
`wontfix`. Они записываются в строку `Status:` тикета. См. `docs/agents/triage-labels.md`.

### Domain docs

Single-context: один `GLOSSARY.md` в корне и ADR в `docs/adr/`. См. `docs/agents/domain.md`.

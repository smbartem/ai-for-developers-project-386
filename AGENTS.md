# AGENTS.md

Учебный проект Хекслета «Календарь звонков»: pnpm-workspace из `backend` (Fastify 5) и `frontend`
(React 19 + Vite 7 + react-router 8). Работает весь сценарий записи: календарь на 14 дней по 18
Слотов, создание и список Записей в SQLite (`node:sqlite`), страницы `/booking`,
`/booking/confirm`, `/booking/success` и `/admin`. API описан TypeSpec-контрактом; домен и БД уже
есть.

## Команды

- `pnpm check` — гейт CI (contract:check → lint → format:check → typecheck → test). Запускай перед
  завершением работы; `pnpm lint:fix` и `pnpm format` чинят большинство ошибок. Браузерные E2E в
  него не входят.
- `pnpm test` — Vitest в обоих пакетах (тесты API и страниц фронтенда). Один файл:
  `pnpm --filter frontend exec vitest run src/pages/HomePage.test.tsx`.
- `pnpm e2e` — сквозные тесты Playwright: сами поднимают API (`:3101`) и Vite (`:5174`) на временной
  БД; `pnpm e2e:ui` — UI-режим. Нужен Chromium: `pnpm exec playwright install chromium`. Набор лежит
  в `e2e/`, не входит в `pnpm check` и выполняется отдельным job `e2e` в CI.
- `pnpm contract:openapi` генерирует `openapi/booking.openapi.json` из `typespec/`,
  `pnpm contract:types` — `types/api.d.ts` из OpenAPI, `pnpm contract:build` — оба шага;
  `pnpm contract:check` пересобирает их и падает при расхождении с закоммиченными.
  Сгенерированные артефакты коммитятся, вручную не правятся и исключены из ESLint и Prettier.
  `pnpm build` генераторы не запускает и использует закоммиченные артефакты.
- `pnpm dev` — оба приложения (web на `:5173`, API на `:3000`); `pnpm dev:api` / `pnpm dev:web` —
  по отдельности. `pnpm start` работает только после `pnpm build`.
- `docker build -t calendar-booking .` — production-образ из корневого `Dockerfile`;
  `docker run --rm -e PORT=8080 -p 8080:8080 calendar-booking` — запуск без внешних зависимостей.
- Версии Node и pnpm зафиксированы (`.nvmrc`, `mise.toml`, `packageManager`): сначала `nvm use`
  или `mise install`. В Node 26 нет corepack — команда восстановления шима pnpm есть в `README.md`.
- `.npmrc` требует точных версий (`save-exact=true`): не расширяй диапазоны зависимостей.

## Архитектура

- `backend/src/app.ts` экспортирует `buildApp({ logger, now, dbPath })` — Fastify без `listen`.
  Четыре операции регистрируются из `openapi/booking.openapi.json` через `fastify-openapi-glue`
  без `prefix` (пути уже начинаются с `/api`): `GET /api/health`, `GET /api/slots`,
  `GET /api/bookings` и `POST /api/bookings`. `operationResolver` берёт хендлеры из типизированной
  карты `RouteHandlers` (`backend/src/route-handlers.ts` над `operations`), для `createBooking`
  включает `attachValidation`. Валидация разбита по `httpPart`: тело и заголовки строгие, query/params — с
  coercion и defaults. Ручных JSON-схем и `backend/src/schemas.ts` нет: request- и response-схемы
  приходят из OpenAPI, ответы сериализуются контрактными схемами. `now` и `dbPath` — швы для
  детерминированных тестов; по умолчанию `Date.now` и путь из `DATABASE_PATH`.
  `backend/src/server.ts` — единственная точка входа (listen, SIGINT/SIGTERM). В тестах используй
  `buildApp()` + `app.inject()` и никогда не импортируй `server.ts`: он займёт порт.
- Домен — `backend/src/domain/` (окно записи, сетка Слотов, московское время, валидация Гостя).
  Хранилище — `backend/src/db/`: SQLite через `node:sqlite`, WAL, одна миграция таблицы `bookings`,
  атомарная вставка с проверкой занятости. Артефакты контракта — `openapi/booking.openapi.json` и
  `types/api.d.ts`; генерируются из `typespec/`, коммитятся и вручную не правятся. Типы API
  импортируй только из `types/api.d.ts`: `components` для схем, `operations` для операций
  (бэкенд-хендлеры и тесты), `paths` для клиента. Например:
  `import type { components, operations, paths } from '../../../types/api.js'`.
- Бэкенд — ESM с `module: NodeNext`: **в относительных импортах нужен суффикс `.js`**
  (`./routes/health.js`), хотя исходник — `.ts`.
- Vite в dev проксирует `/api` на `http://127.0.0.1:3000`, поэтому фронтенд ходит по относительным
  `/api/...` и CORS не нужен. Порт dev-сервера и цель прокси читаются из `VITE_DEV_PORT` (по
  умолчанию `5173`) и `VITE_API_PROXY_TARGET` (по умолчанию `http://127.0.0.1:3000`). Конфиг API —
  `backend/src/config.ts` (`PORT` / `HOST` / `DATABASE_PATH`; `.env` пока не загружается).
- Фронтенд: новые файлы клади только в `frontend/src` — иначе они не попадут в typecheck.
  Маршруты собираются в `AppRoutes.tsx`, `App.tsx` подключает `BrowserRouter`, страницы лежат в
  `pages/`, общие блоки — в `components/`, работа с API — в `api/` (тонкая обёртка над
  `openapi-fetch` поверх `types/api.d.ts`), календарь/даты/черновик — в `lib/`, стили — CSS Modules
  рядом с компонентом. Тесты страниц используют MSW (`frontend/src/test/msw.ts`,
  `openapi-msw`). `vite.config.ts` проверяется отдельным `tsconfig.node.json`.
- Прод — один Docker-образ: Fastify раздаёт `/api/*` и собранный SPA из `frontend/dist` (не-API
  GET без расширения → `index.html`, отсутствующий ассет → JSON-404). `webRoot` в `buildApp` — шов
  для тестов. Конфигурация Render MCP — `opencode.json`, ключ берётся из `RENDER_API_KEY` и в Git не
  попадает. Сервис на Render собирается из `feat/booking` по корневому `Dockerfile`; данные SQLite
  на free-тарифе сбрасываются при рестарте.
- E2E — корневой `e2e/` вне workspace: `playwright.config.ts` поднимает dev-серверы на `:3101` и
  `:5174` с временной БД `e2e/.tmp/`; порты и путь к БД живут в `support/env.ts`; `support/` чистит
  `bookings` и читает **Слоты** из API, тесты названы по ID критериев. `pnpm typecheck` проверяет
  `e2e/tsconfig.json`, но браузерные тесты в `pnpm check` не запускаются.
- `pnpm build`: сначала фронтенд (`tsc --noEmit` + `vite build`), затем бэкенд
  (`tsc -p tsconfig.build.json` → `dist`, тесты исключены). Генераторы контракта при сборке не
  запускаются.
- Релизы — release-please: `.github/workflows/release-please.yml` запускается на push в `main`,
  настройки лежат в `release-please-config.json` и `.release-please-manifest.json`. Release PR
  поднимает версию в корневом `package.json` и пишет `CHANGELOG.md`; после его мержа создаются тег
  `vX.Y.Z` и GitHub Release. Версии `backend` и `frontend` не синхронизируются. Release PR,
  `CHANGELOG.md` и версию руками не правь — release-please перезапишет их при следующем запуске;
  исправляй заголовки коммитов до мержа.

## Правила

- `.github/workflows/hexlet-check.yml` принадлежит Хекслету: не редактируй, не удаляй и не
  переименовывай его, а также не переименовывай репозиторий.
- Работай в текущей ветке. Не создавай отдельную ветку или worktree на каждый тикет, фичу или
  имплементацию: новые ветки — только по явной просьбе. Временный spike-код, не вошедший в итог,
  удаляй.
- Тексты UI, пользовательские сообщения и `README.md` — на русском.
- Один React-компонент на файл: выноси каждый компонент в отдельный файл в `components/` или
  `pages/`, не держи два компонента в одном модуле.
- TypeScript строгий: на бэкенде `noUncheckedIndexedAccess` (индексация даёт `undefined`), везде
  `verbatimModuleSyntax` (типы — через `import type`). Остальное — по конфигам ESLint/Prettier.

## Коммиты

Формат — [Conventional Commits](https://www.conventionalcommits.org/ru/): `type(scope): описание`.

- Release-please строит по этим сообщениям версии и `CHANGELOG.md`: коммиты не по конвенции в релиз
  не попадут.
- Тип и scope — по-английски, описание — по-русски, в повелительном наклонении, со строчной
  буквы, без точки в конце. Заголовок целиком — до 72 символов.
- Типы: `feat` (новая функциональность), `fix` (исправление), `docs` (документация), `style`
  (форматирование без изменения логики), `refactor` (перестройка без изменения поведения), `perf`
  (производительность), `test` (тесты), `build` (сборка и зависимости), `ci` (CI-конфиги), `chore`
  (рутина), `revert` (откат).
- Scope необязателен: `backend`, `frontend`, `e2e`, `docs`, `ci`, `deps`.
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

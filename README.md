# Календарь звонков

[![hexlet-check](https://github.com/smbartem/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/smbartem/ai-for-developers-project-386/actions)
[![CI](https://github.com/smbartem/ai-for-developers-project-386/actions/workflows/ci.yml/badge.svg)](https://github.com/smbartem/ai-for-developers-project-386/actions)

Сервис записи на звонки: гость выбирает свободный Слот, владелец видит список предстоящих Записей.

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers
Как это должно работать: https://files.hexlet.app/a/2ipc5m

Работает весь сценарий записи: календарь на ближайшие две недели по 18 Слотов в день, выбор
свободного Слота, подтверждение с именем и email, страница успеха и раздел «Предстоящие записи».
Данные хранятся в SQLite через встроенный `node:sqlite`, а API описан TypeSpec-контрактом.

**Демо:** https://calendar-booking-w6n7.onrender.com

В продакшене приложение собрано в Docker-образ, в котором Fastify отдаёт и API, и собранный
фронтенд. Публичная ссылка и порядок деплоя — в разделе [«Деплой»](#деплой).

## Стек

| Слой              | Технологии                                                               |
| ----------------- | ------------------------------------------------------------------------ |
| Фронтенд          | React 19, TypeScript, Vite 7, react-router 8                             |
| Клиент API        | `openapi-fetch` поверх сгенерированных `types/api.d.ts`                  |
| Бэкенд            | Node.js 26, Fastify 5, `fastify-openapi-glue`, TypeScript, `node:sqlite` |
| Контракт          | TypeSpec → OpenAPI и `types/api.d.ts`                                    |
| Тесты             | Vitest, Testing Library, jsdom, MSW (`openapi-msw`)                      |
| E2E               | Playwright (`@playwright/test`) + Chromium                               |
| Качество кода     | ESLint 10, Prettier, husky + lint-staged                                 |
| Пакетный менеджер | pnpm 10 (workspaces)                                                     |

Оба приложения лежат в одном репозитории и связаны через pnpm workspaces. В разработке Vite
проксирует `/api` на Fastify, поэтому CORS не нужен.

## Требования

- Node.js `26.13.1` (версия зафиксирована в `.nvmrc` и `mise.toml`)
- pnpm `10.34.9` (версия зафиксирована в `packageManager`)
- Chromium для E2E (ставится командой Playwright и в репозиторий не попадает)

## Установка

```bash
git clone git@github.com:smbartem/ai-for-developers-project-386.git
cd ai-for-developers-project-386

# Node нужной версии
nvm install && nvm use

# pnpm через corepack (в Node 26 corepack не поставляется,
# поэтому подтягиваем его один раз через npx)
npx --yes corepack@0.36.0 enable --install-directory "$(dirname "$(which node)")" pnpm

pnpm install

# Chromium для E2E; на Linux добавь --with-deps для системных библиотек
pnpm exec playwright install chromium
```

Проверка версий:

```bash
node -v   # v26.13.1
pnpm -v   # 10.34.9
```

> Если когда-нибудь выполнишь `npm cache clean --force`, шим pnpm сломается — повтори команду
> `npx --yes corepack@0.36.0 enable --install-directory "$(dirname "$(which node)")" pnpm`.

### Альтернатива: mise

Если пользуешься [mise](https://mise.jdx.dev/), версия Node подтянется из `mise.toml`:

```bash
mise trust
mise install
pnpm install
mise run dev
```

Доступные задачи: `mise run install`, `mise run dev`, `mise run check`, `mise run build`.

## Запуск

```bash
pnpm dev
```

- фронтенд — http://localhost:5173
- API — http://localhost:3000/api/health

`pnpm dev` поднимает оба процесса параллельно; Ctrl+C останавливает оба.

Маршруты фронтенда:

| Адрес              | Что показывает                                                   |
| ------------------ | ---------------------------------------------------------------- |
| `/`                | главная: описание сервиса и кнопка «Записаться»                  |
| `/booking`         | календарь и выбор свободного Слота                               |
| `/booking/confirm` | подтверждение: выбранный Слот и форма с именем и email           |
| `/booking/success` | «Запись подтверждена»; прямой заход перенаправляет на `/booking` |
| `/admin`           | «Предстоящие записи»: список Записей с пагинацией                |
| остальные          | страница «Страница не найдена»                                   |

Главная статическая и в API не ходит — это зафиксировано в `docs/adr/0002-landing-is-static.md`.

API живёт под префиксом `/api`:

| Метод  | Адрес           | Что делает                                                       |
| ------ | --------------- | ---------------------------------------------------------------- |
| `GET`  | `/api/health`   | проверка здоровья, `{ "status": "ok" }`                          |
| `GET`  | `/api/slots`    | окно из 14 дней по 18 Слотов; занятые Слоты приходят как `taken` |
| `POST` | `/api/bookings` | создаёт Запись; повтор с тем же email и Слотом идемпотентен      |
| `GET`  | `/api/bookings` | предстоящие Записи по возрастанию, `limit` (1…200) и `offset`    |

Все ответы `/api` отдаются с `Cache-Control: no-store`; ошибки приходят в конверте
`{ "error": { "code", "message", "details"? } }`.

## Сценарий: от выбора слота до записи

Короткий путь, который проходит сервис:

1. Гость открывает `/booking`: сервер отдаёт календарь на ближайшие 14 дней с рабочими часами
   Владельца.
2. В календаре видны свободные старты с шагом 30 минут; занятые старты видны как «Занято».
3. Гость выбирает свободный Слот, оставляет имя и email и подтверждает Запись.
4. Сервер атомарно проверяет занятость Слота и сохраняет Запись. Если Слот уже занят, возвращается
   ошибка.
5. Новая Запись появляется в списке предстоящих, а выбранный Слот становится «Занято». Следующая
   встреча может начинаться ровно в момент окончания предыдущей.

## Команды

| Команда                             | Что делает                                                                 |
| ----------------------------------- | -------------------------------------------------------------------------- |
| `pnpm dev`                          | запускает API и фронтенд                                                   |
| `pnpm dev:api`                      | только Fastify (`tsx watch`)                                               |
| `pnpm dev:web`                      | только Vite                                                                |
| `pnpm build`                        | собирает фронтенд (`vite build`) и бэкенд (`tsc`); генераторы не запускает |
| `pnpm start`                        | запускает собранный бэкенд                                                 |
| `pnpm lint` / `pnpm lint:fix`       | ESLint по всему репозиторию                                                |
| `pnpm format` / `pnpm format:check` | Prettier                                                                   |
| `pnpm typecheck`                    | `tsc --noEmit` в пакетах, контракте и `e2e/`                               |
| `pnpm test`                         | Vitest: тесты API и фронтенда                                              |
| `pnpm e2e`                          | E2E на Playwright: сам поднимает API и фронтенд на временной БД            |
| `pnpm e2e:ui`                       | E2E в UI-режиме Playwright                                                 |
| `pnpm contract:openapi`             | генерирует `openapi/booking.openapi.json` из TypeSpec                      |
| `pnpm contract:types`               | генерирует `types/api.d.ts` из OpenAPI                                     |
| `pnpm contract:build`               | перегенерирует все артефакты контракта                                     |
| `pnpm contract:check`               | проверяет, что артефакты контракта не разошлись                            |
| `pnpm check`                        | contract:check → lint → format:check → typecheck → test                    |

`pnpm check` — единая точка входа для проверок. Она же запускается в CI на каждый push и pull
request. Браузерные E2E в неё не входят: им нужен Chromium, поэтому они запускаются отдельно.
Перед коммитом husky прогоняет ESLint и Prettier по изменённым файлам через lint-staged.

## Релизы

Релизы готовит [release-please](https://github.com/googleapis/release-please) по Conventional
Commits. Workflow `.github/workflows/release-please.yml` запускается на push в `main` и создаёт или
обновляет release PR: в нём поднята версия в корневом `package.json`, дописан `CHANGELOG.md` и
собраны заметки о релизе. После мержа этого PR появляются тег `vX.Y.Z` и GitHub Release.

- `feat` поднимает minor, `fix` и `perf` — patch, `!` или `BREAKING CHANGE` — major. Пока версия
  `0.x`, breaking change поднимает minor (`bump-minor-pre-major`).
- `docs`, `test`, `ci`, `build`, `chore`, `refactor` и `style` в CHANGELOG не попадают.
- Конфигурация — `release-please-config.json` и `.release-please-manifest.json`. `bootstrap-sha`
  ограничивает историю до внедрения release-please и после первого релиза перестаёт действовать.
- Версию и `CHANGELOG.md` в release PR не правь руками: release-please перезапишет файлы при
  следующем обновлении PR. Исправляй заголовки коммитов и сообщение PR до мержа.
- Запустить вручную: Actions → Release Please → Run workflow (`workflow_dispatch`).

## Деплой

Приложение собирается в один Docker-образ: Fastify отдаёт `/api/*` и собранный SPA из
`frontend/dist`, поэтому одной публичной ссылки достаточно и для интерфейса, и для API.

Публичная ссылка: https://calendar-booking-w6n7.onrender.com (Render, free, Frankfurt).

### Docker локально

```bash
docker build -t calendar-booking .
docker run --rm -e PORT=8080 -p 8080:8080 calendar-booking
# http://localhost:8080
```

Образ самодостаточен: SQLite создаётся внутри контейнера, внешняя база не нужна. В Dockerfile
заданы `HOST=0.0.0.0` и `PORT=3000` по умолчанию; `PORT` из окружения переопределяет порт, поэтому
и Render, и автоматическая проверка могут запустить контейнер на своём порту.

### Render через MCP

Проектная конфигурация MCP лежит в `opencode.json`: remote-сервер `https://mcp.render.com/mcp` с
заголовком `Authorization: Bearer {env:RENDER_API_KEY}`. Реальный ключ в репозиторий не попадает,
в Git хранится только шаблон `.env.example`.

1. Создай API-ключ Render: Dashboard → Account Settings → API Keys.
2. Экспортируй ключ в оболочке, из которой запускается OpenCode (или добавь в профиль):

   ```bash
   export RENDER_API_KEY=rnd_...
   ```

3. Проверь подключение:

   ```bash
   opencode mcp list
   ```

   Должно быть `render connected`. Если написано `needs authentication`, открой `/mcps` в OpenCode
   и заверши вход; данные сессии хранятся вне проекта и в Git не добавляются.

4. Попроси агента выполнить деплой. Через Render MCP агент создаёт web service из репозитория
   с `runtime: docker`, `plan: free` и регионом Frankfurt, дожидается сборки, читает логи при
   ошибке и проверяет `/api/health` по публичному адресу.

Параметры сервиса: Dockerfile `./Dockerfile`, контекст `.`, ветка `feat/booking` (текущая ветка
проекта). Render сам передаёт `PORT`; приложение слушает `HOST=0.0.0.0` из Dockerfile.

Репозиторий подключён к Render как публичный Git URL, поэтому push не доставляет webhook и
авто-деплой сам не запускается. Новый деплой агент запускает через Render MCP (`trigger_deploy`)
или Render API, после чего проверяет `/api/health` и сценарий записи по публичной ссылке.

### Данные и ограничения free-тарифа

На free-тарифе Render файловая система контейнера эфемерная: после деплоя, рестарта или
пробуждения сервиса SQLite-файл пустой, и Записи сбрасываются. Для учебного сценария этого
достаточно; постоянное хранение потребовало бы платного диска или внешней БД (Render Postgres).
Бесплатный сервис засыпает после 15 минут без запросов, поэтому первый запрос после паузы
отвечает дольше обычного.

## Тесты

| Уровень  | Что проверяет                                                       | Где                           |
| -------- | ------------------------------------------------------------------- | ----------------------------- |
| `unit`   | окно, сетка Слотов, время, нормализация email                       | доменные модули бэкенда       |
| `db`     | инварианты SQLite, транзакции и гонка                               | модуль БД                     |
| `api`    | маршруты, схемы, коды и ответы на реальной SQLite                   | `buildApp()` + `app.inject()` |
| `rtl`    | страницы и переходы                                                 | Testing Library + jsdom + MSW |
| `e2e`    | браузер → прокси Vite → Fastify → SQLite                            | `e2e/` на Playwright          |
| `manual` | вёрстка, контраст, focus-ring, скринридер, `prefers-reduced-motion` | ручной чек-лист               |

`pnpm test` запускает Vitest в обоих пакетах. E2E лежат в `e2e/`, вне workspace-пакетов, и в
`pnpm check` не входят. `pnpm e2e` сам поднимает API на `:3101` и фронтенд на `:5174`, использует
временную базу `e2e/.tmp/` и очищает таблицу Записей перед каждым тестом, поэтому не мешает
`pnpm dev` и не трогает рабочую SQLite. `pnpm e2e:ui` открывает UI-режим Playwright.

В CI E2E идут отдельным job `e2e` параллельно `check`: устанавливают Chromium, кешируют браузеры и
выгружают HTML-отчёт и результаты только при падении. Решение, альтернативы и последствия описаны в
`docs/adr/0012-e2e-playwright.md`.

Сквозные сценарии привязаны к ID критериев приёмки — по ID находятся и критерий, и тест:

| ID        | Что проверяет                                                       | Файл                              |
| --------- | ------------------------------------------------------------------- | --------------------------------- |
| `BOOK-13` | запись через интерфейс занимает Слот и видна в Админке              | `e2e/tests/booking.spec.ts`       |
| `UI-10`   | устаревшая форма получает `409` и возвращает к выбору Слота         | `e2e/tests/conflict.spec.ts`      |
| `UI-11`   | guard `/booking/success` при прямом заходе и после перезагрузки     | `e2e/tests/success-guard.spec.ts` |
| `ADM-04`  | пустое состояние «Предстоящих записей» без ошибки и вечной загрузки | `e2e/tests/admin.spec.ts`         |

## Контракт API

Источник истины — `typespec/`. Из него генерируются и коммитятся `openapi/booking.openapi.json` и
`types/api.d.ts`:

```bash
pnpm contract:openapi   # TypeSpec → OpenAPI
pnpm contract:types     # OpenAPI → types/api.d.ts
pnpm contract:build     # оба шага
```

Сгенерированные файлы вручную не правят: их коммитят вместе с изменением TypeSpec. Каталог `openapi/`
и файл `types/api.d.ts` исключены из ESLint и Prettier, чтобы форматтеры не спорили с генераторами.
`pnpm contract:check` перегенерирует артефакты и падает, если `git status` показывает расхождения,
поэтому дрейф контракта ловится первым шагом `pnpm check`.

`pnpm build` генераторы не запускает и собирает проект на закоммиченных артефактах. OpenAPI
читается сервером в рантайме, поэтому при деплое только `backend/dist` файл
`openapi/booking.openapi.json` нужно положить рядом с `dist`. Решение, альтернативы и последствия
описаны в `docs/adr/0011-contract-codegen.md`.

## Структура

```text
.
├── backend/                # Fastify API
│   └── src/
│       ├── app.ts          # сборка инстанса без listen; glue, валидация и ошибки
│       ├── config.ts       # PORT, HOST, NODE_ENV, DATABASE_PATH
│       ├── server.ts       # listen + graceful shutdown
│       ├── route-handlers.ts # типизированная карта хендлеров над operations
│       ├── domain/         # окно записи, сетка Слотов, время, валидация
│       ├── db/             # SQLite-соединение, миграции, запросы Записей
│       └── routes/         # хендлеры /health, /slots, /bookings
├── frontend/               # React + Vite
│   ├── index.html          # HTML-оболочка Vite
│   └── src/
│       ├── main.tsx        # точка входа: монтирует App в #root
│       ├── App.tsx         # оборачивает маршруты в BrowserRouter
│       ├── AppRoutes.tsx   # дерево маршрутов
│       ├── routes.ts       # адреса разделов
│       ├── api/            # обёртка над openapi-fetch и тексты ошибок
│       ├── components/     # шапка, layout, календарь, панель Слотов, карточки
│       ├── lib/            # календарь, даты, черновик и валидация формы
│       ├── pages/          # главная, запись, подтверждение, успех, админка, 404
│       └── test/           # renderWithRouter и MSW-сервер
├── typespec/               # источник истины контракта API
├── openapi/                # сгенерированный OpenAPI (коммитится, вручную не править)
├── types/api.d.ts          # сгенерированные типы API (коммитится, вручную не править)
├── scripts/                # нормализация OpenAPI и contract:check
├── e2e/                    # Playwright: сквозные сценарии, хелперы и временная БД
├── AGENTS.md               # правила для агентов
├── GLOSSARY.md             # словарь домена
├── docs/
│   ├── adr/                # принятые решения
│   └── agents/             # процесс: трекер, triage, домен
├── .github/workflows/
│   ├── ci.yml              # pnpm check + build и отдельный job e2e
│   ├── release-please.yml  # release PR, теги и GitHub Releases
│   └── hexlet-check.yml    # проверки Хекслета (не редактировать)
├── release-please-config.json      # настройки release-please
├── .release-please-manifest.json   # текущая версия для release-please
├── Dockerfile                      # multi-stage сборка одного образа с API и SPA
├── .dockerignore                   # что не попадает в контекст сборки
├── opencode.json                   # Render MCP без секретов (ключ из окружения)
├── .env.example                    # шаблон RENDER_API_KEY
├── eslint.config.js                # общий flat-конфиг для обоих пакетов
├── mise.toml                       # версия Node и задачи
└── pnpm-workspace.yaml
```

## Переменные окружения

| Переменная       | По умолчанию                  | Назначение                                          |
| ---------------- | ----------------------------- | --------------------------------------------------- |
| `PORT`           | `3000`                        | порт Fastify                                        |
| `HOST`           | `127.0.0.1`                   | адрес, который слушает Fastify                      |
| `NODE_ENV`       | не задан                      | `production` включает JSON-логи                     |
| `DATABASE_PATH`  | `backend/data/booking.sqlite` | файл SQLite; каталог создаётся сам                  |
| `RENDER_API_KEY` | не задан                      | ключ Render для MCP; только локально, не коммитится |

Vite в dev-режиме читает две переменные с текущими значениями по умолчанию:

| Переменная              | По умолчанию            | Назначение                      |
| ----------------------- | ----------------------- | ------------------------------- |
| `VITE_DEV_PORT`         | `5173`                  | порт dev-сервера Vite           |
| `VITE_API_PROXY_TARGET` | `http://127.0.0.1:3000` | цель прокси `/api` в dev-режиме |

`.env` пока не загружается: переменные передаются в окружении процесса. Например, для временной
базы:

```bash
DATABASE_PATH=/tmp/booking-smoke.sqlite pnpm dev:api
```

Шаблон ключа Render — `.env.example`. Если держишь ключ в локальном `.env`, экспортируй его перед
запуском OpenCode:

```bash
set -a; source .env; set +a
```

Файлы `.env`, `backend/data/` и `*.sqlite*` не коммитятся.

## Дальше

- [x] раздача собранного фронтенда из Fastify (`@fastify/static` + SPA-fallback)
- [x] деплой в Docker-образе на Render

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` —
не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой,
поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из
таких проектов.

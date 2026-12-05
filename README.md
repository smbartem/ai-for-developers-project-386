# Календарь звонков

[![hexlet-check](https://github.com/smbartem/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/smbartem/ai-for-developers-project-386/actions)
[![CI](https://github.com/smbartem/ai-for-developers-project-386/actions/workflows/ci.yml/badge.svg)](https://github.com/smbartem/ai-for-developers-project-386/actions)

Сервис записи на звонки: гость выбирает свободный Слот, владелец видит список предстоящих Записей.

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers
Как это должно работать: https://files.hexlet.app/a/2ipc5m

Работает весь сценарий записи: календарь на ближайшие две недели по 18 Слотов в день, выбор
свободного Слота, подтверждение с именем и email, страница успеха и раздел «Предстоящие записи».
Данные хранятся в SQLite через встроенный `node:sqlite`, а API описан TypeSpec-контрактом.

## Стек

| Слой              | Технологии                                       |
| ----------------- | ------------------------------------------------ |
| Фронтенд          | React 19, TypeScript, Vite 7, react-router 8     |
| Бэкенд            | Node.js 26, Fastify 5, TypeScript, `node:sqlite` |
| Контракт          | TypeSpec → OpenAPI и `types/api.d.ts`            |
| Тесты             | Vitest, Testing Library, jsdom                   |
| Качество кода     | ESLint 10, Prettier, husky + lint-staged         |
| Пакетный менеджер | pnpm 10 (workspaces)                             |

Оба приложения лежат в одном репозитории и связаны через pnpm workspaces. В разработке Vite
проксирует `/api` на Fastify, поэтому CORS не нужен.

## Требования

- Node.js `26.13.1` (версия зафиксирована в `.nvmrc` и `mise.toml`)
- pnpm `10.34.9` (версия зафиксирована в `packageManager`)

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

| Команда                             | Что делает                                              |
| ----------------------------------- | ------------------------------------------------------- |
| `pnpm dev`                          | запускает API и фронтенд                                |
| `pnpm dev:api`                      | только Fastify (`tsx watch`)                            |
| `pnpm dev:web`                      | только Vite                                             |
| `pnpm build`                        | собирает фронтенд (`vite build`) и бэкенд (`tsc`)       |
| `pnpm start`                        | запускает собранный бэкенд                              |
| `pnpm lint` / `pnpm lint:fix`       | ESLint по всему репозиторию                             |
| `pnpm format` / `pnpm format:check` | Prettier                                                |
| `pnpm typecheck`                    | `tsc --noEmit` в обоих пакетах и контракте              |
| `pnpm test`                         | Vitest: тесты API и фронтенда                           |
| `pnpm contract:build`               | собирает OpenAPI и `types/api.d.ts` из TypeSpec         |
| `pnpm contract:check`               | проверяет, что артефакты контракта не разошлись         |
| `pnpm check`                        | contract:check → lint → format:check → typecheck → test |

`pnpm check` — единая точка входа для проверок. Она же запускается в CI на каждый push и pull
request. Перед коммитом husky прогоняет ESLint и Prettier по изменённым файлам через lint-staged.

## Контракт API

Источник истины — `typespec/`. После правки контракта выполните:

```bash
pnpm contract:build
```

Команда компилирует TypeSpec в `openapi/booking.openapi.json`, нормализует его и генерирует
`types/api.d.ts`. Сгенерированные файлы коммитятся вместе с изменением TypeSpec; вручную их не
правят. `pnpm contract:check` пересобирает артефакты и падает, если `git status` показывает
расхождения, поэтому дрейф контракта ловится первым шагом `pnpm check`.

## Структура

```text
.
├── backend/                # Fastify API
│   └── src/
│       ├── app.ts          # сборка инстанса без listen; принимает now и dbPath
│       ├── config.ts       # PORT, HOST, NODE_ENV, DATABASE_PATH
│       ├── server.ts       # listen + graceful shutdown
│       ├── domain/         # окно записи, сетка Слотов, время, валидация
│       ├── db/             # SQLite-соединение, миграции, запросы Записей
│       └── routes/         # /health, /slots, /bookings
├── frontend/               # React + Vite
│   ├── index.html          # HTML-оболочка Vite
│   └── src/
│       ├── main.tsx        # точка входа: монтирует App в #root
│       ├── App.tsx         # оборачивает маршруты в BrowserRouter
│       ├── AppRoutes.tsx   # дерево маршрутов
│       ├── routes.ts       # адреса разделов
│       ├── api/            # тонкий клиент /api и тексты ошибок
│       ├── components/     # шапка, layout, календарь, панель Слотов, карточки
│       ├── lib/            # календарь, даты, черновик и валидация формы
│       ├── pages/          # главная, запись, подтверждение, успех, админка, 404
│       └── test/           # renderWithRouter и тестовые пробы
├── typespec/               # источник истины контракта API
├── openapi/                # сгенерированный OpenAPI (коммитится)
├── types/api.d.ts          # сгенерированные типы API (коммитится)
├── scripts/                # нормализация OpenAPI и contract:check
├── AGENTS.md               # правила для агентов
├── GLOSSARY.md             # словарь домена
├── docs/
│   ├── adr/                # принятые решения
│   └── agents/             # процесс: трекер, triage, домен
├── .github/workflows/
│   ├── ci.yml              # pnpm check + build
│   └── hexlet-check.yml    # проверки Хекслета (не редактировать)
├── eslint.config.js        # общий flat-конфиг для обоих пакетов
├── mise.toml               # версия Node и задачи
└── pnpm-workspace.yaml
```

## Переменные окружения

| Переменная      | По умолчанию                  | Назначение                         |
| --------------- | ----------------------------- | ---------------------------------- |
| `PORT`          | `3000`                        | порт Fastify                       |
| `HOST`          | `127.0.0.1`                   | адрес, который слушает Fastify     |
| `NODE_ENV`      | не задан                      | `production` включает JSON-логи    |
| `DATABASE_PATH` | `backend/data/booking.sqlite` | файл SQLite; каталог создаётся сам |

`.env` пока не загружается: переменные передаются в окружении процесса. Например, для временной
базы:

```bash
DATABASE_PATH=/tmp/booking-smoke.sqlite pnpm dev:api
```

Файлы `backend/data/` и `*.sqlite*` не коммитятся.

## Дальше

- [ ] раздача собранного фронтенда из Fastify (`@fastify/static` + SPA-fallback) — без неё прямые
      ссылки на `/booking` в продакшене не работают
- [ ] деплой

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

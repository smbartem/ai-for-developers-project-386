# Календарь звонков

[![hexlet-check](https://github.com/smbartem/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/smbartem/ai-for-developers-project-386/actions)
[![CI](https://github.com/smbartem/ai-for-developers-project-386/actions/workflows/ci.yml/badge.svg)](https://github.com/smbartem/ai-for-developers-project-386/actions)

Сервис записи на встречи: гость выбирает свободный слот, владелец видит список звонков.

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers
Как это должно работать: https://files.hexlet.app/a/2ipc5m

Сейчас в репозитории есть главная страница с переходом на запись, заглушки записи и админки, а
также API с проверкой здоровья. Домена записи и базы данных пока нет — они следующие шаги.

## Стек

| Слой              | Технологии                                   |
| ----------------- | -------------------------------------------- |
| Фронтенд          | React 19, TypeScript, Vite 7, react-router 8 |
| Бэкенд            | Node.js 26, Fastify 5, TypeScript            |
| Тесты             | Vitest, Testing Library, jsdom               |
| Качество кода     | ESLint 10, Prettier, husky + lint-staged     |
| Пакетный менеджер | pnpm 10 (workspaces)                         |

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

| Адрес      | Что показывает                                  |
| ---------- | ----------------------------------------------- |
| `/`        | главная: описание сервиса и кнопка «Записаться» |
| `/booking` | заглушка страницы записи                        |
| `/admin`   | заглушка админки                                |
| остальные  | страница «Страница не найдена»                  |

Главная статическая и в API не ходит — это зафиксировано в `docs/adr/0002-landing-is-static.md`.

## Сценарий: от типа встречи до записи

Короткий путь, который проходит сервис:

1. Владелец создаёт тип встречи: название, описание и длительность. Длительность определяет
   размер слота.
2. Тип появляется в публичном списке. Гость выбирает его и открывает календарь на ближайшие
   14 дней.
3. В календаре видны рабочие часы владельца и свободные старты с фиксированным шагом. Занятые
   интервалы скрыты.
4. Гость выбирает свободный слот, оставляет имя и контакт и подтверждает запись.
5. Сервер атомарно проверяет пересечения с существующими встречами, в том числе других типов,
   и сохраняет запись. Если слот уже занят, возвращается ошибка.
6. Новая запись появляется в списке предстоящих встреч владельца, а выбранный слот исчезает из
   календаря гостя. Следующая встреча может начинаться ровно в момент окончания предыдущей.

## Команды

| Команда                             | Что делает                                        |
| ----------------------------------- | ------------------------------------------------- |
| `pnpm dev`                          | запускает API и фронтенд                          |
| `pnpm dev:api`                      | только Fastify (`tsx watch`)                      |
| `pnpm dev:web`                      | только Vite                                       |
| `pnpm build`                        | собирает фронтенд (`vite build`) и бэкенд (`tsc`) |
| `pnpm start`                        | запускает собранный бэкенд                        |
| `pnpm lint` / `pnpm lint:fix`       | ESLint по всему репозиторию                       |
| `pnpm format` / `pnpm format:check` | Prettier                                          |
| `pnpm typecheck`                    | `tsc --noEmit` в обоих пакетах                    |
| `pnpm test`                         | Vitest: тесты API и фронтенда                     |
| `pnpm check`                        | всё сразу: lint → format → types → tests          |

`pnpm check` — единая точка входа для проверок. Она же запускается в CI на каждый push и pull
request. Перед коммитом husky прогоняет ESLint и Prettier по изменённым файлам через lint-staged.

## Структура

```text
.
├── backend/               # Fastify API
│   └── src/
│       ├── app.ts         # сборка инстанса (без listen)
│       ├── app.test.ts    # дымовой тест через app.inject()
│       ├── config.ts      # PORT, HOST, NODE_ENV
│       ├── server.ts      # listen + graceful shutdown
│       └── routes/
│           └── health.ts  # GET /api/health
├── frontend/              # React + Vite
│   ├── index.html         # HTML-оболочка Vite
│   └── src/
│       ├── main.tsx       # точка входа: монтирует App в #root
│       ├── App.tsx        # оборачивает маршруты в BrowserRouter
│       ├── App.test.tsx   # дымовой тест приложения
│       ├── AppRoutes.tsx  # дерево маршрутов
│       ├── routes.ts      # адреса разделов
│       ├── setupTests.ts  # настройка Testing Library
│       ├── index.css      # глобальные стили
│       ├── vite-env.d.ts  # типы Vite
│       ├── components/    # шапка (с тестом), иконка, layout, заглушка раздела
│       ├── pages/         # главная (с тестом), запись, админка, 404
│       └── test/
│           └── renderWithRouter.tsx # рендер страницы с роутером
├── AGENTS.md              # правила для агентов
├── GLOSSARY.md            # словарь домена
├── docs/
│   ├── adr/               # принятые решения
│   └── agents/            # процесс: трекер, triage, домен
├── .github/workflows/
│   ├── ci.yml             # pnpm check + build
│   └── hexlet-check.yml   # проверки Хекслета (не редактировать)
├── eslint.config.js       # общий flat-конфиг для обоих пакетов
├── mise.toml              # версия Node и задачи
└── pnpm-workspace.yaml
```

## Переменные окружения

Пока их нет: `PORT` (3000) и `HOST` (127.0.0.1) имеют значения по умолчанию в
`backend/src/config.ts`. Когда появятся секреты, добавим `.env.example` и загрузку через
`node --env-file`.

## Дальше

- [ ] домен записи: типы встреч, рабочие часы, слоты
- [ ] база данных (SQLite + Prisma) и миграции
- [ ] админка со списком звонков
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

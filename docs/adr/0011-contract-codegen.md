# Contract-first кодогенерация: сервер на glue, клиент на `openapi-fetch`

TypeSpec остаётся единственным источником правды. Из него генерируются и коммитятся
`openapi/booking.openapi.json` и `types/api.d.ts`, а `pnpm contract:check` в `pnpm check` падает при
любом расхождении. OpenAPI стал ещё и runtime-описанием сервера: `fastify-openapi-glue` регистрирует
все четыре операции без `prefix` (пути уже начинаются с `/api`), валидирует запросы и сериализует
ответы. Хендлеры собраны в типизированную карту `RouteHandlers` над `operations` из `types/api.d.ts`.
Фронтенд ходит в API через `openapi-fetch` по тем же типам; поверх остаётся тонкая ручная обёртка с
`ApiError`, `NetworkError`, `fetchImpl` и `basePath`. Тесты страниц используют `msw` и
`openapi-msw` вместо ручных подмен `fetch`.

Причина: раньше TypeSpec управлял только OpenAPI и общими типами, а серверные схемы, регистрация
маршрутов и клиент дублировали контракт руками. Забытое место не всегда валило `pnpm check`, а
ADR 0007 ошибочно утверждал, что генератора для Fastify 5 нет. Теперь `contract:check` покрывает
`openapi/booking.openapi.json` и `types/api.d.ts`, а серверные хендлеры, клиент и MSW-тесты выведены
из этих типов и проверяются `typecheck` и тестами. Публичный HTTP-контракт, домен и UX не меняются.

Отклонение от спеки: `RouteHandlers` — mapped-адаптер над сгенерированными `operations`, отдельного
генератора серверного кода нет. Шагов `contract:server`, `contract:client` и `contract:mocks` тоже
нет: hey-api/Orval признаны no-go, а MSW-хендлеры пишутся прямо в тестах через `openapi-msw` поверх
`types/api.d.ts`.

Фактический стек:

- сервер — `fastify-openapi-glue@4.13.0`: маршруты без `prefix`, `operationResolver` и
  `attachValidation: true` для `POST /api/bookings`; per-`httpPart` Ajv через
  `@fastify/ajv-compiler@4.0.8` (строгое тело и заголовки, coercion и defaults для query/params);
  response-схемы из OpenAPI работают как сериализаторы; `RouteHandlers` — mapped-адаптер над
  `operations`;
- клиент — `openapi-fetch@0.17.0` поверх `types/api.d.ts`; обёртка вручную сохраняет публичные
  функции, `ApiError`, `NetworkError`, `fetchImpl` и `basePath`;
- тесты страниц — `msw@3.0.9` и `openapi-msw@2.1.1` в jsdom без service worker и реальной сети.

**Considered options**: `@hey-api/openapi-ts` с плагином `fastify` — генерирует `RouteHandlers`, но
его `Reply` описан как карта «статус → тело», поэтому типы несовместимы с Fastify 5 и требуют
кастов; Orval — вызывает глобальный `fetch` без per-request инъекции, генерирует второй набор типов
вместо канонического `types/api.d.ts`, а mock умеет только успешные ответы без `201` и ошибок;
zod-first — вне рамок учебного проекта и меняет источник правды; ручные схемы, маршруты и клиент —
именно тот дрейф, который решено убрать.

**Consequences**: правка API начинается в TypeSpec, после неё нужен `pnpm contract:build`, а
забытая регенерация валит `pnpm check`. Сгенерированные `openapi/` и `types/api.d.ts` коммитятся,
исключены из ESLint и Prettier и вручную не правятся. `pnpm build` генераторы не запускает и
работает на закоммиченных артефактах, поэтому при деплое только `backend/dist` файл
`openapi/booking.openapi.json` нужно положить рядом с `dist`: сервер читает его в рантайме. Обновление
инструментов на мажорную версию требует перепроверки генерации, маршрутов, клиента и MSW. Русские
`details` и `parseCreateBooking` остаются ручными, а response-схемы дают сериализацию, но не полную
рантайм-валидацию ответов.

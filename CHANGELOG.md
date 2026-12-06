# Changelog

## [0.2.0](https://github.com/smbartem/ai-for-developers-project-386/compare/v0.1.0...v0.2.0) (2026-12-06)


### Новое

* **backend:** вынести профиль Владельца в конфигурацию ([209edb1](https://github.com/smbartem/ai-for-developers-project-386/commit/209edb17f8aca8b5601c48810e8101fa3695e795))
* **backend:** добавить доменное окно записи ([75e0a86](https://github.com/smbartem/ai-for-developers-project-386/commit/75e0a865a31a00f7aa15eac71e7365c393f7b6ba))
* **backend:** добавить доменную сетку Слотов ([6349fcf](https://github.com/smbartem/ai-for-developers-project-386/commit/6349fcf2de87f37ca7c07facc8a7daf516daac91))
* **backend:** добавить доменные правила записи ([7c2093b](https://github.com/smbartem/ai-for-developers-project-386/commit/7c2093b7757455fe88abd13c4e7f2da5bc86d89e))
* **backend:** добавить конверт ошибок API ([08b08a4](https://github.com/smbartem/ai-for-developers-project-386/commit/08b08a4be319714495564b85bd5895c59b7b27b4))
* **backend:** добавить создание записи на слот ([f194178](https://github.com/smbartem/ai-for-developers-project-386/commit/f194178b6c1b85787990e7d22c403e97a81a55a1))
* **backend:** добавить список предстоящих записей ([5c84ec5](https://github.com/smbartem/ai-for-developers-project-386/commit/5c84ec5f9e57a81c7c9f2004c0c48b0ed5179ee6))
* **backend:** добавить эндпоинт GET /api/slots ([e3798df](https://github.com/smbartem/ai-for-developers-project-386/commit/e3798dfa83ff6c96dd09ebc7b10a4cc50999d803))
* **backend:** обернуть создание записи в транзакцию ([9cda31e](https://github.com/smbartem/ai-for-developers-project-386/commit/9cda31ea40652863c9ed7345e2ebec08a9fdf1e4))
* **backend:** обрабатывать конфликт и повтор при создании записи ([9d2d551](https://github.com/smbartem/ai-for-developers-project-386/commit/9d2d5516c9aed32d39a36a6a9ff6109053ac11e3))
* **backend:** перевести API на fastify-openapi-glue ([1ecad11](https://github.com/smbartem/ai-for-developers-project-386/commit/1ecad119b37490e5b6924eec5ec452161a152605))
* **backend:** подключить JSON-схемы и разбор тела запроса ([7f30ce0](https://github.com/smbartem/ai-for-developers-project-386/commit/7f30ce063f71815ce38314dc98f1ebf030d85cdb))
* **backend:** подключить SQLite с миграциями и часами ([4b9d59c](https://github.com/smbartem/ai-for-developers-project-386/commit/4b9d59cf18bbd4f6335ff15d4778dca67c375437))
* **backend:** раздавать собранный фронтенд с SPA-fallback ([4b0a3fb](https://github.com/smbartem/ai-for-developers-project-386/commit/4b0a3fb50153699b848966904d2fca8f59db7d91))
* **frontend:** добавить главную страницу и маршруты разделов ([6b30715](https://github.com/smbartem/ai-for-developers-project-386/commit/6b3071524aa092a9d59c67cc0e3c07d0b9e53ac3))
* **frontend:** добавить загрузку расписания на /booking ([e10d5b3](https://github.com/smbartem/ai-for-developers-project-386/commit/e10d5b3d72f546f9e177d20300b0b7cf32263c95))
* **frontend:** добавить календарь месяца на /booking ([d5e2d22](https://github.com/smbartem/ai-for-developers-project-386/commit/d5e2d220d22195419277c31b59b9dae436fa8032))
* **frontend:** добавить пагинацию и обновление записей ([614c797](https://github.com/smbartem/ai-for-developers-project-386/commit/614c7978634e27a8b001a0bfab4c091b91a65d7e))
* **frontend:** добавить подтверждение и успех записи ([64656c6](https://github.com/smbartem/ai-for-developers-project-386/commit/64656c6b988a8b68e3095c031da18287cb005e3a))
* **frontend:** добавить слоты дня и выбор на /booking ([6d64f28](https://github.com/smbartem/ai-for-developers-project-386/commit/6d64f2892dd42c039e76bcd1ce7188e8dabe8d5a))
* **frontend:** добавить тонкий клиент API ([a03ead5](https://github.com/smbartem/ai-for-developers-project-386/commit/a03ead5ac1fe2c60a5f2e063c82240700567db47))
* **frontend:** обработать конфликты и ошибки отправки записи ([91fcc1f](https://github.com/smbartem/ai-for-developers-project-386/commit/91fcc1ffe98c86e12f617036764e199aad476778))
* **frontend:** описать на лендинге один 30-минутный звонок ([706db6e](https://github.com/smbartem/ai-for-developers-project-386/commit/706db6e91840b2a36c1cf6d7c67fac148964ea61))
* **frontend:** перевести клиент API на openapi-fetch ([ff5dfbc](https://github.com/smbartem/ai-for-developers-project-386/commit/ff5dfbcfb3930741d96b416f37f1be8f99b448d3))
* **frontend:** показать окно записи в календаре целиком ([eab14a8](https://github.com/smbartem/ai-for-developers-project-386/commit/eab14a87baf1fe13fd7d0991a23b678f65fccb3d))
* **frontend:** показать предстоящие записи на /admin ([40a21ef](https://github.com/smbartem/ai-for-developers-project-386/commit/40a21ef1a05edb91163906ab22f42f0a78998750))
* **frontend:** убрал скиллы ([e678592](https://github.com/smbartem/ai-for-developers-project-386/commit/e6785927417b0695de2495fe960e798455065f8c))
* выпустить «Календарь звонков» из dev в main ([796d8f6](https://github.com/smbartem/ai-for-developers-project-386/commit/796d8f64f8e7c3598ee0f72e0fee70b8db279756))
* добавить каркас приложения «Календарь звонков» ([cd18d80](https://github.com/smbartem/ai-for-developers-project-386/commit/cd18d80f0a65285537d16ebef85245da3bc59160))
* добавить каркас приложения «Календарь звонков» ([4698cb9](https://github.com/smbartem/ai-for-developers-project-386/commit/4698cb9da3581a669c57d7c1f6bac4aafb57ae2d))
* задать явные operationId в TypeSpec ([4c7cec7](https://github.com/smbartem/ai-for-developers-project-386/commit/4c7cec740fe3e65611ea3afdeba2757468ac6721))


### Исправления

* **backend:** проверять занятость по пересечению интервалов ([2e3088c](https://github.com/smbartem/ai-for-developers-project-386/commit/2e3088c06fd9ef3c396440b2577050148f0dc69c))
* **e2e:** устранить замечания код-ревью ([6fd4262](https://github.com/smbartem/ai-for-developers-project-386/commit/6fd4262e8f56188cdc2d6bf0c440698d904bf492))
* **frontend:** довести тач-цели шапки и календаря до 44 px ([d9b8c1a](https://github.com/smbartem/ai-for-developers-project-386/commit/d9b8c1ad6f10a333a46075b9828de03c5d98ff7d))
* **frontend:** не терять загрузку подтверждения в StrictMode ([fa18c3e](https://github.com/smbartem/ai-for-developers-project-386/commit/fa18c3ef87ac5dc78d4f927f10d3413666959f18))
* **frontend:** обработать все 400 details и короткий email ([94433d5](https://github.com/smbartem/ai-for-developers-project-386/commit/94433d5ef5892edb17a9cc17897f0897ce183ce9))
* убрать поле summary из OpenAPI 3.0 ([722c1fa](https://github.com/smbartem/ai-for-developers-project-386/commit/722c1fa68360e72b23eb1ec2cbb20eb443c2a082))

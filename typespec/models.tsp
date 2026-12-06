using Http;
using OpenAPI;

namespace Booking;

/**
 * Таймзона отображения расписания. В MVP всегда `Europe/Moscow`.
 */
scalar TimezoneName extends string;

/**
 * Статус слота.
 */
union SlotStatus {
  /** Слот свободен и его можно занять. */
  available: "available",
  /** Слот уже занят записью. */
  taken: "taken",
}

/**
 * Машиночитаемый код ошибки API.
 *
 * Карта кодов и русских текстов:
 * - `VALIDATION_FAILED` — «Проверьте поля формы.»
 * - `NOT_FOUND` — «Запрос не найден.»
 * - `SLOT_TAKEN` — «Это время уже занято. Выберите другой слот.»
 * - `SLOT_UNAVAILABLE` — «Это время недоступно для записи. Выберите другое.»
 * - `INTERNAL_ERROR` — «Не удалось выполнить запрос. Попробуйте ещё раз.»
 * - `SERVICE_UNAVAILABLE` — «Сервис временно недоступен, попробуйте ещё раз.»
 */
union ErrorCode {
  /** Ошибка валидации тела или query-параметров. */
  validationFailed: "VALIDATION_FAILED",
  /** Неизвестный маршрут или метод. */
  notFound: "NOT_FOUND",
  /** Слот уже занят другой записью. */
  slotTaken: "SLOT_TAKEN",
  /** Слот недоступен: прошёл, вне окна, не на сетке или вне рабочих часов. */
  slotUnavailable: "SLOT_UNAVAILABLE",
  /** Внутренняя ошибка сервера. */
  internalError: "INTERNAL_ERROR",
  /** Сервис временно недоступен. */
  serviceUnavailable: "SERVICE_UNAVAILABLE",
}

/**
 * Тело ошибки API.
 *
 * `details` присутствует только у `VALIDATION_FAILED` и содержит карту
 * «поле → русский текст ошибки».
 */
model ErrorBody {
  /** Машиночитаемый код ошибки. */
  code: ErrorCode;
  /** Русский текст ошибки для пользователя. */
  message: string;
  /** Невалидные поля формы; только для `VALIDATION_FAILED`. */
  details?: Record<string>;
}

/**
 * Общий конверт ошибки API.
 *
 * Используется всеми ошибочными ответами, включая глобальный
 * `404 NOT_FOUND` для неизвестного маршрута или метода.
 */
model ErrorResponse {
  /** Тело ошибки. */
  error: ErrorBody;
}

/**
 * Общий заголовок ответов `/api`: кэширование запрещено.
 */
model NoStoreHeader {
  @header("Cache-Control")
  @doc("Ответы API нельзя кэшировать: расписание и записи меняются.")
  cacheControl: "no-store";
}

/**
 * Один слот записи.
 */
model Slot {
  /** Начало слота в ISO 8601 UTC с `Z`. */
  startsAt: utcDateTime;
  /** Окончание слота: `startsAt + 30 минут`. */
  endsAt: utcDateTime;
  /** Статус слота. */
  status: SlotStatus;
}

/**
 * День окна записи.
 */
model SlotDay {
  /** Дата дня в таймзоне владельца, формат `YYYY-MM-DD`. */
  date: plainDate;
  /** Слоты дня по возрастанию времени. */
  slots: Slot[];
}

/**
 * Ответ со всем окном записи: 14 дней по 18 слотов.
 */
model SlotsResponse {
  /** Таймзона отображения расписания. */
  timezone: TimezoneName;
  /** Дни окна записи по возрастанию даты. */
  days: SlotDay[];
}

/**
 * Запись гостя на слот.
 */
model Booking {
  /** UUIDv4 записи. */
  id: string;
  /** Начало записи в ISO 8601 UTC с `Z`. */
  startsAt: utcDateTime;
  /** Окончание записи: `startsAt + 30 минут`. */
  endsAt: utcDateTime;
  /** Имя гостя после trim, 1–100 символов. */
  guestName: string;
  /** Email гостя после trim и приведения к нижнему регистру, 3–254 символа. */
  guestEmail: string;
  /** Дата создания записи в ISO 8601 UTC с `Z`. */
  createdAt: utcDateTime;
}

/**
 * Тело создания записи.
 */
model CreateBookingRequest {
  /**
   * Начало выбранного слота. Клиент отправляет `startsAt` из ответа слотов
   * без пересчёта.
   */
  startsAt: utcDateTime;
  /** Имя гостя после trim, 1–100 символов. */
  @minLength(1)
  @maxLength(100)
  guestName: string;
  /**
   * Email гостя после trim и приведения к нижнему регистру, 3–254 символа.
   */
  @minLength(3)
  @maxLength(254)
  @pattern("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")
  guestEmail: string;
}

/**
 * Конверт списка предстоящих записей.
 */
model BookingsResponse {
  /** Предстоящие записи по возрастанию времени начала. */
  items: Booking[];
  /** Общее число предстоящих записей. */
  total: int32;
  /** Размер страницы, 1–200. */
  limit: int32;
  /** Смещение страницы, начиная с 0. */
  offset: int32;
  /** Таймзона отображения расписания. */
  timezone: TimezoneName;
}

/**
 * Ответ проверки живости API.
 */
model HealthResponse {
  /** Признак работающего API. */
  status: "ok";
}

/**
 * Успешный ответ `GET /api/health`.
 */
model HealthOk {
  @statusCode statusCode: 200;
  ...NoStoreHeader;
  @body body: HealthResponse;
}

/**
 * Успешный ответ `GET /api/slots`.
 */
model SlotsOk {
  @statusCode statusCode: 200;
  ...NoStoreHeader;
  @body body: SlotsResponse;
}

/**
 * Успешный ответ `GET /api/bookings`.
 */
model BookingsOk {
  @statusCode statusCode: 200;
  ...NoStoreHeader;
  @body body: BookingsResponse;
}

/**
 * Запись создана: `201`.
 */
model BookingCreated {
  @statusCode statusCode: 201;
  ...NoStoreHeader;
  @body body: Booking;
}

/**
 * Повторная идемпотентная запись: `200` с той же записью.
 */
model BookingExisting {
  @statusCode statusCode: 200;
  ...NoStoreHeader;
  @body body: Booking;
}

/**
 * `400 VALIDATION_FAILED` — «Проверьте поля формы.».
 */
model BadRequest {
  @statusCode statusCode: 400;
  ...NoStoreHeader;
  @body body: ErrorResponse;
}

/**
 * `404 NOT_FOUND` — «Запрос не найден.».
 */
model NotFound {
  @statusCode statusCode: 404;
  ...NoStoreHeader;
  @body body: ErrorResponse;
}

/**
 * `409 SLOT_TAKEN` — «Это время уже занято. Выберите другой слот.».
 */
model Conflict {
  @statusCode statusCode: 409;
  ...NoStoreHeader;
  @body body: ErrorResponse;
}

/**
 * `422 SLOT_UNAVAILABLE` — «Это время недоступно для записи. Выберите другое.».
 */
model UnprocessableEntity {
  @statusCode statusCode: 422;
  ...NoStoreHeader;
  @body body: ErrorResponse;
}

/**
 * `500 INTERNAL_ERROR` — «Не удалось выполнить запрос. Попробуйте ещё раз.».
 */
model InternalServerError {
  @statusCode statusCode: 500;
  ...NoStoreHeader;
  @body body: ErrorResponse;
}

/**
 * `503 SERVICE_UNAVAILABLE` — «Сервис временно недоступен, попробуйте ещё раз.».
 */
model ServiceUnavailable {
  @statusCode statusCode: 503;
  ...NoStoreHeader;
  @body body: ErrorResponse;
}

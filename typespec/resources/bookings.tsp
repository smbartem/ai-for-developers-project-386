using Http;
using OpenAPI;

namespace Booking;

/**
 * Создание и список записей.
 */
@route("/api/bookings")
interface Bookings {
  /**
   * Вернуть предстоящие записи по возрастанию времени начала.
   *
   * Начавшиеся записи в список не попадают. Пустой список — `200` с
   * `items: []` и `total: 0`.
   */
  @get
  @operationId("listBookings")
  list(
    /** Размер страницы, от 1 до 200. */
    @query
    @minValue(1)
    @maxValue(200)
    limit?: int32 = 50,
    /** Смещение страницы, начиная с 0. */
    @query
    @minValue(0)
    offset?: int32 = 0,
  ): BookingsOk | BadRequest | InternalServerError | ServiceUnavailable;

  /**
   * Создать запись на свободный слот.
   *
   * Первое создание — `201` с записью. Повтор с тем же `startsAt` и тем же
   * нормализованным email — `200` с той же записью. Совпадение старта с другим
   * email — `409 SLOT_TAKEN`; недоступный слот — `422 SLOT_UNAVAILABLE`.
   */
  @post
  @operationId("createBooking")
  create(@body body: CreateBookingRequest):
    | BookingCreated
    | BookingExisting
    | BadRequest
    | Conflict
    | UnprocessableEntity
    | ServiceUnavailable;
}

using Http;
using OpenAPI;

namespace Booking;

/**
 * Расписание слотов.
 */
@route("/api/slots")
interface Slots {
  /**
   * Вернуть всё окно записи одним ответом: 14 дней по 18 слотов.
   *
   * Запрос не принимает query-параметров: ни даты, ни таймзоны.
   * Занятые слоты остаются в ответе со статусом `taken`.
   */
  @get
  @operationId("listSlots")
  list(): SlotsOk | InternalServerError | ServiceUnavailable;
}

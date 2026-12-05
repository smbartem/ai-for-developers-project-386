using Http;
using OpenAPI;

namespace Booking;

/**
 * Проверка живости API.
 */
@route("/api/health")
interface Health {
  /**
   * Вернуть `{ status: "ok" }` без неконтрактных полей.
   */
  @get
  read(): HealthOk;
}

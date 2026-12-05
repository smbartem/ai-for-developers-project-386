import "@typespec/http";
import "@typespec/openapi";
import "@typespec/openapi3";

import "./models.tsp";
import "./resources/health.tsp";
import "./resources/slots.tsp";
import "./resources/bookings.tsp";

using Http;
using OpenAPI;

/**
 * API «Календарь звонков»: расписание слотов и записи гостей.
 *
 * Все ответы отдаются с заголовком `Cache-Control: no-store`.
 * Неизвестный маршрут или метод возвращает `404 NOT_FOUND` в общем конверте ошибок.
 */
@service(#{ title: "Calendar Booking API" })
@info(#{ version: "1.0.0", summary: "Запись на встречи в «Календаре звонков»" })
namespace Booking;

import {
  buildAvailabilityDays,
  validateAvailabilityRange,
  type BusyInterval,
} from "../_shared/availability.ts";
import { SLOT_DURATION_MINUTES, SLOT_TIMES } from "../_shared/booking.ts";
import { handleCors, getCorsContext, methodNotAllowed } from "../_shared/cors.ts";
import { cancelStalePendingAppointments, getDatabaseBusyIntervals } from "../_shared/db.ts";
import { freeBusy } from "../_shared/google.ts";
import { errorBody, HttpError, jsonResponse, readJsonObject } from "../_shared/http.ts";
import { createAdminClient } from "../_shared/supabase.ts";
import { zonedDateTimeToUtc } from "../_shared/time.ts";

Deno.serve(async (req) => {
  const cors = getCorsContext(req);
  const corsResponse = handleCors(req, cors);
  if (corsResponse) return corsResponse;
  if (req.method !== "POST") return methodNotAllowed(cors);

  try {
    const body = await readJsonObject(req);
    if (typeof body.from !== "string" || typeof body.to !== "string") {
      throw new HttpError(400, "Informe from e to no formato AAAA-MM-DD.", "INVALID_RANGE");
    }

    const from = body.from;
    const to = body.to;
    const rangeError = validateAvailabilityRange(from, to);
    if (rangeError) {
      const message = rangeError === "RANGE_TOO_LARGE"
        ? "O intervalo máximo é de 101 dias."
        : "Informe datas reais e válidas, com from anterior ou igual a to.";
      throw new HttpError(400, message, rangeError);
    }

    const now = new Date();
    const admin = createAdminClient();
    await cancelStalePendingAppointments(admin, now);

    // Avoid upstream calls when every requested date is past, on a weekend,
    // or beyond the booking window.
    const potentialDays = buildAvailabilityDays(from, to, now);
    if (!Object.values(potentialDays).some((slots) => slots.length > 0)) {
      return jsonResponse({ days: potentialDays }, 200, cors.headers);
    }

    const firstSlot = SLOT_TIMES[0];
    const lastSlot = SLOT_TIMES[SLOT_TIMES.length - 1];
    const rangeStart = zonedDateTimeToUtc(from, firstSlot);
    const lastSlotStart = zonedDateTimeToUtc(to, lastSlot);
    const rangeEnd = new Date(lastSlotStart.getTime() + SLOT_DURATION_MINUTES * 60_000);

    const busy: BusyInterval[] = await getDatabaseBusyIntervals(admin, rangeStart, rangeEnd);
    try {
      busy.push(...await freeBusy(rangeStart, rangeEnd));
    } catch {
      return jsonResponse(
        { error: "Não foi possível consultar a agenda agora.", code: "CALENDAR_UNAVAILABLE" },
        502,
        cors.headers,
      );
    }

    return jsonResponse(
      { days: buildAvailabilityDays(from, to, now, busy) },
      200,
      cors.headers,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonResponse(errorBody(error), error.status, cors.headers);
    }
    return jsonResponse(
      { error: "Não foi possível consultar a disponibilidade.", code: "INTERNAL_ERROR" },
      500,
      cors.headers,
    );
  }
});
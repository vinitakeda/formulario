import { isUuid } from "../_shared/booking.ts";
import { getCorsContext, handleCors, methodNotAllowed } from "../_shared/cors.ts";
import { deleteCalendarEvent } from "../_shared/google.ts";
import { errorBody, HttpError, jsonResponse, readJsonObject } from "../_shared/http.ts";
import { createAdminClient, requireUser } from "../_shared/supabase.ts";

function success(id: string, headers: Headers): Response {
  return jsonResponse({ appointment: { id, status: "cancelled" } }, 200, headers);
}

Deno.serve(async (req) => {
  const cors = getCorsContext(req);
  const corsResponse = handleCors(req, cors);
  if (corsResponse) return corsResponse;
  if (req.method !== "POST") return methodNotAllowed(cors);

  try {
    const user = await requireUser(req);
    const body = await readJsonObject(req);
    if (typeof body.appointmentId !== "string" || !isUuid(body.appointmentId)) {
      throw new HttpError(400, "Informe um appointmentId válido.", "INVALID_APPOINTMENT_ID");
    }

    const appointmentId = body.appointmentId.toLowerCase();
    const admin = createAdminClient();
    const { data: appointment, error: readError } = await admin
      .from("appointments")
      .select("id, user_id, starts_at, status, google_event_id")
      .eq("id", appointmentId)
      .maybeSingle();

    if (readError) throw new Error("Could not read appointment");
    if (!appointment || appointment.user_id !== user.id) {
      return jsonResponse(
        { error: "Agendamento não encontrado.", code: "APPOINTMENT_NOT_FOUND" },
        404,
        cors.headers,
      );
    }

    if (appointment.status === "cancelled") {
      return success(appointmentId, cors.headers);
    }

    const startsAt = new Date(appointment.starts_at);
    if (!Number.isFinite(startsAt.getTime())) throw new Error("Invalid appointment timestamp");
    if (startsAt.getTime() <= Date.now()) {
      return jsonResponse(
        { error: "Não é possível cancelar uma reunião que já começou.", code: "APPOINTMENT_IN_PAST" },
        400,
        cors.headers,
      );
    }

    if (appointment.status === "confirmed") {
      const { data: transitioned, error: transitionError } = await admin
        .from("appointments")
        .update({ status: "cancelling" })
        .eq("id", appointmentId)
        .eq("user_id", user.id)
        .eq("status", "confirmed")
        .select("id")
        .maybeSingle();

      if (transitionError) throw new Error("Could not start appointment cancellation");
      if (!transitioned) {
        const { data: current } = await admin
          .from("appointments")
          .select("status")
          .eq("id", appointmentId)
          .maybeSingle();
        if (current?.status === "cancelled") return success(appointmentId, cors.headers);
        return jsonResponse(
          { error: "O agendamento não pôde ser cancelado.", code: "CANCELLATION_CONFLICT" },
          409,
          cors.headers,
        );
      }
    } else if (appointment.status !== "cancelling") {
      return jsonResponse(
        { error: "Somente agendamentos confirmados podem ser cancelados.", code: "APPOINTMENT_NOT_CONFIRMED" },
        409,
        cors.headers,
      );
    }

    if (typeof appointment.google_event_id === "string" && appointment.google_event_id) {
      try {
        await deleteCalendarEvent(appointment.google_event_id);
      } catch {
        await admin
          .from("appointments")
          .update({ status: "confirmed" })
          .eq("id", appointmentId)
          .eq("user_id", user.id)
          .eq("status", "cancelling");
        return jsonResponse(
          {
            error: "Não foi possível remover o evento da agenda. Tente novamente.",
            code: "CALENDAR_UNAVAILABLE",
          },
          502,
          cors.headers,
        );
      }
    }

    const { data: cancelled, error: cancelError } = await admin
      .from("appointments")
      .update({ status: "cancelled" })
      .eq("id", appointmentId)
      .eq("user_id", user.id)
      .eq("status", "cancelling")
      .select("id")
      .maybeSingle();

    if (cancelError || !cancelled) throw new Error("Could not finish appointment cancellation");
    return success(appointmentId, cors.headers);
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonResponse(errorBody(error), error.status, cors.headers);
    }
    return jsonResponse(
      { error: "Não foi possível cancelar o agendamento.", code: "INTERNAL_ERROR" },
      500,
      cors.headers,
    );
  }
});
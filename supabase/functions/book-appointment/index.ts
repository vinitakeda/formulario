import {
  hasBusyConflict,
  maxBookableDateKey,
} from "../_shared/availability.ts";
import {
  googleEventIdForAppointment,
  isAppointmentFormat,
  isServiceId,
  SERVICES,
  SLOT_DURATION_MINUTES,
  SLOT_TIMES,
  type AppointmentFormat,
  type ServiceId,
} from "../_shared/booking.ts";
import { getCorsContext, handleCors, methodNotAllowed } from "../_shared/cors.ts";
import {
  cancelStalePendingAppointments,
  hasDatabaseConflict,
  hasPostgresCode,
  releasePendingAppointment,
} from "../_shared/db.ts";
import { deleteCalendarEvent, freeBusy, insertCalendarEvent } from "../_shared/google.ts";
import { errorBody, HttpError, jsonResponse, readJsonObject } from "../_shared/http.ts";
import { createAdminClient, requireUser } from "../_shared/supabase.ts";
import {
  isValidDateKey,
  isValidTime,
  isWorkingWeekday,
  zonedDateKey,
  zonedDateTimeToUtc,
} from "../_shared/time.ts";

type BookingInput = {
  date: string;
  time: string;
  serviceId: ServiceId;
  serviceTitle: string;
  format: AppointmentFormat;
  name: string;
  phone: string;
  company: string | null;
  message: string | null;
};

function invalid(message: string): never {
  throw new HttpError(400, message, "VALIDATION_ERROR");
}

function requiredString(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  if (typeof value !== "string") invalid(`Informe ${key}.`);
  return value.trim();
}

function optionalString(
  body: Record<string, unknown>,
  key: string,
  maxLength: number,
): string | null {
  const value = body[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") invalid(`Campo ${key} inválido.`);
  const trimmed = value.trim();
  if (trimmed.length > maxLength) invalid(`Campo ${key} excede o tamanho permitido.`);
  return trimmed || null;
}

function validateBody(body: Record<string, unknown>, now: Date): BookingInput {
  const serviceIdValue = requiredString(body, "serviceId");
  if (!isServiceId(serviceIdValue)) invalid("Serviço inválido.");

  const format = requiredString(body, "format");
  if (!isAppointmentFormat(format)) invalid("Formato inválido.");

  const date = requiredString(body, "date");
  const time = requiredString(body, "time");
  if (!isValidDateKey(date) || !isWorkingWeekday(date)) {
    invalid("Escolha uma data válida de segunda a sexta.");
  }
  if (date < zonedDateKey(now) || date > maxBookableDateKey(now)) {
    invalid("A data deve estar entre hoje e os próximos 100 dias.");
  }
  if (!isValidTime(time) || !(SLOT_TIMES as readonly string[]).includes(time)) {
    invalid("Horário inválido.");
  }

  const name = requiredString(body, "name");
  if (name.length < 2 || name.length > 100) {
    invalid("Informe um nome entre 2 e 100 caracteres.");
  }

  const phone = requiredString(body, "phone");
  const phoneDigits = phone.replace(/\D/g, "");
  if (phone.length > 30 || phoneDigits.length < 10 || phoneDigits.length > 15) {
    invalid("Informe um WhatsApp válido com DDD.");
  }

  const company = optionalString(body, "company", 100);
  const message = optionalString(body, "message", 1000);

  let startsAt: Date;
  try {
    startsAt = zonedDateTimeToUtc(date, time);
  } catch {
    invalid("Data ou horário inválido.");
  }
  if (startsAt.getTime() <= now.getTime()) invalid("Escolha um horário futuro.");

  return {
    date,
    time,
    serviceId: serviceIdValue,
    serviceTitle: SERVICES[serviceIdValue].title,
    format,
    name,
    phone,
    company,
    message,
  };
}

function conflictResponse(headers: Headers): Response {
  return jsonResponse(
    { error: "Esse horário acabou de ficar indisponível.", code: "SLOT_UNAVAILABLE" },
    409,
    headers,
  );
}

Deno.serve(async (req) => {
  const cors = getCorsContext(req);
  const corsResponse = handleCors(req, cors);
  if (corsResponse) return corsResponse;
  if (req.method !== "POST") return methodNotAllowed(cors);

  try {
    const user = await requireUser(req);
    const email = user.email?.trim() ?? "";
    if (email.length < 3 || email.length > 120) {
      throw new HttpError(400, "Sua conta precisa ter um e-mail válido.", "EMAIL_REQUIRED");
    }

    const body = await readJsonObject(req);
    const now = new Date();
    const input = validateBody(body, now);
    const startsAt = zonedDateTimeToUtc(input.date, input.time);
    const endsAt = new Date(startsAt.getTime() + SLOT_DURATION_MINUTES * 60_000);

    const admin = createAdminClient();
    await cancelStalePendingAppointments(admin, now);

    if (await hasDatabaseConflict(admin, startsAt, endsAt)) {
      return conflictResponse(cors.headers);
    }

    let calendarBusy;
    try {
      calendarBusy = await freeBusy(startsAt, endsAt);
    } catch {
      return jsonResponse(
        { error: "Não foi possível consultar a agenda agora.", code: "CALENDAR_UNAVAILABLE" },
        502,
        cors.headers,
      );
    }
    if (hasBusyConflict(startsAt, endsAt, calendarBusy)) return conflictResponse(cors.headers);

    const { data: inserted, error: insertError } = await admin
      .from("appointments")
      .insert({
        user_id: user.id,
        service_id: input.serviceId,
        service_title: input.serviceTitle,
        format: input.format,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        customer_name: input.name,
        customer_email: email,
        customer_phone: input.phone,
        company: input.company,
        message: input.message,
        status: "pending",
      })
      .select("id")
      .single();

    if (insertError) {
      // 23P01 is the exclusion_violation raised by appointments_no_overlap.
      if (hasPostgresCode(insertError, "23P01")) return conflictResponse(cors.headers);
      throw new Error("Could not create pending appointment");
    }

    const appointmentId = (inserted as { id?: unknown } | null)?.id;
    if (typeof appointmentId !== "string") throw new Error("Pending appointment id missing");

    const eventId = googleEventIdForAppointment(appointmentId);
    const description = [
      "Agendamento solicitado pelo site.",
      `ID do agendamento: ${appointmentId}`,
      `Nome: ${input.name}`,
      `E-mail: ${email}`,
      `WhatsApp: ${input.phone}`,
      input.company ? `Empresa/Profissão: ${input.company}` : null,
      `Assunto: ${input.serviceTitle}`,
      `Formato: ${input.format}`,
      `Data: ${input.date.split("-").reverse().join("/")} às ${input.time}`,
      input.message ? `Objetivo: ${input.message}` : null,
    ].filter((line): line is string => Boolean(line)).join("\n");

    let googleEventId: string;
    try {
      const event = await insertCalendarEvent({
        id: eventId,
        summary: `${input.serviceTitle} - ${input.name}`,
        description,
        start: startsAt,
        end: endsAt,
        location: input.format,
        appointmentId,
      });
      googleEventId = event.id;
    } catch {
      // Best effort: if the insert reached Google but its response was lost,
      // remove the deterministic event id before freeing the DB slot.
      try {
        await deleteCalendarEvent(eventId);
      } catch {
        // The original failure is the useful one; do not expose upstream details.
      }
      try {
        await releasePendingAppointment(admin, appointmentId);
      } catch {
        // Keep the response generic even if cleanup also fails.
      }
      return jsonResponse(
        {
          error: "Não foi possível registrar o horário na agenda. Tente novamente.",
          code: "CALENDAR_UNAVAILABLE",
        },
        502,
        cors.headers,
      );
    }

    const { data: confirmed, error: confirmError } = await admin
      .from("appointments")
      .update({ status: "confirmed", google_event_id: googleEventId })
      .eq("id", appointmentId)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (confirmError || !confirmed) {
      try {
        await deleteCalendarEvent(googleEventId);
      } catch {
        // Best effort compensation.
      }
      try {
        await releasePendingAppointment(admin, appointmentId);
      } catch {
        // Best effort compensation.
      }
      return jsonResponse(
        { error: "Não foi possível confirmar o agendamento.", code: "INTERNAL_ERROR" },
        500,
        cors.headers,
      );
    }

    return jsonResponse(
      {
        appointment: {
          id: appointmentId,
          date: input.date,
          time: input.time,
          serviceId: input.serviceId,
          serviceTitle: input.serviceTitle,
          format: input.format,
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
          status: "confirmed",
        },
      },
      201,
      cors.headers,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonResponse(errorBody(error), error.status, cors.headers);
    }
    return jsonResponse(
      { error: "Não foi possível concluir o agendamento.", code: "INTERNAL_ERROR" },
      500,
      cors.headers,
    );
  }
});
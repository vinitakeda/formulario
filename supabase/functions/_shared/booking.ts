export const TIME_ZONE = "America/Sao_Paulo";
export const SLOT_TIMES = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"] as const;
export const SLOT_DURATION_MINUTES = 60;
export const MAX_ADVANCE_DAYS = 100;
export const MAX_AVAILABILITY_RANGE_DAYS = 101;
export const STALE_PENDING_MS = 10 * 60 * 1000;

export const ACTIVE_STATUSES = ["pending", "confirmed", "cancelling"] as const;

export const SERVICES = {
  diagnostico: {
    id: "diagnostico",
    title: "Diagnóstico de posicionamento",
  },
  mentoria: {
    id: "mentoria",
    title: "Mentoria de marca pessoal",
  },
} as const;

export const FORMATS = ["Online (videochamada)", "Presencial"] as const;

export type ServiceId = keyof typeof SERVICES;
export type AppointmentFormat = (typeof FORMATS)[number];
export type ActiveStatus = (typeof ACTIVE_STATUSES)[number];

export function isServiceId(value: string): value is ServiceId {
  return value === "diagnostico" || value === "mentoria";
}

export function isAppointmentFormat(value: string): value is AppointmentFormat {
  return value === FORMATS[0] || value === FORMATS[1];
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** Google event ids allow 0-9/a-v; a UUID without dashes is safe and deterministic. */
export function googleEventIdForAppointment(appointmentId: string): string {
  return `vt${appointmentId.replace(/-/g, "").toLowerCase()}`;
}
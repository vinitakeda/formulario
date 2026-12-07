import { ACTIVE_STATUSES, STALE_PENDING_MS } from "./booking.ts";
import type { BusyInterval } from "./availability.ts";
import type { AppSupabaseClient } from "./supabase.ts";

const ACTIVE_STATUS_LIST: string[] = [...ACTIVE_STATUSES];

export function hasPostgresCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === code
  );
}

/** Opportunistic cleanup; no external cron is required. */
export async function cancelStalePendingAppointments(
  admin: AppSupabaseClient,
  now: Date = new Date(),
): Promise<void> {
  const cutoff = new Date(now.getTime() - STALE_PENDING_MS).toISOString();
  const { error } = await admin
    .from("appointments")
    .update({ status: "cancelled" })
    .eq("status", "pending")
    .lt("created_at", cutoff);

  if (error) throw new Error("Could not clean up stale pending appointments");
}

export async function getDatabaseBusyIntervals(
  admin: AppSupabaseClient,
  rangeStart: Date,
  rangeEnd: Date,
): Promise<BusyInterval[]> {
  const { data, error } = await admin
    .from("appointments")
    .select("starts_at, ends_at")
    .in("status", ACTIVE_STATUS_LIST)
    .lt("starts_at", rangeEnd.toISOString())
    .gt("ends_at", rangeStart.toISOString());

  if (error) throw new Error("Could not read appointment availability");

  return (data ?? []).map((row) => {
    const start = new Date(row.starts_at);
    const end = new Date(row.ends_at);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
      throw new Error("Invalid appointment timestamp");
    }
    return { start, end };
  });
}

export async function hasDatabaseConflict(
  admin: AppSupabaseClient,
  start: Date,
  end: Date,
): Promise<boolean> {
  const { data, error } = await admin
    .from("appointments")
    .select("id")
    .in("status", ACTIVE_STATUS_LIST)
    .lt("starts_at", end.toISOString())
    .gt("ends_at", start.toISOString())
    .limit(1);

  if (error) throw new Error("Could not check appointment availability");
  return (data?.length ?? 0) > 0;
}

/** Frees a tentative slot if the calendar write did not complete. */
export async function releasePendingAppointment(
  admin: AppSupabaseClient,
  appointmentId: string,
): Promise<void> {
  const { error } = await admin
    .from("appointments")
    .update({ status: "cancelled" })
    .eq("id", appointmentId)
    .eq("status", "pending");

  if (error) {
    await admin
      .from("appointments")
      .delete()
      .eq("id", appointmentId)
      .eq("status", "pending");
  }
}
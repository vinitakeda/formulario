"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth-provider";
import { EmailLogin } from "@/components/email-login";
import { APPOINTMENTS_CHANGED_EVENT, notifyAppointmentsChanged } from "@/lib/booking-events";
import { localKeyFromIso, readNow, subscribeClock } from "@/lib/clock";
import { readFunctionError } from "@/lib/function-error";
import { supabase } from "@/lib/supabase";

type Appointment = {
  id: string;
  service_title: string;
  format: string;
  starts_at: string;
  ends_at: string;
  status: "pending" | "confirmed" | "cancelling" | "cancelled";
};

type AppointmentsState = {
  userId: string;
  appointments: Appointment[];
  error: string;
};

const statusLabel = {
  pending: "Processando",
  confirmed: "Confirmada",
  cancelling: "Cancelando",
  cancelled: "Cancelada",
} as const;

function formatAppointment(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Data indisponível";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function Account() {
  const { configured, loading: authLoading, user, signOut } = useAuth();
  const now = useSyncExternalStore(subscribeClock, readNow, () => null);
  const [state, setState] = useState<AppointmentsState | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [notice, setNotice] = useState("");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const reload = useCallback(() => setReloadVersion((version) => version + 1), []);

  useEffect(() => {
    if (!supabase || !user) return;
    let active = true;

    supabase
      .from("appointments")
      .select("id, service_title, format, starts_at, ends_at, status")
      .eq("user_id", user.id)
      .order("starts_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        setState({
          userId: user.id,
          appointments: error ? [] : ((data ?? []) as Appointment[]),
          error: error ? "Não foi possível carregar suas reuniões." : "",
        });
      });

    return () => {
      active = false;
    };
  }, [user, reloadVersion]);

  useEffect(() => {
    window.addEventListener(APPOINTMENTS_CHANGED_EVENT, reload);
    return () => window.removeEventListener(APPOINTMENTS_CHANGED_EVENT, reload);
  }, [reload]);

  async function cancelAppointment(id: string) {
    if (!supabase || cancellingId) return;
    if (!window.confirm("Deseja cancelar esta reunião? O horário será liberado na agenda.")) return;

    setCancellingId(id);
    setNotice("");
    const { error: functionError } = await supabase.functions.invoke("cancel-appointment", {
      body: { appointmentId: id },
    });
    setCancellingId(null);

    if (functionError) {
      const info = await readFunctionError(functionError, "Não foi possível cancelar a reunião.");
      setState((current) =>
        current ? { ...current, error: info.message } : current,
      );
      return;
    }

    setNotice("Reunião cancelada. O horário foi liberado na agenda.");
    notifyAppointmentsChanged();
  }

  const currentUserState = user && state?.userId === user.id ? state : null;
  const appointments = currentUserState?.appointments ?? [];
  const error = currentUserState?.error ?? "";
  const loading = Boolean(user) && !currentUserState;
  const nowKey = now ?? "";

  const upcoming = appointments
    .filter(
      (appointment) =>
        appointment.status !== "cancelled" && localKeyFromIso(appointment.starts_at) > nowKey,
    )
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const history = appointments.filter((appointment) => !upcoming.includes(appointment)).slice(0, 8);

  return (
    <section id="minhas-reunioes" aria-labelledby="minhas-reunioes-titulo" className="scroll-mt-24 bg-creme text-navy">
      <div className="mx-auto w-full max-w-[1500px] px-6 py-24 sm:px-10 sm:py-32 lg:px-14">
        <p className="flex items-center gap-4 text-[10px] font-semibold tracking-[0.3em] text-teal uppercase">
          <span>06</span>
          <span className="h-px w-12 bg-teal/40" aria-hidden="true" />
          Minha conta
        </p>
        <div className="mt-12 grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <div>
            <h2 id="minhas-reunioes-titulo" className="font-serif text-5xl leading-tight sm:text-6xl">
              Suas reuniões, <em className="text-teal">sob seu controle</em>.
            </h2>
            <p className="mt-6 max-w-md leading-relaxed text-navy/65">
              Entre com o mesmo e-mail usado no agendamento para consultar ou cancelar uma reunião.
            </p>
          </div>

          <div className="border border-navy/15 bg-white/35 p-6 sm:p-9">
            {!configured ? (
              <p className="text-sm leading-relaxed text-navy/65">
                O login e o cancelamento serão ativados quando o Supabase for configurado.
              </p>
            ) : authLoading ? (
              <div className="h-40 animate-pulse bg-navy/5" aria-label="Carregando sua conta" />
            ) : !user ? (
              <div>
                <h3 className="font-serif text-3xl">Entrar ou criar conta</h3>
                <p className="mt-3 mb-6 text-sm leading-relaxed text-navy/60">
                  Não há senha: enviaremos um link seguro para o seu e-mail.
                </p>
                <EmailLogin redirectHash="minhas-reunioes" />
              </div>
            ) : (
              <div>
                <div className="flex flex-col gap-4 border-b border-navy/15 pb-6 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-[10px] tracking-[0.25em] text-navy/45 uppercase">Conectado como</p>
                    <p className="mt-1 truncate text-sm font-medium">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="self-start text-sm text-navy/55 underline underline-offset-4 hover:text-navy"
                  >
                    Sair
                  </button>
                </div>

                {notice && (
                  <p role="status" className="mt-5 border border-teal/30 bg-teal/10 p-4 text-sm">
                    {notice}
                  </p>
                )}
                {error && (
                  <p role="alert" className="mt-5 text-sm text-red-700">
                    {error}
                  </p>
                )}

                <div className="mt-7">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="font-serif text-3xl">Próximas reuniões</h3>
                    <button
                      type="button"
                      onClick={reload}
                      className="text-xs text-navy/50 underline underline-offset-4 hover:text-navy"
                    >
                      Atualizar
                    </button>
                  </div>

                  {loading ? (
                    <div className="mt-5 h-28 animate-pulse bg-navy/5" aria-label="Carregando reuniões" />
                  ) : upcoming.length === 0 ? (
                    <p className="mt-5 border-t border-navy/15 py-6 text-sm leading-relaxed text-navy/55">
                      Nenhuma reunião futura. Escolha um horário na seção de agendamento.
                    </p>
                  ) : (
                    <ul className="mt-5 space-y-4">
                      {upcoming.map((appointment) => (
                        <li key={appointment.id} className="border border-navy/15 p-5">
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                              <p className="font-serif text-2xl">{appointment.service_title}</p>
                              <p className="mt-2 text-sm capitalize leading-relaxed text-navy/65">
                                {formatAppointment(appointment.starts_at)}
                              </p>
                              <p className="mt-1 text-xs text-navy/50">{appointment.format}</p>
                              <p className="mt-3 text-[10px] tracking-[0.2em] text-teal uppercase">
                                {statusLabel[appointment.status]}
                              </p>
                            </div>
                            {(appointment.status === "confirmed" || appointment.status === "cancelling") && (
                              <button
                                type="button"
                                disabled={cancellingId === appointment.id}
                                onClick={() => void cancelAppointment(appointment.id)}
                                className="shrink-0 border border-red-800/30 px-4 py-2.5 text-sm text-red-800 transition hover:bg-red-800 hover:text-white disabled:cursor-wait disabled:opacity-50"
                              >
                                {cancellingId === appointment.id
                                  ? "Cancelando..."
                                  : appointment.status === "cancelling"
                                    ? "Concluir cancelamento"
                                    : "Cancelar reunião"}
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {history.length > 0 && (
                  <details className="mt-8 border-t border-navy/15 pt-6">
                    <summary className="cursor-pointer text-sm text-navy/55">Histórico de reuniões</summary>
                    <ul className="mt-4 space-y-3">
                      {history.map((appointment) => (
                        <li key={appointment.id} className="flex flex-col gap-1 text-sm text-navy/55 sm:flex-row sm:justify-between">
                          <span>{appointment.service_title}</span>
                          <span className="capitalize">
                            {formatAppointment(appointment.starts_at)} · {statusLabel[appointment.status]}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
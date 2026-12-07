"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { EmailLogin } from "@/components/email-login";
import { APPOINTMENTS_CHANGED_EVENT, notifyAppointmentsChanged } from "@/lib/booking-events";
import {
  clearDraft,
  getDraftSnapshot,
  getServerDraftSnapshot,
  subscribeDraft,
  updateDraft,
} from "@/lib/booking-draft";
import { readNow, subscribeClock } from "@/lib/clock";
import { readFunctionError } from "@/lib/function-error";
import { booking, services, site } from "@/lib/site";
import { supabase } from "@/lib/supabase";

type Agendamento = {
  id: string;
  data: string; // AAAA-MM-DD
  horario: string;
  servico: string;
  formato: string;
  nome: string;
  email: string;
  telefone: string;
  empresa: string;
  mensagem: string;
};

type Passo = 1 | 2 | 3;

type BookingResponse = {
  appointment?: {
    id?: string;
    date?: string;
    time?: string;
    serviceTitle?: string;
    format?: string;
  };
};

const AVAILABILITY_DAYS = 100;
const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const PASSOS = [
  { n: 1, titulo: "Assunto", detalhe: "O que você precisa" },
  { n: 2, titulo: "Data e horário", detalhe: "Quando podemos conversar" },
  { n: 3, titulo: "Seus dados", detalhe: "Como falar com você" },
] as const;
const FORMATOS = ["Online (videochamada)", "Presencial"];

const pad = (n: number) => String(n).padStart(2, "0");
const toKey = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const fromKey = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (key: string, days: number) => {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};
const formatLong = (k: string) =>
  fromKey(k).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
const compactLocalDateTime = (date: string, time: string) =>
  `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;

type AvailabilityResult = {
  key: string;
  days: Record<string, string[]>;
  error: string;
};

const EMPTY_DAYS: Record<string, string[]> = {};

function maskPhone(value: string) {
  const v = value.replace(/\D/g, "").slice(0, 11);
  if (v.length > 6) return `(${v.slice(0, 2)}) ${v.slice(2, v.length - 4)}-${v.slice(-4)}`;
  if (v.length > 2) return `(${v.slice(0, 2)}) ${v.slice(2)}`;
  return v.length ? `(${v}` : "";
}

export function Booking() {
  const now = useSyncExternalStore(subscribeClock, readNow, () => null);
  const { configured, loading: authLoading, user } = useAuth();
  const draft = useSyncExternalStore(subscribeDraft, getDraftSnapshot, getServerDraftSnapshot);
  const { servico, formato, data: dia, horario: hora, passo } = draft;

  const [view, setView] = useState<{ y: number; m: number } | null>(null);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [confirmado, setConfirmado] = useState<Agendamento | null>(null);

  const [availabilityResult, setAvailabilityResult] = useState<AvailabilityResult | null>(null);
  const [availabilityVersion, setAvailabilityVersion] = useState(0);

  const hojeKey = now?.slice(0, 10) ?? "";
  const horaAgora = now?.slice(11) ?? "";
  const hoje = hojeKey ? fromKey(hojeKey) : null;
  const availabilityTo = hojeKey ? addDays(hojeKey, AVAILABILITY_DAYS) : "";
  const requestKey = `${hojeKey}|${availabilityTo}|${availabilityVersion}`;
  const currentAvailability = availabilityResult?.key === requestKey ? availabilityResult : null;
  const availability = currentAvailability?.days ?? EMPTY_DAYS;
  const availabilityLoaded = Boolean(currentAvailability && !currentAvailability.error);
  const availabilityLoading = Boolean(supabase && hojeKey && !currentAvailability);
  const availabilityError = !configured
    ? "O agendamento online ainda não está configurado."
    : currentAvailability?.error ?? "";

  const setPasso = (value: Passo) => updateDraft({ passo: value });
  const setServico = (value: string) => updateDraft({ servico: value });
  const setFormato = (value: string) => updateDraft({ formato: value });
  const setDia = (value: string | null) => updateDraft({ data: value });
  const setHora = (value: string | null) => updateDraft({ horario: value });

  useEffect(() => {
    if (!supabase || !hojeKey) return;
    let active = true;

    supabase.functions
      .invoke("availability", {
        body: { from: hojeKey, to: availabilityTo },
      })
      .then(async ({ data, error }) => {
        if (!active) return;
        if (error) {
          const info = await readFunctionError(error, "Não foi possível consultar a agenda.");
          if (active) setAvailabilityResult({ key: requestKey, days: {}, error: info.message });
          return;
        }
        const days = (data as { days?: unknown } | null)?.days;
        if (!days || typeof days !== "object" || Array.isArray(days)) {
          setAvailabilityResult({ key: requestKey, days: {}, error: "Resposta de disponibilidade inválida." });
          return;
        }
        setAvailabilityResult({ key: requestKey, days: days as Record<string, string[]>, error: "" });
      })
      .catch(() => {
        if (active) {
          setAvailabilityResult({ key: requestKey, days: {}, error: "Não foi possível consultar a agenda." });
        }
      });

    return () => {
      active = false;
    };
  }, [hojeKey, availabilityTo, requestKey]);

  const refreshAvailability = useCallback(() => {
    setAvailabilityVersion((version) => version + 1);
  }, []);

  useEffect(() => {
    window.addEventListener(APPOINTMENTS_CHANGED_EVENT, refreshAvailability);
    window.addEventListener("focus", refreshAvailability);
    const id = window.setInterval(refreshAvailability, 60_000);
    return () => {
      window.removeEventListener(APPOINTMENTS_CHANGED_EVENT, refreshAvailability);
      window.removeEventListener("focus", refreshAvailability);
      window.clearInterval(id);
    };
  }, [refreshAvailability]);

  if (!now || !hoje || authLoading) {
    return <div className="h-[680px] animate-pulse bg-white/10" aria-hidden="true" />;
  }

  const mesAtual = view ?? { y: hoje.getFullYear(), m: hoje.getMonth() };
  const livres = (key: string): string[] => {
    if (!availabilityLoaded) return [];
    const slots = Array.isArray(availability[key]) ? availability[key] : [];
    return slots.filter((slot) => key !== hojeKey || slot > horaAgora);
  };

  const primeiroDia = new Date(mesAtual.y, mesAtual.m, 1).getDay();
  const totalDias = new Date(mesAtual.y, mesAtual.m + 1, 0).getDate();
  const ehMesAtual = mesAtual.y === hoje.getFullYear() && mesAtual.m === hoje.getMonth();
  const maxBookableKey = addDays(hojeKey, booking.diasAFrente);
  const limite = fromKey(maxBookableKey);
  const podeAvancar = new Date(mesAtual.y, mesAtual.m + 1, 1) <= limite;
  const tituloMes = new Date(mesAtual.y, mesAtual.m, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  const mudarMes = (delta: number) => {
    const data = new Date(mesAtual.y, mesAtual.m + delta, 1);
    setView({ y: data.getFullYear(), m: data.getMonth() });
  };

  const irPara = (destino: Passo) => {
    if (destino > 1 && (!servico || !formato)) return;
    if (destino > 2 && (!dia || !hora)) return;
    setErro("");
    setPasso(destino);
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro("");
    if (!supabase || !user || !user.email) {
      setErro("Entre com seu e-mail para concluir o agendamento.");
      return;
    }

    const form = e.currentTarget;
    if (!servico || !formato) {
      setPasso(1);
      return;
    }
    if (!dia || !hora) {
      setErro("Escolha um dia e um horário para continuar.");
      setPasso(2);
      return;
    }
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const service = services.find((item) => item.title === servico);
    if (!service) {
      setErro("Escolha um assunto válido.");
      setPasso(1);
      return;
    }

    const data = new FormData(form);
    const get = (key: string) => String(data.get(key) ?? "").trim();
    if (get("telefone").replace(/\D/g, "").length < 10) {
      setErro("Informe um WhatsApp válido com DDD.");
      return;
    }

    setEnviando(true);
    const { data: response, error } = await supabase.functions.invoke("book-appointment", {
      body: {
        date: dia,
        time: hora,
        serviceId: service.id,
        format: formato,
        name: get("nome"),
        phone: get("telefone"),
        company: get("empresa"),
        message: get("mensagem"),
      },
    });
    setEnviando(false);

    if (error) {
      const info = await readFunctionError(error, "Não foi possível concluir o agendamento.");
      setErro(info.message);
      if (info.status === 409) {
        setHora(null);
        setPasso(2);
        refreshAvailability();
      }
      return;
    }

    const appointment = (response as BookingResponse | null)?.appointment;
    if (!appointment?.id) {
      setErro("O servidor não confirmou o agendamento. Tente novamente.");
      refreshAvailability();
      return;
    }

    const novo: Agendamento = {
      id: appointment.id,
      data: dia,
      horario: hora,
      servico,
      formato,
      nome: get("nome"),
      email: user.email,
      telefone: get("telefone"),
      empresa: get("empresa"),
      mensagem: get("mensagem"),
    };

    clearDraft();
    form.reset();
    setConfirmado(novo);
    notifyAppointmentsChanged();
    refreshAvailability();
  }

  return (
    <>
      <div className="grid bg-navy text-creme shadow-2xl shadow-navy/20 lg:grid-cols-[300px_1fr]">
        <aside className="flex flex-col justify-between gap-10 bg-navy-950 p-7 sm:p-9">
          <div>
            <p className="text-[10px] font-medium tracking-[0.3em] text-teal-300 uppercase">Sua reunião</p>
            <ol className="mt-7">
              {PASSOS.map(({ n, titulo, detalhe }) => {
                const atual = passo === n;
                const completo = passo > n;
                return (
                  <li key={n} className="border-t border-white/10 last:border-b">
                    <button
                      type="button"
                      disabled={n > passo}
                      aria-current={atual ? "step" : undefined}
                      onClick={() => irPara(n as Passo)}
                      className={`flex w-full items-start gap-4 py-5 text-left transition ${
                        atual ? "text-creme" : completo ? "text-creme/65 hover:text-creme" : "text-creme/25"
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center border text-[11px] ${
                          atual ? "border-teal-300 bg-teal text-white" : "border-current"
                        }`}
                      >
                        {completo ? "✓" : `0${n}`}
                      </span>
                      <span>
                        <span className="block text-sm font-medium">{titulo}</span>
                        <span className="mt-0.5 block text-xs text-creme/40">{detalhe}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          <dl className="space-y-4 text-sm" aria-live="polite">
            <ResumoItem label="Assunto" value={servico} />
            <ResumoItem label="Formato" value={formato} />
            <ResumoItem label="Data" value={dia ? formatLong(dia) : ""} capitalize />
            <ResumoItem label="Horário" value={hora ? `${hora} · ${booking.duracaoMinutos} min` : ""} />
          </dl>
        </aside>

        <div className="min-w-0 p-6 sm:p-10 lg:p-12">
          {passo === 1 && (
            <section aria-labelledby="passo-1-titulo">
              <StepHeading number="01" title="Como podemos ajudar?" id="passo-1-titulo" />
              <fieldset className="mt-8">
                <legend className="text-sm text-creme/55">Escolha o assunto principal da reunião</legend>
                <div className="mt-5 space-y-3">
                  {services.map((item) => (
                    <label
                      key={item.id}
                      className={`flex cursor-pointer items-start gap-5 border p-5 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-teal-300 ${
                        servico === item.title
                          ? "border-teal-300 bg-teal/20"
                          : "border-white/15 hover:border-white/40 hover:bg-white/5"
                      }`}
                    >
                      <input
                        type="radio"
                        name="servico"
                        value={item.title}
                        checked={servico === item.title}
                        onChange={(e) => setServico(e.target.value)}
                        className="sr-only"
                      />
                      <span
                        className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          servico === item.title ? "border-teal-300" : "border-white/30"
                        }`}
                        aria-hidden="true"
                      >
                        {servico === item.title && <span className="h-2.5 w-2.5 rounded-full bg-teal-300" />}
                      </span>
                      <span>
                        <span className="block font-serif text-2xl">{item.title}</span>
                        <span className="mt-1 block text-sm leading-relaxed text-creme/55">{item.description}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="mt-8">
                <legend className="text-sm text-creme/55">Formato preferido</legend>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {FORMATOS.map((item) => (
                    <label
                      key={item}
                      className={`flex cursor-pointer items-center gap-3 border px-5 py-4 text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-teal-300 ${
                        formato === item ? "border-teal-300 bg-teal/20" : "border-white/15 hover:bg-white/5"
                      }`}
                    >
                      <input
                        type="radio"
                        name="formato"
                        value={item}
                        checked={formato === item}
                        onChange={(e) => setFormato(e.target.value)}
                        className="h-4 w-4 accent-[#2c7a7b]"
                      />
                      {item}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="mt-10 flex justify-end">
                <ActionButton onClick={() => irPara(2)} disabled={!servico || !formato}>
                  Escolher data e horário
                </ActionButton>
              </div>
            </section>
          )}

          {passo === 2 && (
            <section aria-labelledby="passo-2-titulo">
              <StepHeading number="02" title="Quando fica bom para você?" id="passo-2-titulo" />

              <div className="mt-8 grid gap-10 xl:grid-cols-[1fr_230px]">
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <h4 className="font-serif text-3xl capitalize">{tituloMes}</h4>
                    <div className="flex gap-2">
                      <NavButton label="Mês anterior" disabled={ehMesAtual} onClick={() => mudarMes(-1)}>
                        ←
                      </NavButton>
                      <NavButton label="Próximo mês" disabled={!podeAvancar} onClick={() => mudarMes(1)}>
                        →
                      </NavButton>
                    </div>
                  </div>

                  <div
                    className="mt-6 grid grid-cols-7 gap-1 text-center"
                    role="grid"
                    aria-label={`Calendário de ${tituloMes}`}
                  >
                    {SEMANA.map((item) => (
                      <span key={item} className="pb-3 text-[10px] tracking-widest text-creme/35 uppercase">
                        {item}
                      </span>
                    ))}
                    {Array.from({ length: primeiroDia }, (_, i) => (
                      <span key={`vazio-${i}`} />
                    ))}
                    {Array.from({ length: totalDias }, (_, i) => {
                      const numero = i + 1;
                      const key = toKey(mesAtual.y, mesAtual.m, numero);
                      const data = new Date(mesAtual.y, mesAtual.m, numero);
                      const indisponivel =
                        key < hojeKey ||
                        key > maxBookableKey ||
                        !(booking.diasAtendimento as readonly number[]).includes(data.getDay()) ||
                        livres(key).length === 0;
                      const selecionado = key === dia;
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={indisponivel || availabilityLoading}
                          aria-pressed={selecionado}
                          aria-label={formatLong(key)}
                          onClick={() => {
                            setDia(key);
                            setHora(null);
                            setErro("");
                          }}
                          className={`relative aspect-square text-sm transition ${
                            selecionado
                              ? "bg-teal-300 font-semibold text-navy"
                              : indisponivel
                                ? "cursor-not-allowed text-creme/20"
                                : "border border-white/10 hover:border-teal-300 hover:text-teal-300"
                          }`}
                        >
                          {numero}
                          {key === hojeKey && (
                            <span className="absolute bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-teal-300" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-4 text-xs text-creme/40">
                    Atendimento de segunda a sexta, com horários de Brasília. A agenda é atualizada automaticamente.
                  </p>
                  {availabilityLoading && <p className="mt-3 text-xs text-creme/50">Consultando horários...</p>}
                  {availabilityError && (
                    <div className="mt-4 border border-red-300/30 p-4 text-sm text-red-200">
                      <p>{availabilityError}</p>
                      <button
                        type="button"
                        onClick={refreshAvailability}
                        className="mt-2 underline underline-offset-4"
                      >
                        Tentar novamente
                      </button>
                    </div>
                  )}
                </div>

                <div className="border-t border-white/10 pt-6 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-8">
                  <h4 className="text-sm font-medium">Horários</h4>
                  {dia ? (
                    <>
                      <p className="mt-1 text-xs capitalize text-creme/45">{formatLong(dia)}</p>
                      <div className="mt-5 grid grid-cols-3 gap-2 xl:grid-cols-2">
                        {booking.horarios.map((item) => {
                          const disponivel = livres(dia).includes(item);
                          return (
                            <button
                              key={item}
                              type="button"
                              disabled={!disponivel}
                              aria-pressed={hora === item}
                              onClick={() => {
                                setHora(item);
                                setErro("");
                              }}
                              className={`border py-2.5 text-sm transition ${
                                hora === item
                                  ? "border-teal-300 bg-teal text-white"
                                  : disponivel
                                    ? "border-white/15 hover:border-teal-300"
                                    : "cursor-not-allowed border-white/5 text-creme/20 line-through"
                              }`}
                            >
                              {item}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <p className="mt-4 text-sm leading-relaxed text-creme/40">
                      Selecione um dia no calendário para ver os horários livres.
                    </p>
                  )}
                </div>
              </div>

              {erro && (
                <p role="alert" className="mt-6 text-sm text-red-300">
                  {erro}
                </p>
              )}
              <StepActions
                onBack={() => irPara(1)}
                onNext={() => irPara(3)}
                nextDisabled={!dia || !hora || !livres(dia).includes(hora)}
              >
                Continuar
              </StepActions>
            </section>
          )}

          {passo === 3 && (
            <section aria-labelledby="passo-3-titulo">
              <StepHeading number="03" title="Para onde enviamos a confirmação?" id="passo-3-titulo" />

              {!user ? (
                <div className="mt-8 border border-white/15 p-6 sm:p-8">
                  <h4 className="font-serif text-3xl">Entre para concluir</h4>
                  <p className="mt-3 mb-6 max-w-lg text-sm leading-relaxed text-creme/60">
                    O login usa o seu e-mail e permite consultar ou cancelar a reunião depois. Suas escolhas de
                    assunto, data e horário ficam salvas neste navegador.
                  </p>
                  <div className="max-w-md">
                    <EmailLogin redirectHash="agendar" buttonLabel="Receber link para continuar" compact />
                  </div>
                </div>
              ) : (
                <form onSubmit={onSubmit} className="mt-8">
                  <p className="mb-6 text-sm text-creme/55">
                    Agendando como <strong className="text-creme">{user.email}</strong>.
                  </p>
                  <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                    <Field label="Nome completo" name="nome" required autoComplete="name" minLength={2} maxLength={100} wide />
                    <Field
                      label="WhatsApp"
                      name="telefone"
                      type="tel"
                      required
                      autoComplete="tel"
                      placeholder="(00) 00000-0000"
                      maxLength={16}
                      onInput={(e) => (e.currentTarget.value = maskPhone(e.currentTarget.value))}
                    />
                    <Field
                      label="Empresa ou profissão (opcional)"
                      name="empresa"
                      autoComplete="organization"
                      maxLength={100}
                      wide
                    />
                    <label className="flex flex-col gap-2 sm:col-span-2">
                      <span className="text-xs font-medium tracking-wide text-creme/55">Qual é o seu objetivo?</span>
                      <textarea
                        name="mensagem"
                        rows={4}
                        maxLength={1000}
                        className="resize-y border border-white/15 bg-transparent px-4 py-3 text-sm outline-none transition placeholder:text-creme/25 focus:border-teal-300"
                        placeholder="Conte em poucas palavras o que você quer alcançar"
                      />
                    </label>
                  </div>

                  <p role="alert" className="mt-5 min-h-5 text-sm text-red-300">
                    {erro}
                  </p>

                  <div className="mt-5 flex flex-col-reverse gap-3 border-t border-white/10 pt-7 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => irPara(2)}
                      className="px-2 py-3 text-sm text-creme/55 underline-offset-4 hover:text-creme hover:underline"
                    >
                      ← Voltar para data e horário
                    </button>
                    <button
                      type="submit"
                      disabled={enviando || !configured}
                      className="group flex items-center justify-center gap-4 bg-creme px-8 py-4 font-medium text-navy transition hover:bg-teal-300 disabled:cursor-wait disabled:opacity-50"
                    >
                      {enviando ? "Agendando..." : "Confirmar agendamento"}
                      <span className="transition group-hover:translate-x-1" aria-hidden="true">
                        ↗
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}
        </div>
      </div>

      {confirmado && <Confirmacao ag={confirmado} onClose={() => setConfirmado(null)} />}
    </>
  );
}

function Confirmacao({ ag, onClose }: { ag: Agendamento; onClose: () => void }) {
  const dataBR = ag.data.split("-").reverse().join("/");
  const texto =
    `Olá, Vinicius! Acabei de agendar uma reunião pelo site.\n\n` +
    `Nome: ${ag.nome}\nE-mail: ${ag.email}\nWhatsApp: ${ag.telefone}\n` +
    (ag.empresa ? `Empresa/Profissão: ${ag.empresa}\n` : "") +
    `Assunto: ${ag.servico}\nFormato: ${ag.formato}\nData: ${dataBR} às ${ag.horario}\n` +
    (ag.mensagem ? `\nObjetivo: ${ag.mensagem}` : "");
  const whats = `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(texto)}`;
  const mail = `mailto:${site.email}?subject=${encodeURIComponent(`Agendamento de reunião - ${ag.nome}`)}&body=${encodeURIComponent(texto)}`;

  const inicio = compactLocalDateTime(ag.data, ag.horario);
  const [year, month, day] = ag.data.split("-").map(Number);
  const [hour, minute] = ag.horario.split(":").map(Number);
  const endDate = new Date(Date.UTC(year, month - 1, day, hour, minute + booking.duracaoMinutos));
  const fim = compactLocalDateTime(
    `${endDate.getUTCFullYear()}-${pad(endDate.getUTCMonth() + 1)}-${pad(endDate.getUTCDate())}`,
    `${pad(endDate.getUTCHours())}:${pad(endDate.getUTCMinutes())}`,
  );
  const agenda = new URL("https://calendar.google.com/calendar/render");
  agenda.search = new URLSearchParams({
    action: "TEMPLATE",
    text: `Reunião com ${site.name} - ${ag.servico}`,
    dates: `${inicio}/${fim}`,
    ctz: "America/Sao_Paulo",
    details:
      `Assunto: ${ag.servico}\nFormato: ${ag.formato}\n` +
      (ag.mensagem ? `Objetivo: ${ag.mensagem}\n` : "") +
      "Agendamento confirmado pelo site.",
    location: ag.formato,
  }).toString();

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmacao-titulo"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto bg-creme p-8 text-navy shadow-2xl sm:p-12"
      >
        <p className="text-xs font-semibold tracking-[0.3em] text-teal uppercase">Agendamento confirmado</p>
        <h3 id="confirmacao-titulo" className="mt-4 font-serif text-5xl leading-tight">
          Reunião agendada, {ag.nome.split(" ")[0]}.
        </h3>
        <p className="mt-5 leading-relaxed text-navy/70">
          Sua reunião de <strong className="text-navy">{ag.servico.toLowerCase()}</strong> ficou para{" "}
          <strong className="capitalize text-navy">{formatLong(ag.data)}</strong>, às{" "}
          <strong className="text-navy">{ag.horario}</strong>. Ela já foi adicionada à agenda do Vinicius.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-navy/60">
          Para cancelar, entre em <a href="#minhas-reunioes" onClick={onClose} className="underline">Minhas reuniões</a>{" "}
          com o mesmo e-mail.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <a
            href={agenda.toString()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between bg-teal px-6 py-4 font-medium text-white transition hover:bg-navy"
          >
            Adicionar ao meu Google Agenda <span aria-hidden="true">↗</span>
          </a>
          <a
            href={whats}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between border border-navy/25 px-6 py-4 font-medium transition hover:bg-navy hover:text-creme"
          >
            Enviar detalhes pelo WhatsApp <span aria-hidden="true">↗</span>
          </a>
          <a
            href={mail}
            className="flex items-center justify-between border border-navy/25 px-6 py-4 font-medium transition hover:bg-navy hover:text-creme"
          >
            Enviar detalhes por e-mail <span aria-hidden="true">↗</span>
          </a>
        </div>
        <button type="button" autoFocus onClick={onClose} className="mt-6 text-sm text-navy/50 underline">
          Fechar
        </button>
      </div>
    </div>
  );
}

function StepHeading({ number, title, id }: { number: string; title: string; id: string }) {
  return (
    <div>
      <p className="text-[10px] font-medium tracking-[0.3em] text-teal-300 uppercase">Etapa {number}</p>
      <h3 id={id} className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">
        {title}
      </h3>
    </div>
  );
}

function ResumoItem({ label, value, capitalize = false }: { label: string; value: string; capitalize?: boolean }) {
  return (
    <div className="border-t border-white/10 pt-3">
      <dt className="text-[10px] tracking-[0.25em] text-creme/35 uppercase">{label}</dt>
      <dd className={`mt-1 leading-snug ${capitalize ? "capitalize" : ""} ${value ? "text-creme/85" : "text-creme/30"}`}>
        {value || "A definir"}
      </dd>
    </div>
  );
}

function ActionButton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="group flex items-center gap-4 bg-creme px-7 py-4 font-medium text-navy transition hover:bg-teal-300 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-creme"
    >
      {children}
      <span className="transition group-hover:translate-x-1" aria-hidden="true">
        →
      </span>
    </button>
  );
}

function StepActions({
  children,
  onBack,
  onNext,
  nextDisabled,
}: {
  children: ReactNode;
  onBack: () => void;
  onNext: () => void;
  nextDisabled: boolean;
}) {
  return (
    <div className="mt-10 flex flex-col-reverse gap-3 border-t border-white/10 pt-7 sm:flex-row sm:items-center sm:justify-between">
      <button
        type="button"
        onClick={onBack}
        className="px-2 py-3 text-sm text-creme/55 underline-offset-4 hover:text-creme hover:underline"
      >
        ← Voltar
      </button>
      <ActionButton onClick={onNext} disabled={nextDisabled}>
        {children}
      </ActionButton>
    </div>
  );
}

function NavButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-10 w-10 items-center justify-center border border-white/20 transition hover:border-teal-300 hover:text-teal-300 disabled:cursor-not-allowed disabled:opacity-20"
    >
      {children}
    </button>
  );
}

const inputClass =
  "border border-white/15 bg-transparent px-4 py-3.5 text-sm outline-none transition placeholder:text-creme/25 focus:border-teal-300 user-invalid:border-red-400";

function Field({
  label,
  wide = false,
  ...props
}: {
  label: string;
  wide?: boolean;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`flex flex-col gap-2 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="text-xs font-medium tracking-wide text-creme/55">
        {label}
        {props.required && <span className="text-teal-300"> *</span>}
      </span>
      <input {...props} className={inputClass} />
    </label>
  );
}
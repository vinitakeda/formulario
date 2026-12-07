"use client";

export type BookingDraft = {
  servico: string;
  formato: string;
  data: string | null;
  horario: string | null;
  passo: 1 | 2 | 3;
};

const STORAGE_KEY = "vt_agendamento_rascunho";
const CHANGE_EVENT = "vt-agendamento-rascunho";
const EMPTY_DRAFT: BookingDraft = { servico: "", formato: "", data: null, horario: null, passo: 1 };

let cachedRaw: string | null | undefined;
let cachedDraft: BookingDraft = EMPTY_DRAFT;

function normalize(value: unknown): BookingDraft {
  if (!value || typeof value !== "object") return EMPTY_DRAFT;
  const draft = value as Record<string, unknown>;
  return {
    servico: typeof draft.servico === "string" ? draft.servico : "",
    formato: typeof draft.formato === "string" ? draft.formato : "",
    data: typeof draft.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(draft.data) ? draft.data : null,
    horario: typeof draft.horario === "string" && /^\d{2}:\d{2}$/.test(draft.horario) ? draft.horario : null,
    passo: draft.passo === 1 || draft.passo === 2 || draft.passo === 3 ? draft.passo : 1,
  };
}

export function subscribeDraft(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

export function getDraftSnapshot(): BookingDraft {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) return cachedDraft;
  cachedRaw = raw;
  try {
    cachedDraft = raw ? normalize(JSON.parse(raw)) : EMPTY_DRAFT;
  } catch {
    cachedDraft = EMPTY_DRAFT;
  }
  return cachedDraft;
}

export function getServerDraftSnapshot(): BookingDraft {
  return EMPTY_DRAFT;
}

export function updateDraft(patch: Partial<BookingDraft>) {
  const next = { ...getDraftSnapshot(), ...patch };
  const raw = JSON.stringify(next);
  localStorage.setItem(STORAGE_KEY, raw);
  cachedRaw = raw;
  cachedDraft = next;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function clearDraft() {
  localStorage.removeItem(STORAGE_KEY);
  cachedRaw = null;
  cachedDraft = EMPTY_DRAFT;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
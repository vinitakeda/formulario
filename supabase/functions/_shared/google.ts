import { TIME_ZONE } from "./booking.ts";
import { googleConfig } from "./env.ts";
import { fetchWithTimeout } from "./http.ts";
import { localDateTimeValue } from "./time.ts";
import type { BusyInterval } from "./availability.ts";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const CALENDAR_API = "https://www.googleapis.com/calendar/v3";
const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar";

export class GoogleCalendarError extends Error {
  readonly status?: number;

  constructor(message = "Google Calendar indisponível.", status?: number) {
    super(message);
    this.name = "GoogleCalendarError";
    this.status = status;
  }
}

export type NewCalendarEvent = {
  id: string;
  summary: string;
  description: string;
  start: Date;
  end: Date;
  location: string;
  appointmentId: string;
};

let accessTokenCache: { token: string; expiresAt: number } | null = null;
let accessTokenRequest: Promise<string> | null = null;
let signingKeyRequest: Promise<CryptoKey> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function base64UrlJson(value: unknown): string {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

function importPrivateKey(privateKey: string): Promise<CryptoKey> {
  const match = /-----BEGIN PRIVATE KEY-----([\s\S]*?)-----END PRIVATE KEY-----/.exec(privateKey);
  if (!match) throw new GoogleCalendarError("Chave da conta de serviço inválida.");

  let bytes: Uint8Array;
  try {
    const binary = atob(match[1].replace(/\s+/g, ""));
    bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    throw new GoogleCalendarError("Chave da conta de serviço inválida.");
  }

  return crypto.subtle.importKey(
    "pkcs8",
    (() => {
      const keyData = new ArrayBuffer(bytes.length);
      new Uint8Array(keyData).set(bytes);
      return keyData;
    })(),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

function signingKey(privateKey: string): Promise<CryptoKey> {
  if (!signingKeyRequest) {
    signingKeyRequest = importPrivateKey(privateKey).catch((error) => {
      signingKeyRequest = null;
      throw error;
    });
  }
  return signingKeyRequest;
}

async function requestAccessToken(): Promise<string> {
  const { clientEmail, privateKey } = googleConfig();
  const issuedAt = Math.floor(Date.now() / 1000);
  const unsignedToken =
    `${base64UrlJson({ alg: "RS256", typ: "JWT" })}.` +
    base64UrlJson({
      iss: clientEmail,
      scope: CALENDAR_SCOPE,
      aud: TOKEN_URL,
      iat: issuedAt,
      exp: issuedAt + 3600,
    });

  const key = await signingKey(privateKey);
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsignedToken),
  );
  const assertion = `${unsignedToken}.${base64Url(new Uint8Array(signature))}`;

  const response = await fetchWithTimeout(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!response.ok) throw new GoogleCalendarError("Falha ao autenticar com o Google.", response.status);

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new GoogleCalendarError("Resposta de autenticação do Google inválida.");
  }

  if (!isRecord(payload) || typeof payload.access_token !== "string") {
    throw new GoogleCalendarError("Resposta de autenticação do Google inválida.");
  }

  const expiresIn = typeof payload.expires_in === "number" ? payload.expires_in : 3600;
  const cacheSeconds = Math.max(0, expiresIn - 60);
  accessTokenCache = cacheSeconds > 0
    ? { token: payload.access_token, expiresAt: Date.now() + cacheSeconds * 1000 }
    : null;

  return payload.access_token;
}

function accessToken(): Promise<string> {
  if (accessTokenCache && accessTokenCache.expiresAt > Date.now()) {
    return Promise.resolve(accessTokenCache.token);
  }
  if (!accessTokenRequest) {
    accessTokenRequest = requestAccessToken().finally(() => {
      accessTokenRequest = null;
    });
  }
  return accessTokenRequest;
}

async function googleFetch(path: string, init: RequestInit): Promise<Response> {
  const token = await accessToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (init.body) headers.set("Content-Type", "application/json");
  return fetchWithTimeout(`${CALENDAR_API}${path}`, { ...init, headers });
}

function calendarFetch(path: string, init: RequestInit): Promise<Response> {
  const { calendarId } = googleConfig();
  return googleFetch(`/calendars/${encodeURIComponent(calendarId)}${path}`, init);
}

async function responseJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new GoogleCalendarError("Resposta inválida do Google Calendar.", response.status);
  }
}

export async function freeBusy(start: Date, end: Date): Promise<BusyInterval[]> {
  const { calendarId } = googleConfig();
  const response = await googleFetch("/freeBusy", {
    method: "POST",
    body: JSON.stringify({
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
      timeZone: TIME_ZONE,
      items: [{ id: calendarId }],
    }),
  });

  if (!response.ok) throw new GoogleCalendarError("Não foi possível consultar a agenda.", response.status);

  const payload = await responseJson(response);
  if (!isRecord(payload) || !isRecord(payload.calendars)) {
    throw new GoogleCalendarError("Resposta de disponibilidade inválida.", response.status);
  }

  const requestedCalendar = payload.calendars[calendarId];
  const calendars = Object.values(payload.calendars);
  const calendar = requestedCalendar ?? (calendars.length === 1 ? calendars[0] : undefined);
  if (!isRecord(calendar)) throw new GoogleCalendarError("Calendário não encontrado na resposta.", response.status);
  if (Array.isArray(calendar.errors) && calendar.errors.length > 0) {
    throw new GoogleCalendarError("O calendário não pôde ser consultado.", response.status);
  }

  const busy = calendar.busy ?? [];
  if (!Array.isArray(busy)) throw new GoogleCalendarError("Disponibilidade inválida.", response.status);

  return busy.map((item) => {
    if (!isRecord(item) || typeof item.start !== "string" || typeof item.end !== "string") {
      throw new GoogleCalendarError("Intervalo de agenda inválido.", response.status);
    }
    const busyStart = new Date(item.start);
    const busyEnd = new Date(item.end);
    if (
      !Number.isFinite(busyStart.getTime()) ||
      !Number.isFinite(busyEnd.getTime()) ||
      busyEnd <= busyStart
    ) {
      throw new GoogleCalendarError("Intervalo de agenda inválido.", response.status);
    }
    return { start: busyStart, end: busyEnd };
  });
}

export async function insertCalendarEvent(event: NewCalendarEvent): Promise<{ id: string }> {
  const response = await calendarFetch("/events?sendUpdates=none", {
    method: "POST",
    body: JSON.stringify({
      id: event.id,
      summary: event.summary,
      description: event.description,
      start: { dateTime: localDateTimeValue(event.start), timeZone: TIME_ZONE },
      end: { dateTime: localDateTimeValue(event.end), timeZone: TIME_ZONE },
      location: event.location,
      extendedProperties: {
        private: {
          appointmentId: event.appointmentId,
          source: "vinicius-takeda-site",
        },
      },
    }),
  });

  if (!response.ok) throw new GoogleCalendarError("Não foi possível criar o evento.", response.status);

  const payload = await responseJson(response);
  if (!isRecord(payload) || typeof payload.id !== "string" || !payload.id) {
    throw new GoogleCalendarError("Resposta de criação do evento inválida.", response.status);
  }
  return { id: payload.id };
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  const response = await calendarFetch(`/events/${encodeURIComponent(eventId)}?sendUpdates=none`, {
    method: "DELETE",
  });

  // A missing/deleted event already satisfies the desired end state.
  if (response.ok || response.status === 404 || response.status === 410) return;
  throw new GoogleCalendarError("Não foi possível remover o evento.", response.status);
}
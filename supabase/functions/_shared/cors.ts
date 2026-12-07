import { errorBody, HttpError, jsonResponse } from "./http.ts";

const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:3000", "https://vinitakeda.github.io"];
const ALLOW_HEADERS = "authorization, content-type, apikey, x-client-info";
const ALLOW_METHODS = "POST, OPTIONS";

export type CorsContext = {
  allowed: boolean;
  headers: Headers;
};

function allowedOrigins(): string[] {
  const configured = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS;
}

export function getCorsContext(req: Request): CorsContext {
  const origin = req.headers.get("Origin");
  const allowed = !origin || allowedOrigins().includes(origin);
  const headers = new Headers({
    "Access-Control-Allow-Methods": ALLOW_METHODS,
    "Access-Control-Allow-Headers": ALLOW_HEADERS,
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  });

  if (origin && allowed) headers.set("Access-Control-Allow-Origin", origin);
  return { allowed, headers };
}

export function handleCors(req: Request, cors: CorsContext): Response | null {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: cors.allowed ? 204 : 403, headers: cors.headers });
  }
  if (!cors.allowed) {
    return jsonResponse(
      { error: "Origem não permitida.", code: "ORIGIN_NOT_ALLOWED" },
      403,
      cors.headers,
    );
  }
  return null;
}

export function methodNotAllowed(cors: CorsContext): Response {
  const headers = new Headers(cors.headers);
  headers.set("Allow", ALLOW_METHODS);
  return jsonResponse(
    errorBody(new HttpError(405, "Método não permitido.", "METHOD_NOT_ALLOWED")),
    405,
    headers,
  );
}
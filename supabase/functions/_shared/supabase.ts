// deno-lint-ignore no-import-prefix
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.120.0";
import { HttpError } from "./http.ts";
import { supabaseAnonKey, supabaseServiceRoleKey, supabaseUrl } from "./env.ts";

export type AppSupabaseClient = SupabaseClient;

const authOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
} as const;

export function createAdminClient(): AppSupabaseClient {
  return createClient(supabaseUrl(), supabaseServiceRoleKey(), authOptions);
}

function bearerToken(req: Request): string | null {
  const authorization = req.headers.get("Authorization");
  if (!authorization) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
  return match?.[1]?.trim() || null;
}

/** Validates the caller's JWT with Supabase Auth; user ids from request bodies are never used. */
export async function requireUser(req: Request) {
  const token = bearerToken(req);
  if (!token) throw new HttpError(401, "Não autorizado.", "UNAUTHORIZED");

  const authClient = createClient(supabaseUrl(), supabaseAnonKey(), authOptions);
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Não autorizado.", "UNAUTHORIZED");

  return data.user;
}
export function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value || !value.trim()) throw new Error(`Missing required environment variable: ${name}`);
  return value.trim();
}

export function googleConfig(): {
  clientEmail: string;
  privateKey: string;
  calendarId: string;
} {
  return {
    clientEmail: requireEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL"),
    // Secret managers commonly store PEM newlines as the two characters \ and n.
    privateKey: requireEnv("GOOGLE_PRIVATE_KEY").replace(/\\n/g, "\n"),
    calendarId: requireEnv("GOOGLE_CALENDAR_ID"),
  };
}

export function supabaseUrl(): string {
  return requireEnv("SUPABASE_URL").replace(/\/+$/, "");
}

export function supabaseAnonKey(): string {
  return requireEnv("SUPABASE_ANON_KEY");
}

export function supabaseServiceRoleKey(): string {
  return requireEnv("SUPABASE_SERVICE_ROLE_KEY");
}
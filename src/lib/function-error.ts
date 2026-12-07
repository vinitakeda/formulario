export type FunctionErrorInfo = {
  message: string;
  status?: number;
};

/** Reads the safe JSON error returned by our Edge Functions. */
export async function readFunctionError(
  error: unknown,
  fallback: string,
): Promise<FunctionErrorInfo> {
  const context = (error as { context?: unknown } | null)?.context;
  if (!(context instanceof Response)) return { message: fallback };

  let message = fallback;
  try {
    const body = (await context.clone().json()) as { error?: unknown };
    if (typeof body.error === "string" && body.error.trim()) message = body.error;
  } catch {
    // Keep the generic message when the response is not JSON.
  }
  return { message, status: context.status };
}
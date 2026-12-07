"use client";

import { useId, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";

export function EmailLogin({
  redirectHash,
  buttonLabel = "Enviar link de acesso",
  compact = false,
}: {
  redirectHash: string;
  buttonLabel?: string;
  compact?: boolean;
}) {
  const id = useId();
  const { configured, signInWithEmail } = useAuth();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSentTo("");
    setSending(true);
    const result = await signInWithEmail(email.trim(), redirectHash);
    setSending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSentTo(email.trim());
  }

  if (!configured) {
    return (
      <p className="border border-current/20 p-4 text-sm leading-relaxed opacity-75">
        O login será ativado quando o Supabase for configurado.
      </p>
    );
  }

  if (sentTo) {
    return (
      <div role="status" className="border border-teal-300/50 bg-teal/10 p-5 text-sm leading-relaxed">
        <p className="font-medium">Link enviado para {sentTo}.</p>
        <p className="mt-2 opacity-75">
          Abra o e-mail e clique no link para entrar. Se estiver agendando, volte a esta página depois de entrar.
        </p>
        <button
          type="button"
          onClick={() => setSentTo("")}
          className="mt-4 underline underline-offset-4 opacity-70 hover:opacity-100"
        >
          Usar outro e-mail
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className={compact ? "space-y-3" : "space-y-4"}>
      <label htmlFor={`${id}-email`} className="block">
        <span className="mb-2 block text-xs font-medium tracking-wide opacity-70">Seu e-mail</span>
        <input
          id={`${id}-email`}
          type="email"
          required
          autoComplete="email"
          maxLength={120}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="voce@exemplo.com"
          className="w-full border border-current/20 bg-transparent px-4 py-3.5 text-sm outline-none transition placeholder:text-current/30 focus:border-teal-300"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={sending}
        className="flex w-full items-center justify-center gap-3 bg-teal px-6 py-4 text-sm font-medium text-white transition hover:bg-navy disabled:cursor-wait disabled:opacity-60"
      >
        {sending ? "Enviando..." : buttonLabel}
        <span aria-hidden="true">→</span>
      </button>
      <p className="text-xs leading-relaxed opacity-55">
        Você recebe um link por e-mail. Não precisa criar senha.
      </p>
    </form>
  );
}
import { supabase } from "@/integrations/supabase/client";

/**
 * True when the Supabase client points at a real project. Read from the client
 * itself, not from env vars, because Lovable may regenerate client.ts with the
 * project URL written in directly.
 */
export const isBackendConfigured = (() => {
  const url = String((supabase as unknown as { supabaseUrl?: unknown }).supabaseUrl ?? "");
  return /^https?:\/\//.test(url) && !url.includes("backend-not-configured");
})();

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
  [k: string]: unknown;
}

/** Calls an edge function and normalises errors into an ActionResult. */
export async function callFunction(name: "trade" | "invest" | "paystack", body: Record<string, unknown>): Promise<ActionResult> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    // Non-2xx responses still carry our JSON error body.
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === "function") {
      try {
        const b = await ctx.json();
        if (b?.error) return { ok: false, error: String(b.error) };
      } catch {
        /* fall through */
      }
    }
    return { ok: false, error: error.message || "Request failed. Check your connection and try again." };
  }
  return (data ?? { ok: false, error: "Empty response" }) as ActionResult;
}

/** Calls a database function and normalises errors. */
export async function callRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { ok: false, error: error.message };
  if (data && typeof data === "object" && "ok" in (data as object)) return data as ActionResult;
  return { ok: true, data } as ActionResult;
}

/** Turns Supabase auth errors into plain language. */
export function authErrorMessage(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Incorrect email or password.";
  if (m.includes("email not confirmed")) return "Confirm your email first. Check your inbox for the link we sent.";
  if (m.includes("already registered") || m.includes("already been registered")) return "An account with this email already exists. Sign in instead.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Wait a minute and try again.";
  if (m.includes("password should be")) return message;
  if (m.includes("failed to fetch") || m.includes("backend-not-configured")) return "Can't reach the server. Check your connection.";
  return message;
}

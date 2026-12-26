/**
 * Public, non-secret configuration. These values ship to every visitor's
 * browser, so never put API secrets here (secrets belong in Lovable Cloud →
 * Secrets, where edge functions read them).
 */

/** Smartsupp chat key: Smartsupp dashboard → Settings → Chat box → Chat code (the `_smartsupp.key` value). */
export const SMARTSUPP_KEY: string = (import.meta.env.VITE_SMARTSUPP_KEY as string | undefined) ?? "";

export const SUPPORT_EMAIL = "support@solventra.online";

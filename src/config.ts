/**
 * Public, non-secret configuration. These values ship to every visitor's
 * browser, so never put API secrets here (secrets belong in Lovable Cloud →
 * Secrets, where edge functions read them).
 */

/** Smartsupp chat key: Smartsupp dashboard → Settings → Chat box → Chat code (the `_smartsupp.key` value). */
export const SMARTSUPP_KEY: string = (import.meta.env.VITE_SMARTSUPP_KEY as string | undefined) ?? "";

/** Currencies users can deposit by card/bank through Paystack. Must match PAYSTACK_CURRENCIES on the server. */
export const DEPOSIT_CURRENCIES = ["NGN"];

/** Currencies users can withdraw to a bank account. */
export const WITHDRAW_CURRENCIES = ["NGN", "USD"];

export const SUPPORT_EMAIL = "support@solventra.online";

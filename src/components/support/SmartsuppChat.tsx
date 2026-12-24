import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { SMARTSUPP_KEY } from "@/config";
import { useAccount } from "@/store/account";

type SmartsuppFn = ((...args: unknown[]) => void) & { _?: unknown[] };
declare global {
  interface Window {
    smartsupp?: SmartsuppFn;
    _smartsupp?: { key?: string; offsetY?: number };
  }
}

let loaded = false;

function load(key: string) {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  window._smartsupp = window._smartsupp || {};
  window._smartsupp.key = key;
  // On phones and tablets the app has a bottom tab bar; lift the chat button above it.
  if (window.innerWidth < 1024) window._smartsupp.offsetY = 84;
  if (!window.smartsupp) {
    const o: SmartsuppFn = (...args: unknown[]) => {
      o._!.push(args);
    };
    o._ = [];
    window.smartsupp = o;
    const s = document.createElement("script");
    s.type = "text/javascript";
    s.charset = "utf-8";
    s.async = true;
    s.src = "https://www.smartsuppchat.com/loader.js?";
    document.head.appendChild(s);
  }
}

/** Opens the Smartsupp chat window, if the widget is configured. */
export function openLiveChat() {
  if (!window.smartsupp) return false;
  window.smartsupp("chat:open");
  return true;
}

export const liveChatAvailable = () => Boolean(SMARTSUPP_KEY);

/** Loads the Smartsupp widget and tells agents who they are talking to. Hidden on the admin console. */
export function SmartsuppChat() {
  const user = useAccount((s) => s.user);
  const { pathname } = useLocation();
  const onAdmin = pathname.startsWith("/admin");

  useEffect(() => {
    if (SMARTSUPP_KEY && !onAdmin) load(SMARTSUPP_KEY);
  }, [onAdmin]);

  useEffect(() => {
    if (!window.smartsupp) return;
    window.smartsupp(onAdmin ? "chat:hide" : "chat:show");
  }, [onAdmin]);

  useEffect(() => {
    if (!window.smartsupp || !user) return;
    window.smartsupp("name", user.name);
    window.smartsupp("email", user.email);
    window.smartsupp("variables", { accountId: { label: "Account ID", value: user.id }, kyc: { label: "KYC", value: user.kycStatus } });
  }, [user]);

  return null;
}

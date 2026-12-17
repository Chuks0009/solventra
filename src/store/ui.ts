import { create } from "zustand";
import type { OrderSide } from "./account";

interface UIState {
  ticket: { open: boolean; instrumentId: string; side: OrderSide };
  openTicket: (instrumentId: string, side?: OrderSide) => void;
  closeTicket: () => void;
  funding: { open: boolean; mode: "deposit" | "withdraw" | "convert"; asset?: string };
  openFunding: (mode: "deposit" | "withdraw" | "convert", asset?: string) => void;
  closeFunding: () => void;
  search: boolean;
  setSearch: (v: boolean) => void;
}

export const useUI = create<UIState>((set) => ({
  ticket: { open: false, instrumentId: "BTC-USD", side: "buy" },
  openTicket: (instrumentId, side = "buy") => set({ ticket: { open: true, instrumentId, side } }),
  closeTicket: () => set((s) => ({ ticket: { ...s.ticket, open: false } })),
  funding: { open: false, mode: "deposit" },
  openFunding: (mode, asset) => set({ funding: { open: true, mode, asset } }),
  closeFunding: () => set((s) => ({ funding: { ...s.funding, open: false } })),
  search: false,
  setSearch: (v) => set({ search: v }),
}));

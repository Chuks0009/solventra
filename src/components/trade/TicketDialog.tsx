import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUI } from "@/store/ui";
import { INSTRUMENT_MAP } from "@/data/instruments";
import { useQuote, changePct } from "@/store/market";
import { AssetIcon, ChangePill, FlashPrice } from "@/components/common";
import { OrderTicket } from "./OrderTicket";

export function TicketDialog() {
  const { ticket, closeTicket } = useUI();
  const inst = INSTRUMENT_MAP[ticket.instrumentId];
  const q = useQuote(ticket.instrumentId);
  if (!inst) return null;
  return (
    <Dialog open={ticket.open} onOpenChange={(o) => !o && closeTicket()}>
      <DialogContent className="max-w-sm border-border bg-card sm:rounded-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <AssetIcon inst={inst} size={38} />
            <div className="min-w-0">
              <DialogTitle className="truncate text-base">{inst.name}</DialogTitle>
              <DialogDescription className="flex items-center gap-2 text-xs">
                {inst.symbol} · {inst.exchange}
              </DialogDescription>
            </div>
            <div className="ml-auto text-right">
              <div className="text-sm font-semibold"><FlashPrice value={q?.price ?? inst.price} decimals={inst.decimals} /></div>
              <ChangePill value={changePct(q)} />
            </div>
          </div>
        </DialogHeader>
        <OrderTicket instrumentId={inst.id} initialSide={ticket.side} onDone={closeTicket} compact />
      </DialogContent>
    </Dialog>
  );
}

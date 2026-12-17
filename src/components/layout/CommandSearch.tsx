import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { INSTRUMENTS, ASSET_CLASS_LABEL } from "@/data/instruments";
import { useUI } from "@/store/ui";
import { AssetIcon } from "@/components/common";
import { NAV } from "./nav";

export function CommandSearch() {
  const { search, setSearch } = useUI();
  const nav = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSearch]);

  const go = (to: string) => {
    setSearch(false);
    nav(to);
  };

  return (
    <CommandDialog open={search} onOpenChange={setSearch}>
      <CommandInput placeholder="Search instruments, tickers, exchanges or pages…" />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>No results.</CommandEmpty>
        <CommandGroup heading="Pages">
          {NAV.flatMap((n) => [n, ...(n.children ?? [])]).map((n) => (
            <CommandItem key={n.to + n.label} value={`page ${n.label}`} onSelect={() => go(n.to)}>
              {n.icon && <n.icon className="mr-2 h-4 w-4 text-muted-foreground" />}
              {n.label}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Instruments">
          {INSTRUMENTS.map((i) => (
            <CommandItem key={i.id} value={`${i.symbol} ${i.name} ${i.exchange} ${i.assetClass}`} onSelect={() => go(`/app/markets/${encodeURIComponent(i.id)}`)}>
              <AssetIcon inst={i} size={22} className="mr-2" />
              <span className="font-medium">{i.symbol}</span>
              <span className="ml-2 truncate text-muted-foreground">{i.name}</span>
              <span className="ml-auto text-[11px] text-muted-foreground">{ASSET_CLASS_LABEL[i.assetClass]} · {i.exchange}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

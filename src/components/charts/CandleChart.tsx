import { useEffect, useMemo, useRef, useState } from "react";
import type { Candle } from "@/lib/sim";
import { bollinger, ema, macd, rsi, sma, vwap } from "@/lib/sim";

export type ChartType = "candles" | "line" | "area" | "bars";
export interface Indicators {
  ma20: boolean;
  ma50: boolean;
  ema21: boolean;
  bb: boolean;
  vwap: boolean;
  volume: boolean;
  rsi: boolean;
  macd: boolean;
}

interface Props {
  candles: Candle[];
  decimals: number;
  type: ChartType;
  indicators: Indicators;
  height?: number;
  drawings?: { kind: "hline"; price: number }[];
  onChartClick?: (price: number) => void;
}

/**
 * Lightweight SVG trading chart (candles/line/area/bars + indicators).
 * Production: swap for a licensed charting library (e.g. TradingView) via the same props.
 */
export function CandleChart({ candles, decimals, type, indicators, height = 440, drawings = [], onChartClick }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  const [hover, setHover] = useState<number | null>(null);
  const [hoverY, setHoverY] = useState<number | null>(null);

  useEffect(() => {
    if (!wrap.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  const subH = (indicators.rsi ? 80 : 0) + (indicators.macd ? 80 : 0);
  const mainH = height - subH;
  const padR = 72;
  const padT = 12;
  const volH = indicators.volume ? mainH * 0.16 : 0;
  const plotH = mainH - padT - 24 - volH;
  const plotW = Math.max(w - padR, 100);

  const calc = useMemo(() => {
    const closes = candles.map((c) => c.c);
    return {
      ma20: sma(closes, 20),
      ma50: sma(closes, 50),
      ema21: ema(closes, 21),
      bb: bollinger(closes, 20, 2),
      vwap: vwap(candles),
      rsi: rsi(closes, 14),
      macd: macd(closes),
    };
  }, [candles]);

  if (!candles.length) return <div ref={wrap} style={{ height }} />;

  let lo = Math.min(...candles.map((c) => c.l));
  let hi = Math.max(...candles.map((c) => c.h));
  if (indicators.bb) {
    calc.bb.forEach((b) => {
      if (b) {
        lo = Math.min(lo, b.low);
        hi = Math.max(hi, b.up);
      }
    });
  }
  const pad = (hi - lo) * 0.06;
  lo -= pad;
  hi += pad;
  const n = candles.length;
  const step = plotW / n;
  const bw = Math.max(Math.min(step * 0.68, 14), 1);
  const X = (i: number) => i * step + step / 2;
  const Y = (p: number) => padT + (1 - (p - lo) / (hi - lo)) * plotH;
  const maxV = Math.max(...candles.map((c) => c.v));
  const last = candles[n - 1];
  const up = last.c >= candles[0].c;
  const lineColor = up ? "hsl(var(--success))" : "hsl(var(--danger))";

  const path = (vals: (number | null)[]) => {
    let d = "";
    vals.forEach((v, i) => {
      if (v == null || !isFinite(v)) return;
      d += (d ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1);
    });
    return d;
  };

  const ticks = 6;
  const priceTicks = Array.from({ length: ticks }, (_, i) => lo + ((hi - lo) * (i + 0.5)) / ticks);
  const timeTicks = Array.from({ length: 6 }, (_, i) => Math.floor(((i + 0.5) * n) / 6));
  const fmtT = (t: number) => {
    const span = candles[n - 1].t - candles[0].t;
    const d = new Date(t);
    return span > 4 * 86_400_000 * 30 ? d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }) : span > 3 * 86_400_000 ? d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  };
  const fmtP = (p: number) => p.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

  const hc = hover != null ? candles[hover] : null;
  const yToPrice = (y: number) => hi - ((y - padT) / plotH) * (hi - lo);

  return (
    <div ref={wrap} className="relative w-full select-none" style={{ height }}>
      {/* OHLC legend */}
      <div className="pointer-events-none absolute left-2 top-1 z-10 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground num">
        {(() => {
          const c = hc ?? last;
          const col = c.c >= c.o ? "text-success" : "text-danger";
          return (
            <>
              <span>O <b className={col}>{fmtP(c.o)}</b></span>
              <span>H <b className={col}>{fmtP(c.h)}</b></span>
              <span>L <b className={col}>{fmtP(c.l)}</b></span>
              <span>C <b className={col}>{fmtP(c.c)}</b></span>
              <span className={col}>{(((c.c - c.o) / c.o) * 100).toFixed(2)}%</span>
            </>
          );
        })()}
        {indicators.ma20 && <span style={{ color: "#f5c451" }}>MA20</span>}
        {indicators.ma50 && <span style={{ color: "#5ac8fa" }}>MA50</span>}
        {indicators.ema21 && <span style={{ color: "#ff7ab6" }}>EMA21</span>}
        {indicators.bb && <span className="text-primary">BB(20,2)</span>}
        {indicators.vwap && <span style={{ color: "#ffa24c" }}>VWAP</span>}
      </div>

      <svg
        width={w}
        height={height}
        className="block cursor-crosshair"
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGElement).getBoundingClientRect();
          const mx = e.clientX - r.left;
          const my = e.clientY - r.top;
          if (mx > plotW) return setHover(null);
          setHover(Math.min(n - 1, Math.max(0, Math.floor(mx / step))));
          setHoverY(my <= padT + plotH ? my : null);
        }}
        onMouseLeave={() => {
          setHover(null);
          setHoverY(null);
        }}
        onClick={(e) => {
          const r = (e.currentTarget as SVGElement).getBoundingClientRect();
          const my = e.clientY - r.top;
          if (onChartClick && my <= padT + plotH) onChartClick(yToPrice(my));
        }}
      >
        <defs>
          <linearGradient id="cc-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={lineColor} stopOpacity="0.28" />
            <stop offset="1" stopColor={lineColor} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* grid */}
        {priceTicks.map((p, i) => (
          <g key={i}>
            <line x1={0} x2={plotW} y1={Y(p)} y2={Y(p)} stroke="hsl(var(--grid-line))" />
            <text x={plotW + 8} y={Y(p) + 4} fontSize="10.5" fill="hsl(var(--muted-foreground))" className="num">{fmtP(p)}</text>
          </g>
        ))}
        {timeTicks.map((i) => (
          <g key={i}>
            <line x1={X(i)} x2={X(i)} y1={padT} y2={mainH - 24} stroke="hsl(var(--grid-line))" strokeOpacity="0.5" />
            <text x={X(i)} y={mainH - 8} fontSize="10.5" textAnchor="middle" fill="hsl(var(--muted-foreground))">{fmtT(candles[i].t)}</text>
          </g>
        ))}

        {/* bollinger */}
        {indicators.bb && (
          <>
            <path
              d={(() => {
                const ups = calc.bb.map((b, i) => (b ? [X(i), Y(b.up)] : null)).filter(Boolean) as number[][];
                const lows = calc.bb.map((b, i) => (b ? [X(i), Y(b.low)] : null)).filter(Boolean).reverse() as number[][];
                if (!ups.length) return "";
                return "M" + ups.map((p) => p.join(" ")).join(" L") + " L" + lows.map((p) => p.join(" ")).join(" L") + " Z";
              })()}
              fill="hsl(var(--primary) / 0.06)"
            />
            <path d={path(calc.bb.map((b) => b?.up ?? null))} stroke="hsl(var(--primary))" strokeOpacity="0.6" fill="none" strokeWidth="1" />
            <path d={path(calc.bb.map((b) => b?.low ?? null))} stroke="hsl(var(--primary))" strokeOpacity="0.6" fill="none" strokeWidth="1" />
          </>
        )}

        {/* volume */}
        {indicators.volume &&
          candles.map((c, i) => {
            const vh = (c.v / maxV) * volH;
            return <rect key={"v" + i} x={X(i) - bw / 2} y={mainH - 24 - vh} width={bw} height={vh} fill={c.c >= c.o ? "hsl(var(--success) / 0.22)" : "hsl(var(--danger) / 0.22)"} />;
          })}

        {/* series */}
        {type === "candles" &&
          candles.map((c, i) => {
            const upC = c.c >= c.o;
            const col = upC ? "hsl(var(--success))" : "hsl(var(--danger))";
            const top = Y(Math.max(c.o, c.c));
            const bh = Math.max(Math.abs(Y(c.o) - Y(c.c)), 1);
            return (
              <g key={i}>
                <line x1={X(i)} x2={X(i)} y1={Y(c.h)} y2={Y(c.l)} stroke={col} strokeWidth="1" />
                <rect x={X(i) - bw / 2} y={top} width={bw} height={bh} fill={upC ? col : col} rx={bw > 4 ? 1 : 0} fillOpacity={upC ? 0.95 : 0.95} />
              </g>
            );
          })}
        {type === "bars" &&
          candles.map((c, i) => {
            const col = c.c >= c.o ? "hsl(var(--success))" : "hsl(var(--danger))";
            return (
              <g key={i} stroke={col} strokeWidth="1.2">
                <line x1={X(i)} x2={X(i)} y1={Y(c.h)} y2={Y(c.l)} />
                <line x1={X(i) - bw / 2} x2={X(i)} y1={Y(c.o)} y2={Y(c.o)} />
                <line x1={X(i)} x2={X(i) + bw / 2} y1={Y(c.c)} y2={Y(c.c)} />
              </g>
            );
          })}
        {(type === "line" || type === "area") && (
          <>
            {type === "area" && <path d={path(candles.map((c) => c.c)) + ` L ${X(n - 1)} ${padT + plotH} L ${X(0)} ${padT + plotH} Z`} fill="url(#cc-area)" />}
            <path d={path(candles.map((c) => c.c))} stroke={lineColor} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
          </>
        )}

        {indicators.ma20 && <path d={path(calc.ma20)} stroke="#f5c451" strokeWidth="1.3" fill="none" />}
        {indicators.ma50 && <path d={path(calc.ma50)} stroke="#5ac8fa" strokeWidth="1.3" fill="none" />}
        {indicators.ema21 && <path d={path(calc.ema21)} stroke="#ff7ab6" strokeWidth="1.3" fill="none" />}
        {indicators.vwap && <path d={path(calc.vwap)} stroke="#ffa24c" strokeWidth="1.3" strokeDasharray="4 3" fill="none" />}

        {/* drawings */}
        {drawings.map((d, i) =>
          d.price > lo && d.price < hi ? (
            <g key={"d" + i}>
              <line x1={0} x2={plotW} y1={Y(d.price)} y2={Y(d.price)} stroke="hsl(var(--warning))" strokeDasharray="6 4" />
              <rect x={plotW + 2} y={Y(d.price) - 9} width={padR - 4} height={18} rx={3} fill="hsl(var(--warning))" />
              <text x={plotW + 8} y={Y(d.price) + 4} fontSize="10.5" fill="#111" className="num">{fmtP(d.price)}</text>
            </g>
          ) : null,
        )}

        {/* last price line */}
        <line x1={0} x2={plotW} y1={Y(last.c)} y2={Y(last.c)} stroke={lineColor} strokeDasharray="2 3" strokeOpacity="0.7" />
        <rect x={plotW + 2} y={Y(last.c) - 9} width={padR - 4} height={18} rx={3} fill={lineColor} />
        <text x={plotW + 8} y={Y(last.c) + 4} fontSize="10.5" fontWeight="600" fill="#0b0b0f" className="num">{fmtP(last.c)}</text>

        {/* crosshair */}
        {hover != null && (
          <g pointerEvents="none">
            <line x1={X(hover)} x2={X(hover)} y1={padT} y2={height} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" strokeOpacity="0.6" />
            {hoverY != null && (
              <>
                <line x1={0} x2={plotW} y1={hoverY} y2={hoverY} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" strokeOpacity="0.6" />
                <rect x={plotW + 2} y={hoverY - 9} width={padR - 4} height={18} rx={3} fill="hsl(var(--surface-3))" />
                <text x={plotW + 8} y={hoverY + 4} fontSize="10.5" fill="hsl(var(--foreground))" className="num">{fmtP(yToPrice(hoverY))}</text>
              </>
            )}
          </g>
        )}

        {/* RSI */}
        {indicators.rsi && (
          <g transform={`translate(0, ${mainH})`}>
            <line x1={0} x2={plotW} y1={0} y2={0} stroke="hsl(var(--border))" />
            <text x={6} y={14} fontSize="10.5" fill="hsl(var(--muted-foreground))">RSI 14 {calc.rsi[n - 1]?.toFixed(1)}</text>
            {[30, 70].map((lvl) => (
              <line key={lvl} x1={0} x2={plotW} y1={80 - (lvl / 100) * 72 - 4} y2={80 - (lvl / 100) * 72 - 4} stroke="hsl(var(--muted-foreground))" strokeDasharray="2 4" strokeOpacity="0.5" />
            ))}
            <path
              d={calc.rsi.map((v, i) => (v == null ? "" : `${calc.rsi[i - 1] == null ? "M" : "L"}${X(i).toFixed(1)} ${(80 - (v / 100) * 72 - 4).toFixed(1)}`)).join(" ")}
              stroke="hsl(var(--primary))"
              strokeWidth="1.3"
              fill="none"
            />
          </g>
        )}
        {/* MACD */}
        {indicators.macd && (
          <g transform={`translate(0, ${mainH + (indicators.rsi ? 80 : 0)})`}>
            <line x1={0} x2={plotW} y1={0} y2={0} stroke="hsl(var(--border))" />
            <text x={6} y={14} fontSize="10.5" fill="hsl(var(--muted-foreground))">MACD 12 26 9</text>
            {(() => {
              const m = calc.macd;
              const mx = Math.max(...m.map((x) => Math.max(Math.abs(x.macd), Math.abs(x.signal), Math.abs(x.hist)))) || 1;
              const my = (v: number) => 42 - (v / mx) * 34;
              return (
                <>
                  {m.map((x, i) => (
                    <rect key={i} x={X(i) - bw / 2} y={Math.min(my(x.hist), 42)} width={bw} height={Math.abs(my(x.hist) - 42)} fill={x.hist >= 0 ? "hsl(var(--success) / 0.5)" : "hsl(var(--danger) / 0.5)"} />
                  ))}
                  <path d={m.map((x, i) => `${i ? "L" : "M"}${X(i)} ${my(x.macd)}`).join(" ")} stroke="#5ac8fa" fill="none" strokeWidth="1.2" />
                  <path d={m.map((x, i) => `${i ? "L" : "M"}${X(i)} ${my(x.signal)}`).join(" ")} stroke="#f5c451" fill="none" strokeWidth="1.2" />
                </>
              );
            })()}
          </g>
        )}
      </svg>
    </div>
  );
}

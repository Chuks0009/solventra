import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useId } from "react";

interface Props {
  data: { t: number; v: number; b?: number }[];
  height?: number;
  color?: string;
  benchmarkColor?: string;
  formatX?: (t: number) => string;
  formatY?: (v: number) => string;
  formatTip?: (v: number) => string;
  showAxes?: boolean;
  baseline?: number;
}

export function AreaChartPro({
  data,
  height = 260,
  color = "hsl(var(--success))",
  benchmarkColor = "hsl(var(--primary))",
  formatX = (t) => new Date(t).toLocaleDateString("en-US", { month: "short" }),
  formatY = (v) => v.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 }),
  formatTip = (v) => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  showAxes = true,
  baseline,
}: Props) {
  const id = useId().replace(/:/g, "");
  const hasB = data.some((d) => d.b != null);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 28, right: 6, left: showAxes ? -8 : 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.3} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
          <filter id={`g${id}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <CartesianGrid vertical={false} stroke="hsl(var(--grid-line))" />
        {showAxes && (
          <XAxis dataKey="t" tickFormatter={formatX} tickLine={false} axisLine={false} minTickGap={36} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} dy={8} />
        )}
        {showAxes && (
          <YAxis tickFormatter={formatY} tickLine={false} axisLine={false} width={52} domain={["auto", "auto"]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
        )}
        {baseline != null && <ReferenceLine y={baseline} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 4" strokeOpacity={0.5} />}
        <Tooltip
          cursor={{ stroke: "hsl(var(--muted-foreground))", strokeDasharray: "3 3", strokeOpacity: 0.6 }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <div className="rounded-md border border-border bg-surface-3/95 px-2 py-1 text-xs shadow-xl backdrop-blur">
                <div className="num font-medium">{formatTip(payload[0].payload.v)}</div>
                {hasB && payload[0].payload.b != null && <div className="num text-[11px] text-muted-foreground">Benchmark {formatTip(payload[0].payload.b)}</div>}
                <div className="text-[10px] text-muted-foreground">{new Date(payload[0].payload.t).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
              </div>
            ) : null
          }
        />
        {hasB && <Area type="monotone" dataKey="b" stroke={benchmarkColor} strokeWidth={1.4} strokeDasharray="4 4" fill="none" dot={false} isAnimationActive={false} />}
        <Area
          type="monotone"
          dataKey="v"
          stroke={color}
          strokeWidth={2}
          fill={`url(#a${id})`}
          filter={`url(#g${id})`}
          activeDot={{ r: 5, fill: "hsl(var(--background))", stroke: color, strokeWidth: 2 }}
          animationDuration={900}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

import { useMemo } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/** Coarse continent outlines as [lon, lat] rings: enough for a decorative dot map. */
const LAND: [number, number][][] = [
  // North America
  [[-168, 66], [-162, 71], [-140, 70], [-120, 74], [-95, 72], [-80, 73], [-62, 66], [-56, 52], [-66, 44], [-70, 41], [-76, 35], [-81, 31], [-80, 25], [-83, 29], [-90, 29], [-97, 26], [-97, 21], [-90, 21], [-87, 16], [-83, 10], [-79, 8], [-84, 9], [-92, 14], [-105, 20], [-110, 24], [-112, 29], [-117, 32], [-124, 40], [-124, 48], [-130, 55], [-140, 60], [-152, 59], [-165, 54], [-158, 58], [-165, 62]],
  // Greenland
  [[-73, 78], [-60, 82], [-30, 83], [-20, 80], [-20, 70], [-42, 60], [-50, 62], [-55, 70], [-73, 76]],
  // Iceland
  [[-24, 64], [-22, 66.4], [-14, 66.4], [-13, 64.5]],
  // South America
  [[-80, 9], [-72, 12], [-62, 11], [-52, 5], [-35, -5], [-39, -15], [-48, -26], [-58, -35], [-65, -42], [-68, -52], [-74, -52], [-73, -40], [-71, -20], [-76, -14], [-81, -5], [-78, 2]],
  // Eurasia
  [[-10, 36], [-9, 43], [-2, 44], [-4, 48], [2, 51], [8, 54], [8, 57], [5, 62], [14, 68], [25, 71], [40, 68], [60, 70], [80, 73], [100, 77], [120, 73], [140, 72], [160, 70], [180, 68], [180, 65], [170, 60], [160, 58], [156, 51], [142, 53], [140, 46], [130, 42], [127, 35], [122, 40], [118, 38], [122, 31], [120, 23], [110, 20], [108, 12], [105, 9], [100, 13], [100, 4], [104, 1], [98, 8], [97, 17], [92, 22], [88, 22], [80, 15], [78, 8], [72, 20], [67, 25], [57, 25], [57, 23], [52, 17], [44, 12], [38, 20], [34, 28], [35, 36], [27, 37], [26, 41], [23, 36], [20, 40], [16, 38], [12, 44], [8, 44], [3, 43], [-2, 37]],
  // Great Britain & Ireland
  [[-6, 50], [2, 51], [-2, 56], [-5, 58.6], [-6, 55]],
  [[-10, 51.5], [-6, 52], [-6, 55], [-10, 54.5]],
  // Africa
  [[-17, 21], [-10, 30], [-6, 36], [10, 37], [20, 32], [32, 31], [35, 28], [43, 12], [51, 12], [50, 2], [40, -10], [40, -16], [35, -24], [32, -29], [26, -34], [19, -35], [17, -29], [12, -17], [13, -6], [9, 0], [9, 4], [-8, 5], [-14, 10], [-17, 15]],
  // Madagascar
  [[44, -13], [50, -15], [48, -25], [44, -24]],
  // Japan
  [[130, 31], [136, 34], [141, 36], [142, 41], [145, 44], [141, 45], [139, 40], [133, 35]],
  // Indonesia & PNG
  [[95, 5], [105, -6], [115, -8], [125, -9], [134, -4], [141, -2], [150, -6], [147, -10], [141, -9], [130, -3], [118, 1], [110, 2], [104, 1], [98, 4]],
  // Philippines
  [[120, 18], [126, 8], [124, 6], [120, 12]],
  // Australia
  [[114, -22], [122, -18], [130, -12], [137, -12], [142, -11], [146, -19], [153, -26], [150, -37], [144, -39], [138, -35], [131, -31], [115, -34], [113, -26]],
  // New Zealand
  [[172, -35], [178, -38], [174, -41], [167, -46], [171, -44]],
];

const LAT_TOP = 80, LAT_BOT = -56;

function inside(lon: number, lat: number, ring: [number, number][]) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** lon/lat → SVG coords in a 360×(LAT_TOP-LAT_BOT) viewBox */
export const project = (lon: number, lat: number) => ({ x: lon + 180, y: LAT_TOP - lat });

export type MapPin = { lon: number; lat: number; label: string; sub?: string; tone?: "primary" | "success" };

export function WorldMap({ pins = [], arcs = false, step = 2.6, className }: { pins?: MapPin[]; arcs?: boolean; step?: number; className?: string }) {
  const dots = useMemo(() => {
    const out: { x: number; y: number }[] = [];
    for (let lat = LAT_TOP; lat >= LAT_BOT; lat -= step) {
      for (let lon = -180; lon <= 180; lon += step) {
        if (LAND.some((r) => inside(lon, lat, r))) out.push(project(lon, lat));
      }
    }
    return out;
  }, [step]);
  const H = LAT_TOP - LAT_BOT;
  const pp = pins.map((p) => ({ ...p, ...project(p.lon, p.lat) }));
  return (
    <div className={cn("relative w-full", className)}>
      <svg viewBox={`0 0 360 ${H}`} className="h-auto w-full overflow-visible">
        <defs>
          <linearGradient id="wm-arc" x1="0" x2="1"><stop offset="0" stopColor="hsl(var(--primary))" /><stop offset="1" stopColor="hsl(var(--success))" /></linearGradient>
        </defs>
        {dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={step * 0.28} fill="hsl(var(--muted-foreground))" opacity={0.32} />)}
        {arcs && pp.slice(1).map((p, i) => {
          const a = pp[0];
          const mx = (a.x + p.x) / 2, my = Math.min(a.y, p.y) - Math.abs(a.x - p.x) * 0.25 - 6;
          return (
            <g key={i}>
              <path d={`M${a.x},${a.y} Q${mx},${my} ${p.x},${p.y}`} fill="none" stroke="url(#wm-arc)" strokeWidth={0.5} opacity={0.35} />
              <path d={`M${a.x},${a.y} Q${mx},${my} ${p.x},${p.y}`} fill="none" stroke="url(#wm-arc)" strokeWidth={0.8} strokeDasharray="3 6" className="animate-dash" style={{ animationDuration: `${4 + i}s` }} />
            </g>
          );
        })}
      </svg>
      {pp.map((p, i) => (
        <motion.div
          key={p.label}
          initial={{ opacity: 0, scale: 0.6 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 + i * 0.07 }}
          className="absolute"
          style={{ left: `${(p.x / 360) * 100}%`, top: `${(p.y / H) * 100}%` }}
        >
          <span className={cn("absolute -left-2 -top-2 h-4 w-4 animate-ping rounded-full", p.tone === "success" ? "bg-success/50" : "bg-primary/50")} />
          <span className={cn("absolute -left-1.5 -top-1.5 h-3 w-3 rounded-full border-2 border-background", p.tone === "success" ? "bg-success" : "bg-primary")} />
          <div className="glass absolute left-3 top-[-30px] hidden whitespace-nowrap rounded-md px-2 py-1 text-[11px] leading-tight shadow-lg sm:block">
            <div className="font-medium">{p.label}</div>
            {p.sub && <div className="text-[10px] text-muted-foreground">{p.sub}</div>}
          </div>
        </motion.div>
      ))}
    </div>
  );
}

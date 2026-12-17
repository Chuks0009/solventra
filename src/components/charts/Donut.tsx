import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { ReactNode } from "react";

export function Donut({ data, size = 220, center }: { data: { name: string; value: number; color: string }[]; size?: number; center?: ReactNode }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data} dataKey="value" innerRadius={size * 0.36} outerRadius={size * 0.48} paddingAngle={2} stroke="none" cornerRadius={4} startAngle={90} endAngle={-270}>
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="rounded-md border border-border bg-popover px-2 py-1 text-xs shadow-xl">
                  <div className="font-medium">{payload[0].name}</div>
                  <div className="num text-muted-foreground">{((Number(payload[0].value) / total) * 100).toFixed(1)}%</div>
                </div>
              ) : null
            }
          />
        </PieChart>
      </ResponsiveContainer>
      {center && <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">{center}</div>}
    </div>
  );
}

"use client";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface TipProps {
  active?: boolean;
  label?: string | number;
  payload?: readonly { dataKey?: unknown; name?: unknown; value?: unknown; color?: string }[];
}

const AXIS = { stroke: "var(--chart-axis)", fontSize: 12, tickLine: false, axisLine: false } as const;

function ChartTooltip({
  active,
  payload,
  label,
  format,
}: TipProps & { format?: (v: number, key: string) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-background px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-foreground">{label}</p>
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2 text-muted-foreground">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          {String(p.name)}: <span className="font-medium text-foreground">{format ? format(Number(p.value), String(p.dataKey)) : String(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

export interface TrendPoint {
  label: string;
  value: number;
}

/** Single-series trend (one hue; the card title names the series, so no legend). */
export function TrendAreaChart({
  data,
  name,
  height = 260,
  valueFormat,
}: {
  data: TrendPoint[];
  name: string;
  height?: number;
  valueFormat?: "money" | "count";
}) {
  const fmt = (v: number) => (valueFormat === "money" ? v.toLocaleString() : String(v));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id={`fill-${name}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-mono)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--chart-mono)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" {...AXIS} minTickGap={24} />
        <YAxis {...AXIS} allowDecimals={false} width={56} />
        <Tooltip
          cursor={{ stroke: "var(--chart-axis)", strokeDasharray: "3 3" }}
          content={(p) => <ChartTooltip active={p.active} label={p.label as string} payload={p.payload as TipProps["payload"]} format={(v) => fmt(v)} />}
        />
        <Area
          type="monotone"
          dataKey="value"
          name={name}
          stroke="var(--chart-mono)"
          strokeWidth={2}
          fill={`url(#fill-${name})`}
          activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--background)" }}
          dot={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Single-series vertical bars. */
export function SimpleBarChart({ data, name, height = 240 }: { data: TrendPoint[]; name: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barCategoryGap={6}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" {...AXIS} minTickGap={16} />
        <YAxis {...AXIS} allowDecimals={false} width={56} />
        <Tooltip cursor={{ fill: "var(--muted)" }} content={(p) => <ChartTooltip active={p.active} label={p.label as string} payload={p.payload as TipProps["payload"]} format={(v) => v.toLocaleString()} />} />
        <Bar dataKey="value" name={name} fill="var(--chart-mono)" radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Two-series grouped bars (fixed categorical slots 1 and 2, legend always shown). */
export function GroupedBarChart({
  data,
  series,
  height = 240,
}: {
  data: Record<string, string | number>[];
  series: [{ key: string; name: string }, { key: string; name: string }];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={2}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" {...AXIS} />
        <YAxis {...AXIS} allowDecimals={false} width={56} />
        <Tooltip cursor={{ fill: "var(--muted)" }} content={(p) => <ChartTooltip active={p.active} label={p.label as string} payload={p.payload as TipProps["payload"]} />} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: "var(--muted-foreground)" }} />
        <Bar dataKey={series[0].key} name={series[0].name} fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={32} />
        <Bar dataKey={series[1].key} name={series[1].name} fill="var(--chart-2)" radius={[4, 4, 0, 0]} maxBarSize={32} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Ranked horizontal bars in plain HTML; values are always printed (no color-only identity). */
export function RankedBars({
  items,
  format = (v) => String(v),
  emptyText = "No data yet.",
}: {
  items: { label: string; value: number; sub?: string }[];
  format?: (v: number) => string;
  emptyText?: string;
}) {
  if (!items.length) return <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>;
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.label} className="group" title={`${i.label}: ${format(i.value)}${i.sub ? ` · ${i.sub}` : ""}`}>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="truncate font-medium">{i.label}</span>
            <span className="text-muted-foreground">
              {format(i.value)}
              {i.sub ? <span className="ml-2 text-xs">{i.sub}</span> : null}
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <div className="h-2 rounded-full bg-[var(--chart-mono)] transition-all group-hover:opacity-80" style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

"use client";
import {
  LabelList, Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart, ReferenceArea, ReferenceDot, ReferenceLine,
  ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis,
} from "recharts";
import { brl, brlShort, num, pct } from "@/lib/format";

export const S = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--s5)", "var(--s6)", "var(--s7)", "var(--s8)"];
const grid = <CartesianGrid stroke="var(--grid)" strokeDasharray="3 3" vertical={false} />;
const tip = { contentStyle: { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text)", fontSize: 12 }, labelStyle: { color: "var(--text)", fontWeight: 600 }, itemStyle: { color: "var(--text-2)" }, cursor: { fill: "var(--surface-2)", fillOpacity: 0.6 } };
const legend = <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-2)" }} iconType="circle" iconSize={8} />;
const axisProps = { stroke: "var(--axis)", tickLine: false, axisLine: false, fontSize: 11 } as const;
const brlFmt = (v: number) => brl(v);

function Box({ h = 300, children }: { h?: number; children: React.ReactElement }) {
  return <div style={{ width: "100%", height: h }}><ResponsiveContainer>{children}</ResponsiveContainer></div>;
}

/** Barras agrupadas genéricas (mesma unidade R$) */
export function GroupedBars({ data, x, series, h, money = true }: { data: any[]; x: string; series: { key: string; name: string }[]; h?: number; money?: boolean }) {
  return (
    <Box h={h}>
      <BarChart data={data} barGap={2} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        {grid}
        <XAxis dataKey={x} {...axisProps} interval="preserveStartEnd" />
        <YAxis {...axisProps} tickFormatter={money ? brlShort : (v) => num(v)} width={70} />
        <Tooltip {...tip} formatter={(v: number) => (money ? brl(v) : num(v))} />
        {series.length > 1 && legend}
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={S[i]} radius={[4, 4, 0, 0]} maxBarSize={36} />)}
      </BarChart>
    </Box>
  );
}

export function LinesChart({ data, x, series, h, money = true, dashedSecond }: { data: any[]; x: string; series: { key: string; name: string; color?: string }[]; h?: number; money?: boolean; dashedSecond?: boolean }) {
  return (
    <Box h={h}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        {grid}
        <XAxis dataKey={x} {...axisProps} interval="preserveStartEnd" minTickGap={16} />
        <YAxis {...axisProps} tickFormatter={money ? brlShort : (v) => num(v)} width={70} />
        <Tooltip {...tip} cursor={{ stroke: "var(--axis)", strokeDasharray: "3 3" }} formatter={(v: number) => (money ? brl(v) : num(v))} />
        {legend}
        {series.map((s, i) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color ?? S[i]} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }} strokeDasharray={dashedSecond && i === 1 ? "5 4" : undefined} />
        ))}
      </LineChart>
    </Box>
  );
}

/** Pareto em eixo único 0–100%: barra = participação do produto, linha = acumulado */
export function ParetoChart({ data }: { data: { name: string; revenue: number; cum: number; cls: string }[] }) {
  const total = data.reduce((s, d) => s + d.revenue, 0) || 1;
  const TOP = 15;
  const head = data.slice(0, TOP), rest = data.slice(TOP);
  const merged = rest.length ? [...head, { name: `Demais ${rest.length} produtos`, revenue: rest.reduce((s, d) => s + d.revenue, 0), cum: 100, cls: rest.some((r) => r.cls === "B") ? "B" : "C" }] : head;
  const rows = merged.map((d) => ({ ...d, share: (d.revenue / total) * 100, short: d.name.length > 14 ? d.name.slice(0, 13) + "…" : d.name }));
  const clsColor: Record<string, string> = { A: "var(--s1)", B: "var(--s4)", C: "var(--s5)" };
  return (
    <Box h={340}>
      <ComposedChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 40 }}>
        {grid}
        <XAxis dataKey="short" {...axisProps} angle={-40} textAnchor="end" interval={0} height={60} fontSize={10} />
        <YAxis {...axisProps} domain={[0, 100]} tickFormatter={(v) => `${v}%`} width={44} />
        <Tooltip {...tip} content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const d = payload[0].payload;
          return <div style={tip.contentStyle as React.CSSProperties} className="p-2"><b>{d.name}</b><div>Classe {d.cls} · {brl(d.revenue)}</div><div>Participação {pct(d.share)} · Acumulado {pct(d.cum)}</div></div>;
        }} />
        <ReferenceLine y={80} stroke="var(--axis)" strokeDasharray="4 4" label={{ value: "80%", position: "insideTopRight", fill: "var(--axis)", fontSize: 11 }} />
        <Bar dataKey="share" name="Participação na receita" radius={[3, 3, 0, 0]}>
          {rows.map((r, i) => <Cell key={i} fill={clsColor[r.cls]} />)}
        </Bar>
        <Line dataKey="cum" name="% acumulado" stroke="var(--text-2)" strokeWidth={2} dot={{ r: 3, fill: "var(--text-2)", stroke: "var(--surface)", strokeWidth: 1 }} type="monotone" />
        {legend}
      </ComposedChart>
    </Box>
  );
}

export function QuadrantScatter({ data, medX, medY }: { data: { name: string; x: number; y: number; z: number; cls: string }[]; medX: number; medY: number }) {
  const maxX = Math.max(...data.map((d) => d.x), 1) * 1.08, minY = Math.min(0, ...data.map((d) => d.y)), maxY = Math.max(...data.map((d) => d.y), 10) * 1.05;
  const groups = ["A", "B", "C"].map((c, i) => ({ c, color: S[[0, 3, 4][i]], rows: data.filter((d) => d.cls === c) }));
  return (
    <Box h={360}>
      <ScatterChart margin={{ top: 12, right: 16, left: 0, bottom: 12 }}>
        <CartesianGrid stroke="var(--grid)" strokeDasharray="3 3" />
        <ReferenceArea x1={medX} x2={maxX} y1={medY} y2={maxY} fill="var(--good)" fillOpacity={0.06} label={{ value: "★ Estrelas", position: "insideTopRight", fill: "var(--text-2)", fontSize: 11 }} />
        <ReferenceArea x1={0} x2={medX} y1={minY} y2={medY} fill="var(--crit)" fillOpacity={0.06} label={{ value: "Encalhados", position: "insideBottomLeft", fill: "var(--text-2)", fontSize: 11 }} />
        <XAxis type="number" dataKey="x" name="Giro" {...axisProps} domain={[0, maxX]} tickFormatter={(v) => `${num(v, 1)}x`} label={{ value: "Giro de estoque", position: "insideBottom", offset: -6, fill: "var(--axis)", fontSize: 11 }} />
        <YAxis type="number" dataKey="y" name="Margem" {...axisProps} domain={[minY, maxY]} tickFormatter={(v) => `${num(v)}%`} width={48} />
        <ZAxis type="number" dataKey="z" range={[60, 400]} />
        <ReferenceLine x={medX} stroke="var(--axis)" strokeDasharray="4 4" />
        <ReferenceLine y={medY} stroke="var(--axis)" strokeDasharray="4 4" />
        <Tooltip {...tip} cursor={{ strokeDasharray: "3 3" }} content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const d = payload[0].payload;
          return <div style={tip.contentStyle as React.CSSProperties} className="p-2"><b>{d.name}</b><div>Giro {num(d.x, 2)}x · Margem {pct(d.y)}</div><div>Receita {brl(d.z)} · Curva {d.cls}</div></div>;
        }} />
        {legend}
        {groups.map((g) => <Scatter key={g.c} name={`Curva ${g.c}`} data={g.rows} fill={g.color} fillOpacity={0.85} stroke="var(--surface)" strokeWidth={2} />)}
      </ScatterChart>
    </Box>
  );
}

export function Waterfall({ data }: { data: { name: string; base: number; value: number; kind: string; raw: number }[] }) {
  return (
    <Box h={320}>
      <BarChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
        {grid}
        <XAxis dataKey="name" {...axisProps} interval={0} fontSize={10} />
        <YAxis {...axisProps} tickFormatter={brlShort} width={72} />
        <Tooltip {...tip} content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const d = payload[0].payload;
          return <div style={tip.contentStyle as React.CSSProperties} className="p-2"><b>{d.name}</b><div>{brl(d.raw)}</div></div>;
        }} />
        <ReferenceLine y={0} stroke="var(--axis)" />
        <Bar dataKey="base" stackId="w" fill="transparent" isAnimationActive={false} />
        <Bar dataKey="value" stackId="w" radius={[4, 4, 0, 0]}>
          <LabelList dataKey="raw" position="top" fontSize={10} fill="var(--text-2)" formatter={(v: number) => brlShort(v)} />
          {data.map((d, i) => <Cell key={i} fill={d.kind === "total" ? (i === 0 ? "var(--s1)" : "var(--good)") : "var(--s8)"} />)}
        </Bar>
      </BarChart>
    </Box>
  );
}

export function BreakEvenArea({ data, breakEven, current }: { data: { faturamento: number; receita: number; custo: number }[]; breakEven: number; current: number }) {
  return (
    <Box h={320}>
      <AreaChart data={data} margin={{ top: 16, right: 16, left: 0, bottom: 8 }}>
        <defs>
          <linearGradient id="gRec" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--s1)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--s1)" stopOpacity={0.02} /></linearGradient>
          <linearGradient id="gCus" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--s2)" stopOpacity={0.3} /><stop offset="100%" stopColor="var(--s2)" stopOpacity={0.02} /></linearGradient>
        </defs>
        {grid}
        <XAxis dataKey="faturamento" type="number" domain={["dataMin", "dataMax"]} {...axisProps} tickFormatter={brlShort} />
        <YAxis {...axisProps} tickFormatter={brlShort} width={72} />
        <Tooltip {...tip} cursor={{ stroke: "var(--axis)", strokeDasharray: "3 3" }} labelFormatter={(v) => `Faturamento mensal: ${brl(Number(v), 0)}`} formatter={brlFmt} />
        {legend}
        <Area type="linear" dataKey="custo" name="Custo total" stroke="var(--s2)" strokeWidth={2} fill="url(#gCus)" />
        <Area type="linear" dataKey="receita" name="Receita total" stroke="var(--s1)" strokeWidth={2} fill="url(#gRec)" />
        <ReferenceLine x={breakEven} stroke="var(--text-2)" strokeDasharray="4 4" label={{ value: `Break-even ${brlShort(breakEven)}`, position: "insideTopLeft", fill: "var(--text-2)", fontSize: 11 }} />
        <ReferenceLine x={current} stroke="var(--good)" strokeDasharray="2 3" label={{ value: "Atual", position: "insideTopRight", fill: "var(--good)", fontSize: 11 }} />
        <ReferenceDot x={breakEven} y={breakEven} r={6} fill="var(--text)" stroke="var(--surface)" strokeWidth={2} />
      </AreaChart>
    </Box>
  );
}

export function Stacked100({ data, keys }: { data: any[]; keys: string[] }) {
  return (
    <Box h={320}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="20%">
        {grid}
        <XAxis dataKey="label" {...axisProps} />
        <YAxis {...axisProps} domain={[0, 100]} tickFormatter={(v) => `${v}%`} width={44} />
        <Tooltip {...tip} formatter={(v: number) => pct(v)} />
        {legend}
        {keys.map((k, i) => <Bar key={k} dataKey={k} stackId="a" fill={S[i % 8]} stroke="var(--surface)" strokeWidth={1} radius={i === keys.length - 1 ? [4, 4, 0, 0] : 0} />)}
      </BarChart>
    </Box>
  );
}

export function Histogram({ data }: { data: { faixa: string; clientes: number }[] }) {
  return (
    <Box h={280}>
      <BarChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
        {grid}
        <XAxis dataKey="faixa" {...axisProps} />
        <YAxis {...axisProps} width={44} />
        <Tooltip {...tip} formatter={(v: number) => [`${num(v)} clientes`, "Clientes"]} />
        <Bar dataKey="clientes" name="Clientes" radius={[4, 4, 0, 0]} label={{ position: "top", fontSize: 11, fill: "var(--text-2)" }}>
          {data.map((_, i) => <Cell key={i} fill={i < 2 ? "var(--seq-5)" : i < 4 ? "var(--seq-3)" : "var(--seq-2)"} />)}
        </Bar>
      </BarChart>
    </Box>
  );
}

/** Barra empilhada horizontal: composição do preço */
export function PriceComposition({ parts }: { parts: { name: string; value: number; color: string }[] }) {
  const row: any = { name: "Preço" };
  parts.forEach((p) => (row[p.name] = Math.max(0, p.value)));
  return (
    <Box h={60}>
      <BarChart data={[row]} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
        <XAxis type="number" hide domain={[0, "dataMax"]} />
        <YAxis type="category" dataKey="name" hide />
        <Tooltip {...tip} formatter={brlFmt} />
        {parts.map((p, i) => <Bar key={p.name} dataKey={p.name} stackId="p" fill={p.color} stroke="var(--surface)" strokeWidth={2} radius={i === 0 ? [4, 0, 0, 4] : i === parts.length - 1 ? [0, 4, 4, 0] : 0} barSize={34} />)}
      </BarChart>
    </Box>
  );
}

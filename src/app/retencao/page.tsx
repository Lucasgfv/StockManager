import { HeartHandshake, UserMinus, Repeat, Clock, ShieldCheck } from "lucide-react";
import { getSnapshot } from "@/data/repository";
import { retention } from "@/services/analytics";
import { parsePeriod, type SP } from "@/lib/period";
import { num, pct } from "@/lib/format";
import { ChartCard, Diagnostics, Kpi, PageHeader } from "@/components/ui";
import { Histogram } from "@/components/charts";

export const dynamic = "force-dynamic";

function heat(v: number) {
  const steps = ["var(--seq-0)", "var(--seq-1)", "var(--seq-2)", "var(--seq-3)", "var(--seq-4)", "var(--seq-5)", "var(--seq-6)", "var(--seq-7)"];
  const i = Math.min(7, Math.floor(v / 6));
  return { background: steps[i], color: i >= 5 ? "var(--ink-hi)" : "var(--ink-lo)" };
}

export default async function Retencao({ searchParams }: { searchParams: Promise<SP> }) {
  const p = parsePeriod(await searchParams);
  const r = retention(getSnapshot(), p);
  return (
    <>
      <PageHeader title="Retenção de Clientes" subtitle={`Fidelidade e recompra · ${p.label}`} icon={HeartHandshake} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Churn rate" value={pct(r.churn)} level={r.churn > 50 ? "danger" : r.churn > 30 ? "warning" : "success"} hint={`${num(r.churned)} de ${num(r.base)} clientes ativos`} icon={UserMinus} formula="Ativos (90d antes) sem compra no período ÷ Ativos" />
        <Kpi label="Taxa de retenção" value={pct(r.retentionRate)} icon={ShieldCheck} formula="100% − Churn" />
        <Kpi label="Frequência média" value={`${num(r.avgInterval)} dias`} hint="Intervalo médio entre compras" icon={Repeat} />
        <Kpi label="Recência média" value={`${num(r.avgRecency)} dias`} hint="Desde a última compra (clientes 12m)" icon={Clock} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <ChartCard title="Cohort de recompra" subtitle="% de cada safra (mês da 1ª compra) que comprou novamente no mês N" className="overflow-x-auto xl:col-span-2">
          <table className="w-full min-w-[560px] border-separate border-spacing-[2px] text-xs">
            <thead><tr><th className="p-2 text-left muted">Safra</th><th className="p-2 text-right muted">Clientes</th>{[1, 2, 3, 4, 5, 6].map((m) => <th key={m} className="p-2 muted">Mês {m}</th>)}</tr></thead>
            <tbody>
              {r.cohorts.map((c) => (
                <tr key={c.cohort}>
                  <td className="p-2 font-medium">{c.cohort}</td>
                  <td className="p-2 text-right tabular-nums">{c.size}</td>
                  {c.values.map((v, i) => v === null
                    ? <td key={i} className="rounded p-2 text-center muted" style={{ background: "var(--surface-2)" }}>—</td>
                    : <td key={i} className="rounded p-2 text-center tabular-nums" style={heat(v)} title={`${c.cohort} · mês ${i + 1}: ${pct(v)}`}>{pct(v, 0)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </ChartCard>
        <ChartCard title="Dias desde a última compra" subtitle="Clientes com compra nos últimos 12 meses">
          <Histogram data={r.hist} />
        </ChartCard>
      </div>
      <div className="mt-4"><Diagnostics items={r.insights} /></div>
    </>
  );
}

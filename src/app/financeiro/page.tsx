import { Wallet, Banknote, Timer, Percent, AlertCircle } from "lucide-react";
import { getSnapshot } from "@/data/repository";
import { finance } from "@/services/analytics";
import { parsePeriod, type SP } from "@/lib/period";
import { brl, num, pct } from "@/lib/format";
import { ChartCard, Diagnostics, Kpi, PageHeader } from "@/components/ui";
import { LinesChart, Waterfall } from "@/components/charts";

export const dynamic = "force-dynamic";

export default async function Financeiro({ searchParams }: { searchParams: Promise<SP> }) {
  const p = parsePeriod(await searchParams);
  const f = finance(getSnapshot(), p);
  return (
    <>
      <PageHeader title="Saúde Financeira e Liquidez" subtitle={`Foco em caixa · ${p.label}`} icon={Wallet} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Fluxo de caixa operacional" value={brl(f.netCash, 0)} level={f.netCash >= 0 ? "success" : "danger"} hint={`Entradas ${brl(f.cashIn, 0)} · Saídas ${brl(f.cashOut, 0)}`} icon={Banknote} formula="Entradas efetivadas − Saídas efetivadas" />
        <Kpi label="Ciclo financeiro" value={`${num(f.cycle)} dias`} level={f.cycle > 30 ? "danger" : f.cycle > 0 ? "warning" : "success"} hint={`PME ${num(f.pme)} + PMR ${num(f.pmr)} − PMP ${num(f.pmp)}`} icon={Timer} formula="PME + PMR − PMP" />
        <Kpi label="Margem de contribuição" value={brl(f.contribution, 0)} hint={`${pct(f.contributionPct)} da receita`} icon={Percent} formula="Receita − (Custos variáveis + Impostos variáveis)" />
        <Kpi label="Inadimplência" value={pct(f.delinquency, 2)} level={f.delinquency > 2 ? "danger" : "success"} hint={`${f.overdueCount} títulos · ${brl(f.overdueValue, 0)}`} icon={AlertCircle} formula="(Títulos vencidos ÷ Total faturado) × 100" />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <ChartCard title="Entradas vs. Saídas de caixa" subtitle={p.days <= 62 ? "Diário" : p.days <= 200 ? "Semanal" : "Mensal"}>
          <LinesChart data={f.timeline} x="label" series={[{ key: "entradas", name: "Entradas", color: "var(--s1)" }, { key: "saidas", name: "Saídas", color: "var(--s2)" }]} />
        </ChartCard>
        <ChartCard title="Cascata de resultado" subtitle="Da receita bruta ao resultado líquido do período">
          <Waterfall data={f.waterfall} />
        </ChartCard>
      </div>
      <div className="mt-4"><Diagnostics items={f.insights} /></div>
    </>
  );
}

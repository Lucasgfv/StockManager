import { TrendingUp, Receipt, CalendarRange, CalendarDays, MousePointerClick, Shapes } from "lucide-react";
import { getSnapshot } from "@/data/repository";
import { commercial } from "@/services/analytics";
import { parsePeriod, type SP } from "@/lib/period";
import { brl, num, pct } from "@/lib/format";
import { ChartCard, Diagnostics, Kpi, PageHeader } from "@/components/ui";
import { LinesChart, Stacked100 } from "@/components/charts";

export const dynamic = "force-dynamic";

export default async function Comercial({ searchParams }: { searchParams: Promise<SP> }) {
  const p = parsePeriod(await searchParams);
  const c = commercial(getSnapshot(), p);
  const sign = (n: number) => `${n >= 0 ? "+" : ""}${pct(n)}`;
  return (
    <>
      <PageHeader title="Performance Comercial" subtitle={`Vendas e mix · ${p.label}`} icon={TrendingUp} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi label="Ticket médio" value={brl(c.ticket)} hint={`${num(c.orders)} pedidos · ${brl(c.revenue, 0)}`} icon={Receipt} formula="Receita ÷ Nº de pedidos" />
        <Kpi label="Variação YoY" value={sign(c.yoy)} level={c.yoy >= 0 ? "success" : "danger"} hint="vs. mesmo período do ano anterior" icon={CalendarRange} />
        <Kpi label="Variação MoM" value={sign(c.mom)} level={c.mom >= 0 ? "success" : c.mom > -5 ? "warning" : "danger"} hint={`${brl(c.rLast, 0)} vs ${brl(c.rPrev, 0)}`} icon={CalendarDays} formula="Último mês fechado vs. anterior" />
        <Kpi label="Taxa de conversão" value={pct(c.conversion)} hint={`${num(c.leads)} leads no período`} icon={MousePointerClick} formula="Pedidos ÷ Leads × 100" />
        <Kpi label="Mix de produtos" value={`${c.soldCount} SKUs`} hint={`${pct(c.mix, 0)} do catálogo vendido · líder: ${c.catRevenue[0]?.name ?? "—"}`} icon={Shapes} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <ChartCard title="Vendas: últimos 12 meses vs. ano anterior" subtitle="Mês a mês · tracejado = ano anterior">
          <LinesChart data={c.yoyLines} x="label" series={[{ key: "atual", name: "Últimos 12 meses" }, { key: "anterior", name: "Ano anterior", color: "var(--muted)" }]} dashedSecond />
        </ChartCard>
        <ChartCard title="Participação por categoria na receita" subtitle="Barras empilhadas 100% por mês">
          <Stacked100 data={c.mixData} keys={c.cats} />
        </ChartCard>
      </div>
      <div className="mt-4"><Diagnostics items={c.insights} /></div>
    </>
  );
}

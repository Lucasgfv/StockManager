import { Rocket, UserPlus, Crown, Scale, Target } from "lucide-react";
import { getSnapshot } from "@/data/repository";
import { expansion } from "@/services/analytics";
import { parsePeriod, type SP } from "@/lib/period";
import { brl, num } from "@/lib/format";
import { ChartCard, Diagnostics, Kpi, PageHeader } from "@/components/ui";
import { BreakEvenArea, GroupedBars } from "@/components/charts";

export const dynamic = "force-dynamic";

export default async function Expansao({ searchParams }: { searchParams: Promise<SP> }) {
  const p = parsePeriod(await searchParams);
  const e = expansion(getSnapshot(), p);
  return (
    <>
      <PageHeader title="Expansão e Escala" subtitle={`Rentabilidade de aquisição · ${p.label}`} icon={Rocket} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="CAC" value={brl(e.cac)} hint={`${brl(e.spend, 0)} ÷ ${num(e.newCustomers)} novos clientes`} icon={UserPlus} formula="Investimento em marketing ÷ Novos clientes" />
        <Kpi label="LTV" value={brl(e.ltv)} hint={`Vida média ${num(e.lifetime, 1)} meses`} icon={Crown} formula="Ticket × Freq./mês × Margem bruta × Vida (meses)" />
        <Kpi label="LTV / CAC" value={`${num(e.ratio, 1)}x`} level={e.ratio < 3 ? "danger" : "success"} hint={e.ratio < 3 ? "Abaixo de 3x" : "Saudável (≥ 3x)"} icon={Scale} />
        <Kpi label="Ponto de equilíbrio" value={`${brl(e.breakEven, 0)}/mês`} level={e.revMonthly >= e.breakEven ? "success" : "danger"} hint={`Faturamento atual ${brl(e.revMonthly, 0)}/mês`} icon={Target} formula="Custos fixos ÷ Índice de margem de contribuição" />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <ChartCard title="Receita vs. investimento por canal" subtitle="Mesma escala em R$ · CAC por canal na tabela abaixo">
          <GroupedBars data={e.channels} x="name" series={[{ key: "receita", name: "Receita" }, { key: "investimento", name: "Investimento (CAC total)" }]} />
        </ChartCard>
        <ChartCard title="Break-even: receita × custo total" subtitle="Custo total = fixos + variáveis proporcionais ao faturamento">
          <BreakEvenArea data={e.beCurve} breakEven={e.breakEven} current={e.revMonthly} />
        </ChartCard>
      </div>
      <section className="card mt-4 overflow-x-auto">
        <h2 className="mb-2 font-semibold">Eficiência por canal</h2>
        <table className="tbl min-w-[600px]">
          <thead><tr><th>Canal</th><th className="text-right">Receita</th><th className="text-right">Investimento</th><th className="text-right">Novos clientes</th><th className="text-right">CAC</th><th className="text-right">ROAS</th></tr></thead>
          <tbody>{e.channels.map((c) => <tr key={c.name}><td>{c.name}</td><td className="text-right tabular-nums">{brl(c.receita, 0)}</td><td className="text-right tabular-nums">{brl(c.investimento, 0)}</td><td className="text-right tabular-nums">{num(c.novos)}</td><td className="text-right tabular-nums">{brl(c.cac)}</td><td className="text-right tabular-nums">{num(c.roas, 1)}x</td></tr>)}</tbody>
        </table>
      </section>
      <div className="mt-4"><Diagnostics items={e.insights} /></div>
    </>
  );
}

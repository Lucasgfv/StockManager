import { Boxes, RefreshCw, CalendarClock, PieChart, Gem } from "lucide-react";
import { getSnapshot } from "@/data/repository";
import { inventoryIntel } from "@/services/analytics";
import { parsePeriod, type SP } from "@/lib/period";
import { brl, num, pct } from "@/lib/format";
import { ChartCard, Diagnostics, Kpi, PageHeader } from "@/components/ui";
import { ParetoChart, QuadrantScatter } from "@/components/charts";

export const dynamic = "force-dynamic";

export default async function Estoque({ searchParams }: { searchParams: Promise<SP> }) {
  const p = parsePeriod(await searchParams);
  const d = inventoryIntel(getSnapshot(), p);
  const top = [...d.stats].sort((a, b) => b.stockValue - a.stockValue).slice(0, 8);
  return (
    <>
      <PageHeader title="Inteligência de Estoque" subtitle={`Indicadores operacionais · ${p.label}`} icon={Boxes} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Giro de estoque" value={`${num(d.turnover, 2)}x`} hint={`Anualizado: ${num(d.turnover * (365 / p.days), 1)}x`} icon={RefreshCw} formula="CMV ÷ Estoque médio" />
        <Kpi label="Cobertura de estoque" value={`${num(d.coverage)} dias`} level={d.coverage > 120 ? "warning" : d.coverage < 20 ? "danger" : "success"} icon={CalendarClock} formula="Estoque atual ÷ Média de vendas diárias" />
        <Kpi label="Curva ABC" value={`${d.abc[0].count} · ${d.abc[1].count} · ${d.abc[2].count}`} hint={`A = ${pct(d.abc[0].share)} da receita`} icon={PieChart} formula="A ≤ 80% · B 80–95% · C 95–100%" />
        <Kpi label="GMROI" value={num(d.gmroi, 2)} level={d.gmroi >= 2 ? "success" : "warning"} hint={`Lucro bruto ${brl(d.gross, 0)}`} icon={Gem} formula="Lucro bruto ÷ Custo médio do estoque" />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <ChartCard title="Giro × Margem por produto" subtitle="Quadrante superior direito = estrelas; inferior esquerdo = encalhados. Tamanho = receita. Linhas = medianas.">
          <QuadrantScatter data={d.scatter} medX={d.medTurn} medY={d.medMargin} />
        </ChartCard>
        <ChartCard title="Pareto de faturamento" subtitle="Participação de cada produto na receita e % acumulado · cor = classe ABC">
          <ParetoChart data={d.pareto} />
        </ChartCard>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <section className="card overflow-x-auto xl:col-span-2">
          <h2 className="mb-2 font-semibold">Maior capital imobilizado</h2>
          <table className="tbl min-w-[640px]">
            <thead><tr><th>Produto</th><th className="text-right">Estoque</th><th className="text-right">Valor (custo)</th><th className="text-right">Giro</th><th className="text-right">Cobertura</th><th className="text-right">Margem</th></tr></thead>
            <tbody>{top.map((s) => <tr key={s.id}><td>{s.name}</td><td className="text-right tabular-nums">{num(s.stockQty)}</td><td className="text-right tabular-nums">{brl(s.stockValue, 0)}</td><td className="text-right tabular-nums">{num(s.turnover, 2)}x</td><td className="text-right tabular-nums">{Number.isFinite(s.coverage) ? `${num(s.coverage)}d` : "∞"}</td><td className="text-right tabular-nums">{pct(s.margin)}</td></tr>)}</tbody>
          </table>
        </section>
        <section className="card">
          <h2 className="mb-2 font-semibold">Resumo Curva ABC</h2>
          <ul className="flex flex-col gap-3">
            {d.abc.map((a, i) => (
              <li key={a.cls}>
                <div className="flex justify-between text-sm"><span><b>Classe {a.cls}</b> · {a.count} produtos</span><span className="tabular-nums">{pct(a.share)}</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full" style={{ width: `${a.share}%`, background: ["var(--s1)", "var(--s4)", "var(--s5)"][i] }} /></div>
                <div className="text-xs muted">{brl(a.revenue, 0)}</div>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="mt-4"><Diagnostics items={d.insights} /></div>
    </>
  );
}

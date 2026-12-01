import Link from "next/link";
import { Boxes, LayoutDashboard, ShoppingCart, Package, Truck, FileWarning, ArrowRight } from "lucide-react";
import { getSnapshot } from "@/data/repository";
import { home } from "@/services/analytics";
import { parsePeriod, type SP } from "@/lib/period";
import { brl, num } from "@/lib/format";
import { ChartCard, Diagnostics, Kpi, PageHeader, StatusPill } from "@/components/ui";
import { GroupedBars } from "@/components/charts";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<SP> }) {
  const p = parsePeriod(await searchParams);
  const h = home(getSnapshot(), p);
  return (
    <>
      <PageHeader title="Visão Executiva" subtitle={`Panorama do negócio · ${p.label}`} icon={LayoutDashboard} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi label="Estoque total" value={`${num(h.stockUnits)} un`} hint={<>Valor a custo: <b>{brl(h.stockValue, 0)}</b></>} icon={Boxes} />
        <Kpi label="Vendas · 6 meses" value={brl(h.sales6, 0)} hint={`${num(h.orders6)} pedidos`} icon={ShoppingCart} />
        <Kpi label="Vendidos no mês atual" value={`${num(h.unitsMonth)} un`} hint={`Mês anterior: ${num(h.unitsPrevMonth)} un`} icon={Package} />
        <Kpi label="Fornecedores ativos" value={num(h.activeSuppliers)} hint="Com compras nos últimos 6 meses" icon={Truck} />
        <Link href="/entrada" className="block">
          <Kpi label="Pendentes de nota" value={num(h.pendingCount)} level={h.pendingCount ? "warning" : "success"} hint={<>{brl(h.pendingValue, 0)} sem NF <ArrowRight size={12} /></>} icon={FileWarning} />
        </Link>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <ChartCard title="Entradas vs. Saídas de estoque" subtitle="Valor a custo por mês (compras recebidas × custo das mercadorias vendidas)" className="xl:col-span-2">
          <GroupedBars data={h.flow} x="label" series={[{ key: "entradas", name: "Entradas (compras)" }, { key: "saidas", name: "Saídas (CMV)" }]} />
        </ChartCard>
        <ChartCard title="Saúde do negócio" subtitle="Resumo por área">
          <ul className="flex flex-col gap-3">
            {h.health.map((x) => (
              <li key={x.area}>
                <Link href={x.href} className="flex items-center justify-between gap-3 rounded-lg border p-3 hover:bg-[var(--surface-2)]" style={{ borderColor: "var(--border)" }}>
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold">{x.area} <StatusPill level={x.status} /></div>
                    <div className="text-xs muted">{x.detail}</div>
                  </div>
                  <div className="text-right text-sm font-bold tabular-nums">{x.value}</div>
                </Link>
              </li>
            ))}
          </ul>
        </ChartCard>
      </div>
      <div className="mt-4"><Diagnostics items={h.insights} /></div>
    </>
  );
}

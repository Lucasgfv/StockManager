import { Trophy } from "lucide-react";
import { getSnapshot } from "@/data/repository";
import { ranking, type Insight } from "@/services/analytics";
import { parsePeriod, type SP } from "@/lib/period";
import { brl } from "@/lib/format";
import { Diagnostics, PageHeader } from "@/components/ui";
import RankingTable from "./table";

export const dynamic = "force-dynamic";

export default async function Ranking({ searchParams }: { searchParams: Promise<SP> }) {
  const p = parsePeriod(await searchParams);
  const rows = ranking(getSnapshot(), p);
  const count = (b: string) => rows.filter((r) => r.badge === b).length;
  const stuck = rows.filter((r) => r.badge === "Encalhado");
  const stars = rows.filter((r) => r.badge === "Estrela");
  const insights: Insight[] = [
    { level: "success", title: `${stars.length} produto(s) Estrela`, text: `Alta demanda e alta margem: ${stars.slice(0, 4).map((s) => s.name).join(", ")}. Garanta estoque de segurança e destaque em vitrine/anúncios.` },
    { level: stuck.length ? "danger" : "success", title: `${stuck.length} produto(s) Encalhado(s)`, text: stuck.length ? `${brl(stuck.reduce((s, r) => s + r.stockValue, 0))} imobilizados em ${stuck.slice(0, 3).map((s) => s.name).join(", ")}. Faça queima com desconto progressivo ou combos com itens Estrela.` : "Nenhum item parado." },
    { level: "warning", title: `${count("Atenção")} produto(s) em Atenção`, text: "Baixo giro: reduza lote de compra e teste reposicionamento de preço na Calculadora." },
    { level: "info", title: "Como o rating é calculado", text: "Rating = 35% frequência de saída (nº de pedidos) + 35% volume vendido + 30% margem bruta, normalizados de 0 a 100. Itens sem venda há mais de 60 dias recebem penalidade." },
  ];
  return (
    <>
      <PageHeader title="Ranking de Produtos" subtitle={`Score de demanda e giro · ${p.label}`} icon={Trophy} />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["Estrela", "⭐"], ["Giro Rápido", "⚡"], ["Atenção", "⚠️"], ["Encalhado", "🧊"]].map(([b, e]) => (
          <div key={b} className="card"><div className="text-xs muted">{e} {b}</div><div className="text-2xl font-bold">{count(b)}</div></div>
        ))}
      </div>
      <RankingTable rows={rows.map((r) => ({ rank: r.rank, id: r.id, sku: r.sku, name: r.name, category: r.category, orders: r.orders, qty: r.qty, revenue: r.revenue, margin: r.margin, stockQty: r.stockQty, coverage: r.coverage, score: r.score, badge: r.badge, freqScore: r.freqScore, volScore: r.volScore, marginScore: r.marginScore, daysSinceLastSale: r.daysSinceLastSale }))} />
      <div className="mt-4"><Diagnostics items={insights} /></div>
    </>
  );
}

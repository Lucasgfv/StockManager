"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, Calculator, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { brl, num, pct } from "@/lib/format";

type Row = { rank: number; id: number; sku: string; name: string; category: string; orders: number; qty: number; revenue: number; margin: number; stockQty: number; coverage: number; score: number; badge: string; freqScore: number; volScore: number; marginScore: number; daysSinceLastSale: number };
const BADGE: Record<string, { label: string; color: string }> = {
  Estrela: { label: "⭐ Estrela", color: "var(--s3)" }, "Giro Rápido": { label: "⚡ Giro Rápido", color: "var(--s1)" },
  Atenção: { label: "⚠️ Atenção", color: "var(--warn)" }, Encalhado: { label: "🧊 Encalhado", color: "var(--crit)" }, Regular: { label: "Regular", color: "var(--muted)" },
};
const PAGE = 12;

export default function RankingTable({ rows }: { rows: Row[] }) {
  const [q, setQ] = useState(""), [badge, setBadge] = useState(""), [cat, setCat] = useState(""), [page, setPage] = useState(0);
  const [sort, setSort] = useState<{ k: keyof Row; dir: 1 | -1 }>({ k: "score", dir: -1 });
  const cats = [...new Set(rows.map((r) => r.category))].sort();
  const filtered = useMemo(() => rows
    .filter((r) => (!q || `${r.name} ${r.sku}`.toLowerCase().includes(q.toLowerCase())) && (!badge || r.badge === badge) && (!cat || r.category === cat))
    .sort((a, b) => ((a[sort.k] as number) > (b[sort.k] as number) ? 1 : -1) * sort.dir), [rows, q, badge, cat, sort]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const view = filtered.slice(page * PAGE, page * PAGE + PAGE);
  const th = (k: keyof Row, l: string, right = true) => (
    <th className={right ? "text-right" : ""}><button className="inline-flex items-center gap-1" onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : -1 }))}>{l}<ArrowUpDown size={11} /></button></th>
  );
  return (
    <section className="card">
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1"><Search size={14} className="absolute left-3 top-3 muted" /><input className="input pl-8" placeholder="Buscar produto ou SKU" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} /></div>
        <select className="input !w-auto" value={badge} onChange={(e) => { setBadge(e.target.value); setPage(0); }}><option value="">Todos os badges</option>{Object.keys(BADGE).map((b) => <option key={b}>{b}</option>)}</select>
        <select className="input !w-auto" value={cat} onChange={(e) => { setCat(e.target.value); setPage(0); }}><option value="">Todas as categorias</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <div className="overflow-x-auto">
        <table className="tbl min-w-[960px]">
          <thead><tr>{th("rank", "#", false)}<th>Produto</th>{th("score", "Rating")}<th>Badge</th>{th("orders", "Pedidos")}{th("qty", "Unid.")}{th("revenue", "Receita")}{th("margin", "Margem")}{th("stockQty", "Estoque")}{th("coverage", "Cobertura")}<th /></tr></thead>
          <tbody>
            {view.map((r) => (
              <tr key={r.id}>
                <td className="tabular-nums muted">{r.rank}</td>
                <td className="min-w-[220px]"><div className="font-medium">{r.name}</div><div className="text-[11px] muted">{r.sku} · {r.category}</div></td>
                <td className="text-right">
                  <div className="flex items-center justify-end gap-2" title={`Frequência ${r.freqScore} · Volume ${r.volScore} · Margem ${r.marginScore}`}>
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full" style={{ width: `${r.score}%`, background: "var(--s1)" }} /></div>
                    <b className="w-7 tabular-nums">{r.score}</b>
                  </div>
                </td>
                <td><span className="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium" style={{ color: BADGE[r.badge].color, background: `color-mix(in srgb, ${BADGE[r.badge].color} 12%, transparent)` }}>{BADGE[r.badge].label}</span></td>
                <td className="text-right tabular-nums">{num(r.orders)}</td>
                <td className="text-right tabular-nums">{num(r.qty)}</td>
                <td className="text-right tabular-nums">{brl(r.revenue, 0)}</td>
                <td className="text-right tabular-nums">{pct(r.margin)}</td>
                <td className="text-right tabular-nums">{num(r.stockQty)}</td>
                <td className="text-right tabular-nums">{r.coverage < 0 ? "∞" : `${num(r.coverage)}d`}</td>
                <td><Link href={`/precificacao?produto=${r.id}`} title="Abrir na calculadora" className="muted hover:text-brand-600"><Calculator size={16} /></Link></td>
              </tr>
            ))}
            {!view.length && <tr><td colSpan={11} className="text-center muted">Nenhum produto encontrado.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between text-sm">
        <span className="muted">{filtered.length} produto(s)</span>
        <div className="flex items-center gap-2">
          <button className="btn-ghost !px-2 !py-1" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Página anterior"><ChevronLeft size={16} /></button>
          <span className="tabular-nums">{page + 1} / {pages}</span>
          <button className="btn-ghost !px-2 !py-1" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Próxima página"><ChevronRight size={16} /></button>
        </div>
      </div>
    </section>
  );
}

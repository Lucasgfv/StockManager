"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertOctagon, CheckCircle2, History, Loader2, RotateCcw, Save } from "lucide-react";
import clsx from "clsx";
import { brl, dateBR, num, pct } from "@/lib/format";
import { PriceComposition } from "@/components/charts";

type Base = {
  fixedPct: number; fixedMonthly: number; revMonthly: number; settings: { taxRate: number; cardFeeRate: number; commissionRate: number; desiredMargin: number };
  products: { id: number; name: string; sku: string; category: string; salePrice: number; avgCost: number; realCost: number; costSource: string; revenueShare: number; monthlyUnits: number }[];
};
type Hist = { id: number; oldPrice: number; newPrice: number; reason: string | null; createdAt: string };

export default function PricingClient({ base, initialId }: { base: Base; initialId?: number }) {
  const router = useRouter();
  const [pid, setPid] = useState<number>(initialId ?? base.products[0]?.id);
  const prod = base.products.find((p) => p.id === pid)!;
  const [cost, setCost] = useState(prod.realCost);
  const [fixed, setFixed] = useState(Number(base.fixedPct.toFixed(2)));
  const [tax, setTax] = useState(base.settings.taxRate);
  const [fee, setFee] = useState(base.settings.cardFeeRate);
  const [comm, setComm] = useState(base.settings.commissionRate);
  const [profit, setProfit] = useState(base.settings.desiredMargin);
  const [current, setCurrent] = useState(prod.salePrice);
  const [hist, setHist] = useState<Hist[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    setCost(Number(prod.realCost.toFixed(2))); setCurrent(prod.salePrice); setMsg("");
    fetch(`/api/products/${prod.id}/price`).then((r) => r.json()).then((j) => setHist(j.history));
  }, [prod.id]); // eslint-disable-line

  const c = useMemo(() => {
    const totalPct = fixed + tax + fee + comm + profit;
    const over = totalPct >= 100;
    const suggested = over ? NaN : cost / (1 - totalPct / 100);
    const varPct = tax + fee + comm;
    const evalPrice = (price: number) => {
      const variable = price * (varPct / 100);
      const fixedAlloc = price * (fixed / 100);
      const mc = price - cost - variable;
      const net = mc - fixedAlloc;
      return { variable, fixedAlloc, mc, mcPct: price ? (mc / price) * 100 : 0, net, netPct: price ? (net / price) * 100 : 0 };
    };
    const sug = over ? null : evalPrice(suggested);
    const cur = evalPrice(current);
    const fixedForItem = base.fixedMonthly * (prod.revenueShare || 1 / base.products.length);
    const bePrice = over ? current : suggested;
    const beUnits = (sug?.mc ?? cur.mc) > 0 ? fixedForItem / (over ? cur.mc : sug!.mc) : Infinity;
    const markup = over ? NaN : suggested / cost;
    return { totalPct, over, suggested, sug, cur, fixedForItem, beUnits, bePrice, markup, varPct };
  }, [cost, fixed, tax, fee, comm, profit, current, prod, base]);

  async function apply() {
    if (!c.sug) return;
    setBusy(true);
    const price = Math.round(c.suggested * 100) / 100;
    const r = await fetch(`/api/products/${prod.id}/price`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ price, reason: `Markup divisor: CF ${fixed}% + Imp ${tax}% + Taxas ${fee}% + Com ${comm}% + Lucro ${profit}%` }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setMsg(j.error);
    setCurrent(price); setHist((h) => [j.history, ...h]); setMsg(`Preço atualizado para ${brl(price)} e reajuste registrado no histórico.`);
    router.refresh();
  }

  const field = (label: string, v: number, set: (n: number) => void, hint?: string) => (
    <div>
      <label className="label">{label}</label>
      <div className="relative"><input className="input pr-8" type="number" step="0.1" min={0} value={v} onChange={(e) => set(Number(e.target.value))} /><span className="absolute right-3 top-2 text-sm muted">%</span></div>
      {hint && <p className="mt-1 text-[11px] muted">{hint}</p>}
    </div>
  );
  const parts = c.sug ? [
    { name: "Custo do produto", value: cost, color: "var(--s1)" },
    { name: "Despesas fixas", value: c.sug.fixedAlloc, color: "var(--s4)" },
    { name: "Impostos/Taxas/Comissão", value: c.sug.variable, color: "var(--s2)" },
    { name: "Lucro líquido", value: c.sug.net, color: "var(--s3)" },
  ] : [];

  return (
    <div className="grid gap-4 xl:grid-cols-5">
      <section className="card flex flex-col gap-4 xl:col-span-2">
        <div>
          <label className="label">Produto</label>
          <select className="input" value={pid} onChange={(e) => setPid(Number(e.target.value))}>
            {base.products.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Custo unitário real (R$)</label>
            <input className="input" type="number" step="0.01" value={cost} onChange={(e) => setCost(Number(e.target.value))} />
            <p className="mt-1 text-[11px] muted">{prod.costSource}</p>
          </div>
          <div>
            <label className="label">Preço de venda atual (R$)</label>
            <input className="input" type="number" step="0.01" value={current} onChange={(e) => setCurrent(Number(e.target.value))} />
            <p className="mt-1 text-[11px] muted">Cadastro: {brl(prod.salePrice)}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field("Custo fixo (rateio)", fixed, setFixed, `Auto: ${brl(base.fixedMonthly, 0)} ÷ ${brl(base.revMonthly, 0)} = ${pct(base.fixedPct, 2)}`)}
          {field("Impostos sobre venda", tax, setTax)}
          {field("Taxas cartão/marketplace", fee, setFee)}
          {field("Comissões", comm, setComm)}
          {field("Lucro líquido desejado", profit, setProfit)}
          <div className="flex items-end"><button className="btn-ghost w-full" onClick={() => { setFixed(Number(base.fixedPct.toFixed(2))); setTax(base.settings.taxRate); setFee(base.settings.cardFeeRate); setComm(base.settings.commissionRate); setProfit(base.settings.desiredMargin); setCost(Number(prod.realCost.toFixed(2))); }}><RotateCcw size={14} /> Restaurar</button></div>
        </div>
        <div className={clsx("rounded-lg p-3 text-sm", c.over ? "bg-red-500/10 text-red-600" : "bg-[var(--surface-2)]")}>
          Soma dos percentuais: <b>{pct(c.totalPct, 2)}</b> {c.over && "— ultrapassa 100%: impossível formar preço. Reduza margem ou custos."}
        </div>
        <p className="font-mono text-[11px] muted">Preço = Custo ÷ [1 − (CF + Imp + Taxas + Com + Lucro) ÷ 100]</p>
      </section>

      <div className="flex flex-col gap-4 xl:col-span-3">
        {c.cur.net < 0 && (
          <div className="card flex items-start gap-3 border-red-500/50 bg-red-500/5 text-sm text-red-600">
            <AlertOctagon size={20} className="shrink-0" />
            <div><b>Preço atual gera prejuízo líquido:</b> {brl(c.cur.net)} por unidade ({pct(c.cur.netPct)}). Cada venda de {prod.name} a {brl(current)} destrói caixa após rateio de custos fixos.</div>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Preço sugerido" value={c.sug ? brl(c.suggested) : "—"} hint={c.sug ? `Markup ${num(c.markup, 2)}x · ${c.suggested > current ? "+" : ""}${pct(((c.suggested - current) / current) * 100)} vs. atual` : "Percentuais > 100%"} strong />
          <Metric label="Lucro líquido unitário" value={c.sug ? brl(c.sug.net) : "—"} hint={c.sug ? `${pct(c.sug.netPct)} do preço` : ""} />
          <Metric label="Margem de contribuição" value={c.sug ? brl(c.sug.mc) : "—"} hint={c.sug ? `${pct(c.sug.mcPct)} · Preço − custo − variáveis` : ""} />
          <Metric label="Ponto de equilíbrio do item" value={Number.isFinite(c.beUnits) ? `${num(Math.ceil(c.beUnits))} un/mês` : "—"} hint={`Cobre ${brl(c.fixedForItem, 0)}/mês de fixos rateados · vende ~${num(prod.monthlyUnits)} un/mês`} />
        </div>
        {c.sug && (
          <section className="card">
            <h2 className="font-semibold">Para onde vai cada real do preço sugerido</h2>
            <p className="mb-2 text-xs muted">Composição de {brl(c.suggested)}</p>
            <PriceComposition parts={parts} />
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              {parts.map((p) => <div key={p.name} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} /><span className="text-2">{p.name}: <b>{brl(p.value)}</b> ({pct((p.value / c.suggested) * 100)})</span></div>)}
            </div>
          </section>
        )}
        <section className="card overflow-x-auto">
          <h2 className="mb-2 font-semibold">Comparativo: preço atual × sugerido</h2>
          <table className="tbl">
            <thead><tr><th /><th className="text-right">Atual ({brl(current)})</th><th className="text-right">Sugerido</th></tr></thead>
            <tbody>
              {([["Custo", cost, cost], ["Impostos/taxas/comissão", c.cur.variable, c.sug?.variable], ["Margem de contribuição", c.cur.mc, c.sug?.mc], ["Custo fixo rateado", c.cur.fixedAlloc, c.sug?.fixedAlloc], ["Lucro líquido", c.cur.net, c.sug?.net]] as [string, number, number | undefined][]).map(([l, a, b]) => (
                <tr key={l}><td>{l}</td><td className={clsx("text-right tabular-nums", l === "Lucro líquido" && a < 0 && "font-bold text-red-500")}>{brl(a)}</td><td className="text-right tabular-nums">{b === undefined ? "—" : brl(b)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-primary" disabled={!c.sug || busy} onClick={apply}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Aplicar Novo Preço ao Produto</button>
          {msg && <span className="flex items-center gap-1 text-sm text-emerald-600"><CheckCircle2 size={16} /> {msg}</span>}
        </div>
        <section className="card overflow-x-auto">
          <h2 className="mb-2 flex items-center gap-2 font-semibold"><History size={16} /> Histórico de reajustes</h2>
          <table className="tbl">
            <thead><tr><th>Data</th><th className="text-right">De</th><th className="text-right">Para</th><th className="text-right">Var.</th><th>Motivo</th></tr></thead>
            <tbody>
              {hist.map((h) => <tr key={h.id}><td>{dateBR(h.createdAt)}</td><td className="text-right tabular-nums">{brl(h.oldPrice)}</td><td className="text-right tabular-nums">{brl(h.newPrice)}</td><td className="text-right tabular-nums">{pct(((h.newPrice - h.oldPrice) / h.oldPrice) * 100)}</td><td className="text-xs text-2">{h.reason}</td></tr>)}
              {!hist.length && <tr><td colSpan={5} className="text-center muted">Sem reajustes registrados.</td></tr>}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

function Metric({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className={clsx("card", strong && "!border-brand-500/50 bg-brand-500/5")}>
      <div className="text-xs font-medium uppercase tracking-wide muted">{label}</div>
      <div className={clsx("mt-1 font-bold tabular-nums", strong ? "text-2xl text-brand-600" : "text-xl")}>{value}</div>
      {hint && <div className="mt-1 text-[11px] text-2">{hint}</div>}
    </div>
  );
}

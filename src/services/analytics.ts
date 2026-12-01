import type { Snapshot as DB } from "@/data/repository";
import { DAY, inRange, monthKey, monthKeys, monthOverlap, type Period } from "@/lib/period";
import { brl, monthLabel, num, pct } from "@/lib/format";

export type Level = "danger" | "warning" | "success" | "info";
export interface Insight { level: Level; title: string; text: string }

const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0);
const safe = (a: number, b: number) => (b ? a / b : 0);
const days = (a: Date, b: Date) => (b.getTime() - a.getTime()) / DAY;

export function salesIn(db: DB, s: Date, e: Date) {
  return db.sales.filter((x) => inRange(x.date, s, e));
}
function revenueAndCogs(sales: DB["sales"]) {
  let revenue = 0, cogs = 0, units = 0;
  for (const s of sales) for (const i of s.items) { revenue += i.qty * i.unitPrice; cogs += i.qty * i.unitCost; units += i.qty; }
  return { revenue, cogs, units, gross: revenue - cogs };
}
function bucket(p: Period): { key: string; label: string; s: Date; e: Date }[] {
  if (p.days <= 62) {
    const out = [];
    for (let t = p.start.getTime(); t <= p.end.getTime(); t += DAY) {
      const s = new Date(t), e = new Date(t + DAY - 1);
      out.push({ key: s.toISOString().slice(0, 10), label: s.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), s, e });
    }
    return out;
  }
  if (p.days <= 200) {
    const out = [];
    for (let t = p.start.getTime(); t <= p.end.getTime(); t += 7 * DAY) {
      const s = new Date(t), e = new Date(Math.min(t + 7 * DAY - 1, p.end.getTime()));
      out.push({ key: s.toISOString().slice(0, 10), label: s.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), s, e });
    }
    return out;
  }
  const keys = monthKeys(p.start, p.end);
  if (p.end.getDate() <= 7 && keys.length > 2) keys.pop(); // mês corrente recém-iniciado distorce a série
  return keys.map((k) => {
    const [y, m] = k.split("-").map(Number);
    return { key: k, label: monthLabel(k), s: new Date(y, m - 1, 1), e: new Date(y, m, 0, 23, 59, 59) };
  });
}

// ====================== ESTOQUE ======================
export function productStats(db: DB, p: Period) {
  const sales = salesIn(db, p.start, p.end);
  const map = new Map<number, { qty: number; revenue: number; cogs: number; orders: number; lastSale?: Date }>();
  for (const s of sales) for (const i of s.items) {
    const m = map.get(i.productId) ?? { qty: 0, revenue: 0, cogs: 0, orders: 0 };
    m.qty += i.qty; m.revenue += i.qty * i.unitPrice; m.cogs += i.qty * i.unitCost; m.orders += 1;
    if (!m.lastSale || s.date > m.lastSale) m.lastSale = s.date;
    map.set(i.productId, m);
  }
  const lastEver = new Map<number, Date>();
  for (const s of db.sales) for (const i of s.items) { const d = lastEver.get(i.productId); if (!d || s.date > d) lastEver.set(i.productId, s.date); }
  const enteredQty = new Map<number, number>();
  for (const e of db.entries) if (inRange(e.entryDate, p.start, p.end)) enteredQty.set(e.productId, (enteredQty.get(e.productId) ?? 0) + e.qty);

  return db.products.map((prod) => {
    const m = map.get(prod.id) ?? { qty: 0, revenue: 0, cogs: 0, orders: 0 };
    const startQty = Math.max(0, prod.stockQty - (enteredQty.get(prod.id) ?? 0) + m.qty);
    const avgStockCost = ((startQty + prod.stockQty) / 2) * prod.avgCost;
    const turnover = safe(m.cogs, avgStockCost);
    const dailySales = m.qty / p.days;
    const coverage = dailySales > 0 ? prod.stockQty / dailySales : Infinity;
    const margin = m.revenue ? ((m.revenue - m.cogs) / m.revenue) * 100 : ((prod.salePrice - prod.avgCost) / (prod.salePrice || 1)) * 100;
    const last = lastEver.get(prod.id);
    return {
      id: prod.id, sku: prod.sku, name: prod.name, category: prod.category.name, supplier: prod.supplier?.name ?? "—",
      stockQty: prod.stockQty, minStock: prod.minStock, avgCost: prod.avgCost, salePrice: prod.salePrice,
      stockValue: prod.stockQty * prod.avgCost, ...m, gross: m.revenue - m.cogs, margin, avgStockCost, turnover, coverage,
      daysSinceLastSale: last ? Math.floor(days(last, new Date())) : 9999,
    };
  });
}
export type ProductStat = ReturnType<typeof productStats>[number];

export function inventoryIntel(db: DB, p: Period) {
  const stats = productStats(db, p);
  const cogs = sum(stats, (s) => s.cogs), revenue = sum(stats, (s) => s.revenue), gross = revenue - cogs;
  const avgStock = sum(stats, (s) => s.avgStockCost);
  const stockUnits = sum(stats, (s) => s.stockQty), soldUnits = sum(stats, (s) => s.qty);
  const turnover = safe(cogs, avgStock);
  const coverage = soldUnits ? stockUnits / (soldUnits / p.days) : 0;
  const gmroi = safe(gross, avgStock);

  // Curva ABC
  const sorted = [...stats].filter((s) => s.revenue > 0).sort((a, b) => b.revenue - a.revenue);
  let acc = 0;
  const pareto = sorted.map((s) => {
    acc += s.revenue;
    const cum = (acc / revenue) * 100;
    const prevCum = ((acc - s.revenue) / revenue) * 100;
    const cls = prevCum < 80 ? "A" : prevCum < 95 ? "B" : "C";
    return { name: s.name, sku: s.sku, revenue: s.revenue, cum, cls };
  });
  const noSales = stats.filter((s) => s.revenue === 0).map((s) => ({ name: s.name, sku: s.sku, revenue: 0, cum: 100, cls: "C" }));
  const abc = ["A", "B", "C"].map((c) => {
    const items = [...pareto, ...noSales].filter((x) => x.cls === c);
    return { cls: c, count: items.length, revenue: sum(items, (x) => x.revenue), share: safe(sum(items, (x) => x.revenue), revenue) * 100 };
  });
  const clsOf = new Map([...pareto, ...noSales].map((x) => [x.sku, x.cls]));

  const scatter = stats.map((s) => ({ name: s.name, x: Number(s.turnover.toFixed(2)), y: Number(s.margin.toFixed(1)), z: s.revenue, cls: clsOf.get(s.sku) ?? "C" }));
  const medTurn = median(scatter.map((s) => s.x)), medMargin = median(scatter.map((s) => s.y));

  const insights: Insight[] = [];
  const overstock = stats.filter((s) => s.coverage > 120 && s.stockQty > 0).sort((a, b) => b.stockValue - a.stockValue);
  if (overstock.length) {
    const val = sum(overstock, (s) => s.stockValue);
    insights.push({ level: "warning", title: `${overstock.length} produto(s) com cobertura acima de 120 dias`, text: `${brl(val)} parados em estoque. Priorize liquidação/kits promocionais para: ${overstock.slice(0, 3).map((s) => s.name).join(", ")}. Suspenda novas compras desses itens.` });
  }
  const low = stats.filter((s) => s.stockQty <= s.minStock && s.qty > 0);
  if (low.length) insights.push({ level: "danger", title: `${low.length} produto(s) abaixo do estoque mínimo`, text: `Risco de ruptura em itens que vendem: ${low.slice(0, 4).map((s) => `${s.name} (${s.stockQty} un)`).join(", ")}. Gere pedido de compra imediato.` });
  const short = stats.filter((s) => s.coverage < 15 && s.qty > 0 && s.stockQty > s.minStock);
  if (short.length) insights.push({ level: "warning", title: `${short.length} produto(s) com cobertura < 15 dias`, text: `Reposição deve ser programada: ${short.slice(0, 4).map((s) => `${s.name} (${num(s.coverage)}d)`).join(", ")}.` });
  insights.push(gmroi >= 2
    ? { level: "success", title: `GMROI de ${num(gmroi, 2)}`, text: `Cada R$ 1 investido em estoque retorna ${brl(gmroi)} de lucro bruto no período — acima da referência de varejo (≥ 2).` }
    : { level: "warning", title: `GMROI de ${num(gmroi, 2)} abaixo do ideal`, text: `O estoque está rendendo pouco lucro bruto. Reduza compras da curva C e concentre capital nos itens A de alta margem.` });
  const a = abc[0];
  insights.push({ level: "info", title: `Curva A: ${a.count} produtos geram ${pct(a.share)} da receita`, text: `Nunca deixe faltar esses itens; negocie volume e prazo com seus fornecedores. Itens C (${abc[2].count}) devem ter compra sob demanda.` });

  return { stats, turnover, coverage, gmroi, cogs, revenue, gross, avgStock, abc, pareto: [...pareto], scatter, medTurn, medMargin, insights };
}
function median(a: number[]) {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}

// ====================== RANKING ======================
export function ranking(db: DB, p: Period) {
  const stats = productStats(db, p);
  const norm = (vals: number[]) => {
    const mn = Math.min(...vals), mx = Math.max(...vals);
    return (v: number) => (mx === mn ? 50 : ((v - mn) / (mx - mn)) * 100);
  };
  const nf = norm(stats.map((s) => s.orders)), nv = norm(stats.map((s) => s.qty)), nm = norm(stats.map((s) => Math.max(0, s.margin)));
  const medMargin = median(stats.map((s) => s.margin));
  const rows = stats.map((s) => {
    const freq = nf(s.orders), vol = nv(s.qty), mar = nm(Math.max(0, s.margin));
    let score = 0.35 * freq + 0.35 * vol + 0.3 * mar;
    if (s.daysSinceLastSale > 60) score *= 0.4;
    score = Math.round(Math.min(100, score));
    let badge: "Estrela" | "Giro Rápido" | "Atenção" | "Encalhado" | "Regular" = "Regular";
    if (s.daysSinceLastSale > 60 || (s.qty === 0 && s.stockQty > 0) || score < 15) badge = "Encalhado";
    else if (score >= 60 && s.margin >= medMargin) badge = "Estrela";
    else if (freq >= 55) badge = "Giro Rápido";
    else if (score < 35) badge = "Atenção";
    return { ...s, freqScore: Math.round(freq), volScore: Math.round(vol), marginScore: Math.round(mar), score, badge };
  }).sort((a, b) => b.score - a.score);
  return rows.map((r, i) => ({ ...r, rank: i + 1, coverage: Number.isFinite(r.coverage) ? r.coverage : -1 }));
}

// ====================== FINANCEIRO ======================
export function finance(db: DB, p: Period) {
  const sales = salesIn(db, p.start, p.end);
  const { revenue, cogs } = revenueAndCogs(sales);
  const now = new Date();
  const cashInSales = db.sales.filter((s) => s.paidAt && inRange(s.paidAt, p.start, p.end));
  const cashIn = sum(cashInSales, (s) => s.total);
  const expPaid = db.expenses.filter((e) => e.paidAt && inRange(e.paidAt, p.start, p.end));
  const invPaid = db.invoices.filter((i) => i.paidAt && inRange(i.paidAt, p.start, p.end));
  const cashOut = sum(expPaid, (e) => e.amount) + sum(invPaid, (i) => i.totalValue);
  const netCash = cashIn - cashOut;

  const inv = inventoryIntel(db, p);
  const pme = inv.turnover ? p.days / inv.turnover : 0;
  const pmr = safe(sum(sales, (s) => s.total * Math.max(0, days(s.date, s.dueDate))), sum(sales, (s) => s.total));
  const invs = db.invoices.filter((i) => inRange(i.issueDate, p.start, p.end) && i.dueDate);
  const pmp = safe(sum(invs, (i) => i.totalValue * days(i.issueDate, i.dueDate!)), sum(invs, (i) => i.totalValue));
  const cycle = pme + pmr - pmp;

  const exps = db.expenses.filter((e) => inRange(e.date, p.start, p.end));
  const taxes = sum(exps.filter((e) => e.category === "Impostos"), (e) => e.amount);
  const variable = sum(exps.filter((e) => e.type === "VARIAVEL" && e.category !== "Impostos"), (e) => e.amount);
  const fixed = sum(exps.filter((e) => e.type === "FIXO"), (e) => e.amount);
  const contribution = revenue - (cogs + variable + taxes);
  const contributionPct = safe(contribution, revenue) * 100;
  const overdue = sales.filter((s) => !s.paidAt && s.dueDate < now);
  const overdueValue = sum(overdue, (s) => s.total);
  const delinquency = safe(overdueValue, revenue) * 100;
  const net = contribution - fixed;

  const timeline = bucket(p).map((b) => ({
    label: b.label,
    entradas: Math.round(sum(cashInSales.filter((s) => inRange(s.paidAt!, b.s, b.e)), (s) => s.total)),
    saidas: Math.round(sum(expPaid.filter((e) => inRange(e.paidAt!, b.s, b.e)), (e) => e.amount) + sum(invPaid.filter((i) => inRange(i.paidAt!, b.s, b.e)), (i) => i.totalValue)),
  }));

  const steps = [
    { name: "Receita bruta", value: revenue, kind: "total" },
    { name: "Impostos", value: -taxes, kind: "neg" },
    { name: "CMV", value: -cogs, kind: "neg" },
    { name: "C. variáveis", value: -variable, kind: "neg" },
    { name: "C. fixos", value: -fixed, kind: "neg" },
  ];
  let run = 0;
  const waterfall = steps.map((s) => {
    if (s.kind === "total") { run = s.value; return { name: s.name, base: 0, value: s.value, kind: s.kind, raw: s.value }; }
    const top = run; run += s.value;
    return { name: s.name, base: Math.max(0, run), value: top - Math.max(0, run), kind: s.kind, raw: s.value };
  });
  waterfall.push({ name: "Resultado", base: Math.min(0, net), value: Math.abs(net), kind: net >= 0 ? "total" : "neg", raw: net });

  // fornecedor com maior volume e menor prazo
  const bySup = new Map<string, { value: number; term: number }>();
  for (const i of invs) { const m = bySup.get(i.supplier.name) ?? { value: 0, term: i.supplier.paymentTermDays }; m.value += i.totalValue; bySup.set(i.supplier.name, m); }
  const worstSup = [...bySup.entries()].sort((a, b) => b[1].value / (b[1].term || 1) - a[1].value / (a[1].term || 1))[0];

  const insights: Insight[] = [];
  if (cycle > 30) insights.push({ level: "danger", title: `Ciclo financeiro de ${num(cycle)} dias`, text: `Você financia ${num(cycle)} dias da operação com capital próprio. ${worstSup ? `Negocie prazo maior com ${worstSup[0]} (hoje ${worstSup[1].term} dias, ${brl(worstSup[1].value, 0)} comprados no período)` : "Negocie prazos maiores com fornecedores"} ou antecipe recebíveis de cartão.` });
  else if (cycle > 0) insights.push({ level: "warning", title: `Ciclo financeiro de ${num(cycle)} dias`, text: `Ciclo positivo exige capital de giro. Reduzir o PME (${num(pme)}d) cortando excesso de estoque é a alavanca mais rápida.` });
  else insights.push({ level: "success", title: `Ciclo financeiro negativo (${num(cycle)} dias)`, text: `Fornecedores financiam sua operação. Mantenha o prazo médio de pagamento acima de ${num(pme + pmr)} dias.` });
  if (delinquency > 2) insights.push({ level: "danger", title: `Inadimplência de ${pct(delinquency)}`, text: `${overdue.length} títulos vencidos somam ${brl(overdueValue)}. Ative régua de cobrança (WhatsApp D+1, D+7) e restrinja boleto para clientes novos — prefira PIX.` });
  else insights.push({ level: "success", title: `Inadimplência controlada (${pct(delinquency)})`, text: `Mantenha a política atual de crédito.` });
  insights.push(netCash >= 0
    ? { level: "success", title: `Fluxo de caixa positivo: ${brl(netCash)}`, text: `Considere formar reserva de 3 meses de custos fixos (${brl((fixed / Math.max(1, p.days / 30)) * 3, 0)}) antes de expandir.` }
    : { level: "danger", title: `Fluxo de caixa negativo: ${brl(netCash)}`, text: `As saídas superaram as entradas. Revise compras de estoque de baixo giro e postergue despesas não essenciais.` });
  if (contributionPct < 30) insights.push({ level: "warning", title: `Margem de contribuição de ${pct(contributionPct)}`, text: `Margem apertada para cobrir custos fixos. Revise preços na Calculadora de Precificação.` });

  return { revenue, cogs, taxes, variable, fixed, contribution, contributionPct, cashIn, cashOut, netCash, pme, pmr, pmp, cycle, delinquency, overdueValue, overdueCount: overdue.length, net, timeline, waterfall, insights };
}

// ====================== RETENÇÃO ======================
function customerPurchases(db: DB) {
  const m = new Map<number, Date[]>();
  for (const s of db.sales) { const a = m.get(s.customerId) ?? []; a.push(s.date); m.set(s.customerId, a); }
  return m;
}
export function churnFor(db: DB, s: Date, e: Date) {
  const pur = customerPurchases(db);
  const baseStart = new Date(s.getTime() - 90 * DAY);
  let base = 0, churned = 0;
  for (const [, dates] of pur) {
    if (!dates.some((d) => d >= baseStart && d < s)) continue;
    base++;
    if (!dates.some((d) => inRange(d, s, e))) churned++;
  }
  return { base, churned, churn: safe(churned, base) * 100 };
}
export function retention(db: DB, p: Period) {
  const pur = customerPurchases(db);
  const now = p.end;
  const c = churnFor(db, p.start, p.end);
  const yearAgo = new Date(now.getTime() - 365 * DAY);
  const intervals: number[] = [], recency: number[] = [];
  const hist = [
    { faixa: "0–15d", min: 0, max: 15, clientes: 0 }, { faixa: "16–30d", min: 16, max: 30, clientes: 0 },
    { faixa: "31–60d", min: 31, max: 60, clientes: 0 }, { faixa: "61–90d", min: 61, max: 90, clientes: 0 },
    { faixa: "+90d", min: 91, max: 1e9, clientes: 0 },
  ];
  for (const [, dates] of pur) {
    const ds = dates.filter((d) => d <= now).sort((a, b) => a.getTime() - b.getTime());
    if (!ds.length) continue;
    const last = ds[ds.length - 1];
    const rec = Math.floor(days(last, now));
    if (last >= yearAgo) {
      recency.push(rec);
      const h = hist.find((h) => rec >= h.min && rec <= h.max);
      if (h) h.clientes++;
    }
    const recent = ds.filter((d) => d >= yearAgo);
    for (let i = 1; i < recent.length; i++) intervals.push(days(recent[i - 1], recent[i]));
  }
  const avgInterval = safe(sum(intervals, (x) => x), intervals.length);
  const avgRecency = safe(sum(recency, (x) => x), recency.length);

  // Cohort: últimos 12 meses por mês de primeira compra
  const firstMonth = new Map<number, string>(), activeMonths = new Map<number, Set<string>>();
  for (const [id, dates] of pur) {
    const ds = [...dates].sort((a, b) => a.getTime() - b.getTime());
    firstMonth.set(id, monthKey(ds[0]));
    activeMonths.set(id, new Set(ds.map(monthKey)));
  }
  const endKey = monthKey(now);
  const cohortKeys = monthKeys(new Date(now.getFullYear(), now.getMonth() - 12, 1), now).filter((k) => k !== endKey);
  const addM = (k: string, n: number) => { const [y, m] = k.split("-").map(Number); return monthKey(new Date(y, m - 1 + n, 1)); };
  const cohorts = cohortKeys.map((k) => {
    const ids = [...firstMonth.entries()].filter(([, f]) => f === k).map(([id]) => id);
    const values = [1, 2, 3, 4, 5, 6].map((n) => {
      const target = addM(k, n);
      if (target > endKey || (target === endKey && now.getDate() < 25)) return null;
      return ids.length ? (ids.filter((id) => activeMonths.get(id)!.has(target)).length / ids.length) * 100 : 0;
    });
    return { cohort: monthLabel(k), size: ids.length, values };
  });
  const m1 = cohorts.map((c) => c.values[0]).filter((v): v is number => v !== null);
  const avgM1 = safe(sum(m1, (x) => x), m1.length);

  const insights: Insight[] = [];
  insights.push(c.churn > 50
    ? { level: "danger", title: `Churn de ${pct(c.churn)} no período`, text: `${num(c.churned)} de ${num(c.base)} clientes ativos não voltaram. Crie campanha de reativação com cupom para a faixa 31–90 dias (${num(hist[2].clientes + hist[3].clientes)} clientes).` }
    : c.churn > 30
      ? { level: "warning", title: `Churn de ${pct(c.churn)}`, text: `Implemente programa de pontos/cashback e régua de pós-venda em D+15 e D+30 para elevar recompra.` }
      : { level: "success", title: `Churn saudável (${pct(c.churn)})`, text: `Base fiel. Explore indicação premiada para acelerar aquisição a custo baixo.` });
  insights.push({ level: avgM1 < 20 ? "warning" : "info", title: `Recompra no 1º mês: ${pct(avgM1)} em média`, text: avgM1 < 20 ? `Baixa recompra inicial. Envie oferta personalizada 7–10 dias após a primeira compra.` : `Bom engajamento pós primeira compra. Foque em manter o cliente entre os meses 2 e 4.` });
  insights.push({ level: "info", title: `Intervalo médio entre compras: ${num(avgInterval)} dias`, text: `Programe lembretes/ofertas próximos de ${num(Math.max(7, avgInterval * 0.85))} dias após cada compra para antecipar a recompra.` });

  return { ...c, retentionRate: 100 - c.churn, avgInterval, avgRecency, hist: hist.map(({ faixa, clientes }) => ({ faixa, clientes })), cohorts, insights };
}

// ====================== COMERCIAL ======================
function prorate(db: DB, s: Date, e: Date, field: "spend" | "leads", channelId?: number) {
  return sum(db.channelMonthly.filter((c) => !channelId || c.channelId === channelId), (c) => c[field] * monthOverlap(c.month, s, e));
}
export function commercial(db: DB, p: Period) {
  const sales = salesIn(db, p.start, p.end);
  const { revenue } = revenueAndCogs(sales);
  const orders = sales.length;
  const ticket = safe(revenue, orders);
  const ly = (d: Date) => new Date(d.getFullYear() - 1, d.getMonth(), d.getDate(), d.getHours());
  const prevYear = revenueAndCogs(salesIn(db, ly(p.start), ly(p.end))).revenue;
  const yoy = prevYear ? ((revenue - prevYear) / prevYear) * 100 : 0;
  const now = p.end;
  const lastM = new Date(now.getFullYear(), now.getMonth() - 1, 1), lastMEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
  const prevM = new Date(now.getFullYear(), now.getMonth() - 2, 1), prevMEnd = new Date(now.getFullYear(), now.getMonth() - 1, 0, 23, 59, 59);
  const rLast = revenueAndCogs(salesIn(db, lastM, lastMEnd)).revenue, rPrev = revenueAndCogs(salesIn(db, prevM, prevMEnd)).revenue;
  const mom = rPrev ? ((rLast - rPrev) / rPrev) * 100 : 0;
  const leads = prorate(db, p.start, p.end, "leads");
  const conversion = safe(orders, leads) * 100;
  const sold = new Set(sales.flatMap((s) => s.items.map((i) => i.productId)));
  const mix = safe(sold.size, db.products.length) * 100;

  // YoY mês a mês (12 meses fechados)
  const yoyKeys = monthKeys(new Date(now.getFullYear(), now.getMonth() - 12, 1), lastMEnd);
  const byMonth = new Map<string, number>();
  for (const s of db.sales) byMonth.set(monthKey(s.date), (byMonth.get(monthKey(s.date)) ?? 0) + s.total);
  const yoyLines = yoyKeys.slice(-12).map((k) => {
    const [y, m] = k.split("-").map(Number);
    return { label: monthLabel(k).split("/")[0], atual: Math.round(byMonth.get(k) ?? 0), anterior: Math.round(byMonth.get(monthKey(new Date(y - 1, m - 1, 1))) ?? 0) };
  });

  // Mix 100% por categoria
  const catOf = new Map(db.products.map((x) => [x.id, x.category.name]));
  const mixKeys = monthKeys(p.days < 180 ? new Date(now.getFullYear(), now.getMonth() - 5, 1) : p.start, now);
  const cats = db.categories.map((c) => c.name);
  const mixData = mixKeys.map((k) => {
    const row: Record<string, number | string> = { label: monthLabel(k) };
    const tot: Record<string, number> = {};
    for (const s of db.sales) if (monthKey(s.date) === k) for (const i of s.items) { const c = catOf.get(i.productId)!; tot[c] = (tot[c] ?? 0) + i.qty * i.unitPrice; }
    const t = sum(Object.values(tot), (x) => x);
    for (const c of cats) row[c] = t ? Number((((tot[c] ?? 0) / t) * 100).toFixed(1)) : 0;
    return row;
  });
  const catRevenue = cats.map((c) => ({ name: c, value: sum(sales.flatMap((s) => s.items).filter((i) => catOf.get(i.productId) === c), (i) => i.qty * i.unitPrice) })).sort((a, b) => b.value - a.value);

  const insights: Insight[] = [];
  insights.push(yoy >= 0
    ? { level: "success", title: `Crescimento de ${pct(yoy)} vs. ano anterior`, text: `Receita de ${brl(revenue, 0)} contra ${brl(prevYear, 0)} no mesmo período do ano passado.` }
    : { level: "danger", title: `Queda de ${pct(Math.abs(yoy))} vs. ano anterior`, text: `Revise campanhas e mix; compare os canais na página de Expansão.` });
  if (mom < -5) insights.push({ level: "warning", title: `Queda de ${pct(Math.abs(mom))} no último mês`, text: `Verifique sazonalidade e rupturas de estoque nos itens curva A.` });
  insights.push({ level: conversion < 15 ? "warning" : "info", title: `Conversão de ${pct(conversion)} (${num(orders)} pedidos / ${num(leads)} leads)`, text: conversion < 15 ? `Melhore o atendimento no WhatsApp/Instagram (tempo de resposta < 5 min) e use provas sociais.` : `Bom aproveitamento de leads. Teste aumentar o investimento nos canais com menor CAC.` });
  insights.push({ level: "info", title: `Ticket médio de ${brl(ticket)}`, text: `Crie kits combinando ${catRevenue[0]?.name ?? "categorias líderes"} com itens de menor valor e ofereça frete grátis acima de ${brl(Math.ceil((ticket * 1.3) / 10) * 10, 0)}.` });

  return { revenue, orders, ticket, yoy, mom, conversion, mix, soldCount: sold.size, leads, yoyLines, mixData, cats, catRevenue, insights, rLast, rPrev };
}

// ====================== EXPANSÃO ======================
export function expansion(db: DB, p: Period) {
  const sales = salesIn(db, p.start, p.end);
  const { revenue, gross } = revenueAndCogs(sales);
  const months = Math.max(1, p.days / 30.4);
  const spend = prorate(db, p.start, p.end, "spend");
  const newCustomers = db.customers.filter((c) => inRange(c.createdAt, p.start, p.end));
  const cac = safe(spend, newCustomers.length);
  const uniq = new Set(sales.map((s) => s.customerId)).size;
  const freqMonth = safe(sales.length, uniq) / months;
  const ticket = safe(revenue, sales.length);
  const grossPct = safe(gross, revenue);
  const c90 = churnFor(db, new Date(p.end.getTime() - 90 * DAY), p.end);
  const monthlyChurn = 1 - Math.pow(1 - Math.min(0.99, c90.churn / 100), 1 / 3);
  const lifetime = Math.min(36, monthlyChurn > 0 ? 1 / monthlyChurn : 36);
  const ltv = ticket * Math.max(freqMonth, 0.1) * grossPct * lifetime;
  const ratio = safe(ltv, cac);

  const fin = finance(db, p);
  const fixedMonthly = fin.fixed / months;
  const mcRatio = safe(fin.contribution, fin.revenue);
  const breakEven = safe(fixedMonthly, mcRatio);
  const revMonthly = revenue / months;

  const channels = db.channels.map((ch) => {
    const r = sum(sales.filter((s) => s.channelId === ch.id), (s) => s.total);
    const sp = prorate(db, p.start, p.end, "spend", ch.id);
    const nc = newCustomers.filter((c) => c.channelId === ch.id).length;
    return { name: ch.name, receita: Math.round(r), investimento: Math.round(sp), cac: safe(sp, nc), novos: nc, roas: safe(r, sp) };
  });

  const maxX = Math.max(breakEven * 2, revMonthly * 1.3);
  const varRatio = 1 - mcRatio;
  const beCurve = Array.from({ length: 21 }, (_, i) => {
    const x = (maxX / 20) * i;
    return { faturamento: Math.round(x), receita: Math.round(x), custo: Math.round(fixedMonthly + varRatio * x) };
  });

  const insights: Insight[] = [];
  insights.push(ratio < 3
    ? { level: "danger", title: `LTV/CAC de ${num(ratio, 1)}x — abaixo de 3x`, text: `Cada cliente custa ${brl(cac)} e devolve ${brl(ltv)} de margem. Corte verba dos canais com pior CAC e invista em retenção para alongar a vida útil (${num(lifetime, 1)} meses).` }
    : { level: "success", title: `LTV/CAC de ${num(ratio, 1)}x`, text: `Aquisição saudável (referência ≥ 3x). Há espaço para escalar investimento em marketing.` });
  const best = [...channels].filter((c) => c.novos > 0 && c.investimento > 0).sort((a, b) => a.cac - b.cac)[0];
  const worst = [...channels].filter((c) => c.novos > 0 && c.investimento > 0).sort((a, b) => b.cac - a.cac)[0];
  if (best && worst && best !== worst) insights.push({ level: "info", title: `Melhor canal: ${best.name} (CAC ${brl(best.cac)})`, text: `${worst.name} tem CAC de ${brl(worst.cac)}. Realocar 20% da verba de ${worst.name} para ${best.name} pode reduzir o CAC médio.` });
  insights.push(revMonthly >= breakEven
    ? { level: "success", title: `Operando ${pct(safe(revMonthly - breakEven, breakEven) * 100)} acima do ponto de equilíbrio`, text: `Faturamento médio de ${brl(revMonthly, 0)}/mês contra break-even de ${brl(breakEven, 0)}/mês. Margem de segurança confortável para expansão.` }
    : { level: "danger", title: `Abaixo do ponto de equilíbrio`, text: `Faturamento de ${brl(revMonthly, 0)}/mês não cobre ${brl(breakEven, 0)}/mês. Reduza custos fixos ou eleve margem.` });

  return { cac, ltv, ratio, breakEven, revMonthly, fixedMonthly, mcRatio, spend, newCustomers: newCustomers.length, lifetime, channels, beCurve, insights };
}

// ====================== HOME ======================
export function home(db: DB, p: Period) {
  const now = new Date();
  const stockUnits = sum(db.products, (x) => x.stockQty), stockValue = sum(db.products, (x) => x.stockQty * x.avgCost);
  const sixAgo = new Date(now.getFullYear(), now.getMonth() - 6, now.getDate());
  const s6 = salesIn(db, sixAgo, now);
  const r6 = revenueAndCogs(s6);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const curr = revenueAndCogs(salesIn(db, monthStart, now));
  const prevMonth = revenueAndCogs(salesIn(db, new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 0, 23, 59)));
  const activeSup = new Set(db.invoices.filter((i) => i.issueDate >= sixAgo).map((i) => i.supplierId));
  for (const e of db.entries) if (e.entryDate >= sixAgo && e.supplierId) activeSup.add(e.supplierId);
  const pending = db.entries.filter((e) => e.status === "PENDENTE_NOTA");

  const keys = monthKeys(p.days < 180 ? new Date(now.getFullYear(), now.getMonth() - 5, 1) : p.start, now);
  const flow = keys.map((k) => ({
    label: monthLabel(k),
    entradas: Math.round(sum(db.entries.filter((e) => monthKey(e.entryDate) === k), (e) => e.qty * e.unitCost)),
    saidas: Math.round(sum(db.sales.filter((s) => monthKey(s.date) === k).flatMap((s) => s.items), (i) => i.qty * i.unitCost)),
  }));

  const inv = inventoryIntel(db, p), fin = finance(db, p), com = commercial(db, p), ret = retention(db, p);
  const stale = inv.stats.filter((s) => s.daysSinceLastSale > 60 && s.stockQty > 0).length;
  const health = [
    { area: "Estoque", status: (inv.coverage > 120 || stale > 3 ? "warning" : "success") as Level, value: `${num(inv.coverage)} dias de cobertura`, detail: `Giro ${num(inv.turnover, 2)}x · ${stale} encalhado(s)`, href: "/estoque" },
    { area: "Caixa", status: (fin.netCash < 0 ? "danger" : fin.cycle > 30 ? "warning" : "success") as Level, value: brl(fin.netCash, 0), detail: `Ciclo financeiro ${num(fin.cycle)} dias`, href: "/financeiro" },
    { area: "Comercial", status: (com.yoy < 0 ? "danger" : com.mom < -5 ? "warning" : "success") as Level, value: `${com.yoy >= 0 ? "+" : ""}${pct(com.yoy)} YoY`, detail: `Ticket ${brl(com.ticket)} · MoM ${pct(com.mom)}`, href: "/comercial" },
    { area: "Retenção", status: (ret.churn > 50 ? "danger" : ret.churn > 30 ? "warning" : "success") as Level, value: `Churn ${pct(ret.churn)}`, detail: `Retenção ${pct(ret.retentionRate)}`, href: "/retencao" },
  ];
  return {
    stockUnits, stockValue, sales6: r6.revenue, orders6: s6.length, unitsMonth: curr.units, unitsPrevMonth: prevMonth.units,
    activeSuppliers: activeSup.size, pendingCount: pending.length, pendingValue: sum(pending, (e) => e.qty * e.estimatedCost), flow, health,
    insights: [...inv.insights.slice(0, 1), ...fin.insights.slice(0, 1), ...com.insights.slice(0, 1), ...ret.insights.slice(0, 1)],
  };
}

// ====================== PRECIFICAÇÃO ======================
export function pricingBase(db: DB) {
  const now = new Date();
  const s = new Date(now.getFullYear(), now.getMonth() - 6, 1), e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
  const rev = revenueAndCogs(salesIn(db, s, e)).revenue;
  const fixed = sum(db.expenses.filter((x) => x.type === "FIXO" && inRange(x.date, s, e)), (x) => x.amount);
  const fixedPct = safe(fixed, rev) * 100;
  const revByProd = new Map<number, number>();
  for (const sale of salesIn(db, s, e)) for (const i of sale.items) revByProd.set(i.productId, (revByProd.get(i.productId) ?? 0) + i.qty * i.unitPrice);
  const lastInvCost = new Map<number, { cost: number; date: Date }>();
  for (const e2 of db.entries) if (e2.status === "CONCILIADA") {
    const c = lastInvCost.get(e2.productId);
    if (!c || e2.entryDate > c.date) lastInvCost.set(e2.productId, { cost: e2.unitCost, date: e2.entryDate });
  }
  const products = db.products.map((p) => {
    const li = lastInvCost.get(p.id);
    return {
      id: p.id, name: p.name, sku: p.sku, category: p.category.name, salePrice: p.salePrice, avgCost: p.avgCost,
      realCost: li?.cost ?? p.lastRealCost ?? p.avgCost, costSource: li ? `Última NF conciliada (${li.date.toLocaleDateString("pt-BR")})` : "Custo médio",
      revenueShare: safe(revByProd.get(p.id) ?? 0, rev),
      monthlyUnits: 0,
    };
  });
  for (const sale of salesIn(db, s, e)) for (const i of sale.items) { const p = products.find((x) => x.id === i.productId); if (p) p.monthlyUnits += i.qty / 6; }
  return { fixedPct, fixedMonthly: fixed / 6, revMonthly: rev / 6, products, settings: db.settings };
}

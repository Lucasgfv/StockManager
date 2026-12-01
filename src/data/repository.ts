/**
 * Camada de acesso a dados. HOJE: memória (dados mock, reiniciam a cada restart do servidor).
 * AMANHÃ: trocar a implementação destas funções por banco, sem tocar em páginas/serviços.
 */
import type { DataStore, EntryStatus, Id, Invoice, PriceHistory, StockEntry } from "@/domain/types";
import { generateMockData } from "./mock-generator";

const g = globalThis as unknown as { __store?: DataStore };
function store(): DataStore {
  g.__store ??= generateMockData();
  return g.__store;
}
const nextId = (rows: { id: Id }[]) => rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;
const byName = <T extends { name: string }>(rows: T[], name: string) => rows.find((r) => r.name.toLowerCase() === name.toLowerCase());

/** Visão "joinada" usada pelos serviços analíticos. */
export function getSnapshot() {
  const s = store();
  const cat = new Map(s.categories.map((c) => [c.id, c]));
  const sup = new Map(s.suppliers.map((x) => [x.id, x]));
  const prod = new Map(s.products.map((p) => [p.id, p]));
  return {
    products: [...s.products].sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ ...p, category: cat.get(p.categoryId)!, supplier: p.supplierId ? sup.get(p.supplierId) ?? null : null })),
    categories: [...s.categories].sort((a, b) => a.name.localeCompare(b.name)),
    suppliers: [...s.suppliers].sort((a, b) => a.name.localeCompare(b.name)),
    sales: [...s.sales].sort((a, b) => a.date.getTime() - b.date.getTime()),
    expenses: s.expenses,
    invoices: [...s.invoices].sort((a, b) => b.issueDate.getTime() - a.issueDate.getTime()).map((i) => ({ ...i, supplier: sup.get(i.supplierId)! })),
    entries: [...s.entries].sort((a, b) => b.entryDate.getTime() - a.entryDate.getTime()).map((e) => ({ ...e, product: prod.get(e.productId)!, supplier: e.supplierId ? sup.get(e.supplierId) ?? null : null })),
    channels: s.channels, channelMonthly: s.channelMonthly, customers: s.customers, settings: s.settings,
  };
}
export type Snapshot = ReturnType<typeof getSnapshot>;

// ---------- Consultas ----------
export const findInvoiceByAccessKey = (key: string) => store().invoices.find((i) => i.accessKey === key) ?? null;
export const listSuppliers = () => store().suppliers;
export const listProducts = () => store().products;
export const listPendingEntries = () => getSnapshot().entries.filter((e) => e.status === "PENDENTE_NOTA");
export function listRecentInvoices(take = 12) {
  const s = store();
  return getSnapshot().invoices.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, take)
    .map((i) => ({ ...i, itemCount: s.invoiceItems.filter((x) => x.invoiceId === i.id).length }));
}
export const getPriceHistory = (productId: Id) =>
  store().priceHistory.filter((h) => h.productId === productId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 10);

// ---------- Comandos ----------
function upsertCategory(name: string) {
  const s = store();
  let c = byName(s.categories, name);
  if (!c) { c = { id: nextId(s.categories), name }; s.categories.push(c); }
  return c;
}
function upsertSupplier(name: string, cnpj?: string) {
  const s = store();
  const digits = cnpj?.replace(/\D/g, "");
  let x = (digits && s.suppliers.find((y) => y.cnpj?.replace(/\D/g, "") === digits)) || byName(s.suppliers, name);
  if (!x) { x = { id: nextId(s.suppliers), name, cnpj: cnpj ?? null, paymentTermDays: 30, active: true, createdAt: new Date() }; s.suppliers.push(x); }
  else if (cnpj && !x.cnpj) x.cnpj = cnpj;
  return x;
}
function addPriceHistory(h: Omit<PriceHistory, "id" | "createdAt">) {
  const s = store();
  const row = { ...h, id: nextId(s.priceHistory), createdAt: new Date() };
  s.priceHistory.push(row);
  return row;
}
function addEntry(e: Omit<StockEntry, "id">) {
  const s = store();
  const row = { ...e, id: nextId(s.entries) };
  s.entries.push(row);
  return row;
}
function newSku(preferred?: string) {
  const s = store();
  if (preferred && !s.products.some((p) => p.sku === preferred)) return preferred;
  return `SKU-${1001 + s.products.length}-${Date.now() % 1000}`;
}

export interface QuickEntryInput { product: string; category?: string; supplier?: string; qty: number; cost: number; price?: number; notes?: string }
/** Lançamento rápido sem nota → PENDENTE_NOTA, soma estoque e recalcula custo médio. */
export function createQuickEntry(i: QuickEntryInput) {
  const s = store();
  const cat = upsertCategory(i.category?.trim() || "Geral");
  const sup = i.supplier?.trim() ? upsertSupplier(i.supplier.trim()) : null;
  let p = byName(s.products, i.product);
  const price = i.price && i.price > 0 ? i.price : 0;
  if (!p) {
    p = { id: nextId(s.products), sku: newSku(), name: i.product, categoryId: cat.id, supplierId: sup?.id ?? null, stockQty: 0, avgCost: i.cost, lastRealCost: null, salePrice: price || i.cost * 2, minStock: 5, createdAt: new Date() };
    s.products.push(p);
  } else if (price && price !== p.salePrice) {
    addPriceHistory({ productId: p.id, oldPrice: p.salePrice, newPrice: price, oldCost: p.avgCost, reason: "Lançamento rápido de entrada" });
    p.salePrice = price;
  }
  const nq = p.stockQty + i.qty;
  p.avgCost = nq ? (p.avgCost * p.stockQty + i.cost * i.qty) / nq : i.cost;
  p.stockQty = nq;
  if (sup && !p.supplierId) p.supplierId = sup.id;
  return addEntry({ productId: p.id, supplierId: sup?.id ?? null, qty: i.qty, estimatedCost: i.cost, unitCost: i.cost, status: "PENDENTE_NOTA", invoiceId: null, entryDate: new Date(), notes: i.notes || "Lançamento rápido sem nota" });
}

export type Decision = { action: "link"; entryId: number } | { action: "new"; productId: number | null } | { action: "ignore" };
export interface ConfirmInvoiceInput {
  parsed: { source: string; number: string; accessKey?: string; issueDate: string; supplier: { name: string; cnpj?: string }; totalValue: number;
    items: { code: string; description: string; ncm?: string; qty: number; unitValue: number }[] };
  decisions: Decision[]; fileName?: string; filePath?: string; category?: string;
}
/** Importa nota: concilia lançamentos pendentes (corrige custo sem duplicar estoque) ou cria novas entradas. */
export function confirmInvoice(b: ConfirmInvoiceInput) {
  const s = store();
  const { parsed } = b;
  for (const d of b.decisions) // valida antes de alterar qualquer coisa
    if (d.action === "link" && !s.entries.some((x) => x.id === d.entryId && x.status === "PENDENTE_NOTA"))
      throw new Error(`Lançamento pendente #${d.entryId} não encontrado ou já conciliado.`);
  const sup = upsertSupplier(parsed.supplier.name, parsed.supplier.cnpj);
  const issue = new Date(`${parsed.issueDate}T12:00:00`);
  const inv: Invoice = {
    id: nextId(s.invoices), number: parsed.number || "S/N", accessKey: parsed.accessKey || null, supplierId: sup.id, issueDate: issue, totalValue: parsed.totalValue,
    dueDate: new Date(issue.getTime() + sup.paymentTermDays * 86400000), paidAt: null, fileName: b.fileName ?? null, filePath: b.filePath ?? null, source: parsed.source, createdAt: new Date(),
  };
  s.invoices.push(inv);
  const cat = upsertCategory(b.category || "Geral");
  const summary = { linked: 0, created: 0, newProducts: 0, costDelta: 0 };
  const addItem = (productId: Id, it: ConfirmInvoiceInput["parsed"]["items"][number]) =>
    s.invoiceItems.push({ id: nextId(s.invoiceItems), invoiceId: inv.id, productId, code: it.code, description: it.description, ncm: it.ncm ?? null, qty: it.qty, unitValue: it.unitValue });

  parsed.items.forEach((it, idx) => {
    const d = b.decisions[idx] ?? { action: "new", productId: null };
    if (d.action === "ignore") return;
    const qty = Math.round(it.qty);
    if (d.action === "link") {
      const e = s.entries.find((x) => x.id === d.entryId && x.status === "PENDENTE_NOTA");
      if (!e) throw new Error(`Lançamento pendente #${d.entryId} não encontrado.`);
      const p = s.products.find((x) => x.id === e.productId)!;
      const adj = (it.unitValue - e.estimatedCost) * e.qty; // estoque já somado: só corrige o valor
      const diff = qty - e.qty;
      p.avgCost = p.stockQty > 0 ? Math.max(0, (p.avgCost * p.stockQty + adj) / p.stockQty) : it.unitValue;
      p.lastRealCost = it.unitValue;
      p.stockQty += diff;
      Object.assign(e, { status: "CONCILIADA" as EntryStatus, unitCost: it.unitValue, invoiceId: inv.id, qty, notes: `Conciliada com NF ${inv.number}` });
      addItem(p.id, it);
      summary.linked++; summary.costDelta += adj;
    } else {
      let p = d.productId ? s.products.find((x) => x.id === d.productId) : undefined;
      if (!p) {
        p = { id: nextId(s.products), sku: newSku(it.code), name: it.description, categoryId: cat.id, supplierId: sup.id, stockQty: 0, avgCost: it.unitValue, lastRealCost: it.unitValue, salePrice: Math.round(it.unitValue * 220) / 100, minStock: 5, createdAt: new Date() };
        s.products.push(p); summary.newProducts++;
      }
      const nq = p.stockQty + qty;
      p.avgCost = nq ? (p.avgCost * p.stockQty + it.unitValue * qty) / nq : it.unitValue;
      p.stockQty = nq; p.lastRealCost = it.unitValue;
      addEntry({ productId: p.id, supplierId: sup.id, qty, estimatedCost: it.unitValue, unitCost: it.unitValue, status: "CONCILIADA", invoiceId: inv.id, entryDate: issue, notes: null });
      addItem(p.id, it);
      summary.created++;
    }
  });
  return { invoiceId: inv.id, summary };
}

export function updateProductPrice(productId: Id, newPrice: number, reason?: string) {
  const p = store().products.find((x) => x.id === productId);
  if (!p) return null;
  const h = addPriceHistory({ productId, oldPrice: p.salePrice, newPrice, oldCost: p.lastRealCost ?? p.avgCost, reason: reason || "Calculadora de precificação" });
  p.salePrice = newPrice;
  return h;
}

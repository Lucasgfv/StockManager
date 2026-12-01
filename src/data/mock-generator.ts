/* Gerador de dados fictícios (12+ meses) para o protótipo sem banco.
   Determinístico: mesmo resultado a cada execução. Datas relativas a "hoje". */
import type { DataStore } from "@/domain/types";

// ---------- RNG determinístico ----------
let seed = 20261201;
function rnd() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rint = (a: number, b: number) => Math.floor(rnd() * (b - a + 1)) + a;
const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
function weighted<T>(items: T[], w: (x: T) => number): T {
  const total = items.reduce((s, x) => s + w(x), 0);
  let r = rnd() * total;
  for (const x of items) { r -= w(x); if (r <= 0) return x; }
  return items[items.length - 1];
}
const r2 = (n: number) => Math.round(n * 100) / 100;
const DAY = 86400000;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

const NOW = new Date(); NOW.setHours(12, 0, 0, 0);
const START = new Date(NOW.getFullYear(), NOW.getMonth() - 24, 1, 9);

// ---------- Cadastros ----------
const suppliersData = [
  { name: "TechDistribuidora Ltda", cnpj: "12.345.678/0001-90", term: 28 },
  { name: "Casa & Lar Atacado", cnpj: "23.456.789/0001-01", term: 35 },
  { name: "Papelaria Central Distribuição", cnpj: "34.567.890/0001-12", term: 21 },
  { name: "Beleza Pura Cosméticos", cnpj: "45.678.901/0001-23", term: 30 },
  { name: "Empório Sabor Alimentos", cnpj: "56.789.012/0001-34", term: 14 },
  { name: "FerraMax Ferramentas", cnpj: "67.890.123/0001-45", term: 42 },
  { name: "Importadora Horizonte", cnpj: "78.901.234/0001-56", term: 45 },
  { name: "Têxtil Bem Vestir", cnpj: "89.012.345/0001-67", term: 30 },
];

// [nome, categoria, fornecedorIdx, custo, preço, popularidade, flags]
type P = [string, string, number, number, number, number, string?];
const productsData: P[] = [
  ["Fone Bluetooth TWS", "Eletrônicos", 0, 48, 129.9, 9],
  ["Carregador Turbo USB-C 20W", "Eletrônicos", 0, 22, 69.9, 10],
  ["Cabo USB-C Reforçado 1m", "Eletrônicos", 0, 7.5, 29.9, 12],
  ["Caixa de Som Portátil", "Eletrônicos", 6, 85, 199.9, 5],
  ["Smartwatch Fit Pro", "Eletrônicos", 6, 140, 299.9, 3],
  ["Power Bank 10.000mAh", "Eletrônicos", 0, 55, 119.9, 6],
  ["Mouse Sem Fio Ergonômico", "Eletrônicos", 6, 31, 79.9, 5],
  ["Projetor Mini LED", "Eletrônicos", 6, 420, 649.9, 0.3, "encalhado"],
  ["Jogo de Panelas Antiaderente 5pç", "Casa & Cozinha", 1, 180, 349.9, 3],
  ["Garrafa Térmica 1L Inox", "Casa & Cozinha", 1, 38, 89.9, 7],
  ["Kit Potes Herméticos 10pç", "Casa & Cozinha", 1, 42, 99.9, 6],
  ["Air Fryer 4L", "Casa & Cozinha", 6, 260, 429.9, 3],
  ["Tábua de Corte Bambu", "Casa & Cozinha", 1, 18, 49.9, 5],
  ["Organizador de Gavetas", "Casa & Cozinha", 1, 15, 34.9, 4],
  ["Luminária LED Articulada", "Casa & Cozinha", 6, 46, 79.9, 2, "lowmargin"],
  ["Caderno Universitário 10 Matérias", "Papelaria", 2, 14, 32.9, 9],
  ["Kit Canetas Gel 12 Cores", "Papelaria", 2, 11, 29.9, 8],
  ["Planner Anual 2027", "Papelaria", 2, 24, 59.9, 4],
  ["Mochila Escolar Reforçada", "Papelaria", 7, 65, 149.9, 3],
  ["Agenda Executiva Couro", "Papelaria", 2, 48, 69.9, 0.4, "encalhado"],
  ["Sérum Facial Vitamina C", "Beleza", 3, 28, 79.9, 8],
  ["Protetor Solar FPS 50", "Beleza", 3, 26, 59.9, 9],
  ["Kit Pincéis Maquiagem 12pç", "Beleza", 3, 22, 64.9, 5],
  ["Secador de Cabelo 2000W", "Beleza", 6, 95, 189.9, 3],
  ["Hidratante Corporal 400ml", "Beleza", 3, 16, 39.9, 7],
  ["Perfume Importado 100ml", "Beleza", 6, 210, 279.9, 1.2, "lowmargin"],
  ["Café Especial Grão 500g", "Alimentos", 4, 29, 64.9, 10],
  ["Mel Orgânico 500g", "Alimentos", 4, 21, 44.9, 6],
  ["Mix de Castanhas 1kg", "Alimentos", 4, 48, 89.9, 6],
  ["Azeite Extra Virgem 500ml", "Alimentos", 4, 32, 54.9, 7],
  ["Chocolate Artesanal 70%", "Alimentos", 4, 9, 24.9, 9],
  ["Furadeira de Impacto 650W", "Ferramentas", 5, 145, 279.9, 3],
  ["Jogo de Chaves 40pç", "Ferramentas", 5, 58, 129.9, 3],
  ["Trena Laser 40m", "Ferramentas", 5, 120, 199.9, 1.5],
  ["Fita Isolante Profissional", "Ferramentas", 5, 4.5, 14.9, 6],
  ["Parafusadeira 12V", "Ferramentas", 5, 175, 239.9, 0.35, "encalhado"],
  ["Camiseta Algodão Premium", "Vestuário", 7, 28, 69.9, 8],
  ["Moletom Canguru", "Vestuário", 7, 62, 149.9, 4],
  ["Meia Esportiva Kit 3", "Vestuário", 7, 12, 34.9, 7],
  ["Boné Aba Curva", "Vestuário", 7, 19, 49.9, 4],
];

const channelsData = [
  { name: "Loja Física", spend: 400, leads: 1400, w: 30 },
  { name: "Instagram", spend: 2600, leads: 2200, w: 22 },
  { name: "Google Ads", spend: 3200, leads: 1700, w: 16 },
  { name: "Marketplace", spend: 1800, leads: 2600, w: 16 },
  { name: "Indicação", spend: 350, leads: 260, w: 9 },
  { name: "WhatsApp", spend: 600, leads: 700, w: 7 },
];

const firstNames = ["Ana", "Bruno", "Carla", "Diego", "Eduarda", "Felipe", "Gabriela", "Henrique", "Isabela", "João", "Karina", "Lucas", "Mariana", "Nicolas", "Olívia", "Pedro", "Quésia", "Rafael", "Sofia", "Thiago", "Ursula", "Vinícius", "Wesley", "Yasmin", "Zé", "Larissa", "Marcos", "Patrícia", "Renata", "Samuel"];
const lastNames = ["Silva", "Souza", "Oliveira", "Santos", "Lima", "Pereira", "Costa", "Rodrigues", "Almeida", "Nascimento", "Carvalho", "Gomes", "Martins", "Araújo", "Ribeiro", "Barbosa", "Rocha", "Dias", "Teixeira", "Moreira"];

export function generateMockData(): DataStore {
  seed = 20261201;
  const suppliers = suppliersData.map((s, i) => ({ id: i + 1, name: s.name, cnpj: s.cnpj, paymentTermDays: s.term, active: true, createdAt: START }));
  const catNames = [...new Set(productsData.map((p) => p[1]))];
  const categories = catNames.map((name, i) => ({ id: i + 1, name }));
  const channels = channelsData.map((c, i) => ({ id: i + 1, name: c.name }));

  // estado dos produtos durante a simulação
  const prods = productsData.map((p, i) => ({
    id: i + 1, sku: `SKU-${String(1001 + i)}`, name: p[0], categoryId: catNames.indexOf(p[1]) + 1,
    supplierId: p[2] + 1, baseCost: p[3], basePrice: p[4], pop: p[5], flag: p[6] ?? "",
    stock: 0, avgCost: p[3] * 0.92, lastRealCost: p[3] * 0.92, soldLastMonth: 0,
  }));

  const monthsTotal = 25; // 24 meses completos + mês corrente
  const inflation = (m: number) => 0.9 + 0.1 * (m / 24); // custos sobem ~10% em 2 anos
  const priceInfl = (m: number) => 0.93 + 0.07 * (m / 24);

  const invoices: any[] = [], invoiceItems: any[] = [], entries: any[] = [];
  const customers: any[] = [], sales: any[] = [], saleItems: any[] = [], expenses: any[] = [];
  const channelMonthly: any[] = [];
  let invId = 1, invItemId = 1, entryId = 1, custId = 1, saleId = 1, saleItemId = 1;
  type C = { id: number; channelId: number; loyalty: number; acquired: number };
  const custPool: C[] = [];

  for (let m = 0; m < monthsTotal; m++) {
    const mStart = new Date(START.getFullYear(), START.getMonth() + m, 1, 9);
    if (mStart > NOW) break;
    const mEnd = new Date(mStart.getFullYear(), mStart.getMonth() + 1, 0, 20);
    const daysInMonth = mEnd.getDate();
    const isCurrent = mStart.getMonth() === NOW.getMonth() && mStart.getFullYear() === NOW.getFullYear();
    const month = mStart.getMonth();
    const season = month === 11 ? 1.45 : month === 10 ? 1.25 : month === 0 ? 0.85 : month === 1 ? 0.9 : month === 4 ? 1.1 : 1;
    const growth = 0.75 + 0.5 * (m / 24);

    // ----- Compras do mês (notas por fornecedor) -----
    const bySupplier = new Map<number, typeof prods>();
    for (const p of prods) {
      const expected = Math.max(4, p.pop * 9 * growth * season);
      let target = Math.round(expected * 1.4);
      if (p.flag === "encalhado") target = m === 2 ? 60 : 0; // compra grande no início, depois para
      const buy = target - p.stock;
      if (buy > 0 && (p.flag !== "encalhado" || m === 2)) {
        (p as any)._buy = buy;
        if (!bySupplier.has(p.supplierId)) bySupplier.set(p.supplierId, []);
        bySupplier.get(p.supplierId)!.push(p);
      }
    }
    if (!isCurrent || NOW.getDate() > 2) {
      for (const [supId, list] of bySupplier) {
        const sup = suppliers[supId - 1];
        const issue = addDays(mStart, rint(0, 4));
        if (issue > NOW) continue;
        let total = 0;
        const thisInv = invId++;
        for (const p of list) {
          const qty = (p as any)._buy as number;
          const cost = r2(p.baseCost * inflation(m) * (0.97 + rnd() * 0.06));
          total += qty * cost;
          invoiceItems.push({ id: invItemId++, invoiceId: thisInv, productId: p.id, code: p.sku, description: p.name, ncm: String(85000000 + p.id * 13), qty, unitValue: cost });
          entries.push({ id: entryId++, productId: p.id, supplierId: supId, qty, estimatedCost: cost, unitCost: cost, status: "CONCILIADA", invoiceId: thisInv, entryDate: issue });
          p.avgCost = (p.avgCost * p.stock + cost * qty) / (p.stock + qty);
          p.lastRealCost = cost; p.stock += qty;
        }
        const due = addDays(issue, sup.paymentTermDays);
        const ym = monthKey(issue);
        invoices.push({
          id: thisInv, number: String(10000 + thisInv), accessKey: `3526${String(thisInv).padStart(10, "0")}${sup.cnpj.replace(/\D/g, "")}55001`.padEnd(44, "0").slice(0, 44),
          supplierId: supId, issueDate: issue, totalValue: r2(total), dueDate: due, paidAt: due <= NOW ? addDays(due, rint(-2, 1)) : null,
          fileName: `NFe_${10000 + thisInv}.xml`, filePath: `${ym}/${sup.name.replace(/[^\w]+/g, "_")}/NFe_${10000 + thisInv}.xml`, source: "XML", createdAt: issue,
        });
      }
    }

    // ----- Marketing / leads por canal -----
    const ym = monthKey(mStart);
    if (!isCurrent) {
      for (let c = 0; c < channelsData.length; c++) {
        const ch = channelsData[c];
        const spend = r2(ch.spend * growth * season * (0.85 + rnd() * 0.3));
        channelMonthly.push({ channelId: c + 1, month: ym, spend, leads: Math.round(ch.leads * growth * season * (0.85 + rnd() * 0.3)) });
        if (spend > 0) expenses.push({ description: `Marketing - ${ch.name}`, type: "VARIAVEL", category: "Marketing", amount: spend, date: addDays(mStart, 3), dueDate: addDays(mStart, 10), paidAt: addDays(mStart, 10) });
      }
    }
    if (isCurrent) continue; // mês corrente acabou de começar: sem vendas

    // ----- Novos clientes -----
    const newCount = Math.round((90 + rnd() * 25) * growth * season);
    for (let i = 0; i < newCount; i++) {
      const chIdx = channelsData.indexOf(weighted(channelsData, (c) => c.w));
      const c: C = { id: custId++, channelId: chIdx + 1, loyalty: 0.12 + rnd() * rnd() * 0.75, acquired: m };
      custPool.push(c);
      const fn = pick(firstNames), ln = pick(lastNames);
      customers.push({ id: c.id, name: `${fn} ${ln}`, email: `${fn}.${ln}${c.id}@email.com`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""), channelId: c.channelId, createdAt: addDays(mStart, rint(0, daysInMonth - 1)) });
    }

    // ----- Vendas do mês -----
    let monthRevenue = 0, cardRevenue = 0;
    const buyers: { c: C; first: boolean }[] = [];
    for (const c of custPool) {
      if (c.acquired === m) { buyers.push({ c, first: true }); continue; }
      const age = m - c.acquired;
      const p = c.loyalty * Math.pow(0.93, age) * (season > 1.2 ? 1.25 : 1);
      if (rnd() < p) buyers.push({ c, first: false });
      if (rnd() < p * 0.25) buyers.push({ c, first: false }); // compra extra
    }
    for (const b of buyers) {
      const cust = customers[b.c.id - 1];
      let day = b.first ? new Date(cust.createdAt).getDate() : rint(1, daysInMonth);
      const date = new Date(mStart.getFullYear(), mStart.getMonth(), day, rint(9, 20), rint(0, 59));
      if (date > NOW) continue;
      const nItems = weighted([1, 2, 3, 4], (n) => [50, 30, 14, 6][n - 1]);
      const used = new Set<number>();
      let total = 0;
      const items: any[] = [];
      for (let k = 0; k < nItems; k++) {
        const prod = weighted(prods, (p) => (used.has(p.id) || p.stock <= 0 ? 0 : p.flag === "encalhado" ? (m < 6 ? p.pop : 0.02) : p.pop));
        if (used.has(prod.id) || prod.stock <= 0) continue;
        used.add(prod.id);
        const qty = Math.min(prod.stock, weighted([1, 2, 3], (q) => [75, 18, 7][q - 1]));
        if (qty <= 0) continue;
        const price = r2(prod.basePrice * priceInfl(m) * (b.c.channelId === 4 ? 1.05 : 1));
        items.push({ id: saleItemId++, saleId, productId: prod.id, qty, unitPrice: price, unitCost: r2(prod.avgCost) });
        prod.stock -= qty;
        total += qty * price;
      }
      if (!items.length) continue;
      saleItems.push(...items);
      const pm = weighted(["PIX", "CREDITO", "DEBITO", "DINHEIRO", "BOLETO"], (x) => ({ PIX: 35, CREDITO: 35, DEBITO: 15, DINHEIRO: 8, BOLETO: 7 } as any)[x]);
      let due = date, paidAt: Date | null = date;
      if (pm === "DEBITO") { due = addDays(date, 1); paidAt = due; }
      if (pm === "CREDITO") { due = addDays(date, 30); paidAt = due <= NOW ? due : null; }
      if (pm === "BOLETO") {
        due = addDays(date, 28);
        if (due > NOW) paidAt = null;
        else paidAt = rnd() < 0.8 ? addDays(due, rint(-3, 6)) : null; // ~20% inadimplente
        if (paidAt && paidAt > NOW) paidAt = NOW;
      }
      if (pm === "CREDITO" || pm === "DEBITO") cardRevenue += total;
      monthRevenue += total;
      sales.push({ id: saleId++, customerId: b.c.id, channelId: b.c.channelId, date, total: r2(total), paymentMethod: pm, dueDate: due, paidAt });
    }

    // ----- Despesas -----
    const fixed: [string, string, number][] = [
      ["Aluguel do ponto comercial", "Ocupação", 4800],
      ["Folha de pagamento + encargos", "Pessoal", 13500 * (m >= 12 ? 1.06 : 1)],
      ["Energia elétrica", "Utilidades", 650 + rnd() * 350],
      ["Internet e telefonia", "Utilidades", 249],
      ["Honorários contábeis", "Serviços", 950],
      ["Sistemas e softwares", "Serviços", 390],
      ["Pró-labore", "Pessoal", 5000],
    ];
    for (const [d, cat, v] of fixed) {
      const due = addDays(mEnd, 5);
      expenses.push({ description: d, type: "FIXO", category: cat, amount: r2(v), date: addDays(mStart, 4), dueDate: due, paidAt: due <= NOW ? due : null });
    }
    const varDue = addDays(mEnd, 20);
    const paid = (d: Date) => (d <= NOW ? d : null);
    expenses.push({ description: "Impostos sobre vendas (DAS)", type: "VARIAVEL", category: "Impostos", amount: r2(monthRevenue * 0.06), date: mEnd, dueDate: varDue, paidAt: paid(varDue) });
    expenses.push({ description: "Taxas de cartão / adquirente", type: "VARIAVEL", category: "Taxas", amount: r2(cardRevenue * 0.035), date: mEnd, dueDate: addDays(mEnd, 1), paidAt: paid(addDays(mEnd, 1)) });
    expenses.push({ description: "Fretes e embalagens", type: "VARIAVEL", category: "Logística", amount: r2(monthRevenue * 0.025), date: mEnd, dueDate: addDays(mEnd, 10), paidAt: paid(addDays(mEnd, 10)) });
    expenses.push({ description: "Comissões de vendas", type: "VARIAVEL", category: "Comissões", amount: r2(monthRevenue * 0.02), date: mEnd, dueDate: addDays(mEnd, 5), paidAt: paid(addDays(mEnd, 5)) });
  }

  // ----- Entradas recentes SEM NOTA (PENDENTE_NOTA) -----
  const pendingSpecs: [number, number, number][] = [
    // [idx produto, qty, dias atrás]
    [0, 40, 3], [20, 60, 5], [26, 50, 8], [9, 30, 12], [36, 45, 15], [31, 10, 19],
  ];
  for (const [idx, qty, ago] of pendingSpecs) {
    const p = prods[idx];
    const est = r2(p.baseCost * 1.02);
    entries.push({ id: entryId++, productId: p.id, supplierId: p.supplierId, qty, estimatedCost: est, unitCost: est, status: "PENDENTE_NOTA", invoiceId: null, entryDate: addDays(NOW, -ago), notes: "Mercadoria recebida sem nota fiscal" });
    p.avgCost = (p.avgCost * p.stock + est * qty) / (p.stock + qty); p.stock += qty;
  }

  const products = prods.map((p) => ({
    id: p.id, sku: p.sku, name: p.name, categoryId: p.categoryId, supplierId: p.supplierId,
    stockQty: p.stock, avgCost: r2(p.avgCost), lastRealCost: r2(p.lastRealCost),
    salePrice: p.flag === "lowmargin" ? r2(p.basePrice * 0.98) : p.basePrice, minStock: Math.max(5, Math.round(p.pop * 4)), createdAt: START,
  }));
  const itemsBySale = new Map<number, any[]>();
  for (const it of saleItems) { const a = itemsBySale.get(it.saleId) ?? []; a.push({ productId: it.productId, qty: it.qty, unitPrice: it.unitPrice, unitCost: it.unitCost }); itemsBySale.set(it.saleId, a); }
  return {
    suppliers, categories, products, channels, channelMonthly, customers, invoices, invoiceItems,
    entries: entries.map((e) => ({ ...e, notes: e.notes ?? null })),
    sales: sales.map((s) => ({ ...s, items: itemsBySale.get(s.id) ?? [] })),
    expenses: expenses.map((e, i) => ({ id: i + 1, ...e })),
    priceHistory: [
      { id: 1, productId: 1, oldPrice: 119.9, newPrice: 129.9, oldCost: 46, reason: "Reajuste de custo do fornecedor", createdAt: addDays(NOW, -120) },
      { id: 2, productId: 27, oldPrice: 59.9, newPrice: 64.9, oldCost: 27.5, reason: "Ajuste de margem", createdAt: addDays(NOW, -60) },
    ],
    settings: { taxRate: 6, cardFeeRate: 3.5, commissionRate: 2, desiredMargin: 15 },
  };
}

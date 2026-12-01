import { NextResponse } from "next/server";
import { createQuickEntry } from "@/data/repository";

/** Lançamento rápido sem nota → status PENDENTE_NOTA */
export async function POST(req: Request) {
  const b = await req.json();
  const product = String(b.product ?? "").trim();
  const qty = Math.round(Number(b.qty)), cost = Number(b.cost), price = Number(b.price);
  if (!product || !(qty > 0) || !(cost >= 0)) return NextResponse.json({ error: "Produto, quantidade e custo são obrigatórios." }, { status: 400 });
  const entry = createQuickEntry({ product, category: b.category, supplier: b.supplier, qty, cost, price: price > 0 ? price : undefined, notes: b.notes });
  return NextResponse.json({ ok: true, entry });
}

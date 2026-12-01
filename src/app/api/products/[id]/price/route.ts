import { NextResponse } from "next/server";
import { getPriceHistory, updateProductPrice } from "@/data/repository";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { price, reason } = await req.json();
  const newPrice = Math.round(Number(price) * 100) / 100;
  if (!(newPrice > 0)) return NextResponse.json({ error: "Preço inválido." }, { status: 400 });
  const history = updateProductPrice(Number(id), newPrice, reason);
  if (!history) return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  return NextResponse.json({ ok: true, history });
}

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return NextResponse.json({ history: getPriceHistory(Number(id)) });
}

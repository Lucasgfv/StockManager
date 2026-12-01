import { NextResponse } from "next/server";
import { confirmInvoice, findInvoiceByAccessKey, type ConfirmInvoiceInput } from "@/data/repository";

export async function POST(req: Request) {
  const b = (await req.json()) as ConfirmInvoiceInput;
  if (!b.parsed?.supplier?.name || !b.parsed.items?.length) return NextResponse.json({ error: "Nota sem fornecedor ou itens." }, { status: 400 });
  if (b.parsed.accessKey && findInvoiceByAccessKey(b.parsed.accessKey))
    return NextResponse.json({ error: "Nota já importada anteriormente (chave de acesso duplicada)." }, { status: 409 });
  try {
    return NextResponse.json({ ok: true, ...confirmInvoice(b) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 });
  }
}

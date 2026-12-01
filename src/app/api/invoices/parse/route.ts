import { NextResponse } from "next/server";
import { findInvoiceByAccessKey, listPendingEntries, listProducts, listSuppliers } from "@/data/repository";
import { parseDanfeText, parseNFeXml, similarity, type ParsedInvoice } from "@/services/nfe-parser";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Arquivo não enviado." }, { status: 400 });
  const name = file.name.toLowerCase();
  let parsed: ParsedInvoice;
  try {
    if (name.endsWith(".xml") || file.type.includes("xml")) parsed = parseNFeXml(await file.text());
    else if (name.endsWith(".pdf") || file.type === "application/pdf") {
      const pdf = (await import("pdf-parse/lib/pdf-parse.js")).default as (b: Buffer) => Promise<{ text: string }>;
      const { text } = await pdf(Buffer.from(await file.arrayBuffer()));
      parsed = parseDanfeText(text);
    } else if (/\.(png|jpe?g|webp)$/.test(name)) {
      parsed = { source: "IMAGEM", number: "", issueDate: new Date().toISOString().slice(0, 10), supplier: { name: "" }, items: [], totalValue: 0, warnings: ["Imagem recebida: OCR não disponível no protótipo. Preencha os dados da nota manualmente — o arquivo original será organizado normalmente."] };
    } else return NextResponse.json({ error: "Formato não suportado. Use XML, PDF ou imagem." }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: `Falha ao ler o arquivo: ${(e as Error).message}` }, { status: 422 });
  }

  if (parsed.accessKey) {
    const dup = findInvoiceByAccessKey(parsed.accessKey);
    if (dup) parsed.warnings.push(`Esta nota (chave ${parsed.accessKey.slice(0, 10)}…) já foi importada em ${dup.createdAt.toLocaleDateString("pt-BR")}.`);
  }
  const suppliers = listSuppliers();
  const cnpjDigits = parsed.supplier.cnpj?.replace(/\D/g, "");
  const supplier = suppliers.find((s) => cnpjDigits && s.cnpj?.replace(/\D/g, "") === cnpjDigits) ?? suppliers.find((s) => similarity(s.name, parsed.supplier.name) >= 0.6) ?? null;
  const products = listProducts();
  const pending = listPendingEntries();

  const suggestions = parsed.items.map((it) => {
    const byCode = products.find((p) => p.sku.toLowerCase() === it.code.toLowerCase());
    const scored = products.map((p) => ({ p, s: similarity(p.name, it.description) })).sort((a, b) => b.s - a.s)[0];
    const product = byCode ?? (scored && scored.s >= 0.5 ? scored.p : null);
    const candidates = pending
      .filter((e) => (product && e.productId === product.id) || similarity(e.product.name, it.description) >= 0.5)
      .map((e) => {
        let score = 50;
        if (supplier && e.supplierId === supplier.id) score += 25;
        if (e.qty === Math.round(it.qty)) score += 25; else if (Math.abs(e.qty - it.qty) / Math.max(1, e.qty) < 0.2) score += 10;
        return { id: e.id, product: e.product.name, supplier: e.supplier?.name ?? "—", qty: e.qty, estimatedCost: e.estimatedCost, entryDate: e.entryDate, score };
      })
      .sort((a, b) => b.score - a.score);
    return { productId: product?.id ?? null, productName: product?.name ?? null, matchedBy: byCode ? "código" : product ? "descrição" : null, pending: candidates };
  });

  return NextResponse.json({ parsed, supplier: supplier ? { id: supplier.id, name: supplier.name, term: supplier.paymentTermDays } : null, suggestions, products: products.map((p) => ({ id: p.id, name: p.name })) });
}

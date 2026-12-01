import { XMLParser } from "fast-xml-parser";

export interface ParsedItem { code: string; description: string; ncm?: string; qty: number; unitValue: number }
export interface ParsedInvoice {
  source: "XML" | "PDF" | "IMAGEM";
  number: string; accessKey?: string; issueDate: string;
  supplier: { name: string; cnpj?: string };
  items: ParsedItem[]; totalValue: number; warnings: string[];
}

const arr = <T,>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const toNum = (v: unknown) => Number(String(v ?? "0").replace(/\s/g, ""));
const brNum = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

export function parseNFeXml(xml: string): ParsedInvoice {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", removeNSPrefix: true, parseTagValue: false });
  const doc = parser.parse(xml);
  const inf = doc?.nfeProc?.NFe?.infNFe ?? doc?.NFe?.infNFe;
  if (!inf) throw new Error("XML não reconhecido como NF-e (infNFe ausente).");
  const ide = inf.ide ?? {}, emit = inf.emit ?? {};
  const items: ParsedItem[] = arr(inf.det).map((d: any) => ({
    code: String(d.prod?.cProd ?? ""), description: String(d.prod?.xProd ?? "").trim(), ncm: d.prod?.NCM ? String(d.prod.NCM) : undefined,
    qty: toNum(d.prod?.qCom), unitValue: toNum(d.prod?.vUnCom),
  }));
  const id = String(inf["@Id"] ?? "");
  const total = toNum(inf.total?.ICMSTot?.vNF) || items.reduce((s, i) => s + i.qty * i.unitValue, 0);
  return {
    source: "XML", number: String(ide.nNF ?? ""), accessKey: id.replace(/^NFe/, "") || undefined,
    issueDate: String(ide.dhEmi ?? ide.dEmi ?? new Date().toISOString()).slice(0, 10),
    supplier: { name: String(emit.xNome ?? emit.xFant ?? "Fornecedor não identificado").trim(), cnpj: emit.CNPJ ? fmtCnpj(String(emit.CNPJ)) : undefined },
    items, totalValue: total, warnings: [],
  };
}

export function fmtCnpj(c: string) {
  const d = c.replace(/\D/g, "");
  return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : c;
}

/** Extração heurística de DANFE em PDF (texto). Resultado sempre revisável na tela. */
export function parseDanfeText(text: string): ParsedInvoice {
  const warnings: string[] = ["Dados extraídos de PDF por heurística — revise os itens antes de confirmar."];
  const flat = text.replace(/\r/g, "");
  const key = flat.replace(/\s/g, "").match(/\d{44}/)?.[0];
  const cnpj = flat.match(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/)?.[0];
  const num = flat.match(/N[ºo°.]?\s*[:.]?\s*(\d{3}\.?\d{3}\.?\d{3}|\d{1,9})/i)?.[1]?.replace(/\./g, "") ?? "";
  const dt = flat.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  const lines = flat.split("\n").map((l) => l.trim()).filter(Boolean);
  let supplier = "Fornecedor não identificado";
  const idx = lines.findIndex((l) => /DANFE|DOCUMENTO AUXILIAR/i.test(l));
  const cand = lines.slice(0, Math.max(idx, 8)).find((l) => /LTDA|S\/A|S\.A|EIRELI|ME\b|COM[EÉ]RCIO|DISTRIBUI/i.test(l));
  if (cand) supplier = cand.replace(/\s{2,}/g, " ");
  const items: ParsedItem[] = [];
  const re = /^(\S{2,20})\s+(.+?)\s+(\d{8})\s+\d{3,4}\s+\d{4}\s+(\S{1,4})\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)/;
  for (const l of lines) {
    const m = l.match(re);
    if (m) items.push({ code: m[1], description: m[2], ncm: m[3], qty: brNum(m[5]), unitValue: brNum(m[6]) });
  }
  if (!items.length) warnings.push("Nenhum item identificado automaticamente. Adicione os itens manualmente.");
  const totalMatch = flat.match(/VALOR TOTAL DA NOTA[\s\S]{0,40}?([\d.]+,\d{2})/i);
  return {
    source: "PDF", number: num, accessKey: key, issueDate: dt ? `${dt[3]}-${dt[2]}-${dt[1]}` : new Date().toISOString().slice(0, 10),
    supplier: { name: supplier, cnpj }, items,
    totalValue: totalMatch ? brNum(totalMatch[1]) : items.reduce((s, i) => s + i.qty * i.unitValue, 0), warnings,
  };
}

/** similaridade simples por tokens (0..1) */
export function similarity(a: string, b: string) {
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((t) => t.length > 1);
  const A = new Set(norm(a)), B = new Set(norm(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / Math.max(A.size, B.size);
}

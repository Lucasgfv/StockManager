"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Zap, UploadCloud, FolderOpen, FileText, Link2, Plus, Trash2, CheckCircle2, AlertTriangle, Loader2, FolderTree } from "lucide-react";
import clsx from "clsx";
import { brl, dateBR, num } from "@/lib/format";
import { fsSupported, loadRoot, pickRoot, saveOrganized, safeName } from "@/lib/fs-access";

type Prod = { id: number; name: string; salePrice: number; avgCost: number; category: string; supplier: string };
type Pending = { id: number; product: string; supplier: string; qty: number; cost: number; date: string };
type Inv = { id: number; number: string; supplier: string; issueDate: string; total: number; items: number; filePath: string | null; source: string };
type Item = { code: string; description: string; ncm?: string; qty: number; unitValue: number };
type Parsed = { source: "XML" | "PDF" | "IMAGEM"; number: string; accessKey?: string; issueDate: string; supplier: { name: string; cnpj?: string }; items: Item[]; totalValue: number; warnings: string[] };
type Sugg = { productId: number | null; productName: string | null; matchedBy: string | null; pending: { id: number; product: string; supplier: string; qty: number; estimatedCost: number; entryDate: string; score: number }[] };
type Decision = { action: "link"; entryId: number } | { action: "new"; productId: number | null } | { action: "ignore" };

export default function EntradaClient(props: { products: Prod[]; categories: string[]; suppliers: string[]; pending: Pending[]; invoices: Inv[] }) {
  const [tab, setTab] = useState<"rapido" | "nota">("rapido");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1 rounded-xl border p-1 sm:w-fit" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        {[{ k: "rapido", l: "Lançamento Rápido (Sem Nota)", i: Zap }, { k: "nota", l: "Upload de Nota (XML/PDF)", i: UploadCloud }].map((t) => (
          <button key={t.k} onClick={() => setTab(t.k as any)} className={clsx("btn flex-1 !px-3 text-xs sm:text-sm", tab === t.k ? "bg-brand-600 text-white" : "text-2")}>
            <t.i size={16} /> {t.l}
          </button>
        ))}
      </div>
      {tab === "rapido" ? <QuickEntry {...props} /> : <InvoiceUpload products={props.products} categories={props.categories} />}
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card overflow-x-auto">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><AlertTriangle size={18} className="text-amber-500" /> Pendentes de nota fiscal ({props.pending.length})</h2>
          <table className="tbl">
            <thead><tr><th>Data</th><th>Produto</th><th>Fornecedor</th><th className="text-right">Qtd</th><th className="text-right">Custo est.</th></tr></thead>
            <tbody>
              {props.pending.map((p) => <tr key={p.id}><td>{dateBR(p.date)}</td><td>{p.product}</td><td className="text-2">{p.supplier}</td><td className="text-right tabular-nums">{p.qty}</td><td className="text-right tabular-nums">{brl(p.cost)}</td></tr>)}
              {!props.pending.length && <tr><td colSpan={5} className="text-center muted">Nenhuma entrada pendente 🎉</td></tr>}
            </tbody>
          </table>
        </section>
        <section className="card overflow-x-auto">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><FileText size={18} /> Últimas notas importadas</h2>
          <table className="tbl">
            <thead><tr><th>NF</th><th>Fornecedor</th><th>Emissão</th><th className="text-right">Valor</th><th>Arquivo</th></tr></thead>
            <tbody>
              {props.invoices.map((i) => <tr key={i.id}><td className="tabular-nums">{i.number}</td><td>{i.supplier}</td><td>{dateBR(i.issueDate)}</td><td className="text-right tabular-nums">{brl(i.total)}</td><td className="max-w-[220px] truncate font-mono text-[11px] muted" title={i.filePath ?? ""}>{i.filePath ?? "—"}</td></tr>)}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

function QuickEntry({ products, categories, suppliers }: { products: Prod[]; categories: string[]; suppliers: string[] }) {
  const router = useRouter();
  const [f, setF] = useState({ product: "", category: "", supplier: "", qty: "", cost: "", price: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    setF((o) => {
      const n = { ...o, [k]: v };
      if (k === "product") {
        const p = products.find((x) => x.name.toLowerCase() === v.toLowerCase());
        if (p) { n.category = p.category; n.supplier = n.supplier || p.supplier; n.cost = n.cost || p.avgCost.toFixed(2); n.price = n.price || p.salePrice.toFixed(2); }
      }
      return n;
    });
  };
  const existing = products.find((x) => x.name.toLowerCase() === f.product.toLowerCase());
  const margin = Number(f.price) > 0 ? ((Number(f.price) - Number(f.cost)) / Number(f.price)) * 100 : null;
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const r = await fetch("/api/entries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: j.error });
    setMsg({ ok: true, text: `Entrada registrada como PENDENTE_NOTA (#${j.entry.id}). Estoque atualizado — quando a nota chegar, faça o upload para conciliar.` });
    setF({ product: "", category: "", supplier: "", qty: "", cost: "", price: "" });
    router.refresh();
  }
  return (
    <form onSubmit={submit} className="card grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div className="sm:col-span-2 lg:col-span-3">
        <h2 className="font-semibold">Mercadoria chegou sem nota?</h2>
        <p className="text-sm muted">Cadastre agora para não travar a operação. O registro fica marcado como <b>PENDENTE_NOTA</b> até a conciliação.</p>
      </div>
      <div><label className="label">Produto *</label><input className="input" list="dl-prod" value={f.product} onChange={set("product")} required placeholder="Digite ou selecione" />
        <datalist id="dl-prod">{products.map((p) => <option key={p.id} value={p.name} />)}</datalist>
        <p className="mt-1 text-[11px] muted">{f.product ? (existing ? "Produto existente — estoque será somado." : "Novo produto será criado.") : ""}</p></div>
      <div><label className="label">Categoria</label><input className="input" list="dl-cat" value={f.category} onChange={set("category")} placeholder="Ex.: Eletrônicos" /><datalist id="dl-cat">{categories.map((c) => <option key={c} value={c} />)}</datalist></div>
      <div><label className="label">Fornecedor</label><input className="input" list="dl-sup" value={f.supplier} onChange={set("supplier")} placeholder="Ex.: Distribuidora X" /><datalist id="dl-sup">{suppliers.map((c) => <option key={c} value={c} />)}</datalist></div>
      <div><label className="label">Quantidade *</label><input className="input" type="number" min={1} step={1} value={f.qty} onChange={set("qty")} required /></div>
      <div><label className="label">Custo unitário estimado (R$) *</label><input className="input" type="number" min={0} step="0.01" value={f.cost} onChange={set("cost")} required /></div>
      <div><label className="label">Preço de venda (R$)</label><input className="input" type="number" min={0} step="0.01" value={f.price} onChange={set("price")} />
        {margin !== null && <p className={clsx("mt-1 text-[11px]", margin < 20 ? "text-red-500" : "muted")}>Margem bruta: {num(margin, 1)}%</p>}</div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
        <button className="btn-primary" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />} Registrar entrada</button>
        {msg && <span className={clsx("text-sm", msg.ok ? "text-emerald-600" : "text-red-500")}>{msg.text}</span>}
      </div>
    </form>
  );
}

function InvoiceUpload({ products, categories }: { products: Prod[]; categories: string[] }) {
  const router = useRouter();
  const [root, setRoot] = useState<FileSystemDirectoryHandle | null>(null);
  const [supported, setSupported] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [data, setData] = useState<{ parsed: Parsed; supplier: { name: string; term: number } | null; suggestions: Sugg[] } | null>(null);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [category, setCategory] = useState("Geral");
  const [done, setDone] = useState<string>("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { setSupported(fsSupported()); loadRoot().then(setRoot); }, []);

  async function handle(f: File) {
    setFile(f); setErr(""); setDone(""); setData(null); setBusy(true);
    const fd = new FormData(); fd.append("file", f);
    const r = await fetch("/api/invoices/parse", { method: "POST", body: fd });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setErr(j.error);
    setData(j);
    setDecisions(j.suggestions.map((s: Sugg) => (s.pending[0] && s.pending[0].score >= 75 ? { action: "link", entryId: s.pending[0].id } : { action: "new", productId: s.productId })));
  }
  const parsed = data?.parsed;
  const updParsed = (fn: (p: Parsed) => Parsed) => setData((d) => (d ? { ...d, parsed: fn(d.parsed) } : d));
  const total = useMemo(() => parsed?.items.reduce((s, i) => s + i.qty * i.unitValue, 0) ?? 0, [parsed]);
  const destPath = parsed && root ? `${root.name}/${parsed.issueDate.slice(0, 7)}/${safeName(parsed.supplier.name)}/${file?.name}` : null;

  async function confirm() {
    if (!parsed || !file) return;
    setBusy(true); setErr("");
    let filePath: string | undefined;
    try {
      if (root) filePath = await saveOrganized(root, file, parsed.issueDate, parsed.supplier.name);
    } catch (e) { setBusy(false); return setErr(`Não foi possível salvar o arquivo na pasta: ${(e as Error).message}`); }
    const r = await fetch("/api/invoices/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ parsed: { ...parsed, totalValue: parsed.totalValue || total }, decisions, fileName: file.name, filePath, category }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setErr(j.error);
    const s = j.summary;
    setDone(`Nota importada: ${s.linked} item(ns) conciliado(s) com lançamentos pendentes (ajuste de custo ${brl(s.costDelta)}), ${s.created} nova(s) entrada(s), ${s.newProducts} produto(s) criado(s).${filePath ? ` Arquivo salvo em ${filePath}.` : ""}`);
    setData(null); setFile(null);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="card flex flex-wrap items-center gap-3">
        <FolderTree size={20} className="text-brand-600" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">Organização automática de pastas</div>
          <div className="text-xs muted">
            {!supported ? "Seu navegador não suporta a File System Access API (use Chrome ou Edge no desktop). A nota será importada sem salvar arquivo local." :
              root ? <>Pasta raiz: <b>{root.name}</b> → estrutura <code>AAAA-MM/Nome_Do_Fornecedor/</code></> : "Selecione uma pasta raiz para salvar as notas organizadas por mês e fornecedor."}
          </div>
        </div>
        {supported && <button className="btn-ghost" onClick={async () => { try { setRoot(await pickRoot()); } catch { /* cancelado */ } }}><FolderOpen size={16} /> {root ? "Trocar pasta" : "Selecionar pasta raiz"}</button>}
      </section>

      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) handle(f); }}
        onClick={() => input.current?.click()}
        className={clsx("card flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed py-10 text-center transition", drag && "!border-brand-500 bg-brand-500/5")}
      >
        {busy && !data ? <Loader2 className="animate-spin text-brand-600" size={36} /> : <UploadCloud size={36} className="text-brand-600" />}
        <div className="font-semibold">Arraste a nota fiscal aqui ou clique para selecionar</div>
        <div className="text-xs muted">XML da NF-e (recomendado), PDF do DANFE ou imagem · Exemplos em <code>/samples</code></div>
        {file && <div className="text-xs text-2">{file.name}</div>}
        <input ref={input} type="file" accept=".xml,.pdf,.png,.jpg,.jpeg,.webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) handle(f); e.target.value = ""; }} />
      </div>
      {err && <div className="card border-red-500/40 text-sm text-red-500">{err}</div>}
      {done && <div className="card flex items-start gap-2 text-sm text-emerald-600"><CheckCircle2 size={18} className="shrink-0" /> {done}</div>}

      {parsed && (
        <section className="card flex flex-col gap-4">
          <h2 className="font-semibold">Revisão da nota ({parsed.source})</h2>
          {parsed.warnings.map((w, i) => <div key={i} className="flex items-start gap-2 rounded-lg bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{w}</div>)}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2"><label className="label">Fornecedor</label><input className="input" value={parsed.supplier.name} onChange={(e) => updParsed((p) => ({ ...p, supplier: { ...p.supplier, name: e.target.value } }))} />
              <p className="mt-1 text-[11px] muted">{data?.supplier ? `Reconhecido: ${data.supplier.name} (prazo ${data.supplier.term}d)` : "Novo fornecedor será cadastrado"}{parsed.supplier.cnpj ? ` · CNPJ ${parsed.supplier.cnpj}` : ""}</p></div>
            <div><label className="label">Número</label><input className="input" value={parsed.number} onChange={(e) => updParsed((p) => ({ ...p, number: e.target.value }))} /></div>
            <div><label className="label">Data de emissão</label><input className="input" type="date" value={parsed.issueDate} onChange={(e) => updParsed((p) => ({ ...p, issueDate: e.target.value }))} /></div>
            <div><label className="label">Categoria p/ novos produtos</label><input className="input" list="dl-cat2" value={category} onChange={(e) => setCategory(e.target.value)} /><datalist id="dl-cat2">{categories.map((c) => <option key={c} value={c} />)}</datalist></div>
          </div>
          <div className="overflow-x-auto">
            <table className="tbl min-w-[860px]">
              <thead><tr><th>Código</th><th>Descrição</th><th className="w-24">Qtd</th><th className="w-28">Vlr unit.</th><th className="text-right">Total</th><th className="w-[300px]">Conciliação</th><th /></tr></thead>
              <tbody>
                {parsed.items.map((it, i) => {
                  const s = data!.suggestions[i];
                  const d = decisions[i];
                  const setItem = (k: keyof Item, v: string) => updParsed((p) => ({ ...p, items: p.items.map((x, j) => (j === i ? { ...x, [k]: k === "qty" || k === "unitValue" ? Number(v) : v } : x)) }));
                  const linked = d?.action === "link" ? s?.pending.find((x) => x.id === d.entryId) : null;
                  return (
                    <tr key={i}>
                      <td><input className="input !px-2 !py-1 font-mono text-xs" value={it.code} onChange={(e) => setItem("code", e.target.value)} /></td>
                      <td><input className="input !px-2 !py-1" value={it.description} onChange={(e) => setItem("description", e.target.value)} /></td>
                      <td><input className="input !px-2 !py-1" type="number" value={it.qty} onChange={(e) => setItem("qty", e.target.value)} /></td>
                      <td><input className="input !px-2 !py-1" type="number" step="0.01" value={it.unitValue} onChange={(e) => setItem("unitValue", e.target.value)} /></td>
                      <td className="text-right tabular-nums">{brl(it.qty * it.unitValue)}</td>
                      <td>
                        <select className="input !px-2 !py-1 text-xs" value={d?.action === "link" ? `l:${d.entryId}` : d?.action === "ignore" ? "ignore" : `n:${d?.action === "new" ? d.productId ?? "" : ""}`}
                          onChange={(e) => { const v = e.target.value; setDecisions((ds) => ds.map((x, j) => (j !== i ? x : v === "ignore" ? { action: "ignore" } : v.startsWith("l:") ? { action: "link", entryId: Number(v.slice(2)) } : { action: "new", productId: v.slice(2) ? Number(v.slice(2)) : null }))); }}>
                          {s?.pending.length ? <optgroup label="Vincular a lançamento PENDENTE_NOTA">{s.pending.map((pe) => <option key={pe.id} value={`l:${pe.id}`}>#{pe.id} {pe.product} · {pe.qty} un · {dateBR(pe.entryDate)} ({pe.score}%)</option>)}</optgroup> : null}
                          <optgroup label="Nova entrada de estoque">
                            <option value="n:">Criar novo produto</option>
                            {products.map((p) => <option key={p.id} value={`n:${p.id}`}>{p.name}{s?.productId === p.id ? ` ✓ (${s.matchedBy})` : ""}</option>)}
                          </optgroup>
                          <option value="ignore">Ignorar item</option>
                        </select>
                        {linked && <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-600"><Link2 size={12} /> Atualiza custo {brl(linked.estimatedCost)} → {brl(it.unitValue)} sem duplicar estoque</div>}
                      </td>
                      <td><button aria-label="Remover item" className="muted hover:text-red-500" onClick={() => { updParsed((p) => ({ ...p, items: p.items.filter((_, j) => j !== i) })); setDecisions((ds) => ds.filter((_, j) => j !== i)); setData((dd) => dd && { ...dd, suggestions: dd.suggestions.filter((_, j) => j !== i) }); }}><Trash2 size={16} /></button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-ghost" onClick={() => { updParsed((p) => ({ ...p, items: [...p.items, { code: "", description: "", qty: 1, unitValue: 0 }] })); setDecisions((d) => [...d, { action: "new", productId: null }]); setData((dd) => dd && { ...dd, suggestions: [...dd.suggestions, { productId: null, productName: null, matchedBy: null, pending: [] }] }); }}><Plus size={16} /> Adicionar item</button>
            <div className="text-sm">Total dos itens: <b>{brl(total)}</b>{parsed.totalValue ? <span className="muted"> · Valor da nota: {brl(parsed.totalValue)}</span> : null}</div>
            <div className="ml-auto flex flex-wrap items-center gap-3">
              {destPath && <span className="font-mono text-[11px] muted">→ {destPath}</span>}
              <button className="btn-primary" disabled={busy || !parsed.items.length || !parsed.supplier.name} onClick={confirm}>{busy ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Confirmar importação</button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

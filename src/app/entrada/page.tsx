import { PackagePlus } from "lucide-react";
import { getSnapshot, listPendingEntries, listRecentInvoices } from "@/data/repository";
import { PageHeader } from "@/components/ui";
import EntradaClient from "./client";

export const dynamic = "force-dynamic";

export default function Entrada() {
  const { products, categories, suppliers } = getSnapshot();
  const pending = listPendingEntries();
  const invoices = listRecentInvoices(12);
  return (
    <>
      <PageHeader title="Entrada de Produtos" subtitle="Lançamento rápido sem nota, upload automático de NF-e e conciliação inteligente" icon={PackagePlus} />
      <EntradaClient
        products={products.map((p) => ({ id: p.id, name: p.name, salePrice: p.salePrice, avgCost: p.avgCost, category: p.category.name, supplier: p.supplier?.name ?? "" }))}
        categories={categories.map((c) => c.name)}
        suppliers={suppliers.map((s) => s.name)}
        pending={pending.map((e) => ({ id: e.id, product: e.product.name, supplier: e.supplier?.name ?? "—", qty: e.qty, cost: e.estimatedCost, date: e.entryDate.toISOString() }))}
        invoices={invoices.map((i) => ({ id: i.id, number: i.number, supplier: i.supplier.name, issueDate: i.issueDate.toISOString(), total: i.totalValue, items: i.itemCount, filePath: i.filePath ?? null, source: i.source }))}
      />
    </>
  );
}

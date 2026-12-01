/**
 * Entidades de domínio (RASCUNHO).
 * Fonte única dos modelos enquanto não há banco. Quando consolidado,
 * estes tipos viram o schema (Prisma/SQL) — ver docs/ENTIDADES.md.
 */

export type Id = number;

export interface Supplier { id: Id; name: string; cnpj?: string | null; paymentTermDays: number; active: boolean; createdAt: Date }
export interface Category { id: Id; name: string }

export interface Product {
  id: Id; sku: string; name: string; categoryId: Id; supplierId?: Id | null;
  stockQty: number; avgCost: number; lastRealCost?: number | null; salePrice: number; minStock: number; createdAt: Date;
}

export type EntryStatus = "PENDENTE_NOTA" | "CONCILIADA";
export interface StockEntry {
  id: Id; productId: Id; supplierId?: Id | null; qty: number; estimatedCost: number; unitCost: number;
  status: EntryStatus; invoiceId?: Id | null; entryDate: Date; notes?: string | null;
}

export type InvoiceSource = "XML" | "PDF" | "IMAGEM";
export interface Invoice {
  id: Id; number: string; accessKey?: string | null; supplierId: Id; issueDate: Date; totalValue: number;
  dueDate?: Date | null; paidAt?: Date | null; fileName?: string | null; filePath?: string | null; source: InvoiceSource | string; createdAt: Date;
}
export interface InvoiceItem { id: Id; invoiceId: Id; productId?: Id | null; code?: string | null; description: string; ncm?: string | null; qty: number; unitValue: number }

export interface Channel { id: Id; name: string }
/** Investimento de marketing e leads por canal/mês (YYYY-MM) */
export interface ChannelMonthly { channelId: Id; month: string; spend: number; leads: number }

export interface Customer { id: Id; name: string; email?: string | null; channelId: Id; createdAt: Date }

export type PaymentMethod = "PIX" | "DINHEIRO" | "DEBITO" | "CREDITO" | "BOLETO";
export interface SaleItem { productId: Id; qty: number; unitPrice: number; unitCost: number }
export interface Sale { id: Id; customerId: Id; channelId: Id; date: Date; total: number; paymentMethod: PaymentMethod | string; dueDate: Date; paidAt?: Date | null; items: SaleItem[] }

export type ExpenseType = "FIXO" | "VARIAVEL";
export interface Expense { id: Id; description: string; type: ExpenseType | string; category: string; amount: number; date: Date; dueDate: Date; paidAt?: Date | null }

export interface PriceHistory { id: Id; productId: Id; oldPrice: number; newPrice: number; oldCost?: number | null; reason?: string | null; createdAt: Date }

export interface Settings { taxRate: number; cardFeeRate: number; commissionRate: number; desiredMargin: number }

/** Estado completo (normalizado) — equivale às tabelas do futuro banco. */
export interface DataStore {
  suppliers: Supplier[]; categories: Category[]; products: Product[]; entries: StockEntry[];
  invoices: Invoice[]; invoiceItems: InvoiceItem[]; channels: Channel[]; channelMonthly: ChannelMonthly[];
  customers: Customer[]; sales: Sale[]; expenses: Expense[]; priceHistory: PriceHistory[]; settings: Settings;
}

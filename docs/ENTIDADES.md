# Entidades — rascunho para validação

Fonte atual: `src/domain/types.ts`. Sem banco: dados mock em memória (`src/data/mock-generator.ts`), reiniciam a cada restart.

| Entidade | Campos-chave | Usada por |
|---|---|---|
| Supplier (Fornecedor) | name, cnpj, paymentTermDays, active | Entrada, Financeiro (PMP), Home |
| Category | name | Produtos, Mix comercial |
| Product | sku, categoryId, supplierId, stockQty, avgCost, lastRealCost, salePrice, minStock | Todas |
| StockEntry (Entrada) | productId, qty, estimatedCost, unitCost, status `PENDENTE_NOTA`/`CONCILIADA`, invoiceId | Entrada, Estoque, Home |
| Invoice (NF) | number, accessKey, supplierId, issueDate, totalValue, dueDate, paidAt, filePath, source | Entrada, Financeiro |
| InvoiceItem | invoiceId, productId, code, description, ncm, qty, unitValue | Conciliação |
| Customer | name, email, channelId, createdAt | Retenção, Expansão |
| Channel / ChannelMonthly | name · month, spend, leads | Expansão (CAC), Comercial (conversão) |
| Sale + SaleItem | customerId, channelId, date, total, paymentMethod, dueDate, paidAt · productId, qty, unitPrice, unitCost | Todas analíticas |
| Expense | type `FIXO`/`VARIAVEL`, category, amount, date, dueDate, paidAt | Financeiro, Precificação |
| PriceHistory | productId, oldPrice, newPrice, oldCost, reason | Precificação |
| Settings | taxRate, cardFeeRate, commissionRate, desiredMargin | Precificação |

## Pontos em aberto (decidir antes de criar o schema)
- **Multiempresa / filiais?** Hoje 1 empresa. Filial exigiria `companyId`/`branchId` em quase tudo.
- **Usuários e permissões** (quem lança, quem aprova preço).
- **Contas a pagar/receber**: hoje embutido em Sale (dueDate/paidAt), Invoice e Expense. Separar em `Receivable`/`Payable` com parcelas?
- **Parcelamento de cartão** e antecipação de recebíveis.
- **Unidade de medida / variações** (cor, tamanho) e código de barras (EAN).
- **Movimentação de estoque genérica** (perdas, ajustes, devoluções) além de entrada/venda.
- **Origem das vendas**: PDV próprio, importação de marketplace ou integração?
- **Leads/marketing**: input manual mensal ou integração (Meta/Google)?
- **Impostos**: alíquota única (Simples) ou por produto/NCM?

# GestãoCore BI

Next.js 15 (App Router) · TypeScript · Tailwind · Recharts. **Sem banco por enquanto** — dados mock em memória.

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
```

## Estrutura
```
src/
  app/            rotas (páginas + api/)
  components/     UI, gráficos, layout (shell)
  domain/         types.ts — entidades (rascunho, fonte única dos modelos)
  data/           mock-generator.ts (dados fictícios) · repository.ts (acesso a dados)
  services/       analytics.ts (KPIs/diagnósticos) · nfe-parser.ts (XML/PDF)
  lib/            format, period, fs-access (File System Access API)
docs/ENTIDADES.md entidades + decisões em aberto antes do banco
samples/          NF-e XML de exemplo para testar conciliação
```

Páginas e serviços só falam com `data/repository.ts`. Quando o banco entrar, troca-se a implementação desse arquivo.

Alterações (lançamentos, notas, preços) ficam em memória e **somem ao reiniciar o servidor**.

## Módulos
| Rota | Conteúdo |
|---|---|
| `/` | KPIs executivos, entradas×saídas, saúde do negócio |
| `/entrada` | Lançamento rápido (PENDENTE_NOTA), upload XML/PDF, conciliação, pastas `AAAA-MM/Fornecedor/` |
| `/precificacao` | Markup divisor, rateio de custo fixo, alerta de prejuízo, aplicar preço + histórico |
| `/ranking` | Rating 0–100, badges |
| `/estoque` | Giro, cobertura, ABC, GMROI, scatter, Pareto |
| `/financeiro` | Fluxo de caixa, ciclo financeiro, MC, inadimplência, cascata |
| `/expansao` | CAC, LTV, LTV/CAC, break-even, canais |
| `/comercial` | Ticket, YoY, MoM, conversão, mix |
| `/retencao` | Churn, retenção, cohort, histograma |

Período global: `?p=30d|6m|12m|custom&from=AAAA-MM-DD&to=AAAA-MM-DD`.

## Limitações
- PDF: extração heurística (revisável). Imagem: sem OCR.
- File System Access API: só Chrome/Edge desktop.
- Sem autenticação.

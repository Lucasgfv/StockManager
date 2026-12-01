import { Calculator } from "lucide-react";
import { getSnapshot } from "@/data/repository";
import { pricingBase } from "@/services/analytics";
import { PageHeader } from "@/components/ui";
import PricingClient from "./client";

export const dynamic = "force-dynamic";

export default async function Precificacao({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const base = pricingBase(getSnapshot());
  return (
    <>
      <PageHeader title="Calculadora de Precificação" subtitle="Markup divisor com rateio automático de custos fixos e simulação em tempo real" icon={Calculator} />
      <PricingClient base={base} initialId={sp.produto ? Number(sp.produto) : undefined} />
    </>
  );
}

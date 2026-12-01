"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, PackagePlus, Calculator, Trophy, Boxes, Wallet, Rocket, TrendingUp, HeartHandshake, Menu, X, Moon, Sun, CalendarRange, BarChart3,
} from "lucide-react";
import clsx from "clsx";

const NAV = [
  { href: "/", label: "Visão Executiva", icon: LayoutDashboard },
  { href: "/entrada", label: "Entrada de Produtos", icon: PackagePlus },
  { href: "/precificacao", label: "Precificação", icon: Calculator },
  { href: "/ranking", label: "Ranking de Produtos", icon: Trophy },
  { href: "/estoque", label: "Inteligência de Estoque", icon: Boxes },
  { href: "/financeiro", label: "Saúde Financeira", icon: Wallet },
  { href: "/expansao", label: "Expansão e Escala", icon: Rocket },
  { href: "/comercial", label: "Performance Comercial", icon: TrendingUp },
  { href: "/retencao", label: "Retenção de Clientes", icon: HeartHandshake },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const sp = useSearchParams();
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  useEffect(() => setOpen(false), [path]);

  const nav = (
    <nav className="flex flex-col gap-1">
      {NAV.map((n) => {
        const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
        return (
          <Link key={n.href} href={`${n.href}${qs}`} className={clsx("flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition", active ? "bg-brand-600 text-white" : "text-2 hover:bg-[var(--surface-2)]")}>
            <n.icon size={18} /> {n.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r p-4 lg:flex" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <Brand />
        {nav}
        <p className="mt-auto text-[11px] muted">GestãoCore BI · protótipo</p>
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-72 flex-col gap-6 p-4" style={{ background: "var(--surface)" }}>
            <div className="flex items-center justify-between"><Brand /><button aria-label="Fechar menu" onClick={() => setOpen(false)}><X /></button></div>
            {nav}
          </aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex flex-wrap items-center gap-2 border-b px-4 py-3 backdrop-blur sm:px-6" style={{ background: "color-mix(in srgb, var(--surface) 88%, transparent)", borderColor: "var(--border)" }}>
          <button className="lg:hidden" aria-label="Abrir menu" onClick={() => setOpen(true)}><Menu /></button>
          <div className="lg:hidden"><Brand small /></div>
          <div className="ml-auto flex items-center gap-2">
            <PeriodSelector />
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}

function Brand({ small }: { small?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2 font-bold">
      <span className="rounded-lg bg-brand-600 p-1.5 text-white"><BarChart3 size={small ? 16 : 20} /></span>
      <span className={small ? "text-sm" : "text-lg"}>GestãoCore <span className="text-brand-600">BI</span></span>
    </Link>
  );
}

function PeriodSelector() {
  const router = useRouter(), path = usePathname(), sp = useSearchParams();
  const p = sp.get("p") ?? "6m";
  const [from, setFrom] = useState(sp.get("from") ?? "");
  const [to, setTo] = useState(sp.get("to") ?? "");
  const go = (params: Record<string, string>) => {
    const q = new URLSearchParams(params);
    router.push(`${path}?${q.toString()}`);
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <CalendarRange size={16} className="muted hidden sm:block" />
      <select aria-label="Período" className="input !w-auto !py-1.5" value={p} onChange={(e) => (e.target.value === "custom" ? go({ p: "custom", from: from || new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10), to: to || new Date().toISOString().slice(0, 10) }) : go({ p: e.target.value }))}>
        <option value="30d">Últimos 30 dias</option>
        <option value="6m">Últimos 6 meses</option>
        <option value="12m">Últimos 12 meses</option>
        <option value="custom">Personalizado</option>
      </select>
      {p === "custom" && (
        <>
          <input type="date" className="input !w-auto !py-1.5" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Data inicial" />
          <input type="date" className="input !w-auto !py-1.5" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Data final" />
          <button className="btn-primary !py-1.5" onClick={() => go({ p: "custom", from, to })}>Aplicar</button>
        </>
      )}
    </div>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggle = () => {
    const d = !dark;
    setDark(d);
    document.documentElement.classList.toggle("dark", d);
    try { localStorage.setItem("theme", d ? "dark" : "light"); } catch {}
  };
  return (
    <button onClick={toggle} className="btn-ghost !px-2.5 !py-1.5" aria-label="Alternar tema">
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}

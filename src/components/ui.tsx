import { AlertTriangle, CheckCircle2, Info, OctagonAlert, Lightbulb, type LucideIcon } from "lucide-react";
import type { Insight, Level } from "@/services/analytics";
import clsx from "clsx";

export function PageHeader({ title, subtitle, icon: Icon }: { title: string; subtitle?: string; icon?: LucideIcon }) {
  return (
    <div className="mb-6 flex items-start gap-3">
      {Icon && <div className="rounded-lg bg-brand-600/10 p-2 text-brand-600"><Icon size={22} /></div>}
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">{title}</h1>
        {subtitle && <p className="text-sm muted">{subtitle}</p>}
      </div>
    </div>
  );
}

const levelColor: Record<Level, string> = { danger: "var(--crit)", warning: "var(--warn)", success: "var(--good)", info: "var(--info)" };
const levelIcon: Record<Level, LucideIcon> = { danger: OctagonAlert, warning: AlertTriangle, success: CheckCircle2, info: Info };
const levelLabel: Record<Level, string> = { danger: "Crítico", warning: "Atenção", success: "Saudável", info: "Insight" };

export function StatusPill({ level, children }: { level: Level; children?: React.ReactNode }) {
  const I = levelIcon[level];
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium" style={{ color: levelColor[level], background: `color-mix(in srgb, ${levelColor[level]} 12%, transparent)` }}>
      <I size={12} /> {children ?? levelLabel[level]}
    </span>
  );
}

export function Kpi({ label, value, hint, icon: Icon, level, formula }: { label: string; value: string; hint?: React.ReactNode; icon?: LucideIcon; level?: Level; formula?: string }) {
  return (
    <div className="card flex flex-col gap-1" title={formula}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide muted">{label}</span>
        {Icon && <Icon size={18} className="muted" />}
      </div>
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-2">
        {level && <StatusPill level={level} />}
        {hint}
      </div>
      {formula && <div className="mt-1 font-mono text-[10px] muted">{formula}</div>}
    </div>
  );
}

export function ChartCard({ title, subtitle, children, className, actions }: { title: string; subtitle?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <section className={clsx("card", className)}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {subtitle && <p className="text-xs muted">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Diagnostics({ items }: { items: Insight[] }) {
  return (
    <section className="card">
      <div className="mb-3 flex items-center gap-2">
        <Lightbulb size={18} className="text-amber-500" />
        <h2 className="font-semibold">Diagnóstico e Recomendação Prática</h2>
      </div>
      <ul className="grid gap-3 md:grid-cols-2">
        {items.map((it, i) => {
          const I = levelIcon[it.level];
          return (
            <li key={i} className="flex gap-3 rounded-lg border p-3" style={{ borderColor: "var(--border)", borderLeft: `4px solid ${levelColor[it.level]}` }}>
              <I size={18} style={{ color: levelColor[it.level] }} className="mt-0.5 shrink-0" />
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">{it.title} <StatusPill level={it.level} /></div>
                <p className="mt-1 text-sm text-2">{it.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

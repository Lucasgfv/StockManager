export type PeriodKey = "30d" | "6m" | "12m" | "custom";
export interface Period { key: PeriodKey; start: Date; end: Date; days: number; label: string }
export const DAY = 86400000;

export type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parsePeriod(sp: SP): Period {
  const key = (one(sp.p) as PeriodKey) || "6m";
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  let start = new Date(end);
  let label = "Últimos 6 meses";
  if (key === "30d") { start = new Date(end.getTime() - 30 * DAY); label = "Últimos 30 dias"; }
  else if (key === "12m") { start.setMonth(start.getMonth() - 12); label = "Últimos 12 meses"; }
  else if (key === "custom") {
    const f = one(sp.from), t = one(sp.to);
    if (f && t) {
      start = new Date(`${f}T00:00:00`);
      const e = new Date(`${t}T23:59:59`);
      if (!isNaN(start.getTime()) && !isNaN(e.getTime()) && e > start) {
        return { key, start, end: e, days: Math.max(1, Math.round((e.getTime() - start.getTime()) / DAY)), label: `${f.split("-").reverse().join("/")} a ${t.split("-").reverse().join("/")}` };
      }
    }
    start.setMonth(start.getMonth() - 6);
  } else start.setMonth(start.getMonth() - 6);
  start.setHours(0, 0, 0, 0);
  return { key: key === "custom" ? "custom" : key, start, end, days: Math.max(1, Math.round((end.getTime() - start.getTime()) / DAY)), label };
}

export const inRange = (d: Date, s: Date, e: Date) => d >= s && d <= e;
export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
export function monthKeys(s: Date, e: Date): string[] {
  const out: string[] = [];
  const c = new Date(s.getFullYear(), s.getMonth(), 1);
  while (c <= e) { out.push(monthKey(c)); c.setMonth(c.getMonth() + 1); }
  return out;
}
/** fração de um mês (YYYY-MM) que cai dentro do intervalo */
export function monthOverlap(key: string, s: Date, e: Date) {
  const [y, m] = key.split("-").map(Number);
  const ms = new Date(y, m - 1, 1), me = new Date(y, m, 0, 23, 59, 59);
  const a = Math.max(ms.getTime(), s.getTime()), b = Math.min(me.getTime(), e.getTime());
  return b <= a ? 0 : (b - a) / (me.getTime() - ms.getTime());
}

export const brl = (n: number, digits = 2) =>
  (Number.isFinite(n) ? n : 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: digits, maximumFractionDigits: digits });
export const brlShort = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e6) return `R$ ${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (a >= 1e3) return `R$ ${(n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return brl(n, 0);
};
export const num = (n: number, digits = 0) =>
  (Number.isFinite(n) ? n : 0).toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const pct = (n: number, digits = 1) => `${num(n, digits)}%`;
export const dateBR = (d: Date | string) => new Date(d).toLocaleDateString("pt-BR");
export const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const monthLabel = (key: string) => {
  const [y, m] = key.split("-");
  return `${MONTHS[Number(m) - 1]}/${y.slice(2)}`;
};

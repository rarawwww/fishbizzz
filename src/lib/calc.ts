import { Expense, Product, Sale, SaleItem } from './types';
import { addDays, formatMonth, monthKey, parseISO, startOfWeek, todayISO, toISODate } from './format';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** HPP rata-rata baru = (nilai stok lama + nilai pembelian baru) / (qty lama + qty baru) */
export function weightedAvgCost(oldStock: number, oldCost: number, addQty: number, addCost: number): number {
  const totalQty = oldStock + addQty;
  if (totalQty <= 0) return addCost;
  if (oldStock <= 0) return addCost; // stok kosong: harga beli baru menjadi HPP
  return round2((oldStock * oldCost + addQty * addCost) / totalQty);
}

export function saleTotals(items: Pick<SaleItem, 'qty' | 'price' | 'cost'>[], discount: number) {
  const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0);
  const total = Math.max(0, subtotal - discount);
  const cogs = items.reduce((s, i) => s + i.qty * i.cost, 0);
  return { subtotal, total, cogs, profit: total - cogs };
}

/** Pendapatan bersih satu item setelah diskon dialokasikan proporsional. */
export function itemNet(sale: Sale, item: SaleItem): number {
  const gross = item.qty * item.price;
  return sale.subtotal > 0 ? (gross * sale.total) / sale.subtotal : 0;
}

// ---------- Rentang tanggal ----------
export type Preset = 'today' | 'week' | 'month' | 'year' | 'custom' | 'all';
export interface DateRange {
  from: string | null;
  to: string | null;
}
export function presetRange(p: Preset, custom?: { from: string; to: string }): DateRange {
  const t = todayISO();
  switch (p) {
    case 'today':
      return { from: t, to: t };
    case 'week':
      return { from: startOfWeek(t), to: addDays(startOfWeek(t), 6) };
    case 'month':
      return { from: `${t.slice(0, 7)}-01`, to: `${t.slice(0, 7)}-31` };
    case 'year':
      return { from: `${t.slice(0, 4)}-01-01`, to: `${t.slice(0, 4)}-12-31` };
    case 'custom':
      return { from: custom?.from || null, to: custom?.to || null };
    default:
      return { from: null, to: null };
  }
}
export const inRange = (date: string, r: DateRange) => (!r.from || date >= r.from) && (!r.to || date <= r.to);

// ---------- Ringkasan keuangan ----------
export interface Summary {
  omzet: number;
  cogs: number;
  grossProfit: number;
  opex: number;
  netProfit: number;
  margin: number; // persen, 0 bila omzet 0
  txCount: number;
  itemsSold: number;
  avgTx: number;
  avgProfitPerTx: number;
}

export function summarize(sales: Sale[], expenses: Expense[], r: DateRange): Summary {
  const s = sales.filter((x) => inRange(x.date, r));
  const e = expenses.filter((x) => inRange(x.date, r));
  const omzet = s.reduce((a, x) => a + x.total, 0);
  const cogs = s.reduce((a, x) => a + x.cogs, 0);
  const grossProfit = omzet - cogs;
  const opex = e.reduce((a, x) => a + x.total, 0);
  const netProfit = grossProfit - opex;
  const txCount = s.length;
  return {
    omzet,
    cogs,
    grossProfit,
    opex,
    netProfit,
    margin: omzet > 0 ? (netProfit / omzet) * 100 : 0,
    txCount,
    itemsSold: s.reduce((a, x) => a + x.items.reduce((b, i) => b + i.qty, 0), 0),
    avgTx: txCount > 0 ? omzet / txCount : 0,
    avgProfitPerTx: txCount > 0 ? grossProfit / txCount : 0,
  };
}

export interface ProductStat {
  productId: string;
  name: string;
  unit: string;
  qty: number;
  revenue: number;
  cogs: number;
  profit: number;
}

/** Rekap penjualan per produk (omzet sudah setelah diskon, sehingga total = omzet). */
export function productStats(sales: Sale[], r: DateRange): ProductStat[] {
  const map = new Map<string, ProductStat>();
  for (const sale of sales) {
    if (!inRange(sale.date, r)) continue;
    for (const it of sale.items) {
      const cur = map.get(it.productId) ?? {
        productId: it.productId,
        name: it.name,
        unit: it.unit,
        qty: 0,
        revenue: 0,
        cogs: 0,
        profit: 0,
      };
      const rev = itemNet(sale, it);
      cur.qty += it.qty;
      cur.revenue += rev;
      cur.cogs += it.qty * it.cost;
      cur.profit += rev - it.qty * it.cost;
      map.set(it.productId, cur);
    }
  }
  return [...map.values()];
}

export interface MonthPoint extends Summary {
  month: string; // YYYY-MM
  label: string;
}

/** Deret bulanan untuk n bulan terakhir (termasuk bulan ini). */
export function monthlySeries(sales: Sale[], expenses: Expense[], n = 6): MonthPoint[] {
  const now = parseISO(todayISO());
  const out: MonthPoint[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = toISODate(d).slice(0, 7);
    const sm = summarize(sales, expenses, { from: `${ym}-01`, to: `${ym}-31` });
    out.push({ ...sm, month: ym, label: formatMonth(ym) });
  }
  return out;
}

export interface DayPoint {
  date: string;
  omzet: number;
  grossProfit: number;
}
export function dailySeries(sales: Sale[], days: number): DayPoint[] {
  const t = todayISO();
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(t, -i);
    let omzet = 0;
    let cogs = 0;
    for (const s of sales) {
      if (s.date === date) {
        omzet += s.total;
        cogs += s.cogs;
      }
    }
    out.push({ date, omzet, grossProfit: omzet - cogs });
  }
  return out;
}

export function expenseByCategory(expenses: Expense[], r: DateRange) {
  const map = new Map<string, number>();
  for (const e of expenses) if (inRange(e.date, r)) map.set(e.category, (map.get(e.category) ?? 0) + e.total);
  return [...map.entries()].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);
}

// ---------- Persediaan ----------
export const minStockOf = (p: Product, defaultMin: number) => p.minStock ?? defaultMin;
export const isLowStock = (p: Product, defaultMin: number) => p.stock <= minStockOf(p, defaultMin);

export function inventorySummary(products: Product[], defaultMin: number) {
  return {
    productCount: products.length,
    totalStock: products.reduce((a, p) => a + p.stock, 0),
    totalValue: products.reduce((a, p) => a + p.stock * p.costPrice, 0),
    availableCount: products.filter((p) => p.stock > 0).length,
    lowStock: products.filter((p) => isLowStock(p, defaultMin)),
  };
}

export function growthPercent(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}
export { monthKey };

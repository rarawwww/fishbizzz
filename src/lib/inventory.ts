import { Fail, Product, Sale, SaleItem, StockMovement } from './types';
import { weightedAvgCost } from './calc';

export function newId(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nextProductId(products: Product[]): string {
  let max = 0;
  for (const p of products) {
    const m = /^BRG-(\d+)$/.exec(p.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `BRG-${String(max + 1).padStart(3, '0')}`;
}

export function nextSaleNumber(sales: Sale[], date: string): string {
  const prefix = `TRX-${date.replace(/-/g, '')}-`;
  let max = 0;
  for (const s of sales) {
    if (s.number.startsWith(prefix)) max = Math.max(max, Number(s.number.slice(prefix.length)) || 0);
  }
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
}

function movement(
  p: Product,
  m: Omit<StockMovement, 'id' | 'productId' | 'productName' | 'oldStock' | 'oldCost'>
): StockMovement {
  return { id: newId(), productId: p.id, productName: p.name, oldStock: p.stock, oldCost: p.costPrice, ...m };
}

/** Penambahan stok dengan HPP moving weighted average. */
export function restockProduct(p: Product, qty: number, unitCost: number, date: string, note = '') {
  const newCost = weightedAvgCost(p.stock, p.costPrice, qty, unitCost);
  const mv = movement(p, {
    date,
    type: 'restock',
    qty,
    unitCost,
    newStock: p.stock + qty,
    newCost,
    note,
  });
  const product: Product = { ...p, stock: p.stock + qty, costPrice: newCost, lastRestock: date };
  return { product, movement: mv };
}

/** Penyesuaian stok (hasil opname, ikan mati, rusak, dst.). Harga modal opsional. */
export function adjustProduct(p: Product, newStock: number, newCost: number | null, date: string, note = '') {
  const cost = newCost ?? p.costPrice;
  const mv = movement(p, {
    date,
    type: 'adjustment',
    qty: newStock - p.stock,
    unitCost: cost,
    newStock,
    newCost: cost,
    note,
  });
  return { product: { ...p, stock: newStock, costPrice: cost }, movement: mv };
}

export type AppliedSale =
  | { ok: true; products: Product[]; items: SaleItem[]; movements: StockMovement[] }
  | Fail;

export interface SaleLine {
  productId: string;
  qty: number;
  price: number;
}

/** Mengurangi stok untuk setiap baris penjualan; menolak bila stok tidak cukup. Fungsi murni. */
export function applySaleItems(products: Product[], lines: SaleLine[], date: string, ref: string): AppliedSale {
  if (lines.length === 0) return { ok: false, error: 'Tambahkan minimal satu produk.' };
  const map = new Map(products.map((p) => [p.id, p]));
  const items: SaleItem[] = [];
  const movements: StockMovement[] = [];

  for (const line of lines) {
    const p = map.get(line.productId);
    if (!p) return { ok: false, error: 'Ada produk yang belum dipilih atau sudah dihapus.' };
    if (!Number.isFinite(line.qty) || line.qty <= 0) return { ok: false, error: `Jumlah untuk "${p.name}" harus lebih dari 0.` };
    if (!Number.isFinite(line.price) || line.price < 0) return { ok: false, error: `Harga jual "${p.name}" tidak valid.` };
    if (line.qty > p.stock + 1e-9) {
      return {
        ok: false,
        error: `Stok "${p.name}" tidak mencukupi (tersedia ${p.stock} ${p.unit}, diminta ${line.qty} ${p.unit}).`,
      };
    }
    items.push({ productId: p.id, name: p.name, unit: p.unit, qty: line.qty, price: line.price, cost: p.costPrice });
    movements.push(
      movement(p, {
        date,
        type: 'sale',
        qty: -line.qty,
        unitCost: p.costPrice,
        newStock: Math.round((p.stock - line.qty) * 1e6) / 1e6,
        newCost: p.costPrice,
        note: `Penjualan ${ref}`,
      })
    );
    map.set(p.id, { ...p, stock: Math.round((p.stock - line.qty) * 1e6) / 1e6 });
  }
  return { ok: true, products: products.map((p) => map.get(p.id) ?? p), items, movements };
}

/**
 * Mengembalikan stok dari transaksi (hapus / edit). Barang kembali ke persediaan
 * dengan nilai HPP saat terjual, sehingga HPP rata-rata tetap konsisten.
 */
export function revertSale(products: Product[], sale: Sale, date: string, reason: string) {
  const map = new Map(products.map((p) => [p.id, p]));
  const movements: StockMovement[] = [];
  for (const it of sale.items) {
    const p = map.get(it.productId);
    if (!p) continue; // produk sudah dihapus
    const newCost = weightedAvgCost(p.stock, p.costPrice, it.qty, it.cost);
    movements.push(
      movement(p, {
        date,
        type: 'sale_return',
        qty: it.qty,
        unitCost: it.cost,
        newStock: Math.round((p.stock + it.qty) * 1e6) / 1e6,
        newCost,
        note: `${reason} ${sale.number}`,
      })
    );
    map.set(p.id, { ...p, stock: Math.round((p.stock + it.qty) * 1e6) / 1e6, costPrice: newCost });
  }
  return { products: products.map((p) => map.get(p.id) ?? p), movements };
}

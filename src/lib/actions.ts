// Seluruh aturan bisnis (stok, HPP, transaksi) ada di sini sebagai fungsi murni:
// (data lama, input) -> data baru | error. Store React hanya membungkusnya.
import { AppData, Expense, Fail, PaymentMethod, Product, Sale } from './types';
import { saleTotals } from './calc';
import { adjustProduct, applySaleItems, newId, nextProductId, nextSaleNumber, restockProduct, revertSale, SaleLine } from './inventory';
import { todayISO } from './format';

export type Out<T extends object = object> = ({ ok: true; data: AppData } & T) | Fail;
const fail = (error: string): Fail => ({ ok: false, error });
const isNum = (n: number) => Number.isFinite(n);

export interface ProductInput {
  name: string;
  category: string;
  unit: string;
  sellPrice: number;
  minStock: number | null;
  initialStock: number;
  costPrice: number;
}

export function addProduct(d: AppData, i: ProductInput): Out<{ product: Product }> {
  const name = i.name.trim();
  if (!name) return fail('Nama produk wajib diisi.');
  if (!i.category) return fail('Pilih kategori produk.');
  if (!i.unit.trim()) return fail('Satuan wajib diisi.');
  if (!isNum(i.sellPrice) || i.sellPrice < 0) return fail('Harga jual tidak valid.');
  if (!isNum(i.initialStock) || i.initialStock < 0) return fail('Stok awal tidak valid.');
  if (!isNum(i.costPrice) || i.costPrice < 0) return fail('Harga modal tidak valid.');
  if (d.products.some((p) => p.name.trim().toLowerCase() === name.toLowerCase()))
    return fail('Produk dengan nama yang sama sudah ada.');
  const today = todayISO();
  const product: Product = {
    id: nextProductId(d.products),
    name,
    category: i.category,
    unit: i.unit.trim(),
    stock: i.initialStock,
    costPrice: i.costPrice,
    sellPrice: i.sellPrice,
    minStock: i.minStock,
    lastRestock: i.initialStock > 0 ? today : null,
    createdAt: new Date().toISOString(),
  };
  const movements = [...d.movements];
  if (i.initialStock > 0)
    movements.push({
      id: newId(), productId: product.id, productName: product.name, date: today, type: 'initial',
      qty: i.initialStock, unitCost: i.costPrice, oldStock: 0, newStock: i.initialStock, oldCost: 0, newCost: i.costPrice,
      note: 'Stok awal',
    });
  return { ok: true, data: { ...d, products: [...d.products, product], movements }, product };
}

export function updateProduct(
  d: AppData,
  id: string,
  patch: { name: string; category: string; unit: string; sellPrice: number; minStock: number | null }
): Out {
  const p = d.products.find((x) => x.id === id);
  if (!p) return fail('Produk tidak ditemukan.');
  const name = patch.name.trim();
  if (!name) return fail('Nama produk wajib diisi.');
  if (!patch.unit.trim()) return fail('Satuan wajib diisi.');
  if (!isNum(patch.sellPrice) || patch.sellPrice < 0) return fail('Harga jual tidak valid.');
  if (d.products.some((x) => x.id !== id && x.name.trim().toLowerCase() === name.toLowerCase()))
    return fail('Produk dengan nama yang sama sudah ada.');
  const updated: Product = { ...p, name, category: patch.category, unit: patch.unit.trim(), sellPrice: patch.sellPrice, minStock: patch.minStock };
  return { ok: true, data: { ...d, products: d.products.map((x) => (x.id === id ? updated : x)) } };
}

export function deleteProduct(d: AppData, id: string): Out {
  if (!d.products.some((p) => p.id === id)) return fail('Produk tidak ditemukan.');
  return { ok: true, data: { ...d, products: d.products.filter((p) => p.id !== id) } };
}

export function restock(d: AppData, id: string, qty: number, unitCost: number, date: string, note: string): Out {
  const p = d.products.find((x) => x.id === id);
  if (!p) return fail('Produk tidak ditemukan.');
  if (!isNum(qty) || qty <= 0) return fail('Jumlah stok yang ditambahkan harus lebih dari 0.');
  if (!isNum(unitCost) || unitCost < 0) return fail('Harga beli tidak valid.');
  if (!date) return fail('Tanggal wajib diisi.');
  const r = restockProduct(p, qty, unitCost, date, note.trim());
  return {
    ok: true,
    data: { ...d, products: d.products.map((x) => (x.id === id ? r.product : x)), movements: [...d.movements, r.movement] },
  };
}

export function adjustStock(d: AppData, id: string, newStock: number, newCost: number | null, date: string, note: string): Out {
  const p = d.products.find((x) => x.id === id);
  if (!p) return fail('Produk tidak ditemukan.');
  if (!isNum(newStock) || newStock < 0) return fail('Stok baru tidak valid.');
  if (newCost !== null && (!isNum(newCost) || newCost < 0)) return fail('Harga modal tidak valid.');
  if (newStock === p.stock && (newCost === null || newCost === p.costPrice)) return fail('Tidak ada perubahan untuk disimpan.');
  const r = adjustProduct(p, newStock, newCost, date, note.trim() || 'Penyesuaian stok');
  return {
    ok: true,
    data: { ...d, products: d.products.map((x) => (x.id === id ? r.product : x)), movements: [...d.movements, r.movement] },
  };
}

export interface SaleInput {
  date: string;
  lines: SaleLine[];
  discount: number;
  payment: PaymentMethod;
  note: string;
}

/** Simpan transaksi baru, atau edit (stok lama dikembalikan dulu lalu dihitung ulang). */
export function saveSale(d: AppData, i: SaleInput, editingId?: string): Out<{ sale: Sale }> {
  if (!i.date) return fail('Tanggal transaksi wajib diisi.');
  if (!isNum(i.discount) || i.discount < 0) return fail('Diskon tidak valid.');
  const existing = editingId ? d.sales.find((s) => s.id === editingId) : undefined;
  if (editingId && !existing) return fail('Transaksi tidak ditemukan.');

  let products = d.products;
  let movements = d.movements;
  if (existing) {
    const rev = revertSale(products, existing, todayISO(), 'Koreksi transaksi');
    products = rev.products;
    movements = [...movements, ...rev.movements];
  }
  const number = existing ? existing.number : nextSaleNumber(d.sales, i.date);
  const applied = applySaleItems(products, i.lines, i.date, number);
  if (!applied.ok) return applied; // data asli tidak berubah
  const gross = applied.items.reduce((s, x) => s + x.qty * x.price, 0);
  if (i.discount > gross) return fail('Diskon tidak boleh melebihi subtotal.');
  const totals = saleTotals(applied.items, i.discount);
  const now = new Date().toISOString();
  const sale: Sale = {
    id: existing?.id ?? newId(),
    number,
    date: i.date,
    items: applied.items,
    discount: i.discount,
    payment: i.payment,
    note: i.note.trim(),
    ...totals,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  return {
    ok: true,
    sale,
    data: {
      ...d,
      products: applied.products,
      movements: [...movements, ...applied.movements],
      sales: existing ? d.sales.map((s) => (s.id === existing.id ? sale : s)) : [...d.sales, sale],
    },
  };
}

export function deleteSale(d: AppData, id: string): Out {
  const sale = d.sales.find((s) => s.id === id);
  if (!sale) return fail('Transaksi tidak ditemukan.');
  const rev = revertSale(d.products, sale, todayISO(), 'Pembatalan transaksi');
  return {
    ok: true,
    data: { ...d, products: rev.products, movements: [...d.movements, ...rev.movements], sales: d.sales.filter((s) => s.id !== id) },
  };
}

export interface ExpenseInput {
  date: string;
  category: string;
  name: string;
  qty: number;
  unitPrice: number;
  note: string;
}

export function saveExpense(d: AppData, i: ExpenseInput, editingId?: string): Out {
  if (!i.date) return fail('Tanggal wajib diisi.');
  if (!i.category) return fail('Pilih kategori pengeluaran.');
  if (!i.name.trim()) return fail('Nama pengeluaran wajib diisi.');
  if (!isNum(i.qty) || i.qty <= 0) return fail('Jumlah harus lebih dari 0.');
  if (!isNum(i.unitPrice) || i.unitPrice < 0) return fail('Harga satuan tidak valid.');
  const exp: Expense = {
    id: editingId ?? newId(),
    date: i.date,
    category: i.category,
    name: i.name.trim(),
    qty: i.qty,
    unitPrice: i.unitPrice,
    total: i.qty * i.unitPrice,
    note: i.note.trim(),
  };
  if (editingId && !d.expenses.some((e) => e.id === editingId)) return fail('Pengeluaran tidak ditemukan.');
  return {
    ok: true,
    data: { ...d, expenses: editingId ? d.expenses.map((e) => (e.id === editingId ? exp : e)) : [...d.expenses, exp] },
  };
}

export function deleteExpense(d: AppData, id: string): Out {
  return { ok: true, data: { ...d, expenses: d.expenses.filter((e) => e.id !== id) } };
}

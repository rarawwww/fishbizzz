import { AppData, DATA_VERSION, DEFAULT_SETTINGS, Expense, PAYMENT_METHODS, Product, Sale, StockMovement, CAT_FISH, CAT_SUPPLY } from './types';
import { addDays, parseISO, todayISO } from './format';
import { newId, nextProductId, nextSaleNumber, applySaleItems, restockProduct, SaleLine } from './inventory';
import { saleTotals } from './calc';

export function emptyData(): AppData {
  return {
    version: DATA_VERSION,
    products: [],
    movements: [],
    sales: [],
    expenses: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEFS = [
  { name: 'Limbata CB 4–5 cm', category: CAT_FISH, unit: 'ekor', stock: 150, cost: 8000, sell: 15000, fish: true },
  { name: 'Cupang Halfmoon Plakat', category: CAT_FISH, unit: 'ekor', stock: 80, cost: 13000, sell: 25000, fish: true },
  { name: 'Guppy Fancy Mix', category: CAT_FISH, unit: 'pasang', stock: 70, cost: 6000, sell: 12000, fish: true },
  { name: 'Molly Balon', category: CAT_FISH, unit: 'ekor', stock: 100, cost: 4000, sell: 8000, fish: true },
  { name: 'Pakan Ikan Hi-Pro 100 g', category: CAT_SUPPLY, unit: 'pack', stock: 40, cost: 12000, sell: 18000, fish: false },
  { name: 'Daun Ketapang (isi 10)', category: CAT_SUPPLY, unit: 'pack', stock: 30, cost: 6000, sell: 10000, fish: false },
  { name: 'Aquarium Kaca 30 cm', category: CAT_SUPPLY, unit: 'pcs', stock: 10, cost: 105000, sell: 150000, fish: false },
  { name: 'Filter Spons Mini', category: CAT_SUPPLY, unit: 'pcs', stock: 20, cost: 15000, sell: 25000, fish: false },
];

const stamp = (date: string, hour: number, min: number) => {
  const d = parseISO(date);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
};

/** Data contoh realistis: seluruh angka dihasilkan dari transaksi yang konsisten dengan stok. */
export function createSampleData(): AppData {
  const rnd = mulberry32(20260607);
  const today = todayISO();
  const start = addDays(today, -45);
  let products: Product[] = [];
  const movements: StockMovement[] = [];
  const sales: Sale[] = [];
  const expenses: Expense[] = [];

  for (const d of DEFS) {
    const p: Product = {
      id: nextProductId(products),
      name: d.name,
      category: d.category,
      unit: d.unit,
      stock: d.stock,
      costPrice: d.cost,
      sellPrice: d.sell,
      minStock: d.fish ? 15 : null,
      lastRestock: start,
      createdAt: stamp(start, 8, 0),
    };
    products.push(p);
    movements.push({
      id: newId(), productId: p.id, productName: p.name, date: start, type: 'initial',
      qty: d.stock, unitCost: d.cost, oldStock: 0, newStock: d.stock, oldCost: 0, newCost: d.cost, note: 'Stok awal',
    });
  }

  const restocks: Record<string, { idx: number; qty: number; cost: number }[]> = {
    [addDays(today, -28)]: [{ idx: 0, qty: 100, cost: 9000 }, { idx: 1, qty: 50, cost: 14500 }],
    [addDays(today, -12)]: [{ idx: 4, qty: 30, cost: 13500 }, { idx: 3, qty: 60, cost: 4500 }],
  };

  let ei = 0;
  const addExpense = (date: string, category: string, name: string, qty: number, unitPrice: number, note = '') => {
    expenses.push({ id: `exp-${ei++}-${newId().slice(0, 6)}`, date, category, name, qty, unitPrice, total: qty * unitPrice, note });
  };

  for (let off = -45; off <= 0; off++) {
    const date = addDays(today, off);
    const dow = parseISO(date).getDay();

    // restock hari ini
    for (const r of restocks[date] ?? []) {
      const p = products[r.idx];
      const res = restockProduct(p, r.qty, r.cost, date, 'Belanja stok');
      products = products.map((x) => (x.id === p.id ? res.product : x));
      movements.push(res.movement);
      addExpense(date, 'Ongkos kirim pembelian', 'Ongkir pembelian', 1, 100000, `Ongkir ${p.name}`);
    }

    // penjualan harian (0–3 transaksi, lebih ramai di akhir pekan)
    const nTx = Math.floor(rnd() * (dow === 0 || dow === 6 ? 4 : 3)) + (rnd() < 0.15 ? 0 : 0);
    for (let t = 0; t < nTx; t++) {
      const nLines = 1 + Math.floor(rnd() * 3);
      const lines: SaleLine[] = [];
      const used = new Set<number>();
      for (let l = 0; l < nLines; l++) {
        // ikan lebih sering dibeli daripada perlengkapan
        const idx = rnd() < 0.72 ? Math.floor(rnd() * 4) : 4 + Math.floor(rnd() * 4);
        if (used.has(idx)) continue;
        used.add(idx);
        const p = products[idx];
        const maxQty = DEFS[idx].fish ? 10 : 2;
        const qty = Math.min(p.stock, 1 + Math.floor(rnd() * maxQty));
        if (qty > 0) lines.push({ productId: p.id, qty, price: p.sellPrice });
      }
      if (lines.length === 0) continue;
      const number = nextSaleNumber(sales, date);
      const applied = applySaleItems(products, lines, date, number);
      if (!applied.ok) continue;
      const gross = applied.items.reduce((s, i) => s + i.qty * i.price, 0);
      const discount = rnd() < 0.15 ? Math.round((gross * 0.05) / 1000) * 1000 : 0;
      const tot = saleTotals(applied.items, discount);
      const hh = 9 + Math.floor(rnd() * 10);
      const ts = stamp(date, hh, Math.floor(rnd() * 60));
      products = applied.products;
      movements.push(...applied.movements);
      sales.push({
        id: newId(), number, date, items: applied.items, discount,
        payment: PAYMENT_METHODS[Math.floor(rnd() * 3)], note: '',
        ...tot, createdAt: ts, updatedAt: ts,
      });
    }

    // biaya operasional
    if (dow === 1) {
      addExpense(date, 'Bensin dan transportasi', 'Bensin', 1, 50000);
      addExpense(date, 'Pakan ikan', 'Pakan ikan', 1, 20000);
    }
    if (dow === 3) {
      addExpense(date, 'Plastik packing', 'Plastik 15×35', 1, 15000);
      addExpense(date, 'Kardus packing', 'Kardus', 10, 1000);
    }
    if (dow === 5) {
      addExpense(date, 'Lakban', 'Lakban', 1, 12000);
      addExpense(date, 'Ketapang', 'Ketapang', 1, 5000);
    }
    if (date.endsWith('-01') || date.endsWith('-15')) addExpense(date, 'Listrik', 'Listrik', 1, 50000);
    if (date.endsWith('-25')) addExpense(date, 'Gaji karyawan', 'Gaji karyawan', 1, 500000, 'Gaji bulanan');
  }

  return { version: DATA_VERSION, products, movements, sales, expenses, settings: { ...DEFAULT_SETTINGS } };
}

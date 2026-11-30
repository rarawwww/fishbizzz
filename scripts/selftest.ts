// Uji otomatis logika keuangan & stok. Jalankan: npm test
import { emptyData, createSampleData } from '../src/lib/seed';
import * as A from '../src/lib/actions';
import { productStats, summarize, presetRange, weightedAvgCost, inventorySummary } from '../src/lib/calc';
import { formatMoney, todayISO } from '../src/lib/format';
import { AppData } from '../src/lib/types';

let pass = 0;
let failN = 0;
function check(name: string, cond: boolean, extra = '') {
  if (cond) pass++;
  else {
    failN++;
    console.error(`✗ GAGAL: ${name} ${extra}`);
  }
}
const eq = (a: number, b: number) => Math.abs(a - b) < 0.01;
function must<T extends object>(r: A.Out<T>): { data: AppData } & T {
  if (!r.ok) throw new Error(r.error);
  return r;
}

// 1. Rumus HPP rata-rata bergerak
check('HPP rata-rata', weightedAvgCost(10, 1000, 10, 2000) === 1500);
check('HPP stok kosong', weightedAvgCost(0, 1000, 5, 2000) === 2000);

// 2. Produk, restock, penjualan
let d = emptyData();
d = must(A.addProduct(d, { name: 'Limbata', category: 'Ikan', unit: 'ekor', sellPrice: 5000, minStock: null, initialStock: 10, costPrice: 1000 })).data;
const pid = d.products[0].id;
check('ID produk', pid === 'BRG-001');
d = must(A.restock(d, pid, 10, 2000, todayISO(), '')).data;
check('stok setelah restock', d.products[0].stock === 20);
check('HPP baru 1500', d.products[0].costPrice === 1500);
check('nilai persediaan 30.000', eq(inventorySummary(d.products, 5).totalValue, 30000));

const s1 = must(A.saveSale(d, { date: todayISO(), lines: [{ productId: pid, qty: 4, price: 5000 }], discount: 2000, payment: 'Cash', note: '' }));
d = s1.data;
check('stok berkurang', d.products[0].stock === 16);
check('subtotal', s1.sale.subtotal === 20000);
check('total = subtotal - diskon', s1.sale.total === 18000);
check('HPP = qty x HPP rata-rata', s1.sale.cogs === 6000);
check('laba kotor', s1.sale.profit === 12000);
check('HPP rata-rata tidak berubah oleh penjualan', d.products[0].costPrice === 1500);
check('nomor transaksi', /^TRX-\d{8}-001$/.test(s1.sale.number));

// 3. Stok tidak cukup
const bad = A.saveSale(d, { date: todayISO(), lines: [{ productId: pid, qty: 17, price: 5000 }], discount: 0, payment: 'QRIS', note: '' });
check('tolak stok tidak cukup', !bad.ok);
check('data tidak berubah setelah ditolak', d.products[0].stock === 16 && d.sales.length === 1);

// 4. Edit transaksi: 4 -> 6 unit
const e1 = must(A.saveSale(d, { date: todayISO(), lines: [{ productId: pid, qty: 6, price: 5000 }], discount: 0, payment: 'Transfer', note: '' }, s1.sale.id));
check('edit: stok 14', e1.data.products[0].stock === 14);
check('edit: total 30.000', e1.sale.total === 30000);
check('edit: nomor tetap', e1.sale.number === s1.sale.number);
check('edit: jumlah transaksi tetap 1', e1.data.sales.length === 1);
// edit melebihi stok (16 + 4 kembali = 20 maks)
check('edit melebihi stok ditolak', !A.saveSale(d, { date: todayISO(), lines: [{ productId: pid, qty: 21, price: 1 }], discount: 0, payment: 'Cash', note: '' }, s1.sale.id).ok);
check('edit tepat sebesar stok diterima', A.saveSale(d, { date: todayISO(), lines: [{ productId: pid, qty: 20, price: 1 }], discount: 0, payment: 'Cash', note: '' }, s1.sale.id).ok);

// 5. Hapus transaksi mengembalikan stok & nilai
const del = must(A.deleteSale(e1.data, s1.sale.id));
check('hapus: stok kembali 20', del.data.products[0].stock === 20);
check('hapus: HPP kembali 1500', del.data.products[0].costPrice === 1500);
check('hapus: transaksi hilang', del.data.sales.length === 0);

// 6. Laporan: omzet - HPP - biaya operasional; tanpa NaN saat omzet 0
d = must(A.saveExpense(d, { date: todayISO(), category: 'Listrik', name: 'Listrik', qty: 2, unitPrice: 50000, note: '' })).data;
const r = presetRange('all');
const sm = summarize(d.sales, d.expenses, r);
check('omzet', sm.omzet === 18000);
check('HPP', sm.cogs === 6000);
check('laba kotor', sm.grossProfit === 12000);
check('biaya operasional = qty x harga', sm.opex === 100000);
check('laba bersih = laba kotor - biaya', sm.netProfit === 12000 - 100000);
check('margin = laba bersih/omzet', eq(sm.margin, ((12000 - 100000) / 18000) * 100));
const zero = summarize([], [], r);
check('margin omzet 0 tidak NaN', zero.margin === 0 && !Number.isNaN(zero.margin));
check('biaya operasional tidak mengubah stok', d.products[0].stock === 16);
check('penyesuaian stok', must(A.adjustStock(d, pid, 12, null, todayISO(), 'ikan mati')).data.products[0].stock === 12);

// 7. Format Rupiah
check('format Rupiah', formatMoney(1250000) === 'Rp1.250.000');

// 8. Konsistensi data contoh (stok = jejak mutasi, rincian HPP = total HPP)
const sample = createSampleData();
check('data contoh terisi', sample.products.length > 0 && sample.sales.length > 20 && sample.expenses.length > 10);
for (const p of sample.products) {
  const net = sample.movements.filter((m) => m.productId === p.id).reduce((s, m) => s + m.qty, 0);
  check(`stok ${p.name} = jumlah mutasi`, eq(net, p.stock), `${net} vs ${p.stock}`);
  check(`stok ${p.name} tidak negatif`, p.stock >= 0);
}
const all = presetRange('all');
const smp = summarize(sample.sales, sample.expenses, all);
const ps = productStats(sample.sales, all);
check('rincian omzet produk = omzet', eq(ps.reduce((s, x) => s + x.revenue, 0), smp.omzet));
check('rincian HPP produk = total HPP', eq(ps.reduce((s, x) => s + x.cogs, 0), smp.cogs));
check('laba bersih = omzet - HPP - biaya', eq(smp.netProfit, smp.omzet - smp.cogs - smp.opex));
for (const s of sample.sales) check(`transaksi ${s.number} konsisten`, eq(s.total, s.subtotal - s.discount) && eq(s.profit, s.total - s.cogs));
check('ada stok menipis di data contoh', inventorySummary(sample.products, 10).lowStock.length > 0);

console.log(`\n${pass} pengujian lulus, ${failN} gagal`);
console.log(`Contoh: omzet ${formatMoney(smp.omzet)}, HPP ${formatMoney(smp.cogs)}, laba kotor ${formatMoney(smp.grossProfit)}, biaya ${formatMoney(smp.opex)}, laba bersih ${formatMoney(smp.netProfit)}`);
process.exit(failN ? 1 : 0);

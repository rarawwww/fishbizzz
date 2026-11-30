import { useMemo, useState } from 'react';
import { History as HistoryIcon, PackagePlus, Pencil, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreContext';
import { Badge, Button, Card, ConfirmModal, EmptyState, ErrorBox, Field, IconButton, Modal, PageHeader, TableWrap } from '../components/ui';
import { formatDate, formatMoney, formatNumber, formatPercent, parseNum, todayISO } from '../lib/format';
import { inventorySummary, isLowStock, minStockOf } from '../lib/calc';
import { weightedAvgCost } from '../lib/calc';
import { Product } from '../lib/types';

const UNITS = ['ekor', 'pasang', 'pcs', 'pack', 'kg', 'botol', 'roll', 'set'];

export default function Products() {
  const { data, addProduct, updateProduct, deleteProduct, restock, adjustStock, notify } = useStore();
  const { products, settings } = data;
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [form, setForm] = useState<{ open: boolean; product?: Product }>({ open: false });
  const [restockP, setRestockP] = useState<Product | null>(null);
  const [adjustP, setAdjustP] = useState<Product | null>(null);
  const [histP, setHistP] = useState<Product | null>(null);
  const [delP, setDelP] = useState<Product | null>(null);

  const summary = inventorySummary(products, settings.defaultMinStock);
  const rows = useMemo(
    () =>
      products
        .filter((p) => (!cat || p.category === cat) && (!lowOnly || isLowStock(p, settings.defaultMinStock)))
        .filter((p) => !q.trim() || `${p.name} ${p.id}`.toLowerCase().includes(q.trim().toLowerCase()))
        .sort((a, b) => a.id.localeCompare(b.id)),
    [products, q, cat, lowOnly, settings.defaultMinStock]
  );

  return (
    <div>
      <PageHeader
        title="Data Barang"
        subtitle="Kelola ikan, alat, dan perlengkapan. Tambah stok langsung dari sini — HPP dihitung otomatis (rata-rata tertimbang bergerak)."
        actions={
          <Button onClick={() => setForm({ open: true })}>
            <Plus className="h-4 w-4" /> Tambah Produk
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="!p-4"><p className="text-xs text-gray-500">Jumlah produk</p><p className="text-xl font-bold">{summary.productCount}</p></Card>
        <Card className="!p-4"><p className="text-xs text-gray-500">Total stok</p><p className="text-xl font-bold">{formatNumber(summary.totalStock)}</p></Card>
        <Card className="!p-4"><p className="text-xs text-gray-500">Modal persediaan</p><p className="text-xl font-bold">{formatMoney(summary.totalValue)}</p></Card>
        <Card className="!p-4"><p className="text-xs text-gray-500">Stok menipis</p><p className="text-xl font-bold text-amber-700">{summary.lowStock.length}</p></Card>
      </div>

      <Card className="!p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 p-4">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input className="input pl-9" placeholder="Cari nama atau ID produk…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input !w-auto" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter kategori">
            <option value="">Semua kategori</option>
            {settings.productCategories.map((c) => (<option key={c}>{c}</option>))}
          </select>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} className="accent-brand-600" />
            Stok menipis saja
          </label>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title={products.length === 0 ? 'Belum ada produk' : 'Tidak ada produk yang cocok'}
            hint={products.length === 0 ? 'Tambahkan produk pertama Anda untuk mulai mencatat stok dan penjualan.' : 'Ubah kata kunci atau filter.'}
            action={products.length === 0 ? <Button onClick={() => setForm({ open: true })}><Plus className="h-4 w-4" /> Tambah Produk</Button> : undefined}
          />
        ) : (
          <TableWrap>
            <thead className="bg-gray-50/70">
              <tr>
                <th className="th">ID</th><th className="th">Produk</th><th className="th text-right">Stok</th>
                <th className="th text-right">Modal (HPP)</th><th className="th text-right">Harga jual</th>
                <th className="th text-right">Untung/unit</th><th className="th text-right">Nilai stok</th>
                <th className="th">Tambah stok terakhir</th><th className="th text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((p) => {
                const low = isLowStock(p, settings.defaultMinStock);
                const profit = p.sellPrice - p.costPrice;
                return (
                  <tr key={p.id} className="hover:bg-brand-50/40">
                    <td className="td text-xs text-gray-500">{p.id}</td>
                    <td className="td">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-gray-500">{p.category}</p>
                    </td>
                    <td className="td text-right">
                      <p className="font-medium">{formatNumber(p.stock)} <span className="text-xs font-normal text-gray-500">{p.unit}</span></p>
                      {p.stock <= 0 ? <Badge tone="red">Habis</Badge> : low ? <Badge tone="amber">Menipis (min {minStockOf(p, settings.defaultMinStock)})</Badge> : null}
                    </td>
                    <td className="td text-right">{formatMoney(p.costPrice)}</td>
                    <td className="td text-right">{formatMoney(p.sellPrice)}</td>
                    <td className={`td text-right ${profit < 0 ? 'text-red-600' : 'text-brand-600'}`}>
                      {formatMoney(profit)}
                      <p className="text-xs text-gray-500">{p.sellPrice > 0 ? formatPercent((profit / p.sellPrice) * 100) : '-'}</p>
                    </td>
                    <td className="td text-right">{formatMoney(p.stock * p.costPrice)}</td>
                    <td className="td whitespace-nowrap text-xs text-gray-600">{p.lastRestock ? formatDate(p.lastRestock) : '-'}</td>
                    <td className="td">
                      <div className="flex justify-end gap-0.5">
                        <IconButton title="Tambah stok" onClick={() => setRestockP(p)}><PackagePlus className="h-4 w-4" /></IconButton>
                        <IconButton title="Penyesuaian stok" onClick={() => setAdjustP(p)}><SlidersHorizontal className="h-4 w-4" /></IconButton>
                        <IconButton title="Histori stok & harga modal" onClick={() => setHistP(p)}><HistoryIcon className="h-4 w-4" /></IconButton>
                        <IconButton title="Edit produk" onClick={() => setForm({ open: true, product: p })}><Pencil className="h-4 w-4" /></IconButton>
                        <IconButton title="Hapus produk" onClick={() => setDelP(p)}><Trash2 className="h-4 w-4 text-red-500" /></IconButton>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </Card>

      {form.open && (
        <ProductForm
          product={form.product}
          onClose={() => setForm({ open: false })}
          onSubmit={(v) => {
            const r = form.product
              ? updateProduct(form.product.id, { name: v.name, category: v.category, unit: v.unit, sellPrice: v.sellPrice, minStock: v.minStock })
              : addProduct(v);
            if (r.ok) notify(form.product ? 'Produk diperbarui.' : 'Produk ditambahkan.');
            return r.ok ? '' : r.error;
          }}
        />
      )}

      {restockP && (
        <RestockModal
          product={restockP}
          onClose={() => setRestockP(null)}
          onSubmit={(qty, cost, date, note) => {
            const r = restock(restockP.id, qty, cost, date, note);
            if (r.ok) notify(`Stok ${restockP.name} bertambah ${formatNumber(qty)} ${restockP.unit}.`);
            return r.ok ? '' : r.error;
          }}
        />
      )}

      {adjustP && (
        <AdjustModal
          product={adjustP}
          onClose={() => setAdjustP(null)}
          onSubmit={(stock, cost, note) => {
            const r = adjustStock(adjustP.id, stock, cost, todayISO(), note);
            if (r.ok) notify('Stok disesuaikan.');
            return r.ok ? '' : r.error;
          }}
        />
      )}

      {histP && <HistoryModal product={histP} onClose={() => setHistP(null)} />}

      <ConfirmModal
        open={!!delP}
        title="Hapus produk?"
        message={<>Produk <b>{delP?.name}</b> akan dihapus dari Data Barang. Riwayat transaksi lama tetap tersimpan lengkap dengan nama dan HPP saat itu.</>}
        onClose={() => setDelP(null)}
        onConfirm={() => {
          if (delP) {
            const r = deleteProduct(delP.id);
            notify(r.ok ? 'Produk dihapus.' : r.error, r.ok ? 'success' : 'error');
          }
          setDelP(null);
        }}
      />
    </div>
  );
}

// ---------------- Form tambah / edit ----------------
function ProductForm({
  product,
  onClose,
  onSubmit,
}: {
  product?: Product;
  onClose: () => void;
  onSubmit: (v: { name: string; category: string; unit: string; sellPrice: number; minStock: number | null; initialStock: number; costPrice: number }) => string;
}) {
  const { data } = useStore();
  const [name, setName] = useState(product?.name ?? '');
  const [category, setCategory] = useState(product?.category ?? data.settings.productCategories[0] ?? '');
  const [unit, setUnit] = useState(product?.unit ?? 'ekor');
  const [sell, setSell] = useState(product ? String(product.sellPrice) : '');
  const [min, setMin] = useState(product?.minStock != null ? String(product.minStock) : '');
  const [stock, setStock] = useState('0');
  const [cost, setCost] = useState('');
  const [error, setError] = useState('');

  const submit = () => {
    const sellPrice = parseNum(sell);
    const minStock = min.trim() === '' ? null : parseNum(min);
    if (Number.isNaN(sellPrice)) return setError('Harga jual wajib diisi.');
    if (minStock !== null && (Number.isNaN(minStock) || minStock < 0)) return setError('Batas minimum stok tidak valid.');
    const initialStock = product ? 0 : parseNum(stock) || 0;
    const costPrice = product ? product.costPrice : parseNum(cost) || 0;
    if (!product && initialStock > 0 && cost.trim() === '') return setError('Isi harga modal untuk stok awal.');
    const err = onSubmit({ name, category, unit, sellPrice, minStock, initialStock, costPrice });
    if (err) setError(err);
    else onClose();
  };

  return (
    <Modal
      open
      title={product ? `Edit Produk — ${product.id}` : 'Tambah Produk'}
      onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Batal</Button><Button onClick={submit}>Simpan</Button></>}
    >
      <ErrorBox message={error} />
      <Field label="Nama produk"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Limbata CB 4–5 cm" autoFocus /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Kategori">
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {data.settings.productCategories.map((c) => (<option key={c}>{c}</option>))}
          </select>
        </Field>
        <Field label="Satuan">
          <input className="input" list="unit-list" value={unit} onChange={(e) => setUnit(e.target.value)} />
          <datalist id="unit-list">{UNITS.map((u) => (<option key={u} value={u} />))}</datalist>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Harga jual (per satuan)"><input className="input" type="number" min="0" step="any" value={sell} onChange={(e) => setSell(e.target.value)} /></Field>
        <Field label="Batas minimum stok" hint={`Kosong = default (${data.settings.defaultMinStock})`}>
          <input className="input" type="number" min="0" step="any" value={min} onChange={(e) => setMin(e.target.value)} />
        </Field>
      </div>
      {!product ? (
        <div className="grid grid-cols-2 gap-3 rounded-xl bg-brand-50 p-3">
          <Field label="Stok awal"><input className="input" type="number" min="0" step="any" value={stock} onChange={(e) => setStock(e.target.value)} /></Field>
          <Field label="Harga modal / unit"><input className="input" type="number" min="0" step="any" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
        </div>
      ) : (
        <p className="rounded-xl bg-brand-50 p-3 text-xs text-gray-600">
          Stok dan harga modal diubah lewat tombol <b>Tambah stok</b> atau <b>Penyesuaian stok</b> agar tercatat di histori.
        </p>
      )}
    </Modal>
  );
}

// ---------------- Tambah stok ----------------
function RestockModal({ product, onClose, onSubmit }: { product: Product; onClose: () => void; onSubmit: (qty: number, cost: number, date: string, note: string) => string }) {
  const [qty, setQty] = useState('');
  const [cost, setCost] = useState(String(product.costPrice));
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const q = parseNum(qty);
  const c = parseNum(cost);
  const valid = q > 0 && c >= 0;
  const newCost = valid ? weightedAvgCost(product.stock, product.costPrice, q, c) : null;

  const submit = () => {
    const err = onSubmit(q, c, date, note);
    if (err) setError(err);
    else onClose();
  };
  return (
    <Modal
      open
      title={`Tambah Stok — ${product.name}`}
      onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Batal</Button><Button onClick={submit}>Tambah Stok</Button></>}
    >
      <ErrorBox message={error} />
      <p className="text-sm text-gray-600">Stok saat ini <b>{formatNumber(product.stock)} {product.unit}</b> dengan HPP <b>{formatMoney(product.costPrice)}</b>.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Jumlah (${product.unit})`}><input className="input" type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus /></Field>
        <Field label="Harga beli terbaru / unit"><input className="input" type="number" min="0" step="any" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
        <Field label="Tanggal"><input className="input" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Catatan (opsional)"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. supplier A" /></Field>
      </div>
      {newCost !== null && (
        <div className="space-y-1 rounded-xl bg-brand-50 p-3 text-sm">
          <p className="font-medium text-brand-900">Pratinjau perhitungan</p>
          <p>Nilai stok lama {formatMoney(product.stock * product.costPrice)} + pembelian {formatMoney(q * c)}</p>
          <p>HPP rata-rata baru = <b>{formatMoney(newCost)}</b> per {product.unit} · stok jadi <b>{formatNumber(product.stock + q)}</b></p>
          <p className="text-xs text-gray-500">Biaya ongkir pembelian dicatat di menu Pengeluaran Operasional.</p>
        </div>
      )}
    </Modal>
  );
}

// ---------------- Penyesuaian stok ----------------
function AdjustModal({ product, onClose, onSubmit }: { product: Product; onClose: () => void; onSubmit: (stock: number, cost: number | null, note: string) => string }) {
  const [stock, setStock] = useState(String(product.stock));
  const [cost, setCost] = useState(String(product.costPrice));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const submit = () => {
    const s = parseNum(stock);
    const c = parseNum(cost);
    if (Number.isNaN(s)) return setError('Stok baru wajib diisi.');
    const err = onSubmit(s, Number.isNaN(c) ? null : c, note);
    if (err) setError(err);
    else onClose();
  };
  const diff = parseNum(stock) - product.stock;
  return (
    <Modal
      open
      title={`Penyesuaian Stok — ${product.name}`}
      onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Batal</Button><Button onClick={submit}>Simpan Penyesuaian</Button></>}
    >
      <ErrorBox message={error} />
      <p className="text-sm text-gray-600">Gunakan untuk koreksi hasil hitung fisik, ikan mati, barang rusak, atau salah input.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Stok sebenarnya (${product.unit})`} hint={Number.isFinite(diff) && diff !== 0 ? `Selisih ${diff > 0 ? '+' : ''}${formatNumber(diff)}` : undefined}>
          <input className="input" type="number" min="0" step="any" value={stock} onChange={(e) => setStock(e.target.value)} autoFocus />
        </Field>
        <Field label="Harga modal / unit"><input className="input" type="number" min="0" step="any" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
      </div>
      <Field label="Alasan"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. ikan mati 3 ekor" /></Field>
    </Modal>
  );
}

// ---------------- Histori stok ----------------
const MV_LABEL: Record<string, string> = {
  initial: 'Stok awal', restock: 'Tambah stok', adjustment: 'Penyesuaian', sale: 'Penjualan', sale_return: 'Pengembalian',
};
function HistoryModal({ product, onClose }: { product: Product; onClose: () => void }) {
  const { data } = useStore();
  const list = data.movements.filter((m) => m.productId === product.id).slice().reverse();
  return (
    <Modal open wide title={`Histori — ${product.name}`} onClose={onClose}>
      {list.length === 0 ? (
        <EmptyState title="Belum ada histori" />
      ) : (
        <TableWrap>
          <thead className="bg-gray-50/70"><tr><th className="th">Tanggal</th><th className="th">Jenis</th><th className="th text-right">Jumlah</th><th className="th text-right">Stok</th><th className="th text-right">HPP</th><th className="th">Catatan</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {list.map((m) => (
              <tr key={m.id}>
                <td className="td whitespace-nowrap">{formatDate(m.date)}</td>
                <td className="td"><Badge tone={m.type === 'sale' ? 'blue' : m.type === 'restock' || m.type === 'initial' ? 'green' : 'gray'}>{MV_LABEL[m.type] ?? m.type}</Badge></td>
                <td className={`td text-right ${m.qty < 0 ? 'text-red-600' : 'text-brand-600'}`}>{m.qty > 0 ? '+' : ''}{formatNumber(m.qty)}</td>
                <td className="td whitespace-nowrap text-right">{formatNumber(m.oldStock)} → {formatNumber(m.newStock)}</td>
                <td className="td whitespace-nowrap text-right">{m.oldCost === m.newCost ? formatMoney(m.newCost) : `${formatMoney(m.oldCost)} → ${formatMoney(m.newCost)}`}</td>
                <td className="td text-xs text-gray-500">{m.note}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </Modal>
  );
}

import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Download, Plus, Printer, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreContext';
import { Button, Card, CardTitle, EmptyState, ErrorBox, Field, IconButton, Modal, PageHeader } from '../components/ui';
import { formatMoney, formatNumber, parseNum, todayISO } from '../lib/format';
import { saleTotals } from '../lib/calc';
import { nextSaleNumber } from '../lib/inventory';
import { PAYMENT_METHODS, PaymentMethod, Sale } from '../lib/types';
import { downloadReceipt, printReceipt } from '../lib/receipt';

interface Line {
  key: number;
  productId: string;
  qty: string;
  price: string;
}

export default function SaleForm() {
  const { id } = useParams();
  const { data, saveSale, notify } = useStore();
  const navigate = useNavigate();
  const editing = id ? data.sales.find((s) => s.id === id) : undefined;
  const keyRef = useRef(1);

  const [date, setDate] = useState(editing?.date ?? todayISO());
  const [lines, setLines] = useState<Line[]>(() =>
    editing
      ? editing.items.map((i) => ({ key: keyRef.current++, productId: i.productId, qty: String(i.qty), price: String(i.price) }))
      : [{ key: keyRef.current++, productId: '', qty: '1', price: '' }]
  );
  const [discount, setDiscount] = useState(editing && editing.discount ? String(editing.discount) : '');
  const [payment, setPayment] = useState<PaymentMethod>(editing?.payment ?? 'Cash');
  const [note, setNote] = useState(editing?.note ?? '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<Sale | null>(null);

  // Stok yang boleh dijual: stok sekarang + jumlah di transaksi asli (karena akan dikembalikan saat edit)
  const available = (productId: string) => {
    const p = data.products.find((x) => x.id === productId);
    if (!p) return 0;
    const back = editing ? editing.items.filter((i) => i.productId === productId).reduce((s, i) => s + i.qty, 0) : 0;
    return p.stock + back;
  };

  const preview = useMemo(() => {
    const items = lines
      .map((l) => {
        const p = data.products.find((x) => x.id === l.productId);
        const qty = parseNum(l.qty);
        const price = parseNum(l.price);
        if (!p || !(qty > 0) || Number.isNaN(price)) return null;
        return { qty, price, cost: p.costPrice };
      })
      .filter((x): x is { qty: number; price: number; cost: number } => x !== null);
    const disc = parseNum(discount) || 0;
    return { ...saleTotals(items, disc), disc };
  }, [lines, discount, data.products]);

  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const pickProduct = (key: number, productId: string) => {
    const p = data.products.find((x) => x.id === productId);
    update(key, { productId, price: p ? String(p.sellPrice) : '' });
  };

  if (id && !editing) {
    return <Card><EmptyState title="Transaksi tidak ditemukan" action={<Link to="/riwayat"><Button>Ke Riwayat Transaksi</Button></Link>} /></Card>;
  }

  if (data.products.length === 0) {
    return (
      <Card>
        <EmptyState title="Belum ada produk" hint="Tambahkan produk dan stok di Data Barang sebelum membuat transaksi." action={<Link to="/barang"><Button>Ke Data Barang</Button></Link>} />
      </Card>
    );
  }

  const submit = () => {
    setError('');
    const parsed = lines.map((l) => ({ productId: l.productId, qty: parseNum(l.qty), price: parseNum(l.price) }));
    if (parsed.some((l) => !l.productId)) return setError('Pilih produk untuk setiap baris.');
    if (parsed.some((l) => Number.isNaN(l.qty) || Number.isNaN(l.price))) return setError('Isi jumlah dan harga jual dengan angka yang valid.');
    const r = saveSale({ date, lines: parsed, discount: parseNum(discount) || 0, payment, note }, editing?.id);
    if (!r.ok) return setError(r.error);
    if (editing) {
      notify(`Transaksi ${r.sale.number} diperbarui.`);
      navigate('/riwayat');
    } else {
      setSaved(r.sale);
    }
  };

  const reset = () => {
    setSaved(null);
    setLines([{ key: keyRef.current++, productId: '', qty: '1', price: '' }]);
    setDiscount('');
    setNote('');
    setPayment('Cash');
    setDate(todayISO());
    setError('');
  };

  return (
    <div>
      <PageHeader title={editing ? `Edit Transaksi ${editing.number}` : 'Transaksi Penjualan'} subtitle={editing ? 'Stok transaksi lama dikembalikan, lalu dihitung ulang dengan data baru.' : 'Stok otomatis berkurang setelah transaksi disimpan.'} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nomor transaksi">
                <input className="input" disabled value={editing ? editing.number : nextSaleNumber(data.sales, date)} />
              </Field>
              <Field label="Tanggal transaksi">
                <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardTitle action={<Button size="sm" variant="secondary" onClick={() => setLines((ls) => [...ls, { key: keyRef.current++, productId: '', qty: '1', price: '' }])}><Plus className="h-4 w-4" /> Tambah produk</Button>}>
              Daftar produk
            </CardTitle>
            <div className="space-y-3">
              {lines.map((l) => {
                const p = data.products.find((x) => x.id === l.productId);
                const qty = parseNum(l.qty);
                const price = parseNum(l.price);
                const avail = p ? available(p.id) : 0;
                const over = p && qty > avail;
                return (
                  <div key={l.key} className="rounded-xl border border-gray-100 p-3">
                    <div className="grid gap-3 sm:grid-cols-12">
                      <Field label="Produk" className="sm:col-span-6">
                        <select className="input" value={l.productId} onChange={(e) => pickProduct(l.key, e.target.value)}>
                          <option value="">— Pilih produk —</option>
                          {data.settings.productCategories.map((c) => (
                            <optgroup key={c} label={c}>
                              {data.products.filter((x) => x.category === c).map((x) => (
                                <option key={x.id} value={x.id} disabled={available(x.id) <= 0 && x.id !== l.productId}>
                                  {x.name} (stok {formatNumber(available(x.id))} {x.unit})
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </Field>
                      <Field label={p ? `Jumlah (${p.unit})` : 'Jumlah'} className="sm:col-span-2">
                        <input className="input" type="number" min="0" step="any" value={l.qty} onChange={(e) => update(l.key, { qty: e.target.value })} />
                      </Field>
                      <Field label="Harga jual / unit" className="sm:col-span-4">
                        <input className="input" type="number" min="0" step="any" value={l.price} onChange={(e) => update(l.key, { price: e.target.value })} />
                      </Field>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className={over ? 'font-medium text-red-600' : 'text-gray-500'}>
                        {p ? (over ? `Stok tidak cukup — tersedia ${formatNumber(avail)} ${p.unit}` : `Tersedia ${formatNumber(avail)} ${p.unit}`) : ''}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="font-medium text-ink">Subtotal {formatMoney(qty > 0 && price >= 0 ? qty * price : 0)}</span>
                        <IconButton title="Hapus baris" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </IconButton>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Metode pembayaran">
                <div className="flex gap-2">
                  {PAYMENT_METHODS.map((m) => (
                    <button key={m} type="button" onClick={() => setPayment(m)}
                      className={`flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${payment === m ? 'border-brand-600 bg-brand-50 text-brand-900' : 'border-gray-200 hover:bg-gray-50'}`}>
                      {m}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Diskon (opsional, nominal)"><input className="input" type="number" min="0" step="any" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" /></Field>
              <Field label="Catatan transaksi" className="sm:col-span-2"><textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. nama pembeli, ekspedisi, dsb." /></Field>
            </div>
          </Card>
        </div>

        <div className="lg:sticky lg:top-20 lg:self-start">
          <Card className="space-y-3">
            <CardTitle>Ringkasan</CardTitle>
            <Row label="Subtotal" value={formatMoney(preview.subtotal)} />
            <Row label="Diskon" value={`-${formatMoney(preview.disc)}`} />
            <div className="border-t border-dashed border-gray-200 pt-3">
              <Row label="Total pembayaran" value={formatMoney(preview.total)} strong />
            </div>
            <div className="space-y-1 rounded-xl bg-brand-50 p-3 text-sm">
              <Row label="HPP penjualan" value={formatMoney(preview.cogs)} />
              <Row label="Laba kotor" value={formatMoney(preview.profit)} strong />
            </div>
            <ErrorBox message={error} />
            <Button className="w-full" onClick={submit}>{editing ? 'Simpan Perubahan' : 'Simpan Transaksi'}</Button>
            {editing && <Button className="w-full" variant="secondary" onClick={() => navigate('/riwayat')}>Batal</Button>}
          </Card>
        </div>
      </div>

      <Modal
        open={!!saved}
        title="Transaksi berhasil disimpan"
        onClose={reset}
        footer={<><Button variant="secondary" onClick={() => navigate('/riwayat')}>Lihat Riwayat</Button><Button onClick={reset}>Transaksi Baru</Button></>}
      >
        {saved && (
          <>
            <p className="text-sm text-gray-600">No. <b>{saved.number}</b> · Total <b>{formatMoney(saved.total)}</b> · Laba kotor <b>{formatMoney(saved.profit)}</b></p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => printReceipt(saved, data.settings)}><Printer className="h-4 w-4" /> Cetak struk</Button>
              <Button variant="secondary" onClick={() => downloadReceipt(saved, data.settings)}><Download className="h-4 w-4" /> Unduh struk</Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-3 text-sm ${strong ? 'font-bold text-brand-900' : ''}`}>
      <span className={strong ? '' : 'text-gray-600'}>{label}</span>
      <span>{value}</span>
    </div>
  );
}

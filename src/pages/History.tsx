import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, Pencil, Printer, Search, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreContext';
import { Badge, Button, Card, ConfirmModal, EmptyState, IconButton, Modal, PageHeader, TableWrap } from '../components/ui';
import { formatDate, formatMoney, formatNumber } from '../lib/format';
import { PAYMENT_METHODS, Sale } from '../lib/types';
import { downloadReceipt, printReceipt } from '../lib/receipt';
import { toCSV, downloadFile } from '../lib/csv';

export default function History() {
  const { data, deleteSale, notify } = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [product, setProduct] = useState('');
  const [pay, setPay] = useState('');
  const [detail, setDetail] = useState<Sale | null>(null);
  const [del, setDel] = useState<Sale | null>(null);

  // Produk untuk filter: dari produk aktif + produk yang pernah terjual
  const productOptions = useMemo(() => {
    const m = new Map<string, string>();
    data.products.forEach((p) => m.set(p.id, p.name));
    data.sales.forEach((s) => s.items.forEach((i) => m.set(i.productId, i.name)));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [data.products, data.sales]);

  const rows = useMemo(
    () =>
      data.sales
        .filter((s) => !q.trim() || s.number.toLowerCase().includes(q.trim().toLowerCase()))
        .filter((s) => (!from || s.date >= from) && (!to || s.date <= to))
        .filter((s) => !product || s.items.some((i) => i.productId === product))
        .filter((s) => !pay || s.payment === pay)
        .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date))),
    [data.sales, q, from, to, product, pay]
  );
  const totalOmzet = rows.reduce((s, x) => s + x.total, 0);
  const totalProfit = rows.reduce((s, x) => s + x.profit, 0);

  const exportCSV = () => {
    const out: (string | number)[][] = [['No Transaksi', 'Tanggal', 'Produk', 'Jumlah', 'Satuan', 'Harga Jual', 'HPP/unit', 'Subtotal Item', 'Diskon Transaksi', 'Total Transaksi', 'Metode', 'Catatan']];
    rows.forEach((s) => s.items.forEach((i) => out.push([s.number, s.date, i.name, i.qty, i.unit, i.price, i.cost, i.qty * i.price, s.discount, s.total, s.payment, s.note])));
    downloadFile('riwayat-transaksi.csv', toCSV(out));
  };

  return (
    <div>
      <PageHeader
        title="Riwayat Transaksi"
        subtitle="Seluruh transaksi penjualan. Edit atau hapus akan menyesuaikan stok dan laporan secara otomatis."
        actions={<Button variant="secondary" onClick={exportCSV} disabled={rows.length === 0}><Download className="h-4 w-4" /> Ekspor CSV</Button>}
      />

      <div className="mb-4 grid grid-cols-3 gap-3">
        <Card className="!p-4"><p className="text-xs text-gray-500">Total transaksi</p><p className="text-xl font-bold">{rows.length}</p></Card>
        <Card className="!p-4"><p className="text-xs text-gray-500">Total omzet</p><p className="text-xl font-bold">{formatMoney(totalOmzet)}</p></Card>
        <Card className="!p-4"><p className="text-xs text-gray-500">Laba kotor</p><p className="text-xl font-bold text-brand-600">{formatMoney(totalProfit)}</p></Card>
      </div>

      <Card className="!p-0">
        <div className="grid gap-3 border-b border-gray-100 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input className="input pl-9" placeholder="Cari no. transaksi" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <input type="date" className="input" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="Dari tanggal" />
            <span className="text-xs text-gray-500">–</span>
            <input type="date" className="input" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="Sampai tanggal" />
          </div>
          <select className="input" value={product} onChange={(e) => setProduct(e.target.value)} aria-label="Filter produk">
            <option value="">Semua produk</option>
            {productOptions.map(([id, name]) => (<option key={id} value={id}>{name}</option>))}
          </select>
          <select className="input" value={pay} onChange={(e) => setPay(e.target.value)} aria-label="Filter metode">
            <option value="">Semua metode</option>
            {PAYMENT_METHODS.map((m) => (<option key={m}>{m}</option>))}
          </select>
          <Button variant="ghost" onClick={() => { setQ(''); setFrom(''); setTo(''); setProduct(''); setPay(''); }}>Reset filter</Button>
        </div>

        {rows.length === 0 ? (
          <EmptyState title={data.sales.length === 0 ? 'Belum ada transaksi' : 'Tidak ada transaksi yang cocok'} hint={data.sales.length === 0 ? 'Transaksi yang Anda simpan di menu Penjualan akan muncul di sini.' : 'Ubah filter pencarian.'} />
        ) : (
          <TableWrap>
            <thead className="bg-gray-50/70"><tr><th className="th">No. Transaksi</th><th className="th">Tanggal</th><th className="th">Produk</th><th className="th">Metode</th><th className="th text-right">Total</th><th className="th text-right">Laba kotor</th><th className="th text-right">Aksi</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((s) => (
                <tr key={s.id} className="hover:bg-brand-50/40">
                  <td className="td font-medium">{s.number}</td>
                  <td className="td whitespace-nowrap">{formatDate(s.date)}</td>
                  <td className="td max-w-[260px] truncate text-gray-600">{s.items.map((i) => `${i.name} ×${formatNumber(i.qty)}`).join(', ')}</td>
                  <td className="td"><Badge tone={s.payment === 'Cash' ? 'green' : s.payment === 'QRIS' ? 'blue' : 'gray'}>{s.payment}</Badge></td>
                  <td className="td text-right font-medium">{formatMoney(s.total)}</td>
                  <td className="td text-right text-brand-600">{formatMoney(s.profit)}</td>
                  <td className="td">
                    <div className="flex justify-end gap-0.5">
                      <IconButton title="Detail" onClick={() => setDetail(s)}><Eye className="h-4 w-4" /></IconButton>
                      <IconButton title="Cetak struk" onClick={() => printReceipt(s, data.settings)}><Printer className="h-4 w-4" /></IconButton>
                      <IconButton title="Edit" onClick={() => navigate(`/penjualan/${s.id}`)}><Pencil className="h-4 w-4" /></IconButton>
                      <IconButton title="Hapus" onClick={() => setDel(s)}><Trash2 className="h-4 w-4 text-red-500" /></IconButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Card>

      <Modal open={!!detail} wide title={`Detail ${detail?.number ?? ''}`} onClose={() => setDetail(null)}
        footer={detail && <><Button variant="secondary" onClick={() => downloadReceipt(detail, data.settings)}><Download className="h-4 w-4" /> Unduh struk</Button><Button onClick={() => printReceipt(detail, data.settings)}><Printer className="h-4 w-4" /> Cetak struk</Button></>}>
        {detail && (
          <>
            <div className="grid gap-2 text-sm sm:grid-cols-3">
              <p><span className="text-gray-500">Tanggal</span><br />{formatDate(detail.date)}</p>
              <p><span className="text-gray-500">Metode</span><br />{detail.payment}</p>
              <p><span className="text-gray-500">Catatan</span><br />{detail.note || '-'}</p>
            </div>
            <TableWrap>
              <thead className="bg-gray-50/70"><tr><th className="th">Produk</th><th className="th text-right">Jumlah</th><th className="th text-right">Harga</th><th className="th text-right">HPP/unit</th><th className="th text-right">Subtotal</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {detail.items.map((i, idx) => (
                  <tr key={idx}><td className="td">{i.name}</td><td className="td text-right">{formatNumber(i.qty)} {i.unit}</td><td className="td text-right">{formatMoney(i.price)}</td><td className="td text-right">{formatMoney(i.cost)}</td><td className="td text-right">{formatMoney(i.qty * i.price)}</td></tr>
                ))}
              </tbody>
            </TableWrap>
            <div className="ml-auto max-w-xs space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Subtotal</span><span>{formatMoney(detail.subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Diskon</span><span>-{formatMoney(detail.discount)}</span></div>
              <div className="flex justify-between font-bold text-brand-900"><span>Total</span><span>{formatMoney(detail.total)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">HPP</span><span>{formatMoney(detail.cogs)}</span></div>
              <div className="flex justify-between font-medium text-brand-600"><span>Laba kotor</span><span>{formatMoney(detail.profit)}</span></div>
            </div>
          </>
        )}
      </Modal>

      <ConfirmModal
        open={!!del}
        title="Hapus transaksi?"
        message={<>Transaksi <b>{del?.number}</b> senilai <b>{del ? formatMoney(del.total) : ''}</b> akan dihapus. Stok produk akan <b>dikembalikan</b> dan laporan keuangan diperbarui.</>}
        onClose={() => setDel(null)}
        onConfirm={() => {
          if (del) {
            const r = deleteSale(del.id);
            notify(r.ok ? `Transaksi ${del.number} dihapus, stok dikembalikan.` : r.error, r.ok ? 'success' : 'error');
          }
          setDel(null);
        }}
      />
    </div>
  );
}

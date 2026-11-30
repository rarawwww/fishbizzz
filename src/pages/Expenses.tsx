import { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store/StoreContext';
import { Badge, Button, Card, ConfirmModal, EmptyState, ErrorBox, Field, IconButton, Modal, PageHeader, TableWrap } from '../components/ui';
import { addDays, formatDate, formatMoney, formatNumber, parseNum, startOfWeek, todayISO } from '../lib/format';
import { Expense, EXPENSE_TEMPLATES } from '../lib/types';
import { toCSV, downloadFile } from '../lib/csv';

export default function Expenses() {
  const { data, saveExpense, deleteExpense, notify } = useStore();
  const [cat, setCat] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [form, setForm] = useState<{ open: boolean; expense?: Expense }>({ open: false });
  const [del, setDel] = useState<Expense | null>(null);

  const t = todayISO();
  const sum = (a: string, b: string) => data.expenses.filter((e) => e.date >= a && e.date <= b).reduce((s, e) => s + e.total, 0);
  const daily = sum(t, t);
  const weekly = sum(startOfWeek(t), addDays(startOfWeek(t), 6));
  const monthly = sum(`${t.slice(0, 7)}-01`, `${t.slice(0, 7)}-31`);

  const rows = useMemo(
    () =>
      data.expenses
        .filter((e) => (!cat || e.category === cat) && (!from || e.date >= from) && (!to || e.date <= to))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.expenses, cat, from, to]
  );
  const filtered = rows.reduce((s, e) => s + e.total, 0);

  const exportCSV = () =>
    downloadFile('pengeluaran-operasional.csv', toCSV([['Tanggal', 'Kategori', 'Nama', 'Jumlah', 'Harga Satuan', 'Total', 'Keterangan'], ...rows.map((e) => [e.date, e.category, e.name, e.qty, e.unitPrice, e.total, e.note])]));

  return (
    <div>
      <PageHeader
        title="Pengeluaran Operasional"
        subtitle="Biaya menjalankan usaha (ongkir, bensin, listrik, gaji, dll.). Tidak mengurangi stok barang dan terpisah dari HPP."
        actions={<><Button variant="secondary" onClick={exportCSV} disabled={rows.length === 0}><Download className="h-4 w-4" /> Ekspor CSV</Button><Button onClick={() => setForm({ open: true })}><Plus className="h-4 w-4" /> Tambah Pengeluaran</Button></>}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="!p-4"><p className="text-xs text-gray-500">Hari ini</p><p className="text-lg font-bold">{formatMoney(daily)}</p></Card>
        <Card className="!p-4"><p className="text-xs text-gray-500">Minggu ini</p><p className="text-lg font-bold">{formatMoney(weekly)}</p></Card>
        <Card className="!p-4"><p className="text-xs text-gray-500">Bulan ini</p><p className="text-lg font-bold">{formatMoney(monthly)}</p></Card>
        <Card className="!p-4 bg-brand-50"><p className="text-xs text-gray-600">Total sesuai filter ({rows.length})</p><p className="text-lg font-bold text-brand-900">{formatMoney(filtered)}</p></Card>
      </div>

      <Card className="!p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 p-4">
          <select className="input !w-auto" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter kategori">
            <option value="">Semua kategori</option>
            {data.settings.expenseCategories.map((c) => (<option key={c}>{c}</option>))}
          </select>
          <input type="date" className="input !w-auto" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="Dari tanggal" />
          <span className="text-xs text-gray-500">s/d</span>
          <input type="date" className="input !w-auto" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="Sampai tanggal" />
          <Button variant="ghost" onClick={() => { setCat(''); setFrom(''); setTo(''); }}>Reset</Button>
        </div>
        {rows.length === 0 ? (
          <EmptyState title={data.expenses.length === 0 ? 'Belum ada pengeluaran' : 'Tidak ada pengeluaran yang cocok'} hint="Catat biaya operasional agar laba bersih akurat." />
        ) : (
          <TableWrap>
            <thead className="bg-gray-50/70"><tr><th className="th">Tanggal</th><th className="th">Kategori</th><th className="th">Pengeluaran</th><th className="th text-right">Jumlah</th><th className="th text-right">Harga satuan</th><th className="th text-right">Total</th><th className="th">Keterangan</th><th className="th text-right">Aksi</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((e) => (
                <tr key={e.id} className="hover:bg-brand-50/40">
                  <td className="td whitespace-nowrap">{formatDate(e.date)}</td>
                  <td className="td"><Badge tone="green">{e.category}</Badge></td>
                  <td className="td font-medium">{e.name}</td>
                  <td className="td text-right">{formatNumber(e.qty)}</td>
                  <td className="td text-right">{formatMoney(e.unitPrice)}</td>
                  <td className="td text-right font-medium">{formatMoney(e.total)}</td>
                  <td className="td max-w-[200px] truncate text-xs text-gray-500">{e.note}</td>
                  <td className="td"><div className="flex justify-end gap-0.5"><IconButton title="Edit" onClick={() => setForm({ open: true, expense: e })}><Pencil className="h-4 w-4" /></IconButton><IconButton title="Hapus" onClick={() => setDel(e)}><Trash2 className="h-4 w-4 text-red-500" /></IconButton></div></td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Card>

      {form.open && (
        <ExpenseForm
          expense={form.expense}
          onClose={() => setForm({ open: false })}
          onSubmit={(v) => {
            const r = saveExpense(v, form.expense?.id);
            if (r.ok) notify(form.expense ? 'Pengeluaran diperbarui.' : 'Pengeluaran dicatat.');
            return r.ok ? '' : r.error;
          }}
        />
      )}

      <ConfirmModal open={!!del} title="Hapus pengeluaran?" message={<>Pengeluaran <b>{del?.name}</b> ({del ? formatMoney(del.total) : ''}) akan dihapus dan laba bersih dihitung ulang.</>} onClose={() => setDel(null)}
        onConfirm={() => { if (del) { deleteExpense(del.id); notify('Pengeluaran dihapus.'); } setDel(null); }} />
    </div>
  );
}

function ExpenseForm({ expense, onClose, onSubmit }: { expense?: Expense; onClose: () => void; onSubmit: (v: { date: string; category: string; name: string; qty: number; unitPrice: number; note: string }) => string }) {
  const { data } = useStore();
  const [date, setDate] = useState(expense?.date ?? todayISO());
  const [category, setCategory] = useState(expense?.category ?? data.settings.expenseCategories[0] ?? '');
  const [name, setName] = useState(expense?.name ?? '');
  const [qty, setQty] = useState(expense ? String(expense.qty) : '1');
  const [price, setPrice] = useState(expense ? String(expense.unitPrice) : '');
  const [note, setNote] = useState(expense?.note ?? '');
  const [error, setError] = useState('');
  const total = (parseNum(qty) || 0) * (parseNum(price) || 0);

  const applyTemplate = (idx: string) => {
    const tpl = EXPENSE_TEMPLATES[Number(idx)];
    if (!tpl) return;
    setName(tpl.name);
    setPrice(String(tpl.unitPrice));
    if (data.settings.expenseCategories.includes(tpl.category)) setCategory(tpl.category);
  };

  const submit = () => {
    const err = onSubmit({ date, category, name, qty: parseNum(qty), unitPrice: parseNum(price), note });
    if (err) setError(err);
    else onClose();
  };

  return (
    <Modal open title={expense ? 'Edit Pengeluaran' : 'Tambah Pengeluaran'} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Batal</Button><Button onClick={submit}>Simpan</Button></>}>
      <ErrorBox message={error} />
      {!expense && (
        <Field label="Template cepat (opsional)" hint="Nominal hanya contoh awal — silakan ubah sesuai kenyataan.">
          <select className="input" defaultValue="" onChange={(e) => applyTemplate(e.target.value)}>
            <option value="">— Pilih contoh —</option>
            {EXPENSE_TEMPLATES.map((t, i) => (<option key={i} value={i}>{t.name} — {formatMoney(t.unitPrice)}</option>))}
          </select>
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tanggal"><input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Kategori">
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {!data.settings.expenseCategories.includes(category) && category && <option>{category}</option>}
            {data.settings.expenseCategories.map((c) => (<option key={c}>{c}</option>))}
          </select>
        </Field>
      </div>
      <Field label="Nama pengeluaran"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Bensin ke supplier" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Jumlah"><input className="input" type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
        <Field label="Harga satuan"><input className="input" type="number" min="0" step="any" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
      </div>
      <div className="rounded-xl bg-brand-50 p-3 text-sm">Total biaya = jumlah × harga satuan = <b>{formatMoney(total)}</b></div>
      <Field label="Keterangan (opsional)"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <p className="text-xs text-gray-500">Catatan: jangan mencatat barang yang sudah dibeli sebagai stok di Data Barang lagi di sini, agar tidak terhitung dua kali.</p>
    </Modal>
  );
}

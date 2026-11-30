import { ReactNode, useRef, useState } from 'react';
import { Database, Download, FileUp, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { useStore } from '../store/StoreContext';
import { Button, Card, CardTitle, ConfirmModal, Field, PageHeader } from '../components/ui';
import { CURRENCIES, formatMoney, parseNum, todayISO } from '../lib/format';
import { downloadFile, toCSV } from '../lib/csv';
import { Settings } from '../lib/types';

export default function SettingsPage() {
  const { data, updateSettings, notify, importJSON, exportJSON, loadSample, clearAll } = useStore();
  const s = data.settings;
  const [info, setInfo] = useState({ businessName: s.businessName, tagline: s.tagline, address: s.address, phone: s.phone, email: s.email, defaultMinStock: String(s.defaultMinStock) });
  const [rc, setRc] = useState({ receiptHeader: s.receiptHeader, receiptFooter: s.receiptFooter, receiptShowAddress: s.receiptShowAddress, receiptShowPhone: s.receiptShowPhone });
  const [confirm, setConfirm] = useState<'sample' | 'clear' | null>(null);
  const [pendingImport, setPendingImport] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const saveInfo = () => {
    const min = parseNum(info.defaultMinStock);
    if (!info.businessName.trim()) return notify('Nama usaha wajib diisi.', 'error');
    if (Number.isNaN(min) || min < 0) return notify('Batas minimum stok tidak valid.', 'error');
    updateSettings({ businessName: info.businessName.trim(), tagline: info.tagline, address: info.address, phone: info.phone, email: info.email, defaultMinStock: min });
    notify('Informasi usaha disimpan.');
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      setPendingImport(await f.text());
    } catch {
      notify('File tidak dapat dibaca.', 'error');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const csv = (name: string, rows: (string | number)[][]) => downloadFile(`${name}.csv`, toCSV(rows));

  return (
    <div className="space-y-5">
      <PageHeader title="Pengaturan" subtitle="Sesuaikan informasi usaha, kategori, struk, dan kelola backup data." />

      <Card>
        <CardTitle>Informasi usaha</CardTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nama usaha"><input className="input" value={info.businessName} onChange={(e) => setInfo({ ...info, businessName: e.target.value })} /></Field>
          <Field label="Tagline"><input className="input" value={info.tagline} onChange={(e) => setInfo({ ...info, tagline: e.target.value })} /></Field>
          <Field label="Alamat" className="sm:col-span-2"><input className="input" value={info.address} onChange={(e) => setInfo({ ...info, address: e.target.value })} /></Field>
          <Field label="No. telepon / WhatsApp"><input className="input" value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} /></Field>
          <Field label="Email"><input className="input" type="email" value={info.email} onChange={(e) => setInfo({ ...info, email: e.target.value })} /></Field>
          <Field label="Mata uang" hint={`Contoh tampilan: ${formatMoney(1250000)}`}>
            <select className="input" value={s.currency} onChange={(e) => updateSettings({ currency: e.target.value })}>
              {CURRENCIES.map((c) => (<option key={c.code} value={c.code}>{c.label}</option>))}
            </select>
          </Field>
          <Field label="Batas minimum stok (default)" hint="Dipakai untuk peringatan stok menipis; bisa diatur per produk."><input className="input" type="number" min="0" value={info.defaultMinStock} onChange={(e) => setInfo({ ...info, defaultMinStock: e.target.value })} /></Field>
        </div>
        <div className="mt-4"><Button onClick={saveInfo}>Simpan informasi usaha</Button></div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <CategoryManager
          title="Kategori barang"
          items={s.productCategories}
          onChange={(v) => updateSettings({ productCategories: v })}
          usedBy={(name) => data.products.some((p) => p.category === name)}
        />
        <CategoryManager
          title="Kategori pengeluaran"
          items={s.expenseCategories}
          onChange={(v) => updateSettings({ expenseCategories: v })}
          usedBy={(name) => data.expenses.some((e) => e.category === name)}
        />
      </div>

      <Card>
        <CardTitle>Informasi struk</CardTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Ucapan di struk"><input className="input" value={rc.receiptHeader} onChange={(e) => setRc({ ...rc, receiptHeader: e.target.value })} /></Field>
          <Field label="Catatan kaki struk"><input className="input" value={rc.receiptFooter} onChange={(e) => setRc({ ...rc, receiptFooter: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-600" checked={rc.receiptShowAddress} onChange={(e) => setRc({ ...rc, receiptShowAddress: e.target.checked })} /> Tampilkan alamat di struk</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-600" checked={rc.receiptShowPhone} onChange={(e) => setRc({ ...rc, receiptShowPhone: e.target.checked })} /> Tampilkan no. telepon di struk</label>
        </div>
        <div className="mt-4"><Button onClick={() => { updateSettings(rc as Partial<Settings>); notify('Pengaturan struk disimpan.'); }}>Simpan pengaturan struk</Button></div>
      </Card>

      <Card>
        <CardTitle>Backup & data</CardTitle>
        <p className="mb-4 text-sm text-gray-600">Data tersimpan otomatis di browser perangkat ini dan tetap ada setelah browser ditutup. Karena hanya ada di perangkat ini, <b>ekspor backup JSON secara berkala</b> — terutama sebelum membersihkan data browser atau berganti perangkat.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => { downloadFile(`fishbiz-backup-${todayISO()}.json`, exportJSON(), 'application/json'); notify('Backup JSON diunduh.'); }}><Database className="h-4 w-4" /> Ekspor semua data (JSON)</Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}><FileUp className="h-4 w-4" /> Impor dari JSON</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>

        <p className="mb-2 mt-6 text-xs font-semibold uppercase text-gray-500">Ekspor laporan ke CSV</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => csv('penjualan', [['No', 'Tanggal', 'Produk', 'Jumlah', 'Harga', 'HPP/unit', 'Diskon', 'Total', 'Metode', 'Catatan'], ...data.sales.flatMap((x) => x.items.map((i) => [x.number, x.date, i.name, i.qty, i.price, i.cost, x.discount, x.total, x.payment, x.note]))])}><Download className="h-4 w-4" /> Penjualan</Button>
          <Button variant="secondary" size="sm" onClick={() => csv('pengeluaran', [['Tanggal', 'Kategori', 'Nama', 'Jumlah', 'Harga Satuan', 'Total', 'Keterangan'], ...data.expenses.map((e) => [e.date, e.category, e.name, e.qty, e.unitPrice, e.total, e.note])])}><Download className="h-4 w-4" /> Pengeluaran</Button>
          <Button variant="secondary" size="sm" onClick={() => csv('persediaan', [['ID', 'Produk', 'Kategori', 'Satuan', 'Stok', 'HPP', 'Harga Jual', 'Nilai Stok', 'Tambah Stok Terakhir'], ...data.products.map((p) => [p.id, p.name, p.category, p.unit, p.stock, p.costPrice, p.sellPrice, Math.round(p.stock * p.costPrice), p.lastRestock ?? ''])])}><Download className="h-4 w-4" /> Persediaan</Button>
          <Button variant="secondary" size="sm" onClick={() => csv('histori-stok', [['Tanggal', 'Produk', 'Jenis', 'Jumlah', 'Stok Lama', 'Stok Baru', 'HPP Lama', 'HPP Baru', 'Catatan'], ...data.movements.map((m) => [m.date, m.productName, m.type, m.qty, m.oldStock, m.newStock, m.oldCost, m.newCost, m.note])])}><Download className="h-4 w-4" /> Histori stok</Button>
        </div>
        <p className="mt-2 text-xs text-gray-500">Laporan keuangan per periode dapat diekspor dari menu Laporan Keuangan. File CSV memakai pemisah titik koma (cocok untuk Excel Indonesia).</p>
      </Card>

      <Card>
        <CardTitle>Data contoh & reset</CardTitle>
        <p className="mb-4 text-sm text-gray-600">Data contoh hanya muncul saat aplikasi pertama kali dibuka. Hapus bila Anda siap memakai data usaha sendiri.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setConfirm('sample')}><RotateCcw className="h-4 w-4" /> Muat data contoh</Button>
          <Button variant="danger" onClick={() => setConfirm('clear')}><Trash2 className="h-4 w-4" /> Hapus semua data / reset</Button>
        </div>
      </Card>

      <ConfirmModal open={confirm === 'sample'} title="Muat data contoh?" confirmLabel="Ganti dengan data contoh" message="Seluruh produk, transaksi, dan pengeluaran saat ini akan diganti dengan data contoh. Pengaturan usaha tetap. Disarankan ekspor backup dulu." onClose={() => setConfirm(null)} onConfirm={() => { loadSample(); setConfirm(null); notify('Data contoh dimuat.'); }} />
      <ConfirmModal open={confirm === 'clear'} title="Hapus semua data?" confirmLabel="Ya, hapus semua" message="Seluruh produk, stok, transaksi, pengeluaran, dan histori akan dihapus permanen dari perangkat ini. Pengaturan usaha tetap. Tindakan ini tidak dapat dibatalkan — ekspor backup bila perlu." onClose={() => setConfirm(null)} onConfirm={() => { clearAll(); setConfirm(null); notify('Semua data dihapus. Aplikasi siap dipakai dari nol.'); }} />
      <ConfirmModal open={pendingImport !== null} title="Impor data dari JSON?" confirmLabel="Impor & timpa data" message="Seluruh data saat ini akan ditimpa oleh isi file backup. Pastikan file berasal dari ekspor FISHBIZ." onClose={() => setPendingImport(null)}
        onConfirm={() => { const r = pendingImport ? importJSON(pendingImport) : { ok: false as const, error: '' }; setPendingImport(null); if (r.ok) notify('Data berhasil diimpor.'); else notify(r.error, 'error'); }} />
    </div>
  );
}

function CategoryManager({ title, items, onChange, usedBy }: { title: string; items: string[]; onChange: (v: string[]) => void; usedBy: (name: string) => boolean }): ReactNode {
  const { notify } = useStore();
  const [name, setName] = useState('');
  const add = () => {
    const n = name.trim();
    if (!n) return;
    if (items.some((i) => i.toLowerCase() === n.toLowerCase())) return notify('Kategori sudah ada.', 'error');
    onChange([...items, n]);
    setName('');
  };
  const remove = (n: string) => {
    if (items.length <= 1) return notify('Minimal harus ada satu kategori.', 'error');
    if (usedBy(n)) return notify(`Kategori "${n}" masih dipakai data lain, tidak dapat dihapus.`, 'error');
    onChange(items.filter((i) => i !== n));
  };
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <div className="mb-3 flex flex-wrap gap-2">
        {items.map((i) => (
          <span key={i} className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pl-3 pr-1.5 text-sm text-brand-900">
            {i}
            <button type="button" className="rounded-full p-0.5 hover:bg-white" aria-label={`Hapus ${i}`} onClick={() => remove(i)}><X className="h-3.5 w-3.5" /></button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input className="input" placeholder="Kategori baru" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <Button variant="secondary" onClick={add}><Plus className="h-4 w-4" /> Tambah</Button>
      </div>
    </Card>
  );
}

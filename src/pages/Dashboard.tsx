import { Link } from 'react-router-dom';
import { AlertTriangle, Boxes, Coins, PackageCheck, Receipt, TrendingUp, Wallet, Warehouse } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../store/StoreContext';
import { Badge, Button, Card, CardTitle, EmptyState, StatCard } from '../components/ui';
import { dailySeries, inventorySummary, minStockOf, monthlySeries, presetRange, productStats, summarize } from '../lib/calc';
import { formatDate, formatDateShort, formatMoney, formatNumber, formatPercent, shortMoney } from '../lib/format';

const GREEN = '#269B69';
const DARK = '#174D3A';
const LIGHT = '#9AD5B8';
const moneyTip = (v: unknown) => formatMoney(Number(v));

export default function Dashboard() {
  const { data } = useStore();
  const { sales, expenses, products, settings } = data;
  const today = summarize(sales, expenses, presetRange('today'));
  const month = summarize(sales, expenses, presetRange('month'));
  const inv = inventorySummary(products, settings.defaultMinStock);
  const daily = dailySeries(sales, 14).map((d) => ({ ...d, label: formatDateShort(d.date) }));
  const months = monthlySeries(sales, expenses, 6);
  const top = productStats(sales, presetRange('month')).sort((a, b) => b.qty - a.qty).slice(0, 5);
  const recent = [...sales].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const hasSales = sales.length > 0;

  if (products.length === 0 && sales.length === 0 && expenses.length === 0) {
    return (
      <Card>
        <EmptyState
          title="Selamat datang di FISHBIZ"
          hint="Belum ada data. Mulai dengan menambahkan produk di Data Barang, atau muat data contoh di menu Pengaturan untuk mencoba aplikasi."
          action={<div className="flex gap-2"><Link to="/barang"><Button>Tambah Produk</Button></Link><Link to="/pengaturan"><Button variant="secondary">Pengaturan</Button></Link></div>}
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Penjualan hari ini" value={formatMoney(today.omzet)} sub={`${today.txCount} transaksi`} icon={<Receipt className="h-5 w-5" />} />
        <StatCard title="Penjualan bulan ini" value={formatMoney(month.omzet)} sub={`${month.txCount} transaksi`} icon={<TrendingUp className="h-5 w-5" />} />
        <StatCard title="Keuntungan hari ini" value={formatMoney(today.grossProfit)} sub="Laba kotor (omzet − HPP)" icon={<Coins className="h-5 w-5" />} />
        <StatCard title="Keuntungan bulan ini" value={formatMoney(month.netProfit)} sub={`Laba bersih · kotor ${formatMoney(month.grossProfit)}`} icon={<Coins className="h-5 w-5" />} tone="dark" />
        <StatCard title="Modal persediaan" value={formatMoney(inv.totalValue)} sub={`${formatNumber(inv.totalStock)} unit di gudang`} icon={<Warehouse className="h-5 w-5" />} />
        <StatCard title="Produk tersedia" value={`${inv.availableCount} / ${inv.productCount}`} sub="Produk dengan stok > 0" icon={<PackageCheck className="h-5 w-5" />} />
        <StatCard title="Stok menipis" value={inv.lowStock.length} sub={inv.lowStock.length ? 'Perlu segera restock' : 'Semua stok aman'} icon={<AlertTriangle className="h-5 w-5" />} tone={inv.lowStock.length ? 'amber' : 'green'} />
        <StatCard title="Pengeluaran bulan ini" value={formatMoney(month.opex)} sub="Biaya operasional" icon={<Wallet className="h-5 w-5" />} tone="red" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Penjualan harian (14 hari terakhir)</CardTitle>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daily}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" /><YAxis tickFormatter={(v: number) => shortMoney(v)} tick={{ fontSize: 11 }} width={48} /><Tooltip formatter={moneyTip} /><Bar dataKey="omzet" name="Penjualan" fill={GREEN} radius={[6, 6, 0, 0]} /></BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardTitle>Grafik keuntungan (laba kotor harian)</CardTitle>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={daily}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" /><YAxis tickFormatter={(v: number) => shortMoney(v)} tick={{ fontSize: 11 }} width={48} /><Tooltip formatter={moneyTip} /><Line type="monotone" dataKey="grossProfit" name="Laba kotor" stroke={DARK} strokeWidth={2} dot={false} /></LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardTitle>Pemasukan vs pengeluaran (6 bulan)</CardTitle>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} /><YAxis tickFormatter={(v: number) => shortMoney(v)} tick={{ fontSize: 11 }} width={48} /><Tooltip formatter={moneyTip} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="omzet" name="Pemasukan (omzet)" fill={GREEN} radius={[4, 4, 0, 0]} /><Bar dataKey="opex" name="Biaya operasional" fill={LIGHT} radius={[4, 4, 0, 0]} /></BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardTitle>Produk paling laris (bulan ini)</CardTitle>
          {top.length === 0 ? <EmptyState title="Belum ada penjualan bulan ini" /> : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={top} layout="vertical" margin={{ left: 8 }}><CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} /><Tooltip formatter={(v: unknown) => `${formatNumber(Number(v))} terjual`} /><Bar dataKey="qty" name="Terjual" fill={DARK} radius={[0, 6, 6, 0]} /></BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle action={<Link to="/riwayat" className="text-xs font-medium text-brand-600 hover:underline">Lihat semua</Link>}>Transaksi terbaru</CardTitle>
          {!hasSales ? <EmptyState title="Belum ada transaksi" /> : (
            <div className="divide-y divide-gray-100">
              {recent.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0"><p className="font-medium">{s.number}</p><p className="truncate text-xs text-gray-500">{formatDate(s.date)} · {s.items.map((i) => i.name).join(', ')}</p></div>
                  <div className="text-right"><p className="font-semibold">{formatMoney(s.total)}</p><Badge tone="green">{s.payment}</Badge></div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardTitle>Peringatan stok menipis</CardTitle>
          {inv.lowStock.length === 0 ? <p className="text-sm text-gray-500">Semua stok di atas batas minimum.</p> : (
            <div className="space-y-2">
              {inv.lowStock.slice(0, 6).map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-sm">
                  <span className="truncate">{p.name}</span>
                  <span className="shrink-0 font-medium text-amber-800">{formatNumber(p.stock)} {p.unit} <span className="text-xs font-normal">/ min {minStockOf(p, settings.defaultMinStock)}</span></span>
                </div>
              ))}
              <Link to="/barang" className="block pt-1 text-xs font-medium text-brand-600 hover:underline">Kelola stok →</Link>
            </div>
          )}
        </Card>
      </div>

      <Card>
        <CardTitle>Ringkasan kondisi keuangan — bulan ini</CardTitle>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Sum label="Omzet" value={formatMoney(month.omzet)} />
          <Sum label="HPP penjualan" value={formatMoney(month.cogs)} />
          <Sum label="Laba kotor" value={formatMoney(month.grossProfit)} />
          <Sum label="Biaya operasional" value={formatMoney(month.opex)} />
          <Sum label={`Laba bersih${month.omzet > 0 ? ` · margin ${formatPercent(month.margin)}` : ''}`} value={formatMoney(month.netProfit)} dark />
        </div>
      </Card>
    </div>
  );
}

function Sum({ label, value, dark }: { label: string; value: string; dark?: boolean }) {
  return (
    <div className={`rounded-xl p-4 ${dark ? 'bg-brand-900 text-white' : 'bg-brand-50'}`}>
      <p className={`text-xs ${dark ? 'text-brand-50/80' : 'text-gray-600'}`}>{label}</p>
      <p className="mt-1 text-lg font-bold">{value}</p>
    </div>
  );
}

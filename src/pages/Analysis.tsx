import { ArrowDownRight, ArrowUpRight, Info, TrendingUp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../store/StoreContext';
import { Card, CardTitle, PageHeader } from '../components/ui';
import { PeriodFilter, usePeriod } from '../components/PeriodFilter';
import { expenseByCategory, growthPercent, monthlySeries, productStats, summarize } from '../lib/calc';
import { formatMoney, formatNumber, formatPercent, shortMoney } from '../lib/format';

const MIN_TX = 5; // minimal transaksi agar analisis produk dianggap cukup
const GREEN = '#269B69';
const DARK = '#174D3A';
const moneyTip = (v: unknown) => formatMoney(Number(v));

export default function Analysis() {
  const { data } = useStore();
  const period = usePeriod('all');
  const { range } = period;
  const sm = summarize(data.sales, data.expenses, range);
  const stats = productStats(data.sales, range);
  const expCat = expenseByCategory(data.expenses, range);
  const months = monthlySeries(data.sales, data.expenses, 6);
  const monthsWithData = months.filter((m) => m.txCount > 0);

  const enough = sm.txCount >= MIN_TX;
  const byQty = [...stats].sort((a, b) => b.qty - a.qty);
  const byProfit = [...stats].sort((a, b) => b.profit - a.profit);
  const topSeller = byQty[0];
  const topProfit = byProfit[0];
  const lowProfit = byProfit.length >= 2 ? byProfit[byProfit.length - 1] : undefined;

  // Produk jarang terjual: semua produk yang ada (termasuk yang belum laku sama sekali) dengan jumlah terjual terendah
  const soldMap = new Map(stats.map((s) => [s.productId, s.qty]));
  const slow = data.products
    .map((p) => ({ id: p.id, name: p.name, unit: p.unit, stock: p.stock, sold: soldMap.get(p.id) ?? 0 }))
    .sort((a, b) => a.sold - b.sold)
    .slice(0, 5);

  const cur = months[months.length - 1];
  const prev = months[months.length - 2];
  const growthSales = growthPercent(cur.omzet, prev.omzet);
  const growthProfit = growthPercent(cur.netProfit, prev.netProfit);

  const maxExp = expCat[0]?.total ?? 0;

  return (
    <div>
      <PageHeader title="Analisis Bisnis" subtitle="Memahami perkembangan usaha dari data transaksi nyata." />
      <div className="mb-5"><PeriodFilter period={period} presets={['today', 'week', 'month', 'year', 'all', 'custom']} /></div>

      {!enough && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <Info className="mt-0.5 h-5 w-5 shrink-0" />
          <p>Data belum mencukupi untuk analisis produk pada periode ini ({sm.txCount} dari minimal {MIN_TX} transaksi). Analisis akan tampil otomatis setelah transaksi bertambah atau saat Anda memperluas periode.</p>
        </div>
      )}

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Insight title="Produk paling laris" ok={enough && !!topSeller} value={topSeller?.name} sub={topSeller ? `${formatNumber(topSeller.qty)} ${topSeller.unit} terjual` : ''} />
        <Insight title="Keuntungan terbesar" ok={enough && !!topProfit} value={topProfit?.name} sub={topProfit ? `Laba kotor ${formatMoney(topProfit.profit)}` : ''} />
        <Insight title="Keuntungan terkecil" ok={enough && !!lowProfit} value={lowProfit?.name} sub={lowProfit ? `Laba kotor ${formatMoney(lowProfit.profit)}` : 'Butuh minimal 2 produk terjual'} />
        <Insight title="Rata-rata keuntungan / transaksi" ok={sm.txCount > 0} value={formatMoney(sm.avgProfitPerTx)} sub={`Dari ${sm.txCount} transaksi (laba kotor)`} />
      </div>

      <div className="mb-5 grid gap-4 md:grid-cols-2">
        <Growth title="Pertumbuhan penjualan (bulan ini vs bulan lalu)" value={growthSales} a={cur.omzet} b={prev.omzet} />
        <Growth title="Pertumbuhan laba bersih (bulan ini vs bulan lalu)" value={growthProfit} a={cur.netProfit} b={prev.netProfit} />
      </div>

      <div className="mb-5 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Perbandingan omzet antarbulan</CardTitle>
          {monthsWithData.length < 2 ? <Insufficient text="Perlu data minimal 2 bulan berbeda." /> : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={months}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} /><YAxis tickFormatter={(v: number) => shortMoney(v)} tick={{ fontSize: 11 }} width={48} /><Tooltip formatter={moneyTip} /><Bar dataKey="omzet" name="Omzet" fill={GREEN} radius={[6, 6, 0, 0]} /></BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
        <Card>
          <CardTitle>Perbandingan laba antarbulan</CardTitle>
          {monthsWithData.length < 2 ? <Insufficient text="Perlu data minimal 2 bulan berbeda." /> : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={months}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} /><YAxis tickFormatter={(v: number) => shortMoney(v)} tick={{ fontSize: 11 }} width={48} /><Tooltip formatter={moneyTip} /><Line type="monotone" dataKey="grossProfit" name="Laba kotor" stroke={GREEN} strokeWidth={2} dot /><Line type="monotone" dataKey="netProfit" name="Laba bersih" stroke={DARK} strokeWidth={2} dot /></LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Pengeluaran terbesar</CardTitle>
          {expCat.length === 0 ? <Insufficient text="Belum ada pengeluaran pada periode ini." /> : (
            <div className="space-y-3">
              {expCat.slice(0, 6).map((e) => (
                <div key={e.category}>
                  <div className="mb-1 flex justify-between text-sm"><span>{e.category}</span><span className="font-medium">{formatMoney(e.total)}</span></div>
                  <div className="h-2 rounded-full bg-brand-50"><div className="h-2 rounded-full bg-brand-600" style={{ width: `${maxExp > 0 ? (e.total / maxExp) * 100 : 0}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <CardTitle>Produk yang jarang terjual</CardTitle>
          {!enough ? <Insufficient text={`Perlu minimal ${MIN_TX} transaksi pada periode ini.`} /> : (
            <div className="divide-y divide-gray-100 text-sm">
              {slow.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2">
                  <span>{p.name}</span>
                  <span className="text-gray-600">{p.sold === 0 ? <span className="font-medium text-amber-700">Belum terjual</span> : `${formatNumber(p.sold)} ${p.unit}`} · stok {formatNumber(p.stock)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
      <p className="mt-4 text-xs text-gray-500">Filter periode memengaruhi analisis produk, rata-rata, dan pengeluaran. Pertumbuhan serta grafik bulanan selalu memakai 6 bulan terakhir.</p>
    </div>
  );
}

function Insufficient({ text }: { text: string }) {
  return <div className="flex h-40 items-center justify-center rounded-xl bg-gray-50 px-4 text-center text-sm text-gray-500">Data belum mencukupi. {text}</div>;
}

function Insight({ title, value, sub, ok }: { title: string; value?: string; sub: string; ok: boolean }) {
  return (
    <Card>
      <p className="text-xs font-medium text-gray-500">{title}</p>
      {ok && value ? (<><p className="mt-1 flex items-center gap-2 text-base font-bold text-ink"><TrendingUp className="h-4 w-4 shrink-0 text-brand-600" /><span className="truncate">{value}</span></p><p className="mt-0.5 text-xs text-gray-500">{sub}</p></>) : (<p className="mt-2 text-sm text-gray-400">Data belum mencukupi</p>)}
    </Card>
  );
}

function Growth({ title, value, a, b }: { title: string; value: number | null; a: number; b: number }) {
  return (
    <Card>
      <p className="text-xs font-medium text-gray-500">{title}</p>
      {value === null ? (
        <p className="mt-2 text-sm text-gray-400">Data belum mencukupi — bulan lalu belum memiliki pembanding yang positif.</p>
      ) : (
        <>
          <p className={`mt-1 flex items-center gap-1 text-2xl font-bold ${value >= 0 ? 'text-brand-600' : 'text-red-600'}`}>
            {value >= 0 ? <ArrowUpRight className="h-6 w-6" /> : <ArrowDownRight className="h-6 w-6" />}
            {formatPercent(Math.abs(value))}
          </p>
          <p className="mt-0.5 text-xs text-gray-500">{formatMoney(b)} → {formatMoney(a)}</p>
        </>
      )}
    </Card>
  );
}

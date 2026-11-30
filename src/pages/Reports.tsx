import { Download, Printer } from 'lucide-react';
import { useStore } from '../store/StoreContext';
import { Badge, Button, Card, CardTitle, EmptyState, PageHeader, TableWrap } from '../components/ui';
import { PeriodFilter, usePeriod } from '../components/PeriodFilter';
import { expenseByCategory, inventorySummary, minStockOf, productStats, summarize } from '../lib/calc';
import { formatDate, formatMoney, formatNumber, formatPercent } from '../lib/format';
import { downloadFile, toCSV } from '../lib/csv';

export default function Reports() {
  const { data } = useStore();
  const period = usePeriod('month');
  const { range } = period;
  const sm = summarize(data.sales, data.expenses, range);
  const stats = productStats(data.sales, range).sort((a, b) => b.cogs - a.cogs);
  const expCat = expenseByCategory(data.expenses, range);
  const inv = inventorySummary(data.products, data.settings.defaultMinStock);
  const periodLabel = range.from || range.to ? `${range.from ? formatDate(range.from) : '…'} – ${range.to ? formatDate(range.to) : '…'}` : 'Semua waktu';
  const rangeText = period.preset === 'month' || period.preset === 'year' || period.preset === 'week' || period.preset === 'today' ? periodLabel : periodLabel;

  const exportCSV = () => {
    const rows: (string | number)[][] = [
      [`LAPORAN KEUANGAN ${data.settings.businessName}`], ['Periode', periodLabel], [],
      ['LAPORAN PENJUALAN'], ['Total omzet', sm.omzet], ['Jumlah transaksi', sm.txCount], ['Total produk terjual', sm.itemsSold], ['Rata-rata nilai transaksi', Math.round(sm.avgTx)], [],
      ['LAPORAN LABA RUGI'], ['Omzet', sm.omzet], ['HPP penjualan', sm.cogs], ['Laba kotor', sm.grossProfit], ['Biaya operasional', sm.opex], ['Laba bersih', sm.netProfit], ['Margin (%)', Math.round(sm.margin * 100) / 100], [],
      ['RINCIAN HPP PER PRODUK'], ['Produk', 'Terjual', 'Satuan', 'Omzet', 'HPP', 'Laba kotor'],
      ...stats.map((s) => [s.name, s.qty, s.unit, Math.round(s.revenue), Math.round(s.cogs), Math.round(s.profit)]), [],
      ['BIAYA OPERASIONAL PER KATEGORI'], ['Kategori', 'Total'], ...expCat.map((e) => [e.category, e.total]), [],
      ['LAPORAN PERSEDIAAN (kondisi saat ini)'], ['Jumlah produk', inv.productCount], ['Total stok', inv.totalStock], ['Total modal persediaan', Math.round(inv.totalValue)], [],
      ['Produk', 'Kategori', 'Stok', 'Satuan', 'HPP', 'Nilai stok'],
      ...data.products.map((p) => [p.name, p.category, p.stock, p.unit, p.costPrice, Math.round(p.stock * p.costPrice)]),
    ];
    downloadFile(`laporan-keuangan.csv`, toCSV(rows));
  };

  return (
    <div>
      <PageHeader
        title="Laporan Keuangan"
        subtitle={`Periode: ${rangeText}`}
        actions={<><Button variant="secondary" onClick={() => window.print()}><Printer className="h-4 w-4" /> Cetak</Button><Button onClick={exportCSV}><Download className="h-4 w-4" /> Ekspor CSV</Button></>}
      />
      <div className="mb-5"><PeriodFilter period={period} /></div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>A. Laporan Penjualan</CardTitle>
          <Lines rows={[['Total omzet', formatMoney(sm.omzet)], ['Jumlah transaksi', formatNumber(sm.txCount)], ['Total produk terjual', formatNumber(sm.itemsSold)], ['Rata-rata nilai transaksi', formatMoney(sm.avgTx)]]} />
        </Card>

        <Card className="lg:row-span-2">
          <CardTitle>C. Laporan Laba Rugi</CardTitle>
          <div className="space-y-2 text-sm">
            <PL label="Omzet (penjualan setelah diskon)" value={sm.omzet} />
            <PL label="(−) HPP penjualan" value={-sm.cogs} muted />
            <PL label="Laba kotor" value={sm.grossProfit} strong />
            <PL label="(−) Biaya operasional" value={-sm.opex} muted />
            <PL label="Laba bersih" value={sm.netProfit} strong big />
            <div className="flex items-center justify-between rounded-xl bg-brand-50 px-3 py-2">
              <span>Margin keuntungan</span>
              <span className="font-bold text-brand-900">{sm.omzet > 0 ? formatPercent(sm.margin) : '— (belum ada omzet)'}</span>
            </div>
          </div>
          {expCat.length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold uppercase text-gray-500">Rincian biaya operasional</p>
              <Lines rows={expCat.map((e) => [e.category, formatMoney(e.total)])} />
            </div>
          )}
          <p className="mt-4 rounded-xl bg-gray-50 p-3 text-xs text-gray-500">
            Pembelian stok tidak dihitung sebagai biaya operasional. Modal barang baru masuk ke laba saat barang terjual (HPP), sehingga tidak ada penghitungan ganda.
          </p>
        </Card>

        <Card>
          <CardTitle>B. Laporan HPP</CardTitle>
          <p className="mb-3 text-sm">Total HPP barang terjual: <b>{formatMoney(sm.cogs)}</b></p>
          {stats.length === 0 ? (
            <EmptyState title="Belum ada penjualan pada periode ini" />
          ) : (
            <TableWrap>
              <thead><tr><th className="th">Produk</th><th className="th text-right">Terjual</th><th className="th text-right">HPP</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {stats.map((s) => (<tr key={s.productId}><td className="td">{s.name}</td><td className="td text-right">{formatNumber(s.qty)} {s.unit}</td><td className="td text-right">{formatMoney(s.cogs)}</td></tr>))}
              </tbody>
            </TableWrap>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardTitle action={<span className="text-xs text-gray-500">Kondisi saat ini (tidak terpengaruh filter)</span>}>D. Laporan Persediaan</CardTitle>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Mini label="Jumlah produk" value={formatNumber(inv.productCount)} />
            <Mini label="Total stok" value={formatNumber(inv.totalStock)} />
            <Mini label="Total modal persediaan" value={formatMoney(inv.totalValue)} />
            <Mini label="Stok menipis" value={formatNumber(inv.lowStock.length)} />
          </div>
          {inv.lowStock.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-xs font-semibold uppercase text-gray-500">Produk stok menipis</p>
              <div className="flex flex-wrap gap-2">
                {inv.lowStock.map((p) => (<Badge key={p.id} tone={p.stock <= 0 ? 'red' : 'amber'}>{p.name}: {formatNumber(p.stock)} {p.unit} (min {minStockOf(p, data.settings.defaultMinStock)})</Badge>))}
              </div>
            </div>
          )}
          {data.products.length > 0 && (
            <TableWrap>
              <thead><tr><th className="th">Produk</th><th className="th text-right">Stok</th><th className="th text-right">HPP/unit</th><th className="th text-right">Nilai stok (harga modal)</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {data.products.map((p) => (<tr key={p.id}><td className="td">{p.name}</td><td className="td text-right">{formatNumber(p.stock)} {p.unit}</td><td className="td text-right">{formatMoney(p.costPrice)}</td><td className="td text-right">{formatMoney(p.stock * p.costPrice)}</td></tr>))}
              </tbody>
            </TableWrap>
          )}
        </Card>
      </div>
    </div>
  );
}

function Lines({ rows }: { rows: [string, string][] }) {
  return (
    <div className="divide-y divide-gray-100 text-sm">
      {rows.map(([l, v]) => (<div key={l} className="flex items-center justify-between py-2"><span className="text-gray-600">{l}</span><span className="font-medium">{v}</span></div>))}
    </div>
  );
}
function Mini({ label, value }: { label: string; value: string }) {
  return (<div className="rounded-xl bg-brand-50 p-3"><p className="text-xs text-gray-600">{label}</p><p className="font-bold text-brand-900">{value}</p></div>);
}
function PL({ label, value, strong, muted, big }: { label: string; value: number; strong?: boolean; muted?: boolean; big?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${strong ? 'border-t border-gray-200 pt-2 font-semibold' : ''} ${muted ? 'text-gray-600' : ''} ${big ? 'text-base' : ''}`}>
      <span>{label}</span>
      <span className={value < 0 && !muted ? 'text-red-600' : strong ? 'text-brand-900' : ''}>{formatMoney(value)}</span>
    </div>
  );
}

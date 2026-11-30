import { ReactNode, useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3, CheckCircle2, FileText, Fish, History as HistoryIcon, LayoutDashboard, Menu, Package, Settings as SettingsIcon,
  ShoppingCart, TrendingUp, Wallet, X, XCircle, Info,
} from 'lucide-react';
import { useStore } from '../store/StoreContext';
import { formatFullToday } from '../lib/format';
import { cn } from './ui';

const MENU = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, title: 'Dashboard' },
  { to: '/barang', label: 'Data Barang', icon: Package, title: 'Data Barang' },
  { to: '/penjualan', label: 'Penjualan', icon: ShoppingCart, title: 'Penjualan' },
  { to: '/riwayat', label: 'Riwayat Transaksi', icon: HistoryIcon, title: 'Riwayat Transaksi' },
  { to: '/pengeluaran', label: 'Pengeluaran Operasional', icon: Wallet, title: 'Pengeluaran Operasional' },
  { to: '/laporan', label: 'Laporan Keuangan', icon: FileText, title: 'Laporan Keuangan' },
  { to: '/analisis', label: 'Analisis Bisnis', icon: TrendingUp, title: 'Analisis Bisnis' },
  { to: '/pengaturan', label: 'Pengaturan', icon: SettingsIcon, title: 'Pengaturan' },
];

function titleFor(path: string) {
  const hit = MENU.filter((m) => (m.to === '/' ? path === '/' : path.startsWith(m.to))).pop();
  return hit?.title ?? 'FISHBIZ';
}

export default function Layout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { data, toasts, dismissToast, storageError } = useStore();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => window.scrollTo(0, 0), [pathname]);

  const Sidebar = (
    <div className="flex h-full flex-col bg-brand-900 text-white">
      <div className="flex items-center gap-3 px-6 py-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-900">
          <Fish className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-lg font-bold leading-tight">{data.settings.businessName || 'FISHBIZ'}</p>
          <p className="text-[11px] leading-tight text-brand-50/70">{data.settings.tagline}</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {MENU.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                isActive ? 'bg-brand-600 text-white shadow-sm' : 'text-brand-50/80 hover:bg-white/10 hover:text-white'
              )
            }
          >
            <Icon className="h-5 w-5 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="flex items-center gap-2 border-t border-white/10 px-6 py-4 text-xs text-brand-50/60">
        <BarChart3 className="h-4 w-4" /> Data tersimpan di perangkat ini
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      {/* Sidebar desktop */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{Sidebar}</aside>

      {/* Sidebar mobile */}
      {open && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative h-full w-72 max-w-[85%]">{Sidebar}</div>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-gray-100 bg-surface/90 px-4 py-3 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3">
            <button type="button" className="rounded-lg p-2 hover:bg-brand-50 lg:hidden" onClick={() => setOpen(true)} aria-label="Buka menu">
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-brand-900">{titleFor(pathname)}</h1>
              <p className="text-xs text-gray-500">{formatFullToday()}</p>
            </div>
          </div>
          <p className="hidden text-sm font-medium text-gray-500 sm:block">{data.settings.businessName}</p>
        </header>

        {storageError && (
          <div className="no-print mx-4 mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 sm:mx-8">
            Penyimpanan browser penuh atau dinonaktifkan — perubahan terbaru mungkin tidak tersimpan. Segera ekspor backup di menu Pengaturan.
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8">{children}</main>
      </div>

      {/* Toast */}
      <div className="no-print fixed bottom-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'flex items-start gap-3 rounded-xl border bg-white px-4 py-3 text-sm shadow-lg',
              t.type === 'success' && 'border-brand-600/30',
              t.type === 'error' && 'border-red-300',
              t.type === 'info' && 'border-sky-300'
            )}
          >
            {t.type === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />}
            {t.type === 'error' && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />}
            {t.type === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />}
            <span className="flex-1">{t.message}</span>
            <button type="button" onClick={() => dismissToast(t.id)} aria-label="Tutup notifikasi">
              <X className="h-4 w-4 text-gray-400" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

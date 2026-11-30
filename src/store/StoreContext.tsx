import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppData, Settings } from '../lib/types';
import { loadData, normalizeData, saveData } from '../lib/storage';
import { createSampleData, emptyData } from '../lib/seed';
import { setCurrency } from '../lib/format';
import * as A from '../lib/actions';

export interface Toast {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface Store {
  data: AppData;
  toasts: Toast[];
  notify: (message: string, type?: Toast['type']) => void;
  dismissToast: (id: number) => void;
  storageError: boolean;
  // produk
  addProduct: (i: A.ProductInput) => ReturnType<typeof A.addProduct>;
  updateProduct: (id: string, p: Parameters<typeof A.updateProduct>[2]) => ReturnType<typeof A.updateProduct>;
  deleteProduct: (id: string) => ReturnType<typeof A.deleteProduct>;
  restock: (id: string, qty: number, cost: number, date: string, note: string) => ReturnType<typeof A.restock>;
  adjustStock: (id: string, stock: number, cost: number | null, date: string, note: string) => ReturnType<typeof A.adjustStock>;
  // penjualan
  saveSale: (i: A.SaleInput, editingId?: string) => ReturnType<typeof A.saveSale>;
  deleteSale: (id: string) => ReturnType<typeof A.deleteSale>;
  // pengeluaran
  saveExpense: (i: A.ExpenseInput, editingId?: string) => ReturnType<typeof A.saveExpense>;
  deleteExpense: (id: string) => ReturnType<typeof A.deleteExpense>;
  // pengaturan & data
  updateSettings: (patch: Partial<Settings>) => void;
  importJSON: (text: string) => { ok: true } | { ok: false; error: string };
  exportJSON: () => string;
  loadSample: () => void;
  clearAll: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData());
  const ref = useRef<AppData>(data);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [storageError, setStorageError] = useState(false);
  const toastId = useRef(0);

  setCurrency(data.settings.currency);

  const commit = useCallback((next: AppData) => {
    ref.current = next;
    setData(next);
    setStorageError(!saveData(next)); // tersimpan seketika di setiap perubahan
  }, []);

  // Minta browser menjaga LocalStorage agar tidak dibersihkan otomatis.
  useEffect(() => {
    try {
      void navigator.storage?.persist?.();
    } catch {
      /* abaikan */
    }
  }, []);

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const notify = useCallback(
    (message: string, type: Toast['type'] = 'success') => {
      const id = ++toastId.current;
      setToasts((t) => [...t, { id, type, message }]);
      setTimeout(() => dismissToast(id), 4000);
    },
    [dismissToast]
  );

  // Membungkus fungsi murni: bila sukses, data baru langsung disimpan.
  function run<T extends A.Out<object>>(fn: (d: AppData) => T): T {
    const r = fn(ref.current);
    if (r.ok) commit(r.data);
    return r;
  }

  const store: Store = {
    data,
    toasts,
    notify,
    dismissToast,
    storageError,
    addProduct: (i) => run((d) => A.addProduct(d, i)),
    updateProduct: (id, p) => run((d) => A.updateProduct(d, id, p)),
    deleteProduct: (id) => run((d) => A.deleteProduct(d, id)),
    restock: (id, q, c, dt, n) => run((d) => A.restock(d, id, q, c, dt, n)),
    adjustStock: (id, s, c, dt, n) => run((d) => A.adjustStock(d, id, s, c, dt, n)),
    saveSale: (i, id) => run((d) => A.saveSale(d, i, id)),
    deleteSale: (id) => run((d) => A.deleteSale(d, id)),
    saveExpense: (i, id) => run((d) => A.saveExpense(d, i, id)),
    deleteExpense: (id) => run((d) => A.deleteExpense(d, id)),
    updateSettings: (patch) => commit({ ...ref.current, settings: { ...ref.current.settings, ...patch } }),
    importJSON: (text) => {
      try {
        const parsed = normalizeData(JSON.parse(text));
        if (!parsed) return { ok: false, error: 'File bukan backup FISHBIZ yang valid.' };
        commit(parsed);
        return { ok: true };
      } catch {
        return { ok: false, error: 'File JSON tidak dapat dibaca.' };
      }
    },
    exportJSON: () => JSON.stringify(ref.current, null, 2),
    loadSample: () => {
      const s = createSampleData();
      commit({ ...s, settings: ref.current.settings });
    },
    clearAll: () => {
      const e = emptyData();
      commit({ ...e, settings: ref.current.settings });
    },
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore harus dipakai di dalam StoreProvider');
  return s;
}

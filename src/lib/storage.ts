import { AppData, DATA_VERSION, DEFAULT_SETTINGS } from './types';
import { createSampleData, emptyData } from './seed';

export const STORAGE_KEY = 'fishbiz:v1';

const isArr = (x: unknown): x is unknown[] => Array.isArray(x);

/** Validasi + lengkapi data dari JSON (impor / LocalStorage). Mengembalikan null bila bukan data FISHBIZ. */
export function normalizeData(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (!isArr(o.products) || !isArr(o.sales) || !isArr(o.expenses)) return null;
  const st = (o.settings && typeof o.settings === 'object' ? o.settings : {}) as Record<string, unknown>;
  const settings = { ...DEFAULT_SETTINGS, ...st } as AppData['settings'];
  if (!isArr(settings.productCategories) || settings.productCategories.length === 0)
    settings.productCategories = DEFAULT_SETTINGS.productCategories;
  if (!isArr(settings.expenseCategories) || settings.expenseCategories.length === 0)
    settings.expenseCategories = DEFAULT_SETTINGS.expenseCategories;
  return {
    version: DATA_VERSION,
    products: o.products as AppData['products'],
    movements: (isArr(o.movements) ? o.movements : []) as AppData['movements'],
    sales: o.sales as AppData['sales'],
    expenses: o.expenses as AppData['expenses'],
    settings,
  };
}

export function loadData(): AppData {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    // Pertama kali dibuka: isi data contoh. Setelah itu data pengguna tidak pernah ditimpa.
    if (raw === null) {
      const sample = createSampleData();
      saveData(sample);
      return sample;
    }
    const parsed = normalizeData(JSON.parse(raw));
    if (parsed) return parsed;
    throw new Error('format tidak dikenali');
  } catch {
    // Data rusak: simpan salinan mentahnya agar bisa dipulihkan manual, lalu mulai kosong.
    try {
      if (raw) localStorage.setItem(`${STORAGE_KEY}:rusak-${Date.now()}`, raw);
    } catch {
      /* abaikan */
    }
    return emptyData();
  }
}

export function saveData(data: AppData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

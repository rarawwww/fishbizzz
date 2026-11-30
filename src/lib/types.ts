export type PaymentMethod = 'Cash' | 'Transfer' | 'QRIS';
export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Transfer', 'QRIS'];

export interface Product {
  id: string; // kode produk, mis. BRG-001
  name: string;
  category: string;
  unit: string;
  stock: number;
  costPrice: number; // HPP rata-rata bergerak per unit
  sellPrice: number;
  minStock: number | null; // null = pakai batas default dari Pengaturan
  lastRestock: string | null; // YYYY-MM-DD
  createdAt: string;
}

export type MovementType = 'initial' | 'restock' | 'adjustment' | 'sale' | 'sale_return';

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  date: string; // YYYY-MM-DD
  type: MovementType;
  qty: number; // perubahan stok (+/-)
  unitCost: number; // harga beli (restock) / HPP yang dipakai
  oldStock: number;
  newStock: number;
  oldCost: number;
  newCost: number;
  note: string;
}

export interface SaleItem {
  productId: string;
  name: string; // snapshot nama
  unit: string;
  qty: number;
  price: number; // harga jual per unit
  cost: number; // snapshot HPP per unit saat terjual
}

export interface Sale {
  id: string;
  number: string; // TRX-YYYYMMDD-001
  date: string;
  items: SaleItem[];
  discount: number;
  payment: PaymentMethod;
  note: string;
  subtotal: number;
  total: number; // omzet transaksi (setelah diskon)
  cogs: number; // HPP penjualan
  profit: number; // laba kotor
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  date: string;
  category: string;
  name: string;
  qty: number;
  unitPrice: number;
  total: number;
  note: string;
}

export interface Settings {
  businessName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  currency: string;
  defaultMinStock: number;
  productCategories: string[];
  expenseCategories: string[];
  receiptHeader: string;
  receiptFooter: string;
  receiptShowAddress: boolean;
  receiptShowPhone: boolean;
}

export interface AppData {
  version: number;
  products: Product[];
  movements: StockMovement[];
  sales: Sale[];
  expenses: Expense[];
  settings: Settings;
}

export type Fail = { ok: false; error: string };
export type Ok<T = object> = { ok: true } & T;
export type Result<T = object> = Ok<T> | Fail;

export const DATA_VERSION = 1;
export const CAT_FISH = 'Ikan';
export const CAT_SUPPLY = 'Alat & Perlengkapan Perawatan';

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Ongkos kirim pembelian',
  'Bensin dan transportasi',
  'Pakan ikan',
  'Listrik',
  'Kardus packing',
  'Ketapang',
  'Plastik packing',
  'Lakban',
  'Gaji karyawan',
  'Perawatan peralatan',
  'Biaya lainnya',
];

export const DEFAULT_SETTINGS: Settings = {
  businessName: 'FISHBIZ',
  tagline: 'Smart Management for Fish Business.',
  address: '',
  phone: '',
  email: '',
  currency: 'IDR',
  defaultMinStock: 10,
  productCategories: [CAT_FISH, CAT_SUPPLY],
  expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
  receiptHeader: 'Terima kasih telah berbelanja',
  receiptFooter: 'Barang yang sudah dibeli tidak dapat ditukar/dikembalikan. Ikan hidup: garansi sesuai kesepakatan.',
  receiptShowAddress: true,
  receiptShowPhone: true,
};

// Contoh nominal awal pengeluaran (hanya template cepat, bisa diubah pengguna)
export const EXPENSE_TEMPLATES: { category: string; name: string; unitPrice: number }[] = [
  { category: 'Ongkos kirim pembelian', name: 'Ongkir pembelian', unitPrice: 100000 },
  { category: 'Bensin dan transportasi', name: 'Bensin', unitPrice: 50000 },
  { category: 'Pakan ikan', name: 'Pakan ikan', unitPrice: 20000 },
  { category: 'Listrik', name: 'Listrik', unitPrice: 50000 },
  { category: 'Kardus packing', name: 'Kardus', unitPrice: 1000 },
  { category: 'Ketapang', name: 'Ketapang', unitPrice: 5000 },
  { category: 'Plastik packing', name: 'Plastik 10×25', unitPrice: 12000 },
  { category: 'Plastik packing', name: 'Plastik 15×35', unitPrice: 15000 },
  { category: 'Plastik packing', name: 'Plastik 20×40', unitPrice: 20000 },
  { category: 'Plastik packing', name: 'Plastik 40×60', unitPrice: 50000 },
  { category: 'Lakban', name: 'Lakban', unitPrice: 12000 },
  { category: 'Gaji karyawan', name: 'Gaji karyawan', unitPrice: 200000 },
];

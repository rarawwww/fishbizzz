# FISHBIZ — Smart Management for Fish Business

Aplikasi manajemen usaha penjualan ikan hias, ikan konsumsi, dan perlengkapan perawatan ikan.
Stok, HPP (moving weighted average), penjualan, biaya operasional, laporan laba rugi, dan analisis bisnis
terhubung satu sama lain. Semua data tersimpan di **LocalStorage** browser — tanpa backend, tanpa biaya langganan.

**Teknologi:** React 18 · TypeScript · Vite · Tailwind CSS · React Router (HashRouter) · Recharts · Lucide React

---

## 1. Menjalankan secara lokal

Prasyarat: [Node.js](https://nodejs.org) versi 18 atau lebih baru.

```bash
npm install        # pasang dependensi
npm run dev        # jalankan mode pengembangan -> http://localhost:5173
npm test           # uji otomatis logika keuangan & stok (107 pengujian)
npm run build      # cek TypeScript + build produksi ke folder dist/
npm run preview    # coba hasil build secara lokal
```

## 2. Panduan penggunaan singkat

| Menu | Fungsi |
|---|---|
| **Dashboard** | Ringkasan penjualan/keuntungan hari ini & bulan ini, modal persediaan, stok menipis, 4 grafik, transaksi terbaru. Semua angka dihitung dari transaksi nyata. |
| **Data Barang** | Tambah/edit/hapus produk, cari & filter kategori, **Tambah stok** (jumlah + harga beli terbaru → HPP dihitung ulang otomatis), **Penyesuaian stok**, **histori stok & harga modal**. Tidak ada halaman pembelian terpisah. |
| **Penjualan** | Transaksi multi-produk, nomor otomatis `TRX-YYYYMMDD-001`, diskon, metode bayar (Cash/Transfer/QRIS). Stok berkurang otomatis; transaksi ditolak bila stok tidak cukup. Struk bisa dicetak/diunduh. |
| **Riwayat Transaksi** | Cari no. transaksi; filter tanggal, produk, metode; detail, cetak struk, edit, hapus (stok dikembalikan). Total transaksi & omzet mengikuti filter. |
| **Pengeluaran Operasional** | Catat biaya (ongkir, bensin, listrik, gaji, dll.) dengan template cepat yang nominalnya bisa diubah. Ringkasan harian/mingguan/bulanan. |
| **Laporan Keuangan** | Laporan penjualan, HPP, laba rugi, persediaan. Filter hari ini/minggu ini/bulan ini/tahun ini/kustom. Ekspor CSV & cetak. |
| **Analisis Bisnis** | Produk terlaris, laba terbesar/terkecil, produk jarang terjual, pengeluaran terbesar, perbandingan & pertumbuhan bulanan. Menampilkan "data belum mencukupi" bila data kurang. |
| **Pengaturan** | Info usaha, mata uang, batas minimum stok, kategori barang & pengeluaran, info struk, **backup JSON (ekspor/impor)**, ekspor CSV, muat data contoh, reset. |

### Rumus yang dipakai

```
HPP rata-rata baru = (nilai stok lama + nilai pembelian baru) / (stok lama + jumlah beli baru)
Subtotal            = jumlah × harga jual
Total penjualan     = Σ subtotal − diskon          (= omzet)
HPP penjualan       = jumlah terjual × HPP rata-rata saat terjual
Laba kotor          = omzet − HPP penjualan
Laba bersih         = laba kotor − biaya operasional
Margin              = laba bersih / omzet × 100%   (0 bila omzet 0, tanpa error)
```

Aturan agar laba tidak terhitung dua kali:
- Pembelian stok **tidak** masuk biaya operasional; modalnya baru masuk laporan lewat HPP saat barang terjual.
- Biaya operasional **tidak** mengurangi stok.
- Setiap transaksi menyimpan snapshot HPP per unit saat terjual, sehingga perubahan harga beli berikutnya tidak mengubah laba transaksi lama.
- Hapus/edit transaksi mengembalikan stok dengan nilai HPP saat terjual, lalu menghitung ulang.
- Jangan mencatat barang yang sudah dihitung sebagai stok (Data Barang) lagi sebagai pengeluaran.

### Data contoh & backup
- Saat pertama dibuka, aplikasi berisi data contoh (45 hari transaksi). Hapus lewat **Pengaturan → Hapus semua data / reset**.
  Setelah itu data contoh **tidak akan muncul lagi** kecuali Anda memintanya.
- Data tersimpan di browser perangkat ini dan tetap ada setelah browser ditutup. Karena itu **ekspor backup JSON secara berkala**
  (terutama sebelum membersihkan data browser atau pindah perangkat), lalu impor di perangkat baru.
- File CSV memakai pemisah titik koma (default Excel Indonesia).

## 3. Upload ke GitHub

1. Buat repository baru di GitHub (mis. `fishbiz`), tanpa README/`.gitignore` bawaan.
2. Di folder project:

```bash
git init
git add .
git commit -m "FISHBIZ: versi awal"
git branch -M main
git remote add origin https://github.com/USERNAME/fishbiz.git
git push -u origin main
```

## 4. Deploy ke GitHub Pages

Cara otomatis (disarankan) — workflow sudah tersedia di `.github/workflows/deploy.yml`:

1. Di GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Push ke branch `main` (atau jalankan workflow manual dari tab **Actions**).
3. Setelah workflow hijau, aplikasi aktif di `https://USERNAME.github.io/fishbiz/`.

Tidak perlu mengubah `base` di `vite.config.ts` (sudah `./`) dan routing memakai HashRouter (`/#/barang`),
sehingga refresh halaman di GitHub Pages tidak menghasilkan 404.

Cara manual: `npm run build`, lalu unggah isi folder `dist/` ke branch `gh-pages` dan pilih branch itu di Settings → Pages.

> Catatan: LocalStorage terikat pada alamat (origin) situs. Data di `localhost:5173` berbeda dari data di
> `username.github.io`. Pindahkan data lewat Ekspor/Impor JSON.

## 5. Struktur folder

```
src/
  lib/          # logika murni (tanpa React) — mudah diuji & diganti ke database online
    types.ts      tipe data & konstanta
    calc.ts       rumus: HPP rata-rata, laba, ringkasan, deret grafik
    inventory.ts  mutasi stok: restock, penyesuaian, penjualan, pengembalian
    actions.ts    aturan bisnis: (data lama, input) -> data baru | error
    storage.ts    baca/tulis LocalStorage + validasi impor
    seed.ts       data contoh yang konsisten dengan stok
    format.ts     Rupiah & tanggal Indonesia     csv.ts / receipt.ts  ekspor & struk
  store/StoreContext.tsx   state global; menyimpan ke LocalStorage di setiap perubahan
  components/    # Layout, Modal, Card, StatCard, PeriodFilter, dst. (reusable)
  pages/        # Dashboard, Products, SaleForm, History, Expenses, Reports, Analysis, Settings
scripts/selftest.ts        # uji otomatis logika keuangan
```

### Menuju database online
Seluruh aturan bisnis ada di `src/lib/actions.ts` sebagai fungsi murni, dan pembacaan/penulisan data hanya lewat
`src/lib/storage.ts` + `StoreContext.tsx`. Untuk migrasi (mis. Supabase/Firebase tier gratis), ganti dua file
tersebut tanpa menyentuh halaman UI.

## 6. Batasan yang perlu diketahui
- Satu perangkat/browser = satu set data (tidak ada sinkronisasi multi-pengguna).
- Pembelian stok dengan ongkir: ongkir dicatat terpisah sebagai pengeluaran operasional (tidak otomatis menambah HPP).
- Diskon bersifat per transaksi (nominal Rp).

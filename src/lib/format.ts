let currency = 'IDR';
export function setCurrency(code: string) {
  currency = code || 'IDR';
}

export const CURRENCIES = [
  { code: 'IDR', label: 'Rupiah (Rp)' },
  { code: 'USD', label: 'Dolar AS (US$)' },
  { code: 'SGD', label: 'Dolar Singapura (S$)' },
  { code: 'MYR', label: 'Ringgit Malaysia (RM)' },
];

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

/** Format uang. Rupiah: Rp1.250.000 */
export function formatMoney(n: number): string {
  const v = Number.isFinite(n) ? n : 0;
  if (currency === 'IDR') {
    const r = Math.round(v);
    return `${r < 0 ? '-' : ''}Rp${nf.format(Math.abs(r))}`;
  }
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency }).format(v);
}

/** Format ringkas untuk sumbu grafik: 1,5jt / 500rb */
export function shortMoney(n: number): string {
  const a = Math.abs(n);
  const s = n < 0 ? '-' : '';
  if (a >= 1_000_000_000) return `${s}${nf2.format(a / 1_000_000_000)}M`;
  if (a >= 1_000_000) return `${s}${nf2.format(a / 1_000_000)}jt`;
  if (a >= 1_000) return `${s}${nf.format(a / 1_000)}rb`;
  return `${s}${nf.format(a)}`;
}

export const formatNumber = (n: number) => nf2.format(Number.isFinite(n) ? n : 0);
export const formatPercent = (n: number) => `${nf2.format(Math.round((Number.isFinite(n) ? n : 0) * 10) / 10)}%`;

// ---------- Tanggal (format Indonesia) ----------
const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const todayISO = () => toISODate(new Date());

export function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
export function addDays(s: string, n: number): string {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}
/** Awal minggu (Senin) */
export function startOfWeek(s: string): string {
  const d = parseISO(s);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return toISODate(d);
}
export const monthKey = (s: string) => s.slice(0, 7);

const fLong = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
const fShort = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });
const fMonth = new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric' });
const fFull = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fTime = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });

export const formatDate = (s: string) => (s ? fLong.format(parseISO(s)) : '-');
export const formatDateShort = (s: string) => fShort.format(parseISO(s));
export const formatMonth = (ym: string) => fMonth.format(parseISO(`${ym}-01`));
export const formatFullToday = () => fFull.format(new Date());
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '-';
  return `${fLong.format(d)}, ${fTime.format(d)}`;
}

/** Parse angka dari input teks; mengembalikan NaN bila kosong/tidak valid. */
export function parseNum(s: string | number): number {
  if (typeof s === 'number') return s;
  const t = s.trim().replace(',', '.');
  if (t === '') return NaN;
  return Number(t);
}

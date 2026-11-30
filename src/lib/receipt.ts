import { Sale, Settings } from './types';
import { formatDate, formatMoney, formatNumber, setCurrency } from './format';
import { downloadFile } from './csv';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function receiptHTML(sale: Sale, st: Settings, autoPrint = false): string {
  setCurrency(st.currency);
  const rows = sale.items
    .map(
      (i) => `<div class="it"><div>${esc(i.name)}</div>
      <div class="row"><span>${formatNumber(i.qty)} ${esc(i.unit)} × ${formatMoney(i.price)}</span><span>${formatMoney(i.qty * i.price)}</span></div></div>`
    )
    .join('');
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Struk ${esc(sale.number)}</title>
<style>
  body{font-family:'Courier New',monospace;font-size:12px;color:#000;width:300px;margin:0 auto;padding:12px}
  h1{font-size:16px;text-align:center;margin:0}.c{text-align:center}.muted{color:#444;font-size:11px}
  hr{border:0;border-top:1px dashed #000;margin:8px 0}.row{display:flex;justify-content:space-between;gap:8px}
  .it{margin-bottom:6px}.b{font-weight:bold}
  @media print{body{width:auto}}
</style></head><body>
  <h1>${esc(st.businessName)}</h1>
  <div class="c muted">${esc(st.tagline)}</div>
  ${st.receiptShowAddress && st.address ? `<div class="c muted">${esc(st.address)}</div>` : ''}
  ${st.receiptShowPhone && st.phone ? `<div class="c muted">Telp: ${esc(st.phone)}</div>` : ''}
  <hr>
  <div class="row"><span>No</span><span>${esc(sale.number)}</span></div>
  <div class="row"><span>Tanggal</span><span>${formatDate(sale.date)}</span></div>
  <div class="row"><span>Pembayaran</span><span>${esc(sale.payment)}</span></div>
  <hr>${rows}<hr>
  <div class="row"><span>Subtotal</span><span>${formatMoney(sale.subtotal)}</span></div>
  ${sale.discount > 0 ? `<div class="row"><span>Diskon</span><span>-${formatMoney(sale.discount)}</span></div>` : ''}
  <div class="row b"><span>TOTAL</span><span>${formatMoney(sale.total)}</span></div>
  ${sale.note ? `<hr><div class="muted">Catatan: ${esc(sale.note)}</div>` : ''}
  <hr><div class="c">${esc(st.receiptHeader)}</div>
  <div class="c muted">${esc(st.receiptFooter)}</div>
  ${autoPrint ? '<script>window.onload=function(){window.print()}</script>' : ''}
</body></html>`;
}

export function printReceipt(sale: Sale, st: Settings) {
  const w = window.open('', '_blank', 'width=380,height=640');
  if (!w) {
    alert('Popup diblokir browser. Izinkan popup untuk mencetak struk, atau gunakan tombol Unduh.');
    return;
  }
  w.document.open();
  w.document.write(receiptHTML(sale, st, true));
  w.document.close();
}

export function downloadReceipt(sale: Sale, st: Settings) {
  downloadFile(`struk-${sale.number}.html`, receiptHTML(sale, st, false), 'text/html;charset=utf-8');
}

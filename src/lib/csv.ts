export type Cell = string | number | null | undefined;

/** CSV dengan pemisah titik koma (default Excel Indonesia) + BOM agar karakter terbaca benar. */
export function toCSV(rows: Cell[][]): string {
  const esc = (c: Cell) => {
    const s = c === null || c === undefined ? '' : String(c);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + rows.map((r) => r.map(esc).join(';')).join('\r\n');
}

export function downloadFile(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

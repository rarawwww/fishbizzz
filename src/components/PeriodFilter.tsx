import { useMemo, useState } from 'react';
import { DateRange, Preset, presetRange } from '../lib/calc';
import { todayISO } from '../lib/format';
import { cn } from './ui';

const LABELS: Record<Preset, string> = {
  today: 'Hari ini',
  week: 'Minggu ini',
  month: 'Bulan ini',
  year: 'Tahun ini',
  custom: 'Kustom',
  all: 'Semua',
};

export function usePeriod(initial: Preset = 'month') {
  const [preset, setPreset] = useState<Preset>(initial);
  const [from, setFrom] = useState(`${todayISO().slice(0, 7)}-01`);
  const [to, setTo] = useState(todayISO());
  const range: DateRange = useMemo(() => presetRange(preset, { from, to }), [preset, from, to]);
  return { preset, setPreset, from, setFrom, to, setTo, range };
}

export function PeriodFilter({
  period,
  presets = ['today', 'week', 'month', 'year', 'custom'],
}: {
  period: ReturnType<typeof usePeriod>;
  presets?: Preset[];
}) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <div className="inline-flex flex-wrap gap-1 rounded-xl bg-white p-1 shadow-card">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => period.setPreset(p)}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
              period.preset === p ? 'bg-brand-900 text-white' : 'text-gray-600 hover:bg-brand-50'
            )}
          >
            {LABELS[p]}
          </button>
        ))}
      </div>
      {period.preset === 'custom' && (
        <div className="flex items-center gap-2">
          <input type="date" className="input !w-auto" value={period.from} max={period.to || undefined} onChange={(e) => period.setFrom(e.target.value)} />
          <span className="text-xs text-gray-500">s/d</span>
          <input type="date" className="input !w-auto" value={period.to} min={period.from || undefined} onChange={(e) => period.setTo(e.target.value)} />
        </div>
      )}
    </div>
  );
}

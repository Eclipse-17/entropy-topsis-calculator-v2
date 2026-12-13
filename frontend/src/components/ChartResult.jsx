import { fmt } from '../utils/format';

const BAR = [
  { bar: 'bg-benefit', value: 'text-benefit', name: 'font-bold text-benefit' },
  { bar: 'bg-cyan-accent', value: 'text-cyan-accent', name: '' },
  { bar: 'bg-electric', value: 'text-light-secondary dark:text-dark-secondary', name: '' },
  { bar: 'bg-violet-accent', value: 'text-violet-accent', name: '' },
];

/** Grafik batang horizontal nilai preferensi Vi (skala 0–1), diurutkan menurut peringkat. */
export default function ChartResult({ ranking }) {
  return (
    <div className="flex flex-col gap-gutter-md" role="list" aria-label="Perbandingan nilai preferensi">
      {ranking.map((r, idx) => {
        const tone = BAR[Math.min(r.rank - 1, BAR.length - 1)];
        return (
          <div key={r.alternative_index} className="flex flex-col gap-1" role="listitem">
            <div className="flex justify-between gap-3 text-body-md">
              <span className={`min-w-0 truncate ${tone.name}`} title={r.alternative}>
                #{r.rank} {r.alternative}
              </span>
              <span className={`font-mono tabular-nums ${tone.value}`}>{fmt(r.preference)}</span>
            </div>
            <div className="w-full h-3 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
              <div
                className={`h-full rounded-full ${tone.bar} transition-[width] duration-surface-enter ease-surface-enter`}
                style={{ width: `${Math.max(0, Math.min(1, r.preference)) * 100}%` }}
                data-idx={idx}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

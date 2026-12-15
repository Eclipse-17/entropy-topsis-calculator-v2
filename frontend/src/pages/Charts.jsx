import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ChartResult from '../components/ChartResult';
import Icon from '../components/Icon';
import { StaleBanner } from '../components/Notices';
import { useCalculation } from '../context/CalculationContext';
import { fmt, shortName } from '../utils/format';
import { panel, primaryBtn } from '../utils/styles';

const CHART_COLORS = ['#10b981', '#06b6d4', '#2563eb', '#9d76f8', '#f59e0b', '#ef4444', '#14b8a6', '#ec4899'];

function numericValue(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizedValue(value, values, type) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return 0.5;
  const normalized = (value - min) / (max - min);
  return type === 'cost' ? 1 - normalized : normalized;
}

function ChartCard({ title, description, children, className = '' }) {
  return (
    <section className={`p-gutter-lg rounded-xl ${panel} flex flex-col gap-gutter-md ${className}`}>
      <div>
        <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">{title}</h2>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{description}</p>
      </div>
      {children}
    </section>
  );
}

function BarChart({ alternatives, criterion, values }) {
  const entries = alternatives.map((alternative, index) => ({
    name: alternative.name.trim() || `Alternatif ${index + 1}`,
    value: values[index],
    id: alternative.id,
  })).filter((entry) => entry.value !== null);
  if (!entries.length) return <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Belum ada nilai numerik untuk kriteria ini.</p>;

  const max = Math.max(0, ...entries.map((entry) => entry.value)) || 1;
  return (
    <div role="list" aria-label={`Grafik batang ${criterion.name}`} className="max-h-96 overflow-auto pr-2 flex flex-col gap-3">
      {entries.map((entry) => (
        <div key={entry.id} role="listitem" className="grid grid-cols-[minmax(5rem,10rem)_1fr_auto] items-center gap-2 text-body-sm">
          <span className="truncate" title={entry.name}>{entry.name}</span>
          <div className="h-3 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
            <div className="h-full rounded-full bg-cyan-accent" style={{ width: `${Math.max(0, entry.value / max) * 100}%` }} />
          </div>
          <span className="font-mono tabular-nums text-right">{fmt(entry.value, 2)}</span>
        </div>
      ))}
    </div>
  );
}

function LineChart({ alternatives, criterion, values }) {
  const width = 760;
  const height = 280;
  const margin = { top: 20, right: 24, bottom: 40, left: 58 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const available = values.filter((value) => value !== null);
  if (!available.length) return <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Belum ada nilai numerik untuk kriteria ini.</p>;
  const min = Math.min(...available);
  const max = Math.max(...available);
  const range = max - min || 1;
  const pointFor = (value, index) => ({
    x: margin.left + (values.length < 2 ? plotWidth / 2 : (index / (values.length - 1)) * plotWidth),
    y: margin.top + plotHeight - ((value - min) / range) * plotHeight,
  });
  let path = '';
  let connected = false;
  values.forEach((value, index) => {
    if (value === null) {
      connected = false;
      return;
    }
    const point = pointFor(value, index);
    path += `${connected ? 'L' : 'M'} ${point.x} ${point.y} `;
    connected = true;
  });

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[34rem]" role="img" aria-label={`Grafik garis ${criterion.name} untuk setiap alternatif`}>
        {[0, 0.5, 1].map((fraction) => {
          const y = margin.top + fraction * plotHeight;
          const value = max - fraction * range;
          return (
            <g key={fraction}>
              <line x1={margin.left} x2={width - margin.right} y1={y} y2={y} stroke="currentColor" opacity="0.15" />
              <text x={margin.left - 8} y={y + 4} textAnchor="end" fill="currentColor" fontSize="11">{fmt(value, 2)}</text>
            </g>
          );
        })}
        <path d={path} fill="none" stroke="#06b6d4" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {values.map((value, index) => {
          if (value === null) return null;
          const point = pointFor(value, index);
          const name = alternatives[index].name.trim() || `Alternatif ${index + 1}`;
          return (
            <g key={alternatives[index].id}>
              <circle cx={point.x} cy={point.y} r="4" fill="#06b6d4">
                <title>{`${name}: ${fmt(value, 2)}`}</title>
              </circle>
            </g>
          );
        })}
        <text x={margin.left} y={height - 10} fill="currentColor" fontSize="11">
          {alternatives[0]?.name ? shortName(alternatives[0].name, 20) : 'Alternatif 1'}
        </text>
        {alternatives.length > 1 && (
          <text x={width - margin.right} y={height - 10} textAnchor="end" fill="currentColor" fontSize="11">
            {shortName(alternatives[alternatives.length - 1].name || `Alternatif ${alternatives.length}`, 20)}
          </text>
        )}
      </svg>
    </div>
  );
}

function RadarChart({ alternatives, criteria, rows, selectedAlternative }) {
  const alternative = alternatives[selectedAlternative];
  if (!alternative) return <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Pilih alternatif untuk melihat profilnya.</p>;
  const shownCriteria = criteria.slice(0, 12);
  const values = shownCriteria.map((criterion) => rows[selectedAlternative]?.[criterion.index] ?? null);
  if (shownCriteria.length < 3 || values.some((value) => value === null)) {
    return <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Grafik radar memerlukan minimal 3 kriteria numerik dengan nilai lengkap untuk alternatif ini.</p>;
  }

  const normalized = shownCriteria.map((criterion, index) => {
    const columnValues = rows.map((row) => row[criterion.index]).filter((value) => value !== null);
    return normalizedValue(values[index], columnValues, criterion.type);
  });
  const center = 210;
  const radius = 130;
  const pointAt = (value, index, scale = 1) => {
    const angle = (Math.PI * 2 * index) / normalized.length - Math.PI / 2;
    const distance = radius * value * scale;
    return { x: center + Math.cos(angle) * distance, y: center + Math.sin(angle) * distance };
  };
  const points = normalized.map((value, index) => pointAt(value, index));
  const polygon = points.map((point) => `${point.x},${point.y}`).join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 420 420" className="w-full max-w-[28rem]" role="img" aria-label={`Grafik radar ${alternative.name}`}>
        {[0.25, 0.5, 0.75, 1].map((scale) => (
          <polygon
            key={scale}
            points={normalized.map((_, index) => {
              const point = pointAt(1, index, scale);
              return `${point.x},${point.y}`;
            }).join(' ')}
            fill="none"
            stroke="currentColor"
            opacity="0.2"
          />
        ))}
        {shownCriteria.map((criterion, index) => {
          const point = pointAt(1, index);
          const label = pointAt(1.2, index);
          return (
            <g key={criterion.index}>
              <line x1={center} y1={center} x2={point.x} y2={point.y} stroke="currentColor" opacity="0.2" />
              <text x={label.x} y={label.y} textAnchor={label.x < center - 12 ? 'end' : label.x > center + 12 ? 'start' : 'middle'} dominantBaseline="middle" fill="currentColor" fontSize="10">
                {shortName(criterion.name, 14)}
              </text>
            </g>
          );
        })}
        <polygon points={polygon} fill="#06b6d4" fillOpacity="0.24" stroke="#06b6d4" strokeWidth="3" />
        {points.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r="4" fill="#06b6d4"><title>{`${shownCriteria[index].name}: ${fmt(normalized[index] * 100, 1)}%`}</title></circle>)}
      </svg>
      {criteria.length > shownCriteria.length && (
        <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Radar menampilkan 12 dari {criteria.length} kriteria agar grafik tetap terbaca.</p>
      )}
    </div>
  );
}

function Heatmap({ alternatives, criteria, rows }) {
  if (!criteria.length || !alternatives.length) return null;
  const ranges = criteria.map((criterion) => {
    const values = rows.map((row) => row[criterion.index]).filter((value) => value !== null);
    return values.length ? { min: Math.min(...values), max: Math.max(...values) } : null;
  });
  return (
    <div className="max-h-[32rem] overflow-auto rounded-lg border border-light-outline-variant dark:border-dark-outline-variant">
      <table className="w-full text-body-sm">
        <caption className="sr-only">Heatmap matriks alternatif dan kriteria</caption>
        <thead className="sticky top-0 bg-light-surface-container dark:bg-dark-surface-container-high">
          <tr>
            <th scope="col" className="px-3 py-2 text-left">Alternatif</th>
            {criteria.map((criterion) => <th key={criterion.index} scope="col" className="px-3 py-2 text-right whitespace-nowrap">{criterion.name}</th>)}
          </tr>
        </thead>
        <tbody>
          {alternatives.map((alternative, rowIndex) => (
            <tr key={alternative.id} className="border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
              <th scope="row" className="px-3 py-2 text-left font-body whitespace-nowrap">{alternative.name.trim() || `Alternatif ${rowIndex + 1}`}</th>
              {criteria.map((criterion, colIndex) => {
                const value = rows[rowIndex]?.[criterion.index] ?? null;
                const range = ranges[colIndex];
                const score = value === null || !range ? 0 : normalizedValue(value, rows.map((row) => row[criterion.index]).filter((entry) => entry !== null), criterion.type);
                return (
                  <td key={criterion.index} className="px-3 py-2 text-right font-mono tabular-nums" style={{ backgroundColor: value === null ? undefined : `rgba(6, 182, 212, ${0.08 + score * 0.35})` }}>
                    {value === null ? '—' : fmt(value, 2)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WeightDonut({ weights }) {
  const slices = [];
  let start = 0;
  weights.forEach((item, index) => {
    const end = start + Math.max(0, item.weight) * 360;
    slices.push(`${CHART_COLORS[index % CHART_COLORS.length]} ${start}deg ${end}deg`);
    start = end;
  });
  if (!slices.length) return <p className="text-body-sm">Belum ada distribusi bobot untuk ditampilkan.</p>;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-gutter-lg">
      <div className="relative w-48 h-48 rounded-full shrink-0" style={{ background: `conic-gradient(${slices.join(', ')})` }} role="img" aria-label="Diagram donat distribusi bobot Entropy">
        <div className="absolute inset-8 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container flex flex-col items-center justify-center">
          <span className="font-mono text-title-lg">Wⱼ</span>
          <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Bobot</span>
        </div>
      </div>
      <ul className="w-full max-h-56 overflow-auto flex flex-col gap-2">
        {weights.map((item, index) => (
          <li key={item.index} className="flex items-center justify-between gap-3 text-body-sm">
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} />
              <span className="truncate" title={item.name}>{item.name}</span>
            </span>
            <span className="font-mono tabular-nums shrink-0">{fmt(item.weight * 100, 2)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyCharts() {
  return (
    <section className={`p-gutter-xl rounded-xl ${panel} flex flex-col items-center text-center gap-3`}>
      <Icon name="insert_chart" className="text-5xl text-cyan-accent" />
      <h2 className="font-title text-title-lg">Belum ada data numerik</h2>
      <p className="max-w-prose text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Isi matriks numerik terlebih dahulu. Grafik akan diperbarui otomatis mengikuti data yang dimasukkan.</p>
      <Link to="/input" className={primaryBtn}><Icon name="table_edit" />Buka Input Data</Link>
    </section>
  );
}

export default function Charts() {
  const { form, result, stale } = useCalculation();
  const criteria = useMemo(
    () => form.criteria.map((criterion, index) => ({ ...criterion, index })).filter((criterion) => criterion.inputType !== 'text'),
    [form.criteria]
  );
  const rows = useMemo(
    () => form.values.map((row) => form.criteria.map((_, index) => numericValue(row[index]))),
    [form.criteria, form.values]
  );
  const [selectedCriterionIndex, setSelectedCriterionIndex] = useState(0);
  const [selectedAlternative, setSelectedAlternative] = useState(0);
  const selectedCriterion = criteria.find((criterion) => criterion.index === selectedCriterionIndex) ?? criteria[0];
  const selectedValues = selectedCriterion
    ? rows.map((row) => row[selectedCriterion.index] ?? null)
    : [];
  const hasData = criteria.length > 0 && rows.some((row) => criteria.some((criterion) => row[criterion.index] !== null));
  const weights = result ? [...result.criteria_weights].sort((a, b) => a.index - b.index) : [];

  return (
    <main className="flex-1 p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-2">
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">Grafik Data</h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Bandingkan nilai matriks dengan grafik batang, garis, radar, dan heatmap. Grafik mengikuti data pada halaman Input Data.
        </p>
      </header>

      {stale && <StaleBanner />}
      {!hasData && !result ? <EmptyCharts /> : (
        <>
          {hasData && (
            <>
              <section className={`p-gutter-md rounded-xl ${panel} flex flex-col sm:flex-row gap-gutter-md sm:items-end`}>
                <label className="flex flex-col gap-1 flex-1">
                  <span className="font-label text-label-md">Kriteria grafik batang dan garis</span>
                  <select value={selectedCriterion?.index ?? ''} onChange={(event) => setSelectedCriterionIndex(Number(event.target.value))} className="px-3 py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                    {criteria.map((criterion) => <option key={criterion.index} value={criterion.index}>{criterion.name} ({criterion.type === 'cost' ? 'Cost' : 'Benefit'})</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 flex-1">
                  <span className="font-label text-label-md">Alternatif untuk grafik radar</span>
                  <select value={selectedAlternative} onChange={(event) => setSelectedAlternative(Number(event.target.value))} className="px-3 py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                    {form.alternatives.map((alternative, index) => <option key={alternative.id} value={index}>{alternative.name.trim() || `Alternatif ${index + 1}`}</option>)}
                  </select>
                </label>
                <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{form.alternatives.length} alternatif · {criteria.length} kriteria numerik</span>
              </section>

              {selectedCriterion && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-lg items-stretch">
                  <ChartCard title="Grafik Batang" description={`Perbandingan nilai ${selectedCriterion.name} pada setiap alternatif.`}>
                    <BarChart alternatives={form.alternatives} criterion={selectedCriterion} values={selectedValues} />
                  </ChartCard>
                  <ChartCard title="Grafik Garis" description={`Pola nilai ${selectedCriterion.name} sepanjang daftar alternatif. Titik dapat diarahkan untuk melihat nilai tepat.`}>
                    <LineChart alternatives={form.alternatives} criterion={selectedCriterion} values={selectedValues} />
                  </ChartCard>
                </div>
              )}

              <div className="grid grid-cols-1 xl:grid-cols-5 gap-gutter-lg items-stretch">
                <ChartCard title="Grafik Radar" description="Profil alternatif berdasarkan nilai yang dinormalisasi. Kriteria Cost dibalik agar nilai lebih baik mengarah ke luar." className="xl:col-span-2">
                  <RadarChart alternatives={form.alternatives} criteria={criteria} rows={rows} selectedAlternative={selectedAlternative} />
                </ChartCard>
                <ChartCard title="Heatmap Matriks" description="Warna lebih kuat menunjukkan nilai relatif lebih baik pada kolom terkait." className="xl:col-span-3">
                  <Heatmap alternatives={form.alternatives} criteria={criteria} rows={rows} />
                </ChartCard>
              </div>
            </>
          )}

          {result && (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-lg items-stretch">
                <ChartCard title="Peringkat TOPSIS" description="Skor preferensi setiap alternatif, dari nilai terbaik ke terendah.">
                  <ChartResult ranking={result.ranking} />
                </ChartCard>
                <ChartCard title="Distribusi Bobot Entropy" description="Proporsi bobot akhir yang diberikan pada setiap kriteria.">
                  <WeightDonut weights={weights} />
                </ChartCard>
              </div>
              {stale && <p role="status" className="text-body-sm text-warning">Grafik peringkat dan bobot menunjukkan hasil kalkulasi terakhir; hitung ulang agar sesuai dengan matriks saat ini.</p>}
            </>
          )}
        </>
      )}
    </main>
  );
}

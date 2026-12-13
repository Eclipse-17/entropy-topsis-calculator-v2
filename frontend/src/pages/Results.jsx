import { useState } from 'react';
import ChartResult from '../components/ChartResult';
import DataTable, { Td } from '../components/DataTable';
import Icon from '../components/Icon';
import MathText from '../components/MathText';
import { EmptyResult, ErrorBanner, StaleBanner } from '../components/Notices';
import { useCalculation } from '../context/CalculationContext';
import * as api from '../services/api';
import { fmt, fmtPercent, sub, typeLabel } from '../utils/format';
import { panel } from '../utils/styles';

const RANK_BADGE = [
  'bg-benefit/20 border border-benefit/40 text-benefit',
  'bg-cyan-accent/15 border border-cyan-accent/40 text-cyan-accent',
];
const RANK_BADGE_DEFAULT = 'bg-light-surface-container-high dark:bg-dark-surface-container-high';

export default function Results() {
  const { result, resultPayload, stale, validation, loading, error, runCalculation } = useCalculation();
  const [exporting, setExporting] = useState(null); // 'pdf' | 'excel' | null
  const [exportError, setExportError] = useState(null);

  if (!result) return <EmptyResult canCalculate={validation.ok} loading={loading} error={error} onCalculate={runCalculation} />;

  const best = result.best_alternative;
  const tied = result.ranking.filter((r) => r.rank === 1).length - 1;
  const weights = [...result.criteria_weights].sort((a, b) => b.weight - a.weight);

  async function doExport(kind) {
    setExporting(kind);
    setExportError(null);
    try {
      // Ekspor memakai payload yang sama dengan hasil yang sedang tampil (bukan draf formulir terbaru).
      const { blob, filename } = await (kind === 'pdf' ? api.exportPdf(resultPayload) : api.exportExcel(resultPayload));
      api.downloadBlob(blob, filename || `entropy-topsis.${kind === 'pdf' ? 'pdf' : 'xlsx'}`);
    } catch (err) {
      setExportError(err.message);
    } finally {
      setExporting(null);
    }
  }

  return (
    <main className="flex-1 p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
      {/* Header & Export Buttons */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">Hasil Akhir &amp; Perankingan Alternatif</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <MathText>Ringkasan skor preferensi ($V_i$), bobot kriteria Entropy ($W_j$), dan rekomendasi matematis terbaik.</MathText>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => doExport('pdf')}
            disabled={exporting !== null}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:border-cyan-accent disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Icon name={exporting === 'pdf' ? 'progress_activity' : 'picture_as_pdf'} className={`text-title-md text-cost ${exporting === 'pdf' ? 'et-spin' : ''}`} />
            <span className="font-label text-label-lg">{exporting === 'pdf' ? 'Menyusun PDF…' : 'Ekspor PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => doExport('excel')}
            disabled={exporting !== null}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT bg-electric text-light-on-primary shadow-lg shadow-electric/30 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Icon name={exporting === 'excel' ? 'progress_activity' : 'table_view'} className={`text-title-md ${exporting === 'excel' ? 'et-spin' : ''}`} />
            <span className="font-label text-label-lg">{exporting === 'excel' ? 'Menyusun Excel…' : 'Ekspor Excel'}</span>
          </button>
        </div>
      </div>

      {stale && <StaleBanner />}
      {exportError && <ErrorBanner messages={exportError} title="Ekspor gagal" onDismiss={() => setExportError(null)} />}

      {/* Winner Spotlight Card */}
      <section className="p-gutter-lg lg:p-gutter-xl rounded-xl bg-benefit/10 border border-benefit/50 backdrop-blur-xl shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-lg et-surface-in">
        <div className="flex items-start gap-gutter-md min-w-0">
          <div className="w-14 h-14 rounded-lg bg-benefit/20 border border-benefit/40 flex items-center justify-center shrink-0">
            <Icon name="emoji_events" className="text-benefit text-headline-lg" />
          </div>
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-mono text-label-md text-benefit">PERINGKAT #1 OPTIMAL</span>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface break-words">{best.alternative}</h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <MathText>
                {`Memiliki nilai preferensi tertinggi dengan jarak ke solusi ideal positif ($D^+ = ${fmt(best.distance_positive)}$) dan ke solusi ideal negatif ($D^- = ${fmt(best.distance_negative)}$).`}
              </MathText>
              {tied > 0 && ` Nilai preferensi ini sama dengan ${tied} alternatif lain (peringkat seri).`}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-start md:items-end shrink-0">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Skor Preferensi (V{sub(best.alternative_index + 1)})</span>
          <span className="font-mono text-display-lg-mobile md:text-display-lg font-bold text-benefit tabular-nums">{fmt(best.preference)}</span>
        </div>
      </section>

      {/* Charts Grid: Horizontal Bar + Criteria Weights */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className={`lg:col-span-7 p-gutter-lg rounded-xl ${panel} flex flex-col gap-gutter-md`}>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Perbandingan Skor Preferensi (Vᵢ)</h2>
            <span className="font-mono text-label-md text-cyan-accent">Skala 0.0000 – 1.0000</span>
          </div>
          <ChartResult ranking={result.ranking} />
        </article>

        <article className={`lg:col-span-5 p-gutter-lg rounded-xl ${panel} flex flex-col gap-gutter-md`}>
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Distribusi Bobot Entropy (Wⱼ)</h2>
          <div className="flex flex-col gap-3">
            {weights.map((w, idx) => {
              const homogeneous = w.weight < 1e-9;
              return (
                <div key={w.index} className="p-3 rounded-DEFAULT bg-light-surface-container dark:bg-dark-surface-container-high/50 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block font-label text-label-lg truncate" title={w.name}>{w.name}</span>
                    <span
                      className={`block font-body text-body-sm ${
                        homogeneous ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant' : w.type === 'cost' ? 'text-cost' : 'text-benefit'
                      }`}
                    >
                      {homogeneous ? `Homogen (E${sub(w.index + 1)} ≈ 1.0)` : `${typeLabel(w.type)}${idx === 0 ? ' • Dominan' : ''}`}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-title-lg font-bold tabular-nums shrink-0 ${
                      homogeneous ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant' : idx === 0 ? 'text-cyan-accent' : ''
                    }`}
                  >
                    {fmtPercent(w.weight)}
                  </span>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      {/* Final Ranking Table */}
      <section className={`rounded-xl ${panel} overflow-hidden`}>
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Tabel Peringkat Lengkap</h2>
        </div>
        <DataTable
          caption="Peringkat lengkap alternatif"
          head={[
            { content: 'Peringkat' },
            { content: 'Alternatif' },
            { content: 'D⁺', className: 'text-right' },
            { content: 'D⁻', className: 'text-right' },
            { content: 'Nilai Preferensi (Vᵢ)', className: 'text-right' },
          ]}
        >
          {result.ranking.map((r) => {
            const top = r.rank === 1;
            return (
              <tr key={r.alternative_index} className={top ? 'bg-benefit/10' : ''}>
                <Td>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-label-md ${RANK_BADGE[r.rank - 1] ?? RANK_BADGE_DEFAULT}`}>#{r.rank}</span>
                </Td>
                <Td className={`font-body ${top ? 'font-bold text-benefit' : ''}`}>{r.alternative}</Td>
                <Td className="text-right">{fmt(r.distance_positive)}</Td>
                <Td className="text-right">{fmt(r.distance_negative)}</Td>
                <Td className={`text-right font-bold ${top ? 'text-benefit' : ''}`}>{fmt(r.preference)}</Td>
              </tr>
            );
          })}
        </DataTable>
      </section>

      {/* Catatan metodologis dari backend (asumsi yang dipakai) */}
      <section className={`p-gutter-lg rounded-xl ${panel}`}>
        <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface mb-gutter-sm">Catatan Metodologis</h2>
        <ul className="list-disc pl-5 space-y-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {result.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}

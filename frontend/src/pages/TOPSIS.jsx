import { useState } from 'react';
import { Link } from 'react-router-dom';
import DataTable, { Td } from '../components/DataTable';
import Icon from '../components/Icon';
import MatrixTable from '../components/MatrixTable';
import MathText from '../components/MathText';
import { EmptyResult, StaleBanner } from '../components/Notices';
import { useCalculation } from '../context/CalculationContext';
import { fmt, shortName, sub } from '../utils/format';
import { panel, tabActive, tabIdle } from '../utils/styles';

const STAGES = [
  { id: 1, label: 'Matriks Keputusan' },
  { id: 2, label: 'Normalisasi Rᵢⱼ' },
  { id: 3, label: 'Matriks Terbobot Yᵢⱼ' },
  { id: 4, label: 'Solusi Ideal Positif A⁺' },
  { id: 5, label: 'Solusi Ideal Negatif A⁻' },
  { id: 6, label: 'Jarak D⁺' },
  { id: 7, label: 'Jarak D⁻' },
  { id: 8, label: 'Nilai Preferensi Vᵢ' },
  { id: 9, label: 'Peringkat' },
];

const IDEAL_CELL =
  'p-2 rounded-DEFAULT bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-lowest/80 border';

function IdealCard({ tone, title, rule, names, values }) {
  const cls =
    tone === 'benefit'
      ? { card: 'bg-benefit/10 border-benefit/40', text: 'text-benefit', cell: 'border-benefit/30' }
      : { card: 'bg-cost/10 border-cost/40', text: 'text-cost', cell: 'border-cost/30' };
  return (
    <article className={`p-gutter-lg rounded-xl ${cls.card} border backdrop-blur-xl flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className={`font-title text-title-lg ${cls.text}`}>{title}</h2>
        <span className={`font-mono text-label-md ${cls.text}`}>{rule}</span>
      </div>
      <div className="grid gap-2 font-mono text-mono-md tabular-nums text-center" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(5.5rem, 1fr))' }}>
        {values.map((v, j) => (
          <div key={j} className={`${IDEAL_CELL} ${cls.cell}`} title={names[j]}>
            <span className="block text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">{shortName(names[j])}</span>
            {fmt(v)}
          </div>
        ))}
      </div>
    </article>
  );
}

export default function TOPSIS() {
  const { result, stale, validation, loading, error, runCalculation, form } = useCalculation();
  const [stage, setStage] = useState(1);
  const [selected, setSelected] = useState({ i: 0, j: 0 });

  if (!result) return <EmptyResult canCalculate={validation.ok} loading={loading} error={error} onCalculate={runCalculation} />;

  const { topsis: top, input } = result;
  const alts = input.alternatives;
  const crits = input.criteria;
  const names = crits.map((c) => c.name);
  const bestIdx = result.best_alternative.alternative_index;
  const yMin = top.weighted_matrix[0].map((_, j) => Math.min(...top.weighted_matrix.map((r) => r[j])));

  return (
    <main className="flex-1 p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">Perhitungan Metode TOPSIS</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <MathText>
              Normalisasi vektor Euclidean, pembobotan dengan $W_j$ dari Entropy, penentuan solusi ideal ($A^+, A^-$), jarak ($D^+, D^-$), dan nilai preferensi ($V_i$).
            </MathText>
          </p>
        </div>
        <Link
          to="/results"
          className="shrink-0 whitespace-nowrap inline-flex items-center gap-gutter-sm px-gutter-lg py-2.5 rounded-DEFAULT bg-electric text-light-on-primary shadow-lg shadow-electric/30 hover:scale-[1.02] transition-transform self-start md:self-auto"
        >
          <span className="font-label text-label-lg">Lihat Peringkat Akhir</span>
          <Icon name="arrow_forward" className="text-title-md" />
        </Link>
      </div>

      {stale && <StaleBanner />}

      {/* Ideal Solutions A+ and A- Highlight */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md et-surface-in">
        <IdealCard tone="benefit" title="Solusi Ideal Positif (A⁺)" rule="Max(Benefit) / Min(Cost)" names={names} values={top.ideal_positive} />
        <IdealCard tone="cost" title="Solusi Ideal Negatif (A⁻)" rule="Min(Benefit) / Max(Cost)" names={names} values={top.ideal_negative} />
      </section>

      {/* Distances D+, D- and Preference Value Vi */}
      <section className={`p-gutter-lg rounded-xl ${panel}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-gutter-md">
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Jarak Ideal (D⁺, D⁻) &amp; Nilai Preferensi (Vᵢ)</h2>
          <span className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface">
            <MathText>{'$V_i = \\frac{D_i^-}{D_i^+ + D_i^-}$'}</MathText>
          </span>
        </div>
        <DataTable
          caption="Jarak ke solusi ideal dan nilai preferensi"
          head={[
            { content: 'Alternatif' },
            { content: 'Jarak Positif (D⁺)', className: 'text-right text-benefit' },
            { content: 'Jarak Negatif (D⁻)', className: 'text-right text-cost' },
            { content: 'Preferensi (Vᵢ)', className: 'text-right text-cyan-accent' },
          ]}
        >
          {alts.map((a, i) => {
            const best = i === bestIdx;
            return (
              <tr key={a + i} className={best ? 'bg-benefit/10' : ''}>
                <Td className={`font-body ${best ? 'font-bold text-benefit' : ''}`}>{a}</Td>
                <Td className={`text-right ${best ? 'text-benefit' : ''}`}>{fmt(top.distance_positive[i])}</Td>
                <Td className={`text-right ${best ? 'text-benefit' : ''}`}>{fmt(top.distance_negative[i])}</Td>
                <Td className={`text-right font-bold ${best ? 'text-benefit' : ''}`}>{fmt(top.preference[i])}</Td>
              </tr>
            );
          })}
        </DataTable>
      </section>

      <section className={`rounded-xl ${panel} overflow-hidden`}>
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Tahap Interaktif TOPSIS</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Tahap {stage} dari 9 · Klik sel untuk melihat substitusi data aktual.</p>
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={stage === 1} onClick={() => setStage((v) => Math.max(1, v - 1))} className={tabIdle}>Sebelumnya</button>
              <button type="button" disabled={stage === 9} onClick={() => setStage((v) => Math.min(9, v + 1))} className={tabActive}>Selanjutnya</button>
            </div>
          </div>
          <div className="mt-gutter-md flex gap-2 overflow-x-auto pb-1" role="tablist">
            {STAGES.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={stage === t.id} onClick={() => setStage(t.id)} className={stage === t.id ? tabActive : tabIdle}>
                {t.id}. {t.label}
              </button>
            ))}
          </div>
        </div>

        {(stage === 1 || stage === 2 || stage === 3) && (
          <MatrixTable
            caption={STAGES.find((t) => t.id === stage)?.label}
            rowLabels={alts}
            colHeads={names.map((n, j) => `${n} (${stage === 1 ? 'X' : stage === 2 ? 'R' : 'Y'}ᵢ${sub(j + 1)})`)}
            rows={stage === 1 ? input.matrix : stage === 2 ? top.normalized_matrix : top.weighted_matrix}
            format={stage === 1 ? undefined : fmt}
            highlight={stage === 3 ? (i, j) => top.weighted_matrix[i][j] === yMin[j] ? 'text-cyan-accent' : '' : undefined}
            onCellClick={(i, j) => setSelected({ i, j })}
            selectedCell={selected}
          />
        )}
        {stage >= 4 && stage <= 9 && (
          <DataTable
            caption={STAGES.find((t) => t.id === stage)?.label}
            head={[{ content: stage === 8 || stage === 9 ? 'Alternatif' : 'Parameter' }, ...(stage === 8 || stage === 9 ? [
              { content: 'D⁺', className: 'text-right' }, { content: 'D⁻', className: 'text-right' }, { content: 'Vᵢ', className: 'text-right' }, { content: 'Peringkat', className: 'text-right' },
            ] : names.map((n) => ({ content: n, className: 'text-right' })))]}
          >
            {stage === 4 ? <tr><Td>A⁺</Td>{top.ideal_positive.map((v, j) => <Td key={j} className="text-right cursor-pointer" onClick={() => setSelected({ i: 0, j })}>{fmt(v)}</Td>)}</tr> :
             stage === 5 ? <tr><Td>A⁻</Td>{top.ideal_negative.map((v, j) => <Td key={j} className="text-right cursor-pointer" onClick={() => setSelected({ i: 0, j })}>{fmt(v)}</Td>)}</tr> :
             stage === 6 ? alts.map((a, i) => <tr key={a}><Td>{a}</Td>{names.map((_, j) => <Td key={j} className="text-right cursor-pointer" onClick={() => setSelected({ i, j })}>{j === 0 ? fmt(top.distance_positive[i]) : '—'}</Td>)}</tr>) :
             stage === 7 ? alts.map((a, i) => <tr key={a}><Td>{a}</Td>{names.map((_, j) => <Td key={j} className="text-right cursor-pointer" onClick={() => setSelected({ i, j })}>{j === 0 ? fmt(top.distance_negative[i]) : '—'}</Td>)}</tr>) :
             alts.map((a, i) => {
               const rank = result.ranking.find((r) => r.alternative_index === i)?.rank;
               return <tr key={a}><Td>{a}</Td><Td className="text-right">{fmt(top.distance_positive[i])}</Td><Td className="text-right">{fmt(top.distance_negative[i])}</Td><Td className="text-right font-bold">{fmt(top.preference[i])}</Td><Td className="text-right">{rank ?? '—'}</Td></tr>;
             })}
          </DataTable>
        )}

        <div className="p-gutter-lg border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/60 dark:bg-dark-surface-container-lowest/60">
          {stage <= 3 ? (() => {
            const i = selected.i, j = selected.j;
            const x = input.matrix[i]?.[j] ?? 0;
            const norm = top.column_norms[j];
            const r = top.normalized_matrix[i]?.[j] ?? 0;
            const w = result.entropy.weights[j];
            const y = top.weighted_matrix[i]?.[j] ?? 0;
            const sources = form.sources?.[i]?.[j] ?? [];
            return (
              <div className="grid md:grid-cols-2 gap-gutter-lg">
                <div>
                  <h3 className="font-title text-title-md">Sel yang dipilih</h3>
                  <dl className="mt-2 grid grid-cols-2 gap-2 font-body text-body-sm">
                    <dt>Alternatif</dt><dd className="font-mono">{alts[i]}</dd>
                    <dt>Kriteria</dt><dd className="font-mono">{names[j]}</dd>
                    <dt>Nilai Xᵢⱼ</dt><dd className="font-mono">{fmt(x)}</dd>
                  </dl>
                  {sources.length > 1 && <p className="mt-2 font-mono text-body-sm">Rata-rata sumber: {sources.map((s) => fmt(s.value)).join(' + ')} / {sources.length} = {fmt(x)}</p>}
                </div>
                <div>
                  <h3 className="font-title text-title-md">Proses substitusi</h3>
                  {stage === 1 && <><MathText>{'$X_{ij}$ = nilai matriks keputusan awal'}</MathText><p className="font-mono mt-2">X<sub>{i + 1}{j + 1}</sub> = {fmt(x)}</p></>}
                  {stage === 2 && <><MathText>{'$R_{ij} = X_{ij}/\\sqrt{\\sum X_{ij}^{2}}$'}</MathText><p className="font-mono mt-2">{fmt(r)} = {fmt(x)} / {fmt(norm)}</p></>}
                  {stage === 3 && <><MathText>{'$Y_{ij} = W_j \\times R_{ij}$'}</MathText><p className="font-mono mt-2">{fmt(y)} = {fmt(w)} × {fmt(r)}</p></>}
                </div>
              </div>
            );
          })() : (() => {
            const i = selected.i, j = selected.j;
            const ap = top.ideal_positive[j], an = top.ideal_negative[j];
            const y = top.weighted_matrix[i]?.[j] ?? 0;
            return (
              <div>
                <h3 className="font-title text-title-md">Detail tahap {STAGES.find((t) => t.id === stage)?.label}</h3>
                {stage === 4 && <><MathText>{input.criteria[j]?.type === 'benefit' ? '$A^+=\\max(Y_{ij})$' : '$A^+=\\min(Y_{ij})$'}</MathText><p className="font-mono mt-2">{fmt(ap)} pada kriteria {names[j]}</p></>}
                {stage === 5 && <><MathText>{input.criteria[j]?.type === 'benefit' ? '$A^- = \\min(Y_{ij})$' : '$A^- = \\max(Y_{ij})$'}</MathText><p className="font-mono mt-2">{fmt(an)} pada kriteria {names[j]}</p></>}
                {stage === 6 && <><MathText>{'$D_i^+=\\sqrt{\\sum(Y_{ij}-A_j^+)^2}$'}</MathText><p className="font-mono mt-2">{fmt(top.distance_positive[i])} = √Σ({fmt(y)} − {fmt(ap)})²</p></>}
                {stage === 7 && <><MathText>{'$D_i^-=\\sqrt{\\sum(Y_{ij}-A_j^-)^2}$'}</MathText><p className="font-mono mt-2">{fmt(top.distance_negative[i])} = √Σ({fmt(y)} − {fmt(an)})²</p></>}
                {stage === 8 && <><MathText>{'$V_i=D_i^-/(D_i^++D_i^-)$'}</MathText><p className="font-mono mt-2">{fmt(top.preference[i])} = {fmt(top.distance_negative[i])} / ({fmt(top.distance_positive[i])} + {fmt(top.distance_negative[i])})</p></>}
                {stage === 9 && <><p>Alternatif {alts[i]} memiliki preferensi {fmt(top.preference[i])}. Peringkat: {result.ranking.find((r) => r.alternative_index === i)?.rank}.</p><p>Urutan peringkat ditentukan dari Vᵢ terbesar ke terkecil.</p></>}
              </div>
            );
          })()}
        </div>
      </section>
    </main>
  );
}

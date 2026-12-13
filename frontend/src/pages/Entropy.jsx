import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import DataTable, { Td } from '../components/DataTable';
import FormulaCard from '../components/FormulaCard';
import Icon from '../components/Icon';
import MatrixTable from '../components/MatrixTable';
import MathText from '../components/MathText';
import { EmptyResult, StaleBanner, WarningBanner } from '../components/Notices';
import { useCalculation } from '../context/CalculationContext';
import { fmt, fmtRaw, sub } from '../utils/format';
import { panel, tabActive, tabIdle } from '../utils/styles';

const STAGES = [
  { id: 1, label: 'Matriks Keputusan (X)' },
  { id: 2, label: 'Jumlah Kolom (Sⱼ)' },
  { id: 3, label: 'Proporsi (Pᵢⱼ)' },
  { id: 4, label: 'Pᵢⱼ × ln(Pᵢⱼ)' },
  { id: 5, label: 'Konstanta k' },
  { id: 6, label: 'Entropy (Eⱼ)' },
  { id: 7, label: 'Diversifikasi (Dⱼ)' },
  { id: 8, label: 'Jumlah Diversifikasi' },
  { id: 9, label: 'Bobot Akhir (Wⱼ)' },
];

export default function Entropy() {
  const { result, stale, validation, loading, error, runCalculation, form } = useCalculation();
  const [stage, setStage] = useState(1);
  const [selected, setSelected] = useState({ i: 0, j: 0 });

  const dominant = useMemo(() => {
    if (!result) return -1;
    const w = result.entropy.weights;
    return w.indexOf(Math.max(...w));
  }, [result]);

  if (!result) return <EmptyResult canCalculate={validation.ok} loading={loading} error={error} onCalculate={runCalculation} />;

  const { entropy: ent, input, criteria_weights: cw } = result;
  const alts = input.alternatives;
  const crits = input.criteria;
  const colMax = ent.proportion_matrix[0].map((_, j) => Math.max(...ent.proportion_matrix.map((r) => r[j])));
  const domHead = (j) => (j === dominant ? 'text-cyan-accent' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant');
  const domCell = (j) => (j === dominant ? 'text-cyan-accent' : '');

  return (
    <main className="flex-1 p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">Perhitungan Bobot Metode Entropy</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <MathText>
              {`Penentuan bobot kriteria objektif ($W_j$) berdasarkan tingkat dispersi informasi pada matriks keputusan ($m = ${ent.m}, k = 1/\\ln(${ent.m}) = ${fmt(ent.k)}$).`}
            </MathText>
          </p>
        </div>
        <Link
          to="/topsis"
          className="shrink-0 whitespace-nowrap inline-flex items-center gap-gutter-sm px-gutter-lg py-2.5 rounded-DEFAULT bg-electric text-light-on-primary shadow-lg shadow-electric/30 hover:scale-[1.02] transition-transform self-start md:self-auto"
        >
          <span className="font-label text-label-lg">Lanjut ke TOPSIS</span>
          <Icon name="arrow_forward" className="text-title-md" />
        </Link>
      </div>

      {stale && <StaleBanner />}
      {result.warnings.map((w) => (
        <WarningBanner key={w}>{w}</WarningBanner>
      ))}

      {/* Formula Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
        <FormulaCard
          title="1. Normalisasi Proporsi (Pᵢⱼ)"
          accent="text-cyan-accent"
          tex={'P_{ij} = \\frac{X_{ij}}{\\sum_{i=1}^{m} X_{ij}}'}
          description="Mengubah setiap elemen matriks menjadi proporsi kolom."
        />
        <FormulaCard
          title="2. Nilai Entropi (Eⱼ)"
          accent="text-violet-accent"
          tex={'E_j = -k \\sum_{i=1}^{m} P_{ij} \\ln(P_{ij})'}
          description="Konstanta $k = 1 / \ln(m)$ menjaga $0 \le E_j \le 1$."
        />
        <FormulaCard
          title="3. Dispersi & Bobot (Dⱼ, Wⱼ)"
          accent="text-benefit"
          tex={'W_j = \\frac{1 - E_j}{\\sum_{j=1}^{n} (1 - E_j)}'}
          description="Variasi data lebih besar menghasilkan bobot $W_j$ lebih tinggi."
        />
      </section>

      {/* Final Weights Summary (Ej, Dj, Wj) */}
      <section className={`p-gutter-lg rounded-xl ${panel} et-surface-in`}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-gutter-md">
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Hasil Nilai Entropi (Eⱼ), Dispersi (Dⱼ) &amp; Bobot Akhir (Wⱼ)</h2>
          <span className="font-mono text-label-md text-benefit">∑ Wⱼ = {fmt(ent.weights_sum)}</span>
        </div>
        <DataTable
          caption="Entropy, dispersi, dan bobot per kriteria"
          head={[
            { content: 'Parameter', className: 'text-light-on-surface-variant dark:text-dark-on-surface-variant' },
            ...crits.map((c, j) => ({ content: c.name, className: `text-right ${domHead(j)}` })),
          ]}
        >
          <tr>
            <Td className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">Entropy (Eⱼ)</Td>
            {ent.entropy.map((v, j) => (
              <Td key={j} className={`text-right ${domCell(j)}`}>{fmt(v)}</Td>
            ))}
          </tr>
          <tr>
            <Td className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">Dispersi (Dⱼ = 1 - Eⱼ)</Td>
            {ent.diversification.map((v, j) => (
              <Td key={j} className={`text-right ${domCell(j)}`}>{fmt(v)}</Td>
            ))}
          </tr>
          <tr className="bg-cyan-accent/10">
            <Td className="font-body font-bold text-body-md text-light-on-surface dark:text-dark-on-surface">Bobot Akhir (Wⱼ)</Td>
            {ent.weights.map((v, j) => (
              <Td key={j} className={`text-right font-bold ${domCell(j)}`}>{fmt(v)}</Td>
            ))}
          </tr>
        </DataTable>
        <p className="mt-gutter-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Bobot ditampilkan 4 desimal; nilai bobot sangat kecil (mis. kriteria homogen) tampil sebagai 0.0000 namun nilai sebenarnya tetap dipakai pada TOPSIS.
        </p>
      </section>

      <section className={`rounded-xl ${panel} overflow-hidden`}>
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Tahap Interaktif Entropy</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tahap {stage} dari 9 · Klik sel untuk melihat substitusi angka dari data aktual.
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={stage === 1} onClick={() => setStage((v) => Math.max(1, v - 1))} className={tabIdle}>Sebelumnya</button>
              <button type="button" disabled={stage === 9} onClick={() => setStage((v) => Math.min(9, v + 1))} className={tabActive}>Selanjutnya</button>
            </div>
          </div>
          <div className="mt-gutter-md flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Tahap perhitungan Entropy">
            {STAGES.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={stage === t.id} onClick={() => setStage(t.id)} className={stage === t.id ? tabActive : tabIdle}>
                {t.id}. {t.label}
              </button>
            ))}
          </div>
        </div>

        {stage === 1 && <MatrixTable caption="Tahap 1 — Matriks keputusan awal" rowLabels={alts} colHeads={crits.map((c) => c.name)} rows={ent.decision_matrix} format={fmtRaw} onCellClick={(i, j) => setSelected({ i, j })} selectedCell={selected} />}
        {stage === 2 && <MatrixTable caption="Tahap 2 — Jumlah nilai setiap kolom" rowLabels={alts} colHeads={crits.map((c) => c.name)} rows={ent.decision_matrix.map((row) => row.map((v, j) => v))} onCellClick={(i, j) => setSelected({ i, j })} selectedCell={selected} />}
        {stage === 3 && <MatrixTable caption="Tahap 3 — Matriks proporsi" rowLabels={alts} colHeads={crits.map((c) => c.name)} rows={ent.proportion_matrix} highlight={(i, j) => ent.proportion_matrix[i][j] === colMax[j] ? 'text-cyan-accent' : ''} onCellClick={(i, j) => setSelected({ i, j })} selectedCell={selected} />}
        {stage === 4 && <MatrixTable caption="Tahap 4 — Pij × ln(Pij)" rowLabels={alts} colHeads={crits.map((c) => c.name)} rows={ent.plogp_matrix} onCellClick={(i, j) => setSelected({ i, j })} selectedCell={selected} />}
        {stage >= 5 && stage <= 9 && (
          <DataTable
            caption={STAGES.find((t) => t.id === stage)?.label}
            head={[{ content: 'Parameter' }, ...crits.map((c, j) => ({ content: c.name, className: 'text-right' }))]}
          >
            {stage === 5 ? (
              <tr><Td>k = 1 / ln(m)</Td>{crits.map((_, j) => <Td key={j} className="text-right">{fmt(ent.k)}</Td>)}</tr>
            ) : stage === 6 ? (
              <tr><Td>Entropy Eⱼ</Td>{ent.entropy.map((v, j) => <Td key={j} className="text-right cursor-pointer" onClick={() => setSelected({ i: 0, j })}>{fmt(v)}</Td>)}</tr>
            ) : stage === 7 ? (
              <tr><Td>Diversifikasi Dⱼ</Td>{ent.diversification.map((v, j) => <Td key={j} className="text-right cursor-pointer" onClick={() => setSelected({ i: 0, j })}>{fmt(v)}</Td>)}</tr>
            ) : stage === 8 ? (
              <tr><Td>Σ Dⱼ</Td>{crits.map((_, j) => <Td key={j} className="text-right">{j === 0 ? fmt(ent.diversification_sum) : '—'}</Td>)}</tr>
            ) : (
              <tr><Td>Bobot Wⱼ</Td>{ent.weights.map((v, j) => <Td key={j} className="text-right cursor-pointer" onClick={() => setSelected({ i: 0, j })}>{fmt(v)}</Td>)}</tr>
            )}
          </DataTable>
        )}

        <div className="p-gutter-lg border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/60 dark:bg-dark-surface-container-lowest/60">
          {stage <= 4 ? (() => {
            const i = selected.i, j = selected.j;
            const x = ent.decision_matrix[i]?.[j] ?? 0;
            const sum = ent.column_sums[j];
            const p = ent.proportion_matrix[i]?.[j] ?? 0;
            const lp = ent.plogp_matrix[i]?.[j] ?? 0;
            const sourceValues = form.sources?.[i]?.[j] ?? [];
            return (
              <div className="grid md:grid-cols-2 gap-gutter-lg">
                <div>
                  <h3 className="font-title text-title-md">Sel yang dipilih</h3>
                  <dl className="mt-2 grid grid-cols-2 gap-2 font-body text-body-sm">
                    <dt>Alternatif</dt><dd className="font-mono">{alts[i]}</dd>
                    <dt>Kriteria</dt><dd className="font-mono">{crits[j]?.name}</dd>
                    <dt>Nilai matriks</dt><dd className="font-mono">{fmtRaw(x)}</dd>
                  </dl>
                  {sourceValues.length > 0 && (
                    <div className="mt-3">
                      <span className="font-label text-label-md">Sumber agregasi</span>
                      <ul className="mt-1 list-disc pl-5 font-mono text-body-sm">
                        {sourceValues.map((s, k) => <li key={k}>Responden {s.respondent_index}: {fmtRaw(s.value)}</li>)}
                      </ul>
                      {sourceValues.length > 1 && <p className="mt-1 font-body text-body-sm">Rata-rata = ({sourceValues.map((s) => fmtRaw(s.value)).join(' + ')}) / {sourceValues.length} = {fmtRaw(x)}</p>}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="font-title text-title-md">Proses perhitungan</h3>
                  {stage === 1 && <><MathText>{'$X_{ij}$ = nilai langsung alternatif dan kriteria'}</MathText><p className="font-mono">X<sub>{i + 1}{j + 1}</sub> = {fmtRaw(x)}</p></>}
                  {stage === 2 && <><MathText>{'$S_j = \\sum_{i=1}^{m} X_{ij}$'}</MathText><p className="font-mono">{fmtRaw(sum)} = {ent.decision_matrix.map((r) => fmtRaw(r[j])).join(' + ')}</p></>}
                  {stage === 3 && <><MathText>{'$P_{ij} = X_{ij} / S_j$'}</MathText><p className="font-mono">{fmt(p)} = {fmtRaw(x)} / {fmtRaw(sum)}</p></>}
                  {stage === 4 && <><MathText>{'$P_{ij}\\ln(P_{ij})$'}</MathText><p className="font-mono">{fmt(lp)} = {fmt(p)} × ln({fmt(p)})</p>{p === 0 && <p>Untuk Pᵢⱼ = 0, kontribusinya dianggap 0.</p>}</>}
                  <p className="mt-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Hasil: <strong>{stage === 1 ? fmtRaw(x) : stage === 2 ? fmt(sum) : stage === 3 ? fmt(p) : fmt(lp)}</strong></p>
                </div>
              </div>
            );
          })() : (() => {
            const j = selected.j;
            const e = ent.entropy[j], d = ent.diversification[j], w = ent.weights[j];
            return (
              <div>
                <h3 className="font-title text-title-md">Detail tahap {STAGES.find((t) => t.id === stage)?.label}</h3>
                {stage === 5 && <><MathText>{'$k = 1 / \\ln(m), m = ${ent.m}$'}</MathText><p className="font-mono mt-2">{fmt(ent.k)} = 1 / ln({ent.m})</p></>}
                {stage === 6 && <><MathText>{'$E_j = -k\\sum P_{ij}\\ln(P_{ij})$'}</MathText><p className="font-mono mt-2">{fmt(e)} = -{fmt(ent.k)} × ({ent.plogp_matrix.map((r) => fmt(r[j])).join(' + ')})</p></>}
                {stage === 7 && <><MathText>{'$D_j = 1 - E_j$'}</MathText><p className="font-mono mt-2">{fmt(d)} = 1 - {fmt(e)}</p></>}
                {stage === 8 && <><MathText>{'$\\sum D_j$'}</MathText><p className="font-mono mt-2">{fmt(ent.diversification_sum)} = {ent.diversification.map((v) => fmt(v)).join(' + ')}</p></>}
                {stage === 9 && <><MathText>{'$W_j = D_j / \\sum D_j$'}</MathText><p className="font-mono mt-2">{fmt(w)} = {fmt(d)} / {fmt(ent.diversification_sum)}</p><p>Jumlah seluruh bobot = {fmt(ent.weights_sum)}.</p></>}
              </div>
            );
          })()}
        </div>
      </section>
    </main>
  );
}

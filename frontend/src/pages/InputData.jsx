import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { ErrorBanner, WarningBanner } from '../components/Notices';
import { useCalculation } from '../context/CalculationContext';
import { getQuestionnaireMatrix, importUrl } from '../services/api';
import { MIN_ALTERNATIVES, MIN_CRITERIA } from '../utils/inputModel';
import { panel, primaryBtn, secondaryBtn, theadRow, typeBadge } from '../utils/styles';

const CELL_BASE =
  'matrix-input w-full px-3 py-1.5 rounded-sm bg-light-surface-container dark:bg-dark-surface-container-low border font-mono text-mono-md tabular-nums text-right text-light-on-surface dark:text-dark-on-surface focus:border-cyan-accent focus:ring-2 focus:ring-cyan-accent/30';
const CELL_OK = 'border-light-outline-variant dark:border-dark-outline-variant';
const CELL_BAD = 'border-cost ring-2 ring-cost/30';
const ICON_BTN = 'shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-cost hover:bg-cost/10 disabled:opacity-30 disabled:hover:text-inherit disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors';

export default function InputData() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const questionnaireId = searchParams.get('questionnaireId');
  const { form, actions, validation, attempted, error, loading, runCalculation, clearError } = useCalculation();
  const fileRef = useRef(null);
  const runCalculationRef = useRef(runCalculation);
  useEffect(() => { runCalculationRef.current = runCalculation; }, [runCalculation]);
  const autoCalculationKey = useRef(null);
  const [questionnaireState, setQuestionnaireState] = useState({ loading: false, error: null, responseCount: 0, autoCalculated: false });
  const [importState, setImportState] = useState({ busy: false, error: null, warnings: [] });
  const [urlState, setUrlState] = useState({ busy: false, url: '', alternativeCol: '', headerRow: '1', error: null, warnings: [], preview: null });

  const serverCells = useMemo(() => {
    const set = new Set();
    const calculationColumns = form.criteria
      .map((criterion, index) => ({ criterion, index }))
      .filter(({ criterion }) => criterion.enabled !== false && criterion.inputType !== 'text');
    (error?.details?.cells ?? []).forEach(({ row, col }) => {
      const inputColumn = calculationColumns[col]?.index;
      if (inputColumn !== undefined) set.add(`${row}:${inputColumn}`);
    });
    return set;
  }, [error, form.criteria]);
  const badCells = attempted ? new Set([...validation.cells, ...serverCells]) : new Set([...validation.live.cells, ...serverCells]);

  useEffect(() => {
    if (!questionnaireId) {
      autoCalculationKey.current = null;
      setQuestionnaireState({ loading: false, error: null, responseCount: 0, autoCalculated: false });
      return;
    }
    if (autoCalculationKey.current === questionnaireId) return;
    let active = true;
    setQuestionnaireState({ loading: true, error: null, responseCount: 0, autoCalculated: false });
    getQuestionnaireMatrix(questionnaireId)
      .then(async (data) => {
        if (!active) return;
        const loadedForm = actions.loadQuestionnaireMatrix(data);
        autoCalculationKey.current = questionnaireId;
        const calculated = await runCalculationRef.current(loadedForm);
        if (active) setQuestionnaireState({
          loading: false,
          error: null,
          responseCount: data.response_count,
          autoCalculated: calculated,
        });
      })
      .catch((requestError) => {
        if (active) setQuestionnaireState({ loading: false, error: requestError.message, responseCount: 0, autoCalculated: false });
      });
    return () => { active = false; };
  }, [questionnaireId, actions]);

  // Pesan: galat server/klien setelah menekan Hitung; kalau belum, hanya pesan "live" (nilai negatif).
  let banner = null;
  if (error?.messages) banner = <ErrorBanner messages={error.messages} title="Data belum dapat dihitung" onDismiss={clearError} />;
  else if (error) banner = <ErrorBanner messages={error.message} title="Perhitungan gagal" onDismiss={clearError} />;
  else if (!attempted && validation.live.messages.length) banner = <ErrorBanner messages={validation.live.messages} />;
  else if (attempted && !validation.ok) banner = <ErrorBanner messages={validation.messages} title="Data belum dapat dihitung" />;

  async function onCalculate() {
    const activeTextCriteria = form.criteria.filter((criterion) => criterion.inputType === 'text' && criterion.enabled !== false);
    if (activeTextCriteria.length > 0) {
      const names = activeTextCriteria.map((criterion) => `"${criterion.name}"`).join(', ');
      if (!window.confirm(`Kriteria teks ${names} tidak dapat dihitung dan akan dikecualikan dari perhitungan. Lanjutkan?`)) return;
    }
    const ok = await runCalculation();
    if (ok) navigate('/entropy');
  }

  async function onPickFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportState({ busy: true, error: null, warnings: [] });
    try {
      const data = await actions.importFromFile(file);
      setImportState({ busy: false, error: null, warnings: data.warnings ?? [] });
    } catch (err) {
      setImportState({ busy: false, error: err.message, warnings: [] });
    }
  }

  async function onFetchUrl(e) {
    e.preventDefault();
    setUrlState((s) => ({ ...s, busy: true, error: null, warnings: [] }));
    try {
      const data = await importUrl({ url: urlState.url });
      setUrlState((s) => ({ ...s, busy: false, preview: data.preview, alternativeCol: '', headerRow: '1', warnings: [] }));
    } catch (err) {
      setUrlState((s) => ({ ...s, busy: false, error: err.message, warnings: [] }));
    }
  }

  async function onProcessUrl() {
    setUrlState((s) => ({ ...s, busy: true, error: null }));
    try {
      const data = await actions.importFromUrl({
        url: urlState.url,
        alternativeCol: Number(urlState.alternativeCol),
        headerRow: Number(urlState.headerRow) - 1,
      });
      setUrlState((s) => ({ ...s, busy: false, preview: data.preview, warnings: data.warnings ?? [] }));
    } catch (err) {
      setUrlState((s) => ({ ...s, busy: false, error: err.message }));
    }
  }

  return (
    <main className="flex-1 p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
      {/* Page Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">Input Matriks Keputusan</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Kelola alternatif, kriteria Benefit/Cost, dan nilai numerik sebelum menjalankan perhitungan Entropy &amp; TOPSIS.
          </p>
          {questionnaireId && (
            <p className="mt-2 text-body-sm text-cyan-accent">
              Matriks dari kuesioner · {questionnaireState.responseCount} respons · <Link to="/questionnaires" className="underline">Kembali ke Kuesioner</Link>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button type="button" onClick={actions.loadSample} className={`${secondaryBtn} hover:border-cyan-accent`}>
            <Icon name="science" className="text-title-md text-cyan-accent" />
            <span className="font-label text-label-lg">Muat Dataset Contoh</span>
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={importState.busy} className={`${secondaryBtn} hover:border-violet-accent`}>
            <Icon name={importState.busy ? 'progress_activity' : 'upload_file'} className={`text-title-md text-violet-accent ${importState.busy ? 'et-spin' : ''}`} />
            <span className="font-label text-label-lg">{importState.busy ? 'Mengimpor…' : 'Impor CSV / Excel'}</span>
          </button>
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xlsm" className="hidden" onChange={onPickFile} aria-label="Pilih berkas CSV atau Excel" />
          <button
            type="button"
            onClick={actions.clearAll}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT bg-cost/15 border border-cost/40 text-cost hover:bg-cost/25 transition-colors"
          >
            <Icon name="delete_sweep" className="text-title-md" />
            <span className="font-label text-label-lg">Bersihkan Data</span>
          </button>
        </div>
      </div>

      {/* Dataset Name & Matrix Controls */}
      <section className={`p-gutter-lg rounded-xl ${panel} grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-end`}>
        <label className="lg:col-span-5 flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Nama Dataset</span>
          <input
            id="dataset-name"
            type="text"
            value={form.datasetName}
            onChange={(e) => actions.setDatasetName(e.target.value)}
            placeholder="mis. Evaluasi Infrastruktur Server Cloud"
            maxLength={200}
            className="w-full px-gutter-md py-2.5 rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:outline-none focus:border-cyan-accent focus:ring-2 focus:ring-cyan-accent/30"
          />
        </label>

        <div className="lg:col-span-7 flex flex-wrap items-center justify-start lg:justify-end gap-gutter-sm">
          <button type="button" onClick={actions.addAlternative} className={`${secondaryBtn} hover:border-cyan-accent`}>
            <Icon name="add_row_below" className="text-title-md text-cyan-accent" />
            <span className="font-label text-label-lg">Tambah Alternatif</span>
          </button>
          <button type="button" onClick={actions.addCriterion} className={`${secondaryBtn} hover:border-violet-accent`}>
            <Icon name="add_column_right" className="text-title-md text-violet-accent" />
            <span className="font-label text-label-lg">Tambah Kriteria</span>
          </button>
          <button type="button" onClick={onCalculate} disabled={loading || questionnaireState.loading} aria-busy={loading} className={primaryBtn}>
            <Icon name={loading ? 'progress_activity' : 'calculate'} className={`text-title-md ${loading ? 'et-spin' : ''}`} />
            <span className="font-label text-label-lg">{loading ? 'Menghitung…' : questionnaireState.autoCalculated ? 'Hitung Ulang Entropy & TOPSIS' : 'Hitung Entropy & TOPSIS'}</span>
          </button>
        </div>
      </section>

      {/* Banner validasi / galat */}
      {banner}
      {questionnaireState.loading && <p role="status" className="text-cyan-accent">Memuat matriks dan menghitung Entropy-TOPSIS secara otomatis…</p>}
      {questionnaireState.error && <ErrorBanner messages={questionnaireState.error} title="Data kuesioner tidak dapat dimuat" />}
      {questionnaireState.autoCalculated && (
        <div role="status" className="p-gutter-md rounded-lg bg-benefit/10 border border-benefit/40 text-benefit">
          Matriks kuesioner berhasil dimuat dan perhitungan Entropy-TOPSIS sudah selesai. <Link to="/results" className="underline font-label">Lihat hasil peringkat</Link>
        </div>
      )}
      {importState.error && <ErrorBanner messages={importState.error} title="Impor gagal" onDismiss={() => setImportState((s) => ({ ...s, error: null }))} />}
      {importState.warnings.length > 0 && (
        <WarningBanner>
          <ul className="list-disc pl-5">
            {importState.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </WarningBanner>
      )}

      <section className={`p-gutter-lg rounded-xl ${panel} flex flex-col gap-gutter-md`}>
        <div>
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Ambil Data Hasil Kuesioner dari URL</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Pilih kolom yang berisi nama alternatif dan baris header kriteria. Semua sel angka pada kolom kriteria dipakai sebagai nilai penilaian.
            Pastikan Google Sheets dapat dibagikan atau dipublikasikan sebagai CSV.
          </p>
        </div>
        <form onSubmit={onFetchUrl} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-sm items-end">
          <label className="lg:col-span-5 flex flex-col gap-1">
            <span className="font-label text-label-md">Tautan Google Sheets / CSV</span>
            <input
              type="url"
              required
              value={urlState.url}
              onChange={(e) => setUrlState((s) => ({ ...s, url: e.target.value }))}
              placeholder="https://docs.google.com/spreadsheets/d/... atau https://.../data.csv"
              className="w-full px-gutter-md py-2.5 rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <button type="submit" disabled={urlState.busy} className={`${primaryBtn} lg:col-span-2`}>
            <Icon name={urlState.busy ? 'progress_activity' : 'link'} className={`text-title-md ${urlState.busy ? 'et-spin' : ''}`} />
          <span>{urlState.busy ? 'Mengambil…' : 'Ambil Pratinjau'}</span>
          </button>
        </form>
        {urlState.error && <ErrorBanner messages={urlState.error} title="Impor URL gagal" onDismiss={() => setUrlState((s) => ({ ...s, error: null }))} />}
        {urlState.warnings.length > 0 && <WarningBanner>{urlState.warnings.join(' ')}</WarningBanner>}
        {urlState.preview && (
          <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm items-end">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Kolom alternatif</span>
              <select
                value={urlState.alternativeCol}
                onChange={(e) => setUrlState((s) => ({ ...s, alternativeCol: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
              >
                <option value="">Pilih kolom</option>
                {urlState.preview.headers.map((h, i) => <option key={i} value={i}>{`Kolom ${i + 1}: ${h || '(tanpa judul)'}`}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Baris header kriteria</span>
              <select
                value={urlState.headerRow}
                onChange={(e) => setUrlState((s) => ({ ...s, headerRow: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
              >
                {urlState.preview.rows.map((row, i) => <option key={i} value={i + 1}>{`Baris ${i + 1}: ${row.filter(Boolean).join(' · ').slice(0, 100) || '(kosong)'}`}</option>)}
              </select>
            </label>
            <button type="button" disabled={urlState.busy || urlState.alternativeCol === ''} onClick={onProcessUrl} className={primaryBtn}>
              <Icon name={urlState.busy ? 'progress_activity' : 'table_view'} className={`text-title-md ${urlState.busy ? 'et-spin' : ''}`} />
              <span>{urlState.busy ? 'Memproses…' : 'Gunakan Data'}</span>
            </button>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Pratinjau {urlState.preview.row_count} baris × {urlState.preview.column_count} kolom. Kolom penilaian numerik akan dideteksi otomatis; tidak perlu memilih kolom nilai.
          </p>
          <div className="overflow-x-auto rounded-lg border border-light-outline-variant dark:border-dark-outline-variant">
            <table className="w-full text-left text-body-sm">
              <thead>
                <tr className={theadRow}>
                  {urlState.preview.headers.map((h, i) => <th key={i} className="px-3 py-2">{h || `Kolom ${i + 1}`}</th>)}
                </tr>
              </thead>
              <tbody>
                {urlState.preview.rows.slice(1).map((row, i) => (
                  <tr key={i} className="border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
                    {row.map((v, j) => <td key={j} className="px-3 py-2 whitespace-nowrap">{v}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>

      {/* Interactive Spreadsheet-like Decision Matrix */}
      <section className={`rounded-xl ${panel} overflow-hidden shadow-xl`}>
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-2">
            <Icon name="grid_on" className="text-cyan-accent text-title-lg" />
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Matriks Keputusan (Xᵢⱼ)</h2>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <span role="status" className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-benefit/15 border border-benefit/40 text-benefit">
              <Icon name="trending_up" className="text-body-sm" />
              <span className="font-label text-label-md">Benefit (Maks)</span>
            </span>
            <span role="status" className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cost/15 border border-cost/40 text-cost">
              <Icon name="trending_down" className="text-body-sm" />
              <span className="font-label text-label-md">Cost (Min)</span>
            </span>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className={theadRow}>
                <th scope="col" className="px-gutter-md py-3 min-w-48 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Alternatif / Kriteria
                </th>
                {form.criteria.map((c, j) => (
                  <th key={c.id} scope="col" className="px-gutter-md py-3 min-w-44">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <input
                          type="text"
                          value={c.name}
                          onChange={(e) => actions.setCriterionName(j, e.target.value)}
                          aria-label={`Nama Kriteria ${j + 1}`}
                          className="w-full bg-transparent border-0 border-b border-transparent focus:border-cyan-accent p-0 font-label text-label-md text-light-on-surface dark:text-dark-on-surface focus:ring-0"
                        />
                        <button
                          type="button"
                          onClick={() => actions.removeCriterion(j)}
                          disabled={form.criteria.length <= MIN_CRITERIA}
                          aria-label={`Hapus kriteria ${j + 1}`}
                          title="Hapus kriteria"
                          className={ICON_BTN}
                        >
                          <Icon name="close" className="text-body-md" />
                        </button>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <input
                          type="checkbox"
                          checked={c.enabled !== false}
                          onChange={(e) => actions.setCriterionEnabled(j, e.target.checked)}
                          aria-label={`Sertakan kriteria ${c.name} dalam perhitungan`}
                          className="rounded border-light-outline-variant text-cyan-accent focus:ring-cyan-accent"
                        />
                        {c.inputType === 'text' ? 'Aktif (tetap dikecualikan)' : 'Sertakan dalam perhitungan'}
                      </label>
                      <select
                        value={c.type}
                        onChange={(e) => actions.setCriterionType(j, e.target.value)}
                        aria-label={`Tipe Kriteria ${j + 1}`}
                        className={`text-label-md font-label rounded-sm px-2 py-1 focus:ring-0 ${typeBadge[c.type]}`}
                      >
                        <option value="benefit">Benefit (Maks)</option>
                        <option value="cost">Cost (Min)</option>
                      </select>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
              {form.alternatives.map((a, i) => (
                <tr key={a.id}>
                  <td className="px-gutter-md py-3">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={a.name}
                        onChange={(e) => actions.setAlternativeName(i, e.target.value)}
                        aria-label={`Nama Alternatif ${i + 1}`}
                        className="w-full bg-transparent border-0 focus:ring-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface p-0"
                      />
                      <button
                        type="button"
                        onClick={() => actions.removeAlternative(i)}
                        disabled={form.alternatives.length <= MIN_ALTERNATIVES}
                        aria-label={`Hapus alternatif ${i + 1}`}
                        title="Hapus alternatif"
                        className={ICON_BTN}
                      >
                        <Icon name="close" className="text-body-md" />
                      </button>
                    </div>
                  </td>
                  {form.criteria.map((c, j) => (
                    <td key={c.id} className="px-gutter-md py-2">
                      <input
                        type={c.inputType === 'text' ? 'text' : 'number'}
                        step={c.inputType === 'text' ? undefined : 'any'}
                        min={c.inputType === 'text' ? undefined : '0'}
                        inputMode={c.inputType === 'text' ? 'text' : 'decimal'}
                        value={form.values[i]?.[j] ?? ''}
                        onChange={(e) => actions.setValue(i, j, e.target.value)}
                        aria-label={`${a.name || `A${i + 1}`} ${c.name || `C${j + 1}`}`}
                        aria-invalid={badCells.has(`${i}:${j}`) || undefined}
                        className={`${CELL_BASE} ${c.inputType === 'text' ? 'text-left' : ''} ${c.enabled === false ? 'opacity-50' : ''} ${badCells.has(`${i}:${j}`) ? CELL_BAD : CELL_OK}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

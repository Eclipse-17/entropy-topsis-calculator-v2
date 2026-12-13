import { Link } from 'react-router-dom';
import Icon from './Icon';
import { panel, primaryBtn } from '../utils/styles';

/** Banner galat (gaya "validation-banner" Stitch). `messages` boleh lebih dari satu. */
export function ErrorBanner({ messages, title, onDismiss }) {
  const list = Array.isArray(messages) ? messages : [messages];
  return (
    <div role="alert" className="p-gutter-md rounded-lg bg-cost/15 border border-cost/40 text-cost flex items-start gap-gutter-sm">
      <Icon name="error" className="text-title-lg shrink-0" />
      <div className="flex-1 min-w-0 font-body text-body-md">
        {title && <p className="font-bold mb-1">{title}</p>}
        {list.length === 1 ? (
          <p>{list[0]}</p>
        ) : (
          <ul className="list-disc pl-5 space-y-0.5">
            {list.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        )}
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Tutup pesan" className="shrink-0 hover:opacity-80">
          <Icon name="close" className="text-title-md" />
        </button>
      )}
    </div>
  );
}

export function WarningBanner({ children }) {
  return (
    <div role="status" className="p-gutter-md rounded-lg bg-warning/15 border border-warning/40 text-light-on-surface dark:text-dark-on-surface flex items-start gap-gutter-sm">
      <Icon name="warning" className="text-title-lg shrink-0 text-warning" />
      <div className="font-body text-body-md flex-1 min-w-0">{children}</div>
    </div>
  );
}

/** Hasil sudah tidak sesuai dengan data di formulir. */
export function StaleBanner() {
  return (
    <WarningBanner>
      Data di halaman Input Data telah berubah sejak perhitungan terakhir, sehingga tampilan ini belum mencerminkan data terbaru.{' '}
      <Link to="/input" className="underline font-medium text-cyan-accent">
        Hitung ulang di Input Data
      </Link>
      .
    </WarningBanner>
  );
}

/** Tampilan saat belum ada hasil perhitungan nyata dari backend. */
export function EmptyResult({ canCalculate, loading, onCalculate, error }) {
  return (
    <main className="flex-1 p-gutter-lg max-w-3xl w-full mx-auto flex flex-col justify-center gap-gutter-lg">
      <section className={`p-gutter-xl rounded-xl ${panel} flex flex-col items-center text-center gap-gutter-md et-surface-in`}>
        <div className="w-14 h-14 rounded-lg bg-cyan-accent/15 border border-cyan-accent/40 flex items-center justify-center">
          <Icon name="calculate" className="text-cyan-accent text-headline-lg" />
        </div>
        <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">Belum Ada Hasil Perhitungan</h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose">
          Halaman ini menampilkan hasil nyata dari backend. Isi matriks keputusan di halaman Input Data lalu jalankan perhitungan Entropy &amp; TOPSIS.
        </p>
        {error && (
          <div className="w-full text-left">
            <ErrorBanner messages={error.messages ?? error.message} />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
          <Link to="/input" className={primaryBtn}>
            <Icon name="table_edit" className="text-title-md" />
            <span className="font-label text-label-lg">Buka Input Data</span>
          </Link>
          {canCalculate && (
            <button
              type="button"
              onClick={onCalculate}
              disabled={loading}
              className="inline-flex items-center gap-gutter-sm px-gutter-lg py-2.5 rounded-DEFAULT bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:border-cyan-accent transition-colors disabled:opacity-60"
            >
              <Icon name={loading ? 'progress_activity' : 'calculate'} className={`text-title-md text-cyan-accent ${loading ? 'et-spin' : ''}`} />
              <span className="font-label text-label-lg">{loading ? 'Menghitung…' : 'Hitung Data Saat Ini'}</span>
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

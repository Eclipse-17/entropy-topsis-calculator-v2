import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { ErrorBanner } from '../components/Notices';
import ResultCard from '../components/ResultCard';
import { useCalculation } from '../context/CalculationContext';
import { getQuestionnaires } from '../services/api';
import { fmt } from '../utils/format';
import { panel } from '../utils/styles';

const CELL = 'p-2 rounded-sm bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface';
const VECTOR_CELLS = [
  CELL,
  'p-2 rounded-sm bg-cyan-accent/15 border border-cyan-accent/40 text-cyan-accent',
  CELL,
  'p-2 rounded-sm bg-violet-accent/15 border border-violet-accent/40 text-light-on-surface dark:text-dark-on-surface',
  CELL,
  'p-2 rounded-sm bg-benefit/15 border border-benefit/40 text-benefit',
];

const STEPS = [
  { to: '/input', step: 'Tahap 1', icon: 'table_edit', tone: 'cyan-accent', title: 'Input Data', text: 'Susun matriks keputusan Xᵢⱼ beserta tipe Benefit atau Cost.' },
  { to: '/entropy', step: 'Tahap 2', icon: 'functions', tone: 'cyan-accent', title: 'Perhitungan Entropy', text: 'Hitung proporsi Pᵢⱼ, entropi Eⱼ, dispersi Dⱼ, dan bobot Wⱼ.' },
  { to: '/topsis', step: 'Tahap 3', icon: 'hub', tone: 'violet-accent', title: 'Perhitungan TOPSIS', text: 'Normalisasi Euclidean, matriks terbobot, A⁺/A⁻, dan jarak D⁺/D⁻.' },
  { to: '/results', step: 'Tahap 4', icon: 'leaderboard', tone: 'benefit', title: 'Hasil Perankingan', text: 'Visualisasi skor preferensi Vᵢ dan peringkat alternatif optimal.' },
];
// Kelas literal agar terdeteksi Tailwind JIT.
const STEP_TONE = {
  'cyan-accent': { hover: 'hover:border-cyan-accent', text: 'text-cyan-accent' },
  'violet-accent': { hover: 'hover:border-violet-accent', text: 'text-violet-accent' },
  benefit: { hover: 'hover:border-benefit', text: 'text-benefit' },
};

export default function Dashboard() {
  const { form, result } = useCalculation();
  const [questionnaires, setQuestionnaires] = useState([]);
  const [questionnaireError, setQuestionnaireError] = useState('');

  useEffect(() => {
    let active = true;
    getQuestionnaires()
      .then((items) => { if (active) setQuestionnaires(items); })
      .catch((error) => { if (active) setQuestionnaireError(error.message); });
    return () => { active = false; };
  }, []);

  // Dua kartu pertama mengikuti data yang sedang diisi; dua lainnya hanya terisi dari hasil backend.
  const m = form.alternatives.length;
  const activeCriteria = form.criteria.filter((c) => c.enabled !== false && c.inputType !== 'text');
  const n = activeCriteria.length;
  const benefitCount = activeCriteria.filter((c) => c.type === 'benefit').length;
  const altNames = form.alternatives.map((a) => a.name.trim()).filter(Boolean);
  const altSub = altNames.length > 1 ? `${altNames[0]} s/d ${altNames[altNames.length - 1]}` : altNames[0] ?? '—';

  const topWeight = result ? [...result.criteria_weights].sort((a, b) => b.weight - a.weight)[0] : null;
  const best = result?.best_alternative ?? null;
  const idealPlus = result?.topsis.ideal_positive ?? [];

  return (
    <main className="flex-1 p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-xl">
      {/* Hero Section with 3D Mathematical Visualization */}
      <section className={`relative overflow-hidden rounded-xl ${panel} p-gutter-lg lg:p-gutter-xl shadow-2xl shadow-dark-shadow/30`}>
        <img
          src="/images/kos-building-day.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-[0.30] contrast-[1.12] saturate-[0.78] dark:hidden"
        />
        <img
          src="/images/kos-building-night.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 hidden h-full w-full object-cover object-center opacity-[0.44] brightness-[0.82] saturate-[0.92] sepia-[0.06] dark:block"
        />
        <div className="absolute inset-0 hidden bg-[radial-gradient(circle_at_68%_38%,rgba(251,191,36,0.42),transparent_9%),radial-gradient(circle_at_82%_42%,rgba(253,230,138,0.34),transparent_10%),radial-gradient(circle_at_76%_68%,rgba(245,158,11,0.24),transparent_12%)] dark:block" />
        <div className="absolute inset-0 bg-gradient-to-r from-light-surface/70 via-light-surface/46 to-light-surface/20 dark:from-dark-surface/78 dark:via-dark-surface/58 dark:to-dark-surface/34" />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <div className="lg:col-span-7 flex flex-col gap-gutter-md">
            <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-electric/15 border border-electric/40 text-cyan-accent">
              <Icon name="auto_awesome" className="text-body-sm" />
              <span className="font-label text-label-md">Multi-Criteria Decision Analysis</span>
            </div>

            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
              Perhitungan Keputusan Lebih Terstruktur.
            </h1>

            <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
              Platform kalkulator matematis Entropy-TOPSIS untuk menghitung bobot kriteria secara objektif dari entropi informasi dan menentukan peringkat alternatif terbaik berdasarkan jarak solusi ideal positif dan negatif.
            </p>

            <div className="flex flex-wrap items-center gap-gutter-md pt-2">
              <Link
                to="/input"
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-DEFAULT bg-electric text-light-on-primary font-label transition-transform duration-state-change ease-state-change hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-electric/30"
              >
                <span className="font-label text-label-lg">Mulai Perhitungan</span>
                <Icon name="arrow_forward" className="text-title-md" />
              </Link>
              <Link
                to="/guide"
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-DEFAULT bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-cyan-accent transition-colors"
              >
                <span className="font-label text-label-lg">Pelajari Metode</span>
              </Link>
            </div>
          </div>

          {/* 3D Mathematical Visualization */}
          <div className="lg:col-span-5 flex items-center justify-center">
            <div className="relative w-full max-w-sm aspect-square flex items-center justify-center">
              <div aria-hidden="true" className="animate-orbit absolute inset-4 rounded-full border border-cyan-accent/40" />
              <div aria-hidden="true" className="animate-orbit absolute inset-10 rounded-full border border-violet-accent/40" style={{ animationDirection: 'reverse', animationDuration: '14s' }} />

              <div className="animate-float-3d relative z-10 w-56 p-gutter-lg rounded-xl bg-light-surface-container-high/90 dark:bg-dark-surface-container-high/85 backdrop-blur-xl border border-cyan-accent/50 shadow-2xl shadow-cyan-accent/20 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-label-md text-cyan-accent">A⁺ Ideal Vector</span>
                  <Icon name="3d_rotation" className="text-violet-accent text-title-md" />
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono text-body-sm tabular-nums text-center">
                  {VECTOR_CELLS.map((cls, i) => (
                    <div key={i} className={cls}>
                      {result && idealPlus[i] !== undefined ? fmt(idealPlus[i], 3) : '—'}
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Skor Vᵢ Tertinggi</span>
                  <span className="font-mono text-mono-md font-bold text-benefit tabular-nums">{best ? fmt(best.preference) : '—'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Animated Statistics Cards */}
      <section aria-label="Ringkasan Metrik">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          <ResultCard label="Alternatif Aktif" icon="layers" iconClass="text-cyan-accent" value={m} sub={altSub} />
          <ResultCard label="Kriteria Evaluasi" icon="tune" iconClass="text-violet-accent" value={n} sub={`${benefitCount} Benefit • ${n - benefitCount} Cost`} />
          <ResultCard
            label="Bobot Tertinggi (Wj)"
            icon="balance"
            iconClass="text-electric"
            value={topWeight ? fmt(topWeight.weight) : '—'}
            valueClass="text-cyan-accent"
            sub={topWeight ? topWeight.name : 'Belum dihitung'}
          />
          <ResultCard
            label="Peringkat #1 (Vi)"
            icon="emoji_events"
            iconClass="text-benefit"
            value={best ? fmt(best.preference) : '—'}
            valueClass="text-benefit"
            sub={best ? best.alternative : 'Belum dihitung'}
          />
        </div>
      </section>

      <section className={`p-gutter-lg rounded-xl ${panel}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">Kuesioner Saya</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Kumpulkan respons dan gunakan sebagai matriks perhitungan.</p>
          </div>
          <Link to="/questionnaires" className="inline-flex items-center gap-2 text-cyan-accent font-label"><Icon name="quiz" />Kelola kuesioner</Link>
        </div>
        {questionnaireError ? <ErrorBanner messages={questionnaireError} title="Kuesioner tidak dapat dimuat" /> : questionnaires.length === 0 ? (
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Belum ada kuesioner. Buat satu untuk membagikan formulir kepada responden.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {questionnaires.slice(0, 4).map((questionnaire) => (
              <article key={questionnaire.id} className="p-gutter-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
                <div>
                  <h3 className="font-title text-title-md">{questionnaire.title}</h3>
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{questionnaire.response_count} respons · {questionnaire.question_count} pertanyaan</p>
                </div>
                <div className="flex flex-wrap gap-3 text-body-sm">
                  <Link to={`/survey/${questionnaire.id}`} target="_blank" rel="noreferrer" className="text-cyan-accent underline">Lihat tautan</Link>
                  {questionnaire.can_import
                    ? <Link to={`/input?questionnaireId=${questionnaire.id}`} className="text-cyan-accent underline">Buka Input Data</Link>
                    : <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {questionnaire.response_count < 2 ? 'Perlu minimal 2 respons' : `Batas ${questionnaire.max_alternatives} respons`}
                    </span>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Visual Workflow & 3D Relationship Diagram */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <div className={`lg:col-span-7 p-gutter-lg rounded-xl ${panel} flex flex-col gap-gutter-md`}>
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">Alur Perhitungan Matematis</h2>
            <span className="font-mono text-label-md text-cyan-accent">4 Tahap Terstruktur</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-stretch">
            {STEPS.map((s) => (
              <Link
                key={s.to}
                to={s.to}
                className={`tilt-card h-full p-gutter-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container-high/60 border border-light-outline-variant dark:border-dark-outline-variant ${STEP_TONE[s.tone].hover} flex flex-col gap-2`}
              >
                <div className="flex items-center justify-between">
                  <span className={`font-mono text-label-md ${STEP_TONE[s.tone].text}`}>{s.step}</span>
                  <Icon name={s.icon} className={`${STEP_TONE[s.tone].text} text-title-md`} />
                </div>
                <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">{s.title}</h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{s.text}</p>
              </Link>
            ))}
          </div>
        </div>

        {/* 3D Relationship Visualization: Data -> Criteria -> Ranking */}
        <div className={`lg:col-span-5 p-gutter-lg rounded-xl ${panel} flex flex-col justify-between gap-gutter-md`}>
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">Relasi Data, Kriteria &amp; Ranking</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Proyeksi ruang keputusan 3 dimensi menuju solusi ideal positif.</p>
          </div>
          <div className="relative flex-1 min-h-56 flex items-center justify-center rounded-lg bg-light-surface-container dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md overflow-hidden">
            <svg viewBox="0 0 320 200" className="w-full h-full max-h-52" role="img" aria-label="Diagram 3D hubungan antara Data Matriks, Bobot Kriteria Entropy, dan Peringkat TOPSIS">
              <defs>
                <linearGradient id="flowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#2563EB" />
                  <stop offset="50%" stopColor="#06B6D4" />
                  <stop offset="100%" stopColor="#9D76F8" />
                </linearGradient>
              </defs>
              <path d="M 30 150 L 160 185 L 290 150 L 160 115 Z" fill="none" stroke="currentColor" className="text-light-outline-variant dark:text-dark-outline-variant" strokeWidth="1" strokeDasharray="4 4" />
              <path d="M 65 110 C 110 60, 130 60, 160 95" fill="none" stroke="url(#flowGrad)" strokeWidth="2.5" />
              <path d="M 160 95 C 195 125, 220 125, 255 75" fill="none" stroke="url(#flowGrad)" strokeWidth="2.5" />
              <g transform="translate(65, 110)">
                <circle r="22" fill="#2563EB" fillOpacity="0.2" stroke="#2563EB" strokeWidth="2" />
                <text y="4" textAnchor="middle" fill="currentColor" className="font-mono text-label-md fill-light-on-surface dark:fill-dark-on-surface">Xᵢⱼ</text>
                <text y="38" textAnchor="middle" fill="currentColor" className="font-label text-body-sm fill-light-on-surface-variant dark:fill-dark-on-surface-variant">Matriks</text>
              </g>
              <g transform="translate(160, 95)">
                <circle r="24" fill="#06B6D4" fillOpacity="0.2" stroke="#06B6D4" strokeWidth="2" />
                <text y="4" textAnchor="middle" fill="currentColor" className="font-mono text-label-md fill-light-on-surface dark:fill-dark-on-surface">Wⱼ</text>
                <text y="40" textAnchor="middle" fill="currentColor" className="font-label text-body-sm fill-light-on-surface-variant dark:fill-dark-on-surface-variant">Entropy</text>
              </g>
              <g transform="translate(255, 75)">
                <circle r="26" fill="#10B981" fillOpacity="0.2" stroke="#10B981" strokeWidth="2" />
                <text y="4" textAnchor="middle" fill="currentColor" className="font-mono text-label-md fill-light-on-surface dark:fill-dark-on-surface">Vᵢ</text>
                <text y="42" textAnchor="middle" fill="currentColor" className="font-label text-body-sm fill-light-on-surface-variant dark:fill-dark-on-surface-variant">Ranking</text>
              </g>
            </svg>
          </div>
          <div className="flex items-center justify-between text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span>Objektivitas Bobot: 100%</span>
            <span className="font-mono text-cyan-accent">A⁺ → A⁻ Euclidean</span>
          </div>
        </div>
      </section>
    </main>
  );
}

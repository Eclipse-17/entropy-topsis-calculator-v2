import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { ErrorBanner } from '../components/Notices';
import { getPublicQuestionnaire, submitQuestionnaireResponse } from '../services/api';
import { panel, primaryBtn } from '../utils/styles';

const fieldClass = 'w-full px-3 py-2.5 rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface focus:border-cyan-accent focus:ring-2 focus:ring-cyan-accent/30';

function AnswerField({ question, value, onChange }) {
  if (question.response_type === 'text') {
    return question.is_alternative ? (
      <input
        required
        type="text"
        maxLength={120}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Contoh: Laptop untuk kebutuhan kuliah"
        className={fieldClass}
      />
    ) : (
      <textarea required maxLength={2000} rows={4} value={value ?? ''} onChange={(event) => onChange(event.target.value)} className={fieldClass} />
    );
  }
  if (question.response_type === 'choice') {
    return (
      <select required value={value ?? ''} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
        <option value="">Pilih jawaban</option>
        {question.options.map((option) => (
          <option key={option.label} value={option.score}>{option.label} · skor {option.score}</option>
        ))}
      </select>
    );
  }
  return (
    <input required type="number" min="0" step="any" inputMode="decimal" value={value ?? ''} onChange={(event) => onChange(event.target.value)} placeholder="Masukkan nilai angka" className={fieldClass} />
  );
}

export default function PublicSurvey() {
  const { questionnaireId } = useParams();
  const [questionnaire, setQuestionnaire] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setQuestionnaire(null);
    setAnswers({});
    setError('');
    setSubmitted(false);
    getPublicQuestionnaire(questionnaireId)
      .then((data) => {
        if (active) setQuestionnaire(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [questionnaireId]);

  const questions = questionnaire?.questions ?? [];
  const alternativeQuestion = questions.find((question) => question.is_alternative);
  const criteriaQuestions = questions.filter((question) => question.is_criterion);
  const additionalQuestions = questions.filter((question) => !question.is_alternative && !question.is_criterion);
  const answeredCount = useMemo(
    () => questions.filter((question) => String(answers[question.id] ?? '').trim() !== '').length,
    [answers, questions]
  );

  function renderQuestion(question, index, subtitle) {
    return (
      <div key={question.id} className="p-gutter-md rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-mono text-label-sm text-cyan-accent">{subtitle || `PERTANYAAN ${index + 1}`}</p>
            <h3 className="mt-1 font-title text-title-md">{question.prompt}</h3>
          </div>
          {question.is_criterion && (
            <span className={`px-2.5 py-1 rounded-full text-label-sm border ${question.criterion_type === 'cost' ? 'text-cost border-cost/40 bg-cost/10' : 'text-benefit border-benefit/40 bg-benefit/10'}`}>
              {question.criterion_type === 'cost' ? 'Cost · lebih rendah lebih baik' : 'Benefit · lebih tinggi lebih baik'}
            </span>
          )}
        </div>
        <AnswerField
          question={question}
          value={answers[question.id]}
          onChange={(value) => setAnswers((current) => ({ ...current, [question.id]: value }))}
        />
        {question.response_type === 'choice' && (
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Pilihan akan dikonversi ke skor angka yang telah ditetapkan pembuat kuesioner.
          </p>
        )}
      </div>
    );
  }

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const normalizedAnswers = Object.fromEntries(
        questions.map((question) => {
          const value = answers[question.id];
          return [question.id, question.response_type === 'text' ? value : Number(value)];
        })
      );
      await submitQuestionnaireResponse(questionnaireId, { answers: normalizedAnswers });
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen p-gutter-md md:p-gutter-xl bg-light-background dark:bg-dark-background">
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_18%_8%,rgba(6,182,212,0.12),transparent_35%),radial-gradient(ellipse_at_85%_82%,rgba(157,118,248,0.10),transparent_38%)]" />
      <div className="relative w-full max-w-3xl mx-auto flex flex-col gap-gutter-md">
        {loading ? (
          <section className={`p-gutter-xl rounded-xl ${panel}`} role="status">Memuat kuesioner…</section>
        ) : submitted ? (
          <section className={`p-gutter-xl rounded-xl ${panel} flex flex-col items-center text-center gap-3`}>
            <div className="w-16 h-16 rounded-full bg-benefit/15 border border-benefit/40 flex items-center justify-center">
              <Icon name="task_alt" className="text-4xl text-benefit" />
            </div>
            <h1 className="font-headline text-headline-md">Terima kasih atas partisipasi Anda</h1>
            <p className="max-w-prose font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Jawaban untuk <strong>{questionnaire?.title}</strong> sudah tersimpan. Anda dapat menutup halaman ini.
            </p>
          </section>
        ) : questionnaire ? (
          <>
            <header className={`p-gutter-lg md:p-gutter-xl rounded-xl ${panel}`}>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-accent/15 border border-cyan-accent/40 text-cyan-accent font-label text-label-sm">
                <Icon name="fact_check" />FORMULIR PENILAIAN
              </div>
              <h1 className="mt-4 font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">{questionnaire.title}</h1>
              {questionnaire.description ? (
                <p className="mt-3 whitespace-pre-line font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{questionnaire.description}</p>
              ) : (
                <p className="mt-3 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Isi setiap bagian dengan cermat. Data yang Anda kirim akan digunakan untuk membandingkan alternatif berdasarkan kriteria yang tersedia.
                </p>
              )}
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container">
                  <span className="block font-mono text-title-md text-cyan-accent">{questions.length}</span>
                  <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">pertanyaan</span>
                </div>
                <div className="p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container">
                  <span className="block font-mono text-title-md text-violet-accent">{answeredCount}/{questions.length}</span>
                  <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">sudah diisi</span>
                </div>
              </div>
              <div className="mt-3 h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden" aria-hidden="true">
                <div className="h-full bg-cyan-accent transition-[width]" style={{ width: `${questions.length ? (answeredCount / questions.length) * 100 : 0}%` }} />
              </div>
            </header>

            {error && <ErrorBanner messages={error} title="Jawaban belum terkirim" onDismiss={() => setError('')} />}
            <form onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
              <section className={`p-gutter-lg rounded-xl ${panel} flex flex-col gap-gutter-md`}>
                <div>
                  <p className="font-mono text-label-sm text-cyan-accent">BAGIAN 1</p>
                  <h2 className="mt-1 font-headline text-headline-sm">Alternatif yang dinilai</h2>
                  <p className="mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Masukkan satu nama laptop atau alternatif. Nama ini akan menjadi label respons Anda.</p>
                </div>
                {alternativeQuestion
                  ? renderQuestion(alternativeQuestion, 0, 'NAMA ALTERNATIF')
                  : <ErrorBanner messages="Pertanyaan nama alternatif belum tersedia." />}
              </section>

              {criteriaQuestions.length > 0 && (
                <section className={`p-gutter-lg rounded-xl ${panel} flex flex-col gap-gutter-md`}>
                  <div>
                    <p className="font-mono text-label-sm text-violet-accent">BAGIAN 2</p>
                    <h2 className="mt-1 font-headline text-headline-sm">Penilaian kriteria</h2>
                    <p className="mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Berikan nilai sesuai informasi yang Anda ketahui. Pertanyaan berlabel Benefit atau Cost akan digunakan dalam perhitungan.</p>
                  </div>
                  {criteriaQuestions.map((question, index) => renderQuestion(question, index, `KRITERIA ${index + 1} · ${question.name.toUpperCase()}`))}
                </section>
              )}

              {additionalQuestions.length > 0 && (
                <section className={`p-gutter-lg rounded-xl ${panel} flex flex-col gap-gutter-md`}>
                  <div>
                    <p className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">BAGIAN 3</p>
                    <h2 className="mt-1 font-headline text-headline-sm">Pertanyaan tambahan</h2>
                    <p className="mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Jawaban ini dicatat bersama respons, tetapi tidak menjadi kriteria perhitungan.</p>
                  </div>
                  {additionalQuestions.map((question, index) => renderQuestion(question, index, `PERTANYAAN TAMBAHAN ${index + 1}`))}
                </section>
              )}

              <div className={`p-gutter-md rounded-xl ${panel} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Pastikan seluruh pertanyaan wajib sudah diisi sebelum mengirim.</p>
                <button type="submit" disabled={busy || !alternativeQuestion || criteriaQuestions.length === 0} className={`${primaryBtn} justify-center`}>
                  <Icon name={busy ? 'progress_activity' : 'send'} className={busy ? 'et-spin' : ''} />
                  {busy ? 'Mengirim jawaban…' : 'Kirim jawaban'}
                </button>
              </div>
            </form>
          </>
        ) : (
          <section className={`p-gutter-xl rounded-xl ${panel} flex flex-col items-start gap-4`}>
            {error && <ErrorBanner messages={error} title="Kuesioner tidak tersedia" />}
            <Link to="/" className={primaryBtn}>Kembali</Link>
          </section>
        )}
      </div>
    </main>
  );
}

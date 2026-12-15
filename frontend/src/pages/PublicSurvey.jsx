import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { ErrorBanner } from '../components/Notices';
import { getPublicQuestionnaire, submitQuestionnaireResponse } from '../services/api';
import { panel, primaryBtn } from '../utils/styles';

export default function PublicSurvey() {
  const { questionnaireId } = useParams();
  const [questionnaire, setQuestionnaire] = useState(null);
  const [laptopName, setLaptopName] = useState('');
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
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

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const normalizedAnswers = Object.fromEntries(
        questionnaire.questions.map((question) => {
          const value = answers[question.id];
          return [question.id, question.response_type === 'text' ? value : Number(value)];
        })
      );
      await submitQuestionnaireResponse(questionnaireId, { laptop_name: laptopName, answers: normalizedAnswers });
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen p-gutter-lg flex items-center justify-center bg-light-background dark:bg-dark-background">
      <section className={`w-full max-w-3xl p-gutter-lg md:p-gutter-xl rounded-xl ${panel}`}>
        {loading ? <p role="status">Memuat kuesioner…</p> : submitted ? (
          <div className="text-center flex flex-col items-center gap-3">
            <Icon name="task_alt" className="text-5xl text-benefit" />
            <h1 className="font-headline text-headline-md">Terima kasih!</h1>
            <p className="font-body text-body-md">Jawaban Anda sudah tersimpan.</p>
          </div>
        ) : questionnaire ? (
          <>
            <h1 className="font-headline text-headline-lg">{questionnaire.title}</h1>
            {questionnaire.description && <p className="mt-2 mb-6 text-light-on-surface-variant dark:text-dark-on-surface-variant">{questionnaire.description}</p>}
            {error && <div className="my-4"><ErrorBanner messages={error} title="Jawaban belum terkirim" onDismiss={() => setError('')} /></div>}
            <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-5">
              <label className="flex flex-col gap-1">
                <span className="font-label">Nama laptop / alternatif</span>
                <input required maxLength={120} value={laptopName} onChange={(event) => setLaptopName(event.target.value)} placeholder="Masukkan nama laptop" className="px-3 py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant" />
              </label>
              {questionnaire.questions.map((question, index) => (
                <label key={question.id} className="flex flex-col gap-1">
                  <span className="font-label">{index + 1}. {question.prompt}</span>
                  {question.response_type === 'text' ? (
                    <textarea required maxLength={2000} rows={3} value={answers[question.id] ?? ''} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant" />
                  ) : question.response_type === 'choice' ? (
                    <select required value={answers[question.id] ?? ''} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} className="px-3 py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                      <option value="">Pilih jawaban</option>
                      {question.options.map((option) => <option key={option.label} value={option.score}>{option.label} — skor {option.score}</option>)}
                    </select>
                  ) : (
                    <input required type="number" min="0" step="any" value={answers[question.id] ?? ''} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} className="px-3 py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant" />
                  )}
                  {question.response_type === 'text' && <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Jawaban teks akan terlihat di matriks dan tidak dipakai dalam perhitungan.</span>}
                </label>
              ))}
              <button type="submit" disabled={busy} className={`${primaryBtn} self-start`}><Icon name={busy ? 'progress_activity' : 'send'} className={busy ? 'et-spin' : ''} />{busy ? 'Mengirim…' : 'Kirim jawaban'}</button>
            </form>
          </>
        ) : (
          <div className="flex flex-col items-start gap-4">
            {error && <ErrorBanner messages={error} title="Kuesioner tidak tersedia" />}
            <Link to="/login" className={primaryBtn}>Masuk ke aplikasi</Link>
          </div>
        )}
      </section>
    </main>
  );
}

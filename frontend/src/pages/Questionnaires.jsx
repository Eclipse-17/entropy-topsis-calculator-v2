import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { ErrorBanner } from '../components/Notices';
import { getQuestionnaires, createQuestionnaire } from '../services/api';
import { panel, primaryBtn, secondaryBtn } from '../utils/styles';

const newQuestion = () => ({
  name: '',
  prompt: '',
  response_type: 'number',
  criterion_type: 'benefit',
  options: [
    { label: 'Sangat baik', score: '5' },
    { label: 'Baik', score: '4' },
  ],
});

export default function Questionnaires() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [questions, setQuestions] = useState([newQuestion()]);
  const [copied, setCopied] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await getQuestionnaires());
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  function updateQuestion(index, patch) {
    setQuestions((current) => current.map((question, i) => (i === index ? { ...question, ...patch } : question)));
  }

  function updateOption(questionIndex, optionIndex, patch) {
    setQuestions((current) => current.map((question, i) => i !== questionIndex ? question : ({
      ...question,
      options: question.options.map((option, j) => j === optionIndex ? { ...option, ...patch } : option),
    })));
  }

  async function onCreate(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setCreated(null);
    try {
      const payload = {
        title,
        description,
        questions: questions.map((question) => ({
          ...question,
          options: question.response_type === 'choice'
            ? question.options.map((option) => ({ label: option.label, score: Number(option.score) }))
            : [],
        })),
      };
      setCreated(await createQuestionnaire(payload));
      setTitle('');
      setDescription('');
      setQuestions([newQuestion()]);
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/survey/${created.id}`);
      setCopied(true);
    } catch {
      setCopied(false);
      setError('Tautan tidak dapat disalin otomatis. Silakan salin tautan yang ditampilkan.');
    }
  }

  return (
    <main className="flex-1 p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">Kuesioner</h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Buat tautan publik untuk mengumpulkan penilaian, lalu buka respons sebagai matriks Input Data.
        </p>
      </header>
      {error && <ErrorBanner messages={error} title="Kuesioner gagal diproses" onDismiss={() => setError('')} />}
      {created && (
        <section className={`p-gutter-md rounded-xl ${panel}`} role="status">
          <h2 className="font-title text-title-lg mb-2">Kuesioner berhasil dibuat</h2>
          <p className="font-body text-body-sm mb-3">Bagikan tautan ini kepada responden:</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input readOnly value={`${window.location.origin}/survey/${created.id}`} className="min-w-0 flex-1 px-3 py-2 rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" aria-label="Tautan publik kuesioner" />
            <button type="button" onClick={copyLink} className={secondaryBtn}><Icon name="content_copy" />{copied ? 'Tersalin' : 'Salin tautan'}</button>
            <Link to={`/survey/${created.id}`} target="_blank" rel="noreferrer" className={primaryBtn}>Lihat halaman publik</Link>
          </div>
        </section>
      )}

      <section className={`p-gutter-lg rounded-xl ${panel}`}>
        <h2 className="font-title text-title-lg mb-4">Buat kuesioner baru</h2>
        <form onSubmit={onCreate} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md">Judul</span>
            <input required minLength={3} maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className="w-full px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md">Deskripsi (opsional)</span>
            <textarea maxLength={600} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} className="w-full px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant" />
          </label>

          {questions.map((question, index) => (
            <fieldset key={index} className="p-gutter-md rounded-lg border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
              <legend className="px-2 font-label">Pertanyaan {index + 1}</legend>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Nama kriteria</span>
                  <input required minLength={2} maxLength={100} value={question.name} onChange={(event) => updateQuestion(index, { name: event.target.value })} placeholder="mis. Harga" className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Jenis jawaban</span>
                  <select value={question.response_type} onChange={(event) => updateQuestion(index, { response_type: event.target.value })} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                    <option value="number">Angka</option>
                    <option value="choice">Pilihan dengan skor</option>
                    <option value="text">Teks</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Tipe kriteria</span>
                  <select value={question.criterion_type} onChange={(event) => updateQuestion(index, { criterion_type: event.target.value })} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                    <option value="benefit">Benefit (maksimum)</option>
                    <option value="cost">Cost (minimum)</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Pertanyaan untuk responden</span>
                  <input required minLength={3} maxLength={300} value={question.prompt} onChange={(event) => updateQuestion(index, { prompt: event.target.value })} placeholder="Tuliskan pertanyaan" className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant" />
                </label>
              </div>
              {question.response_type === 'choice' && (
                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-sm">Opsi dan skor</span>
                  {question.options.map((option, optionIndex) => (
                    <div key={optionIndex} className="flex gap-2">
                      <input required maxLength={100} value={option.label} onChange={(event) => updateOption(index, optionIndex, { label: event.target.value })} aria-label={`Label opsi ${optionIndex + 1}`} placeholder="Label opsi" className="min-w-0 flex-1 px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant" />
                      <input required type="number" min="0" step="any" value={option.score} onChange={(event) => updateOption(index, optionIndex, { score: event.target.value })} aria-label={`Skor opsi ${optionIndex + 1}`} placeholder="Skor" className="w-28 px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant" />
                      <button type="button" disabled={question.options.length <= 2} onClick={() => updateQuestion(index, { options: question.options.filter((_, i) => i !== optionIndex) })} className="px-2 text-cost disabled:opacity-40" aria-label="Hapus opsi"><Icon name="close" /></button>
                    </div>
                  ))}
                  <button type="button" disabled={question.options.length >= 20} onClick={() => updateQuestion(index, { options: [...question.options, { label: '', score: '' }] })} className="self-start text-cyan-accent font-label text-label-sm">+ Tambah opsi</button>
                </div>
              )}
              {questions.length > 1 && <button type="button" onClick={() => setQuestions((current) => current.filter((_, i) => i !== index))} className="self-start text-cost font-label text-label-sm">Hapus pertanyaan</button>}
            </fieldset>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={questions.length >= 50} onClick={() => setQuestions((current) => [...current, newQuestion()])} className={secondaryBtn}><Icon name="add" />Tambah pertanyaan</button>
            <button type="submit" disabled={busy} className={primaryBtn}><Icon name={busy ? 'progress_activity' : 'add_link'} className={busy ? 'et-spin' : ''} />{busy ? 'Menyimpan…' : 'Buat dan dapatkan tautan'}</button>
          </div>
        </form>
      </section>

      <section className={`p-gutter-lg rounded-xl ${panel}`}>
        <h2 className="font-title text-title-lg mb-3">Kuesioner saya</h2>
        {loading ? <p role="status">Memuat kuesioner…</p> : items.length === 0 ? <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Belum ada kuesioner yang dibuat.</p> : (
          <ul className="divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
            {items.map((item) => (
              <li key={item.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-title text-title-md">{item.title}</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{item.response_count} respons · {item.question_count} pertanyaan</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to={`/survey/${item.id}`} target="_blank" rel="noreferrer" className={secondaryBtn}>Lihat tautan</Link>
                  {item.can_import
                    ? <Link to={`/input?questionnaireId=${item.id}`} className={primaryBtn}>Buka Input Data</Link>
                    : <button type="button" disabled className={`${secondaryBtn} opacity-60`} title={`Input Data memerlukan 2 sampai ${item.max_alternatives} respons`}>
                      {item.response_count < 2 ? 'Input Data (min. 2 respons)' : `Batas ${item.max_alternatives} respons`}
                    </button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { ErrorBanner } from '../components/Notices';
import { createQuestionnaire, getQuestionnaire, getQuestionnaires, updateQuestionnaire } from '../services/api';
import { panel, primaryBtn, secondaryBtn } from '../utils/styles';

const makeKey = () => `question-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const defaultOptions = () => [
  { label: 'Sangat baik', score: '5' },
  { label: 'Baik', score: '4' },
];
const newAlternativeQuestion = () => ({
  clientKey: makeKey(),
  name: 'Nama Laptop',
  prompt: 'Tuliskan nama laptop yang Anda nilai',
  response_type: 'text',
  criterion_type: 'benefit',
  is_alternative: true,
  is_criterion: false,
  options: [],
});
const newCriterionQuestion = () => ({
  clientKey: makeKey(),
  name: 'Harga',
  prompt: 'Berapa harga laptop tersebut?',
  response_type: 'number',
  criterion_type: 'cost',
  is_alternative: false,
  is_criterion: true,
  options: [],
});
const newQuestion = () => ({
  clientKey: makeKey(),
  name: '',
  prompt: '',
  response_type: 'number',
  criterion_type: 'benefit',
  is_alternative: false,
  is_criterion: true,
  options: [],
});
const initialQuestions = () => [newAlternativeQuestion(), newCriterionQuestion()];

const fieldClass = 'w-full px-3 py-2.5 rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface';

export default function Questionnaires() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [questions, setQuestions] = useState(initialQuestions);
  const [editingId, setEditingId] = useState(null);
  const [editResponseCount, setEditResponseCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const hasAlternative = questions.some((question) => question.is_alternative);
  const lockedSchema = Boolean(editingId && editResponseCount > 0);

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

  function changeResponseType(index, responseType) {
    const question = questions[index];
    if (question.is_alternative || lockedSchema) return;
    updateQuestion(index, {
      response_type: responseType,
      is_criterion: responseType === 'text' ? false : question.is_criterion,
      options: responseType === 'choice'
        ? (question.options.length >= 2 ? question.options : defaultOptions())
        : [],
    });
  }

  function toggleAlternative(index, checked) {
    if (lockedSchema) return;
    setQuestions((current) => current.map((question, i) => {
      if (i !== index && checked) return { ...question, is_alternative: false };
      if (i !== index) return question;
      return {
        ...question,
        is_alternative: checked,
        is_criterion: checked ? false : question.is_criterion,
        response_type: checked ? 'text' : question.response_type,
        options: checked ? [] : question.options,
      };
    }));
  }

  function toggleCriterion(index, checked) {
    const question = questions[index];
    if (lockedSchema || question.response_type === 'text' || question.is_alternative) return;
    updateQuestion(index, { is_criterion: checked });
  }

  function updateOption(questionIndex, optionIndex, patch) {
    setQuestions((current) => current.map((question, i) => i !== questionIndex ? question : ({
      ...question,
      options: question.options.map((option, j) => j === optionIndex ? { ...option, ...patch } : option),
    })));
  }

  function resetEditor() {
    setTitle('');
    setDescription('');
    setQuestions(initialQuestions());
    setEditingId(null);
    setEditResponseCount(0);
  }

  async function beginEdit(id) {
    setBusy(true);
    setError('');
    setNotice(null);
    try {
      const questionnaire = await getQuestionnaire(id);
      setTitle(questionnaire.title);
      setDescription(questionnaire.description);
      setQuestions(questionnaire.questions.map((question) => ({
        ...question,
        clientKey: question.id,
        options: question.options.map((option) => ({ ...option, score: String(option.score) })),
      })));
      setEditingId(id);
      setEditResponseCount(questionnaire.response_count);
      setCopied(false);
      document.getElementById('questionnaire-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function onSave(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice(null);
    try {
      const payload = {
        title,
        description,
        questions: questions.map((question) => ({
          id: question.id ?? null,
          name: question.name,
          prompt: question.prompt,
          response_type: question.response_type,
          criterion_type: question.criterion_type,
          is_alternative: question.is_alternative,
          is_criterion: question.is_criterion,
          options: question.response_type === 'choice'
            ? question.options.map((option) => ({ label: option.label, score: Number(option.score) }))
            : [],
        })),
      };
      const saved = editingId
        ? await updateQuestionnaire(editingId, payload)
        : await createQuestionnaire(payload);
      setNotice({
        id: saved.id,
        title: saved.title,
        message: editingId ? 'Perubahan kuesioner berhasil disimpan.' : 'Kuesioner berhasil dibuat.',
      });
      resetEditor();
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function copyLink(id) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/survey/${id}`);
      setCopied(true);
    } catch {
      setCopied(false);
      setError('Tautan tidak dapat disalin otomatis. Silakan salin tautan yang ditampilkan.');
    }
  }

  return (
    <main className="flex-1 p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
      <header className={`p-gutter-lg md:p-gutter-xl rounded-xl ${panel}`}>
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-lg bg-cyan-accent/15 border border-cyan-accent/40 flex items-center justify-center shrink-0">
            <Icon name="quiz" className="text-cyan-accent text-headline-md" />
          </div>
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">Kuesioner Penilaian</h1>
            <p className="mt-1 max-w-3xl font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Susun pertanyaan nama alternatif dan kriteria penilaian, bagikan formulir kepada responden, lalu hitung hasilnya dari respons yang masuk.
            </p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            ['1', 'Buat pertanyaan', 'Tentukan satu pertanyaan nama alternatif dan kriteria yang akan dihitung.'],
            ['2', 'Bagikan tautan', 'Responden dapat mengisi formulir publik tanpa membuat akun.'],
            ['3', 'Hitung hasil', 'Respons menjadi baris alternatif dan langsung dihitung dengan Entropy-TOPSIS.'],
          ].map(([step, heading, text]) => (
            <div key={step} className="p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container">
              <span className="font-mono text-cyan-accent">{step}.</span>
              <h2 className="mt-1 font-label text-label-lg">{heading}</h2>
              <p className="mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{text}</p>
            </div>
          ))}
        </div>
      </header>

      {error && <ErrorBanner messages={error} title="Kuesioner gagal diproses" onDismiss={() => setError('')} />}
      {notice && (
        <section className={`p-gutter-md rounded-xl ${panel} flex flex-col gap-3`} role="status">
          <div className="flex items-center gap-2 text-benefit"><Icon name="task_alt" />{notice.message}</div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input readOnly value={`${window.location.origin}/survey/${notice.id}`} className={`${fieldClass} min-w-0 flex-1`} aria-label="Tautan publik kuesioner" />
            <button type="button" onClick={() => copyLink(notice.id)} className={secondaryBtn}><Icon name="content_copy" />{copied ? 'Tersalin' : 'Salin tautan'}</button>
            <Link to={`/survey/${notice.id}`} target="_blank" rel="noreferrer" className={primaryBtn}>Lihat halaman publik</Link>
          </div>
        </section>
      )}

      <section id="questionnaire-editor" className={`p-gutter-lg md:p-gutter-xl rounded-xl ${panel}`}>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            <h2 className="font-headline text-headline-md">{editingId ? 'Edit Kuesioner' : 'Buat Kuesioner Baru'}</h2>
            <p className="mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Lengkapi informasi dan tandai fungsi setiap pertanyaan. Formulir publik akan mengikuti susunan pertanyaan di bawah ini.
            </p>
          </div>
          {editingId && <button type="button" onClick={resetEditor} className={secondaryBtn}><Icon name="close" />Batal edit</button>}
        </div>

        {lockedSchema && (
          <div role="status" className="mb-5 p-3 rounded-lg bg-warning/15 border border-warning/40 text-body-sm">
            Kuesioner sudah memiliki {editResponseCount} respons. Judul, teks pertanyaan, label opsi, dan Benefit/Cost dapat diedit; susunan, jenis jawaban, peran, serta skor opsi dikunci agar jawaban lama tetap konsisten.
          </div>
        )}

        <form onSubmit={onSave} className="flex flex-col gap-gutter-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Judul kuesioner</span>
              <input required minLength={3} maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Contoh: Penilaian Laptop untuk Mahasiswa" className={fieldClass} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Deskripsi dan petunjuk pengisian</span>
              <textarea maxLength={1200} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Jelaskan tujuan survei, cara memberi penilaian, dan informasi yang perlu diketahui responden." className={fieldClass} />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-title text-title-lg">Susunan Pertanyaan</h3>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Harus ada tepat satu alternatif dan minimal satu kriteria angka/pilihan.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-cyan-accent/15 text-cyan-accent font-label text-label-sm">
              {questions.filter((question) => question.is_criterion).length} kriteria dipilih
            </span>
          </div>

          <div className="flex flex-col gap-4">
            {questions.map((question, index) => (
              <fieldset key={question.clientKey} className="p-gutter-md md:p-gutter-lg rounded-xl border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-4">
                <legend className="px-2 font-label text-label-lg">
                  {question.is_alternative ? 'Alternatif' : question.is_criterion ? 'Kriteria' : 'Pertanyaan tambahan'} {index + 1}
                </legend>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm">{question.is_alternative ? 'Nama field alternatif' : 'Nama pertanyaan/kriteria'}</span>
                    <input required minLength={2} maxLength={100} value={question.name} onChange={(event) => updateQuestion(index, { name: event.target.value })} placeholder={question.is_alternative ? 'Nama Laptop' : 'Contoh: Harga'} className={fieldClass} />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm">Teks yang dilihat responden</span>
                    <input required minLength={3} maxLength={300} value={question.prompt} onChange={(event) => updateQuestion(index, { prompt: event.target.value })} placeholder="Tuliskan pertanyaan dengan jelas" className={fieldClass} />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm">Jenis jawaban</span>
                    <select value={question.response_type} disabled={question.is_alternative || lockedSchema} onChange={(event) => changeResponseType(index, event.target.value)} className={fieldClass}>
                      {question.is_alternative
                        ? <option value="text">Teks (nama alternatif)</option>
                        : <><option value="number">Angka</option><option value="choice">Pilihan dengan skor</option><option value="text">Teks</option></>}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm">Tipe perhitungan</span>
                    <select value={question.criterion_type} disabled={!question.is_criterion || lockedSchema} onChange={(event) => updateQuestion(index, { criterion_type: event.target.value })} className={fieldClass}>
                      <option value="benefit">Benefit — nilai lebih tinggi lebih baik</option>
                      <option value="cost">Cost — nilai lebih rendah lebih baik</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className={`flex items-start gap-3 p-3 rounded-lg border ${question.is_alternative ? 'border-cyan-accent bg-cyan-accent/10' : 'border-light-outline-variant dark:border-dark-outline-variant'} ${lockedSchema ? 'opacity-70' : ''}`}>
                    <input
                      type="checkbox"
                      checked={question.is_alternative}
                      disabled={lockedSchema || (!question.is_alternative && hasAlternative)}
                      onChange={(event) => toggleAlternative(index, event.target.checked)}
                      className="mt-1 rounded border-light-outline-variant text-cyan-accent focus:ring-cyan-accent"
                    />
                    <span>
                      <span className="block font-label text-label-md">Jadikan nama alternatif</span>
                      <span className="block mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Hanya satu pertanyaan boleh dipilih. Jawabannya menjadi nama baris laptop pada matriks.
                      </span>
                    </span>
                  </label>
                  <label className={`flex items-start gap-3 p-3 rounded-lg border ${question.is_criterion ? 'border-violet-accent bg-violet-accent/10' : 'border-light-outline-variant dark:border-dark-outline-variant'} ${question.response_type === 'text' || question.is_alternative || lockedSchema ? 'opacity-70' : ''}`}>
                    <input
                      type="checkbox"
                      checked={question.is_criterion}
                      disabled={question.response_type === 'text' || question.is_alternative || lockedSchema}
                      onChange={(event) => toggleCriterion(index, event.target.checked)}
                      className="mt-1 rounded border-light-outline-variant text-violet-accent focus:ring-violet-accent"
                    />
                    <span>
                      <span className="block font-label text-label-md">Jadikan kriteria perhitungan</span>
                      <span className="block mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Hanya jawaban angka atau pilihan berskor yang bisa dihitung. Pertanyaan teks tidak dapat dipilih.
                      </span>
                    </span>
                  </label>
                </div>

                {question.response_type === 'choice' && (
                  <div className="p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container flex flex-col gap-3">
                    <div>
                      <h4 className="font-label text-label-md">Opsi jawaban dan skor</h4>
                      <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Skor inilah yang dimasukkan ke matriks perhitungan.</p>
                    </div>
                    {question.options.map((option, optionIndex) => (
                      <div key={optionIndex} className="flex flex-col sm:flex-row gap-2">
                        <input required maxLength={100} value={option.label} onChange={(event) => updateOption(index, optionIndex, { label: event.target.value })} aria-label={`Label opsi ${optionIndex + 1}`} placeholder="Contoh: Sangat baik" className={`${fieldClass} min-w-0 flex-1`} />
                        <input required type="number" min="0" step="any" disabled={lockedSchema} value={option.score} onChange={(event) => updateOption(index, optionIndex, { score: event.target.value })} aria-label={`Skor opsi ${optionIndex + 1}`} placeholder="Skor" className={`${fieldClass} sm:w-36 disabled:opacity-60`} />
                        <button type="button" disabled={question.options.length <= 2 || lockedSchema} onClick={() => updateQuestion(index, { options: question.options.filter((_, i) => i !== optionIndex) })} className="px-3 py-2 text-cost disabled:opacity-40" aria-label="Hapus opsi"><Icon name="delete" /></button>
                      </div>
                    ))}
                    <button type="button" disabled={question.options.length >= 20 || lockedSchema} onClick={() => updateQuestion(index, { options: [...question.options, { label: '', score: '' }] })} className="self-start text-cyan-accent font-label text-label-sm">+ Tambah opsi</button>
                  </div>
                )}

                {questions.length > 2 && (
                  <button type="button" disabled={lockedSchema} onClick={() => setQuestions((current) => current.filter((_, i) => i !== index))} className="self-start text-cost font-label text-label-sm disabled:opacity-40">
                    <Icon name="delete" /> Hapus pertanyaan
                  </button>
                )}
              </fieldset>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={questions.length >= 50 || lockedSchema} onClick={() => setQuestions((current) => [...current, newQuestion()])} className={secondaryBtn}>
              <Icon name="add" />Tambah pertanyaan
            </button>
            <button type="submit" disabled={busy} className={primaryBtn}>
              <Icon name={busy ? 'progress_activity' : editingId ? 'save' : 'add_link'} className={busy ? 'et-spin' : ''} />
              {busy ? 'Menyimpan…' : editingId ? 'Simpan perubahan' : 'Buat dan dapatkan tautan'}
            </button>
          </div>
        </form>
      </section>

      <section className={`p-gutter-lg md:p-gutter-xl rounded-xl ${panel}`}>
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="font-headline text-headline-md">Kuesioner Saya</h2>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Lihat tautan, edit pertanyaan, atau olah respons menjadi perhitungan.</p>
          </div>
          <button type="button" onClick={refresh} disabled={loading} className={secondaryBtn}><Icon name="refresh" />Muat ulang</button>
        </div>
        {loading ? <p role="status">Memuat kuesioner…</p> : items.length === 0 ? <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Belum ada kuesioner. Gunakan formulir di atas untuk membuat kuesioner pertama Anda.</p> : (
          <ul className="divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
            {items.map((item) => (
              <li key={item.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-title text-title-lg">{item.title}</h3>
                  {item.description && <p className="mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{item.description}</p>}
                  <p className="mt-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{item.response_count} respons · {item.criteria_count} kriteria · {item.question_count} pertanyaan total</p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button type="button" onClick={() => beginEdit(item.id)} disabled={busy} className={secondaryBtn}><Icon name="edit" />Edit</button>
                  <button type="button" onClick={() => copyLink(item.id)} className={secondaryBtn}><Icon name="content_copy" />{copied ? 'Tersalin' : 'Salin tautan'}</button>
                  <Link to={`/survey/${item.id}`} target="_blank" rel="noreferrer" className={secondaryBtn}>Pratinjau</Link>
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

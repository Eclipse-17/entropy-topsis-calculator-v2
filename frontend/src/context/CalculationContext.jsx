import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../services/api';
import { addAlternative, addCriterion, buildPayload, createForm, formFromImport, removeAlternative, removeCriterion, validateForm } from '../utils/inputModel';
import { SAMPLE_DATASET } from '../utils/sampleData';

const CalculationContext = createContext(null);
const DRAFT_KEY = 'et-form-draft';

function loadDraft() {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d?.alternatives?.length && d?.criteria?.length && Array.isArray(d.values)) return d;
    }
  } catch {
    /* abaikan */
  }
  return createForm();
}

export function CalculationProvider({ children }) {
  const [form, setForm] = useState(loadDraft);
  const [result, setResult] = useState(null); // respons API terakhir yang sukses
  const [resultPayload, setResultPayload] = useState(null); // payload yang menghasilkan `result`
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null); // ApiError atau { messages } dari validasi klien
  const [attempted, setAttempted] = useState(false); // sudah menekan Hitung?
  const requestId = useRef(0);

  // Draf formulir hanya disimpan di sesi browser (bukan di server).
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {
      /* abaikan */
    }
  }, [form]);

  const validation = useMemo(() => validateForm(form), [form]);
  const currentPayload = useMemo(() => buildPayload(form), [form]);
  const stale = useMemo(
    () => Boolean(result) && JSON.stringify(currentPayload) !== JSON.stringify(resultPayload),
    [result, currentPayload, resultPayload]
  );

  const updateForm = useCallback((updater) => {
    setForm((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    setError((e) => (e && e.name === 'ApiError' ? null : e));
  }, []);

  const actions = useMemo(
    () => ({
      setDatasetName: (v) => updateForm((f) => ({ ...f, datasetName: v })),
      setAlternativeName: (i, v) =>
        updateForm((f) => ({ ...f, alternatives: f.alternatives.map((a, k) => (k === i ? { ...a, name: v } : a)) })),
      setCriterionName: (j, v) =>
        updateForm((f) => ({ ...f, criteria: f.criteria.map((c, k) => (k === j ? { ...c, name: v } : c)) })),
      setCriterionType: (j, type) =>
        updateForm((f) => ({ ...f, criteria: f.criteria.map((c, k) => (k === j ? { ...c, type } : c)) })),
      setCriterionEnabled: (j, enabled) =>
        updateForm((f) => ({ ...f, criteria: f.criteria.map((c, k) => (k === j ? { ...c, enabled } : c)) })),
      setValue: (i, j, v) =>
        updateForm((f) => ({ ...f, values: f.values.map((row, r) => (r === i ? row.map((x, c) => (c === j ? v : x)) : row)) })),
      addAlternative: () => updateForm(addAlternative),
      removeAlternative: (i) => updateForm((f) => removeAlternative(f, i)),
      addCriterion: () => updateForm(addCriterion),
      removeCriterion: (j) => updateForm((f) => removeCriterion(f, j)),
      loadSample: () => {
        setAttempted(false);
        setError(null);
        updateForm(createForm(SAMPLE_DATASET));
      },
      clearAll: () => {
        setAttempted(false);
        setError(null);
        setResult(null);
        setResultPayload(null);
        updateForm(createForm());
      },
      loadQuestionnaireMatrix: (data) => {
        setAttempted(false);
        setError(null);
        setResult(null);
        setResultPayload(null);
        const loadedForm = createForm({
          datasetName: data.dataset_name,
          alternatives: data.alternatives,
          criteria: data.criteria.map((criterion) => ({
            name: criterion.name,
            type: criterion.type,
            inputType: criterion.input_type,
            enabled: criterion.enabled,
          })),
          values: data.matrix.map((row) => row.map((value) => String(value ?? ''))),
        });
        updateForm(loadedForm);
        return loadedForm;
      },
      importFromFile: async (file) => {
        const data = await api.importFile(file);
        setAttempted(false);
        setError(null);
        updateForm(formFromImport(data));
        return data;
      },
      importFromUrl: async (payload) => {
        const data = await api.importUrl(payload);
        setAttempted(false);
        setError(null);
        updateForm(formFromImport(data));
        return data;
      },
    }),
    [updateForm]
  );

  /** Jalankan perhitungan ke backend. Mengembalikan true jika sukses. */
  const runCalculation = useCallback(async (formToCalculate = form) => {
    setAttempted(true);
    const check = validateForm(formToCalculate);
    if (!check.ok) {
      setError({ name: 'ClientValidation', messages: check.messages });
      return false;
    }
    const payload = buildPayload(formToCalculate);
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const data = await api.calculate(payload);
      if (id !== requestId.current) return false;
      setResult(data);
      setResultPayload(payload);
      return true;
    } catch (err) {
      if (id === requestId.current) setError(err);
      return false;
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [form]);

  const value = useMemo(
    () => ({
      form,
      actions,
      validation,
      attempted,
      result,
      resultPayload,
      stale,
      loading,
      error,
      clearError: () => setError(null),
      runCalculation,
    }),
    [form, actions, validation, attempted, result, resultPayload, stale, loading, error, runCalculation]
  );

  return <CalculationContext.Provider value={value}>{children}</CalculationContext.Provider>;
}

export function useCalculation() {
  const ctx = useContext(CalculationContext);
  if (!ctx) throw new Error('useCalculation harus dipakai di dalam <CalculationProvider>');
  return ctx;
}

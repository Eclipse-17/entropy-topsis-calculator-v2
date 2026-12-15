/**
 * Model formulir Input Data + validasi sisi klien.
 * Validasi klien hanya pemeriksaan awal; backend tetap memvalidasi ulang (sumber kebenaran).
 */
let seq = 0;
const uid = () => `id${Date.now().toString(36)}${(seq++).toString(36)}`;

export const MIN_ALTERNATIVES = 2;
export const MIN_CRITERIA = 1;

export function createForm({ datasetName = '', alternatives, criteria, values, sources = [], preview = null } = {}) {
  const alts = alternatives ?? ['Alternatif 1', 'Alternatif 2', 'Alternatif 3'];
  const crits = criteria ?? [
    { name: 'Kriteria 1', type: 'benefit' },
    { name: 'Kriteria 2', type: 'cost' },
    { name: 'Kriteria 3', type: 'benefit' },
  ];
  return {
    datasetName,
    sources,
    preview,
    alternatives: alts.map((name) => ({ id: uid(), name })),
    criteria: crits.map((c) => ({
      id: uid(),
      name: c.name,
      type: c.type,
      inputType: c.inputType ?? 'number',
      enabled: c.enabled ?? true,
    })),
    values: values ?? alts.map(() => crits.map(() => '')),
  };
}

/** Respons impor backend → state formulir. */
export function formFromImport(data) {
  return createForm({
    datasetName: data.dataset_name || '',
    alternatives: data.alternatives,
    criteria: data.criteria,
    values: data.matrix.map((row) => row.map((v) => (v === null || v === undefined ? '' : String(v)))),
    sources: data.sources ?? [],
    preview: data.preview ?? null,
  });
}

export function addAlternative(form) {
  const n = form.alternatives.length + 1;
  return {
    ...form,
    alternatives: [...form.alternatives, { id: uid(), name: `Alternatif ${n}` }],
    values: [...form.values, form.criteria.map(() => '')],
  };
}

export function removeAlternative(form, index) {
  if (form.alternatives.length <= MIN_ALTERNATIVES) return form;
  return {
    ...form,
    alternatives: form.alternatives.filter((_, i) => i !== index),
    values: form.values.filter((_, i) => i !== index),
  };
}

export function addCriterion(form) {
  const n = form.criteria.length + 1;
  return {
    ...form,
    criteria: [...form.criteria, { id: uid(), name: `Kriteria ${n}`, type: 'benefit', inputType: 'number', enabled: true }],
    values: form.values.map((row) => [...row, '']),
  };
}

export function removeCriterion(form, index) {
  if (form.criteria.length <= MIN_CRITERIA) return form;
  return {
    ...form,
    criteria: form.criteria.filter((_, i) => i !== index),
    values: form.values.map((row) => row.filter((_, j) => j !== index)),
  };
}

/** Payload untuk POST /api/v1/calculate. Sel kosong → null agar backend menandainya. */
export function buildPayload(form) {
  const calculationColumns = form.criteria
    .map((criterion, index) => ({ criterion, index }))
    .filter(({ criterion }) => criterion.enabled !== false && criterion.inputType !== 'text');
  return {
    dataset_name: form.datasetName.trim() || 'Dataset Tanpa Nama',
    alternatives: form.alternatives.map((a) => a.name.trim()),
    criteria: calculationColumns.map(({ criterion }) => ({ name: criterion.name.trim(), type: criterion.type })),
    matrix: form.values.map((row) =>
      calculationColumns.map(({ index }) => {
        const raw = row[index];
        const s = String(raw).trim();
        if (s === '') return null;
        const n = Number(s);
        return Number.isFinite(n) ? n : null;
      })
    ),
  };
}

/**
 * Pemeriksaan awal. Mengembalikan { messages: string[], cells: Set<"r:c">, live: {messages, cells} }.
 * `live` = subset yang aman ditampilkan saat mengetik (nilai negatif), sisanya hanya saat tombol Hitung ditekan.
 */
export function validateForm(form) {
  const messages = [];
  const cells = new Set();
  const live = { messages: [], cells: new Set() };
  const m = form.alternatives.length;
  const calculationColumns = form.criteria
    .map((criterion, index) => ({ criterion, index }))
    .filter(({ criterion }) => criterion.enabled !== false && criterion.inputType !== 'text');

  if (m < MIN_ALTERNATIVES) messages.push('Jumlah alternatif harus lebih dari satu (minimal 2).');
  if (calculationColumns.length < MIN_CRITERIA) messages.push('Aktifkan minimal satu kriteria numerik untuk perhitungan.');

  const checkNames = (items, label) => {
    const seen = new Set();
    items.forEach((it, i) => {
      const key = it.name.trim().toLowerCase();
      if (!key) messages.push(`Nama ${label} ke-${i + 1} tidak boleh kosong.`);
      else if (seen.has(key)) messages.push(`Nama ${label} "${it.name.trim()}" dipakai lebih dari sekali.`);
      seen.add(key);
    });
  };
  checkNames(form.alternatives, 'alternatif');
  checkNames(form.criteria, 'kriteria');

  const empty = [];
  const invalid = [];
  const negative = [];
  form.values.forEach((row, r) =>
    calculationColumns.forEach(({ index: c }) => {
      const raw = row[c];
      const s = String(raw).trim();
      if (s === '') empty.push([r, c]);
      else if (!Number.isFinite(Number(s))) invalid.push([r, c]);
      else if (Number(s) < 0) negative.push([r, c]);
    })
  );
  const label = ([r, c]) => `${form.alternatives[r]?.name || `baris ${r + 1}`} × ${form.criteria[c]?.name || `kolom ${c + 1}`}`;
  const describe = (list) => `${list.slice(0, 3).map(label).join('; ')}${list.length > 3 ? ` dan ${list.length - 3} sel lain` : ''}`;
  if (empty.length) {
    messages.push(`Masih ada ${empty.length} sel kosong: ${describe(empty)}.`);
    empty.forEach(([r, c]) => cells.add(`${r}:${c}`));
  }
  if (invalid.length) {
    messages.push(`Nilai harus berupa angka: ${describe(invalid)}.`);
    invalid.forEach(([r, c]) => cells.add(`${r}:${c}`));
  }
  if (negative.length) {
    const msg = `Nilai negatif tidak diperbolehkan (pij harus ≥ 0): ${describe(negative)}.`;
    messages.push(msg);
    live.messages.push(msg);
    negative.forEach(([r, c]) => {
      cells.add(`${r}:${c}`);
      live.cells.add(`${r}:${c}`);
    });
  }

  if (!empty.length && !invalid.length && !negative.length && m > 0) {
    for (const { index: c } of calculationColumns) {
      if (form.values.every((row) => Number(row[c]) === 0)) {
        messages.push(`Kriteria "${form.criteria[c].name}" bernilai nol pada semua alternatif. Isi minimal satu nilai > 0 atau hapus kriteria ini.`);
        form.values.forEach((_, r) => cells.add(`${r}:${c}`));
      }
    }
  }

  return { messages, cells, live, ok: messages.length === 0 };
}

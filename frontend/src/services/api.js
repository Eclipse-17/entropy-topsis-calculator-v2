/**
 * Layanan API terpusat. Seluruh komunikasi dengan backend FastAPI melewati file ini.
 * Alamat backend dibaca dari environment variable VITE_API_BASE_URL (lihat .env.example).
 */
const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const TIMEOUT_MS = 30000;

export class ApiError extends Error {
  constructor(message, { code = 'UNKNOWN_ERROR', status = 0, details = {} } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

// BASE_URL kosong = frontend disajikan oleh backend yang sama (mode satu proses).
const NETWORK_MESSAGE = BASE_URL
  ? `Tidak dapat terhubung ke server perhitungan (${BASE_URL}). Pastikan backend sedang berjalan dan alamatnya benar.`
  : 'Tidak dapat terhubung ke server perhitungan. Pastikan backend sedang berjalan (atau atur VITE_API_BASE_URL jika frontend dijalankan terpisah).';

async function request(path, { method = 'GET', json, formData, expect = 'json' } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      signal: controller.signal,
      credentials: 'include',
      headers: json !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: json !== undefined ? JSON.stringify(json) : formData,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ApiError('Server terlalu lama merespons. Silakan coba lagi.', { code: 'TIMEOUT' });
    }
    throw new ApiError(NETWORK_MESSAGE, { code: 'NETWORK_ERROR' });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let body = null;
    try {
      body = await response.json();
    } catch {
      /* respons bukan JSON */
    }
    const e = body?.error;
    throw new ApiError(e?.message || `Permintaan gagal (HTTP ${response.status}).`, {
      code: e?.code || `HTTP_${response.status}`,
      status: response.status,
      details: e?.details || {},
    });
  }

  if (expect === 'blob') {
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    return { blob: await response.blob(), filename: match ? match[1] : null };
  }
  return response.json();
}

/** GET /api/health */
export const checkHealth = () => request('/api/health');

/** Endpoints akun dan sesi */
export const getCurrentUser = () => request('/api/auth/me');
export const registerAccount = (payload) => request('/api/auth/register', { method: 'POST', json: payload });
export const loginAccount = (payload) => request('/api/auth/login', { method: 'POST', json: payload });
export const logoutAccount = () => request('/api/auth/logout', { method: 'POST' });

/** Endpoint kuesioner privat (pemilik) dan publik (responden). */
export const getQuestionnaires = () => request('/api/questionnaires');
export const createQuestionnaire = (payload) => request('/api/questionnaires', { method: 'POST', json: payload });
export const getQuestionnaire = (id) => request(`/api/questionnaires/${encodeURIComponent(id)}`);
export const updateQuestionnaire = (id, payload) =>
  request(`/api/questionnaires/${encodeURIComponent(id)}`, { method: 'PUT', json: payload });
export const getQuestionnaireMatrix = (id) => request(`/api/questionnaires/${encodeURIComponent(id)}/input-matrix`);
export const getPublicQuestionnaire = (id) => request(`/api/public/questionnaires/${encodeURIComponent(id)}`);
export const submitQuestionnaireResponse = (id, payload) =>
  request(`/api/public/questionnaires/${encodeURIComponent(id)}/responses`, { method: 'POST', json: payload });

/** POST /api/v1/calculate → hasil lengkap Entropy + TOPSIS */
export const calculate = (payload) => request('/api/v1/calculate', { method: 'POST', json: payload });

/** POST /api/v1/export/pdf → { blob, filename } */
export const exportPdf = (payload) => request('/api/v1/export/pdf', { method: 'POST', json: payload, expect: 'blob' });

/** POST /api/v1/export/excel → { blob, filename } */
export const exportExcel = (payload) => request('/api/v1/export/excel', { method: 'POST', json: payload, expect: 'blob' });

/** POST /api/v1/import (CSV / Excel) → data untuk formulir */
export const importFile = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return request('/api/v1/import', { method: 'POST', formData });
};

/** POST /api/v1/import-url → preview + matriks dari Google Sheets/CSV URL */
export const importUrl = (payload) => {
  const formData = new FormData();
  formData.append('url', payload.url);
  if (payload.alternativeCol !== undefined && payload.alternativeCol !== null) formData.append('alternative_col', String(payload.alternativeCol));
  if (payload.headerRow !== undefined && payload.headerRow !== null) formData.append('header_row', String(payload.headerRow));
  return request('/api/v1/import-url', { method: 'POST', formData });
};

/** Memicu unduhan berkas di browser. */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

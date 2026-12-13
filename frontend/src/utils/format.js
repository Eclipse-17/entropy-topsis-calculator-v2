const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };

/** Angka → subskrip Unicode, mis. 12 → ₁₂ (dipakai pada label Pᵢⱼ, Yᵢⱼ, dst.). */
export const sub = (n) => String(n).split('').map((c) => SUB[c] ?? c).join('');

/** Format 4 desimal (sesuai design system), tanpa "-0.0000". */
export function fmt(value, digits = 4) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  const s = Number(value).toFixed(digits);
  return /^-0\.0+$/.test(s) ? s.slice(1) : s;
}

export const fmtPercent = (value, digits = 2) => `${fmt(Number(value) * 100, digits)}%`;

/** Nilai matriks input apa adanya (tanpa memaksa 4 desimal). */
export const fmtRaw = (v) => (Number.isInteger(v) ? v.toFixed(2) : String(Number(v.toPrecision(12))));

/** "C1: Throughput (Gbps)" → "C1" untuk label ringkas; selain itu dipotong. */
export function shortName(name, max = 10) {
  const head = String(name).split(':')[0].trim();
  if (head && head.length <= max && head !== name) return head;
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

export const typeLabel = (t) => (t === 'cost' ? 'Cost' : 'Benefit');

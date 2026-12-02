const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
const SUB = '₀₁₂₃₄₅₆₇₈₉';

export const DASH = '—';
export const ok = (n) => typeof n === 'number' && Number.isFinite(n);

export function fmtUsd(n) {
  if (!ok(n)) return DASH;
  return '$' + (Math.abs(n) >= 1000 ? compact.format(n) : n.toFixed(n >= 100 ? 0 : 2));
}

export function fmtPrice(n) {
  if (!ok(n)) return DASH;
  if (n === 0) return '$0.00';
  if (n >= 1000) return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (n >= 1) return '$' + n.toFixed(n >= 100 ? 2 : 3);
  if (n >= 0.01) return '$' + n.toFixed(4);
  // below 0.01: count zeros after the point, collapse long runs into a subscript
  const zeros = Math.floor(-Math.log10(n));
  if (zeros <= 3) return '$' + n.toFixed(zeros + 4);
  const sig = Math.round(n * 10 ** (zeros + 4)).toString().slice(0, 4).replace(/0+$/, '') || '0';
  return '$0.0' + String(zeros).split('').map((d) => SUB[+d]).join('') + sig;
}

export function fmtPct(n) {
  if (!ok(n)) return DASH;
  const s = Math.abs(n) >= 1000 ? compact.format(Math.abs(n)) : Math.abs(n).toFixed(2);
  return `${n < 0 ? '▼' : n > 0 ? '▲' : '•'} ${s}%`;
}

export const num = (v) => {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return ok(n) ? n : null;
};

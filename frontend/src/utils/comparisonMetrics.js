export function clampPercentage(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Math.min(100, numeric));
}

export function formatPercentage(value) {
  return `${clampPercentage(value).toFixed(1)}%`;
}

export function calculateCoverage(analyzed, total) {
  const denominator = Math.max(0, Number(total) || 0);
  const numerator = Math.max(0, Number(analyzed) || 0);
  if (!denominator) return 0;
  return clampPercentage((numerator / denominator) * 100);
}

export function canCompareProducts(productIds) {
  return Array.isArray(productIds) && productIds.length >= 2 && productIds.length <= 4
    && new Set(productIds).size === productIds.length;
}

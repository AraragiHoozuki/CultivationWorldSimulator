import type { Distribution } from './types';

interface RandomSource {
  nextFloat(): number;
}

export function normalizeDistribution<T>(distribution: Distribution<T>): Distribution<T> {
  if (distribution.kind !== 'weighted') return structuredClone(distribution);
  const total = distribution.entries.reduce((sum, entry) => sum + entry.weight, 0);
  if (total <= 0) throw new Error('权重总和必须大于零。');
  return {
    kind: 'weighted',
    entries: distribution.entries.map((entry) => ({ ...entry, weight: entry.weight / total })),
  };
}

export function distributionMean(distribution: Distribution<number>): number {
  if (distribution.kind === 'constant') return distribution.value;
  if (distribution.kind === 'range') return (distribution.min + distribution.max) / 2;
  const normalized = normalizeDistribution(distribution);
  if (normalized.kind !== 'weighted') return 0;
  return normalized.entries.reduce((sum, entry) => sum + entry.value * entry.weight, 0);
}

export function sampleDistribution(distribution: Distribution<number>, random: RandomSource): number;
export function sampleDistribution<T>(distribution: Distribution<T>, random: RandomSource): T;
export function sampleDistribution<T>(distribution: Distribution<T>, random: RandomSource): T {
  if (distribution.kind === 'constant') return distribution.value;
  if (distribution.kind === 'range') {
    if (typeof distribution.min !== 'number' || typeof distribution.max !== 'number') throw new Error('Range distributions require numeric values.');
    return (distribution.min + random.nextFloat() * (distribution.max - distribution.min)) as T;
  }

  const normalized = normalizeDistribution(distribution);
  if (normalized.kind !== 'weighted') throw new Error('Invalid weighted distribution.');
  let cursor = random.nextFloat();
  for (const entry of normalized.entries) {
    cursor -= entry.weight;
    if (cursor <= 0) return entry.value;
  }
  const fallback = normalized.entries[normalized.entries.length - 1];
  if (!fallback) throw new Error('Cannot sample an empty weighted distribution.');
  return fallback.value;
}

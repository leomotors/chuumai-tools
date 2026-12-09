export type ScoredRecord = {
  score: number;
};

export type ConstantGroup<T> = {
  constant: number;
  records: T[];
};

/**
 * Groups scored charts by chart constant (1 decimal place).
 * Groups are sorted by constant descending; within each group, scores are sorted descending.
 * Records with score <= 0 are excluded.
 */
export function groupScoresByConstant<T extends ScoredRecord>(
  records: T[],
  getConstant: (record: T) => number,
): ConstantGroup<T>[] {
  const groups = new Map<number, T[]>();

  for (const record of records) {
    if (record.score <= 0) continue;

    const constant = Number(getConstant(record).toFixed(1));
    const existing = groups.get(constant);
    if (existing) {
      existing.push(record);
    } else {
      groups.set(constant, [record]);
    }
  }

  return [...groups.entries()]
    .sort(([a], [b]) => b - a)
    .map(([constant, groupRecords]) => ({
      constant,
      records: [...groupRecords].sort((a, b) => b.score - a.score),
    }));
}

export type ScoreStats = {
  min: number;
  max: number;
  mean: number;
  median: number;
};

/** Min, max, mean and median of a non-empty list of scores. */
export function computeScoreStats(scores: number[]): ScoreStats {
  if (scores.length === 0) {
    return { min: 0, max: 0, mean: 0, median: 0 };
  }

  const sorted = [...scores].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];

  return {
    min: sorted[0],
    max: sorted[sorted.length - 1],
    mean: sorted.reduce((sum, s) => sum + s, 0) / sorted.length,
    median,
  };
}

/**
 * The lowest mark across `values`, ranked by its position in `order`
 * (lowest first). A value missing from `order` (e.g. null for "no mark")
 * ranks below everything and makes the result null.
 */
export function lowestMark<T>(
  values: readonly (T | null | undefined)[],
  order: readonly T[],
): T | null {
  let lowestIndex = Number.POSITIVE_INFINITY;

  for (const value of values) {
    const index = value == null ? -1 : order.indexOf(value);
    if (index === -1) return null;
    if (index < lowestIndex) lowestIndex = index;
  }

  return Number.isFinite(lowestIndex) ? order[lowestIndex] : null;
}

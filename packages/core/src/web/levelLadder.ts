export type LevelLadderConfig = {
  /** Lowest level label (integer). */
  min: number;
  /** First integer level that has a "+" variant. */
  plusFrom: number;
  /** Last integer level that has a "+" variant. */
  plusUntil: number;
  /** Highest level label (integer); every constant at or above it maps here. */
  max: number;
  /** Fractional part from which a constant counts as the "+" level. */
  plusThreshold: number;
};

export type LevelLadder = {
  /** Level labels ordered from lowest to highest, e.g. ["1", ..., "13", "13+", ...]. */
  levels: string[];
  /** Index into `levels` of the level a chart constant belongs to. */
  indexOfConstant: (constant: number) => number;
};

export function buildLevelLadder(config: LevelLadderConfig): LevelLadder {
  const { min, plusFrom, plusUntil, max, plusThreshold } = config;
  const levels: string[] = [];

  for (let level = min; level <= max; level++) {
    levels.push(level.toString());
    if (level >= plusFrom && level <= plusUntil) {
      levels.push(`${level}+`);
    }
  }

  const indexByLabel = new Map(levels.map((label, index) => [label, index]));
  // Compare in tenths so float noise (e.g. 13.6 - 13) does not misplace charts.
  const thresholdTenths = Math.round(plusThreshold * 10);

  function indexOfConstant(constant: number): number {
    const tenths = Math.round(constant * 10);
    const level = Math.floor(tenths / 10);

    if (level >= max) return levels.length - 1;
    if (level < min) return 0;

    const isPlus =
      level >= plusFrom &&
      level <= plusUntil &&
      tenths - level * 10 >= thresholdTenths;
    const label = isPlus ? `${level}+` : level.toString();

    return indexByLabel.get(label) ?? 0;
  }

  return { levels, indexOfConstant };
}

/** CHUNITHM: 1–6, 7/7+ … 15/15+, 16. "+" starts at .5. */
export const chuniLevelLadder = buildLevelLadder({
  min: 1,
  plusFrom: 7,
  plusUntil: 15,
  max: 16,
  plusThreshold: 0.5,
});

/** maimai: 1–6, 7/7+ … 14/14+, 15. "+" starts at .6. */
export const maimaiLevelLadder = buildLevelLadder({
  min: 1,
  plusFrom: 7,
  plusUntil: 14,
  max: 15,
  plusThreshold: 0.6,
});

/**
 * Keeps records whose constant falls within the inclusive level range given
 * as indices into `ladder.levels`. Bounds are swapped if given out of order.
 */
export function filterByLevelRange<T>(
  records: T[],
  getConstant: (record: T) => number,
  ladder: LevelLadder,
  minIndex: number,
  maxIndex: number,
): T[] {
  const lo = Math.min(minIndex, maxIndex);
  const hi = Math.max(minIndex, maxIndex);

  if (lo <= 0 && hi >= ladder.levels.length - 1) return records;

  return records.filter((record) => {
    const index = ladder.indexOfConstant(getConstant(record));
    return index >= lo && index <= hi;
  });
}

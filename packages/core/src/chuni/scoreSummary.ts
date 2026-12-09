import { type ClearMark, clearMarkValues, ranks } from "@repo/types/chuni";

import {
  computeScoreStats,
  lowestMark,
  type ScoreStats,
} from "../web/scoresByConstant.js";
import { getLamp } from "./lamp.js";
import { getRank } from "./rank.js";

export type ChuniComboMark = "FC" | "AJ" | "AJC";
export type ChuniFullChainMark = "GOLD" | "PLATINUM";

export type ChuniScoreSummary = ScoreStats & {
  /** Lowest rank, i.e. the rank of the lowest score. */
  minRank: string;
  /** Index of `minRank` in `ranks` (matches /rankmark/{index}.png). */
  minRankIndex: number;
  /** Lowest clear mark held by every chart; null if any chart has none. */
  minClearMark: ClearMark | null;
  /** Lowest FC/AJ/AJC lamp held by every chart; null if any chart has none. */
  minCombo: ChuniComboMark | null;
  /** Lowest full chain held by every chart; null if any chart has none. */
  minFullChain: ChuniFullChainMark | null;
};

type ChuniScoredChart = {
  score: number;
  clearMark?: ClearMark | null;
  fc: boolean;
  aj: boolean;
  fullChain: number;
};

const comboOrder = ["FC", "AJ", "AJC"] as const satisfies ChuniComboMark[];
const fullChainOrder = [
  "GOLD",
  "PLATINUM",
] as const satisfies ChuniFullChainMark[];

/** Score stats and the floor of every mark for a group of CHUNITHM charts. */
export function summarizeChuniScores(
  charts: ChuniScoredChart[],
): ChuniScoreSummary {
  const stats = computeScoreStats(charts.map((c) => c.score));
  const minRankIndex = getRank(stats.min);

  return {
    ...stats,
    minRank: ranks[minRankIndex],
    minRankIndex,
    minClearMark: lowestMark(
      charts.map((c) => c.clearMark),
      clearMarkValues,
    ),
    minCombo: lowestMark(
      charts.map((c) => {
        const lamp = getLamp(c.score, c.fc, c.aj);
        return lamp ? (lamp.toUpperCase() as ChuniComboMark) : null;
      }),
      comboOrder,
    ),
    minFullChain: lowestMark(
      charts.map((c) =>
        c.fullChain >= 2 ? "PLATINUM" : c.fullChain === 1 ? "GOLD" : null,
      ),
      fullChainOrder,
    ),
  };
}

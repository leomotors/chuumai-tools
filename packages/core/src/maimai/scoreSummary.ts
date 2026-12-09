import {
  type ComboMark,
  comboMarkValues,
  ranks,
  type SyncMark,
  syncMarkValues,
} from "@repo/types/maimai";

import {
  computeScoreStats,
  lowestMark,
  type ScoreStats,
} from "../web/scoresByConstant.js";
import { getRank } from "./rank.js";

export type MaimaiScoreSummary = ScoreStats & {
  /** Lowest rank, i.e. the rank of the lowest score. */
  minRank: string;
  /** Lowest FC/AP held by every chart ("NONE" if any chart has none). */
  minCombo: ComboMark;
  /** Lowest FS/FDX held by every chart ("NONE" if any chart has none). */
  minSync: SyncMark;
};

type MaimaiScoredChart = {
  score: number;
  comboMark?: ComboMark | null;
  syncMark?: SyncMark | null;
};

/** Score stats and the floor of every mark for a group of maimai charts. */
export function summarizeMaimaiScores(
  charts: MaimaiScoredChart[],
): MaimaiScoreSummary {
  const stats = computeScoreStats(charts.map((c) => c.score));

  return {
    ...stats,
    minRank: ranks[getRank(stats.min)],
    minCombo:
      lowestMark(
        charts.map((c) => c.comboMark ?? "NONE"),
        comboMarkValues,
      ) ?? "NONE",
    minSync:
      lowestMark(
        charts.map((c) => c.syncMark ?? "NONE"),
        syncMarkValues,
      ) ?? "NONE",
  };
}

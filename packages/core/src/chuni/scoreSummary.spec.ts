import { describe, expect, it } from "vitest";

import { summarizeChuniScores } from "./scoreSummary.js";

describe("summarizeChuniScores", () => {
  it("reports stats and the floor of each mark", () => {
    const summary = summarizeChuniScores([
      { score: 1009500, clearMark: "HARD", fc: true, aj: true, fullChain: 2 },
      { score: 1007600, clearMark: "CLEAR", fc: true, aj: false, fullChain: 1 },
    ]);

    expect(summary.min).toBe(1007600);
    expect(summary.max).toBe(1009500);
    expect(summary.minRank).toBe("SSS");
    expect(summary.minClearMark).toBe("CLEAR");
    expect(summary.minCombo).toBe("FC");
    expect(summary.minFullChain).toBe("GOLD");
    expect(summary.minRankIndex).toBe(12);
  });

  it("reports AJC only when every chart is a theoretical max", () => {
    const ajc = {
      clearMark: "CLEAR" as const,
      fc: true,
      aj: true,
      fullChain: 0,
    };

    expect(
      summarizeChuniScores([
        { ...ajc, score: 1010000 },
        { ...ajc, score: 1010000 },
      ]).minCombo,
    ).toBe("AJC");
    expect(
      summarizeChuniScores([
        { ...ajc, score: 1010000 },
        { ...ajc, score: 1009999 },
      ]).minCombo,
    ).toBe("AJ");
  });

  it("returns null marks when any chart lacks one", () => {
    const summary = summarizeChuniScores([
      { score: 1009500, clearMark: "HARD", fc: true, aj: true, fullChain: 2 },
      { score: 950000, clearMark: null, fc: false, aj: false, fullChain: 0 },
    ]);

    expect(summary.minClearMark).toBeNull();
    expect(summary.minCombo).toBeNull();
    expect(summary.minFullChain).toBeNull();
  });
});

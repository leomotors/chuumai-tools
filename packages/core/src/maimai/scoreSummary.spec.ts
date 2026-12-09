import { describe, expect, it } from "vitest";

import { summarizeMaimaiScores } from "./scoreSummary.js";

describe("summarizeMaimaiScores", () => {
  it("reports stats and the floor of each mark", () => {
    const summary = summarizeMaimaiScores([
      { score: 1005000, comboMark: "AP", syncMark: "FDX" },
      { score: 1000500, comboMark: "FC+", syncMark: "FS+" },
    ]);

    expect(summary.mean).toBe(1002750);
    expect(summary.minRank).toBe("SSS");
    expect(summary.minCombo).toBe("FC+");
    expect(summary.minSync).toBe("FS+");
  });

  it("treats a missing mark as NONE", () => {
    const summary = summarizeMaimaiScores([
      { score: 1005000, comboMark: "AP", syncMark: "FDX" },
      { score: 970000, comboMark: null },
    ]);

    expect(summary.minCombo).toBe("NONE");
    expect(summary.minSync).toBe("NONE");
  });
});

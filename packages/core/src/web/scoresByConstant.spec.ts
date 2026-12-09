import { describe, expect, it } from "vitest";

import {
  computeScoreStats,
  groupScoresByConstant,
  lowestMark,
} from "./scoresByConstant.js";

describe("groupScoresByConstant", () => {
  it("groups by constant, sorts groups desc and scores desc", () => {
    const records = [
      { id: 1, score: 1007500, constant: 14.5 },
      { id: 2, score: 1009000, constant: 14.5 },
      { id: 3, score: 1005000, constant: 15.0 },
      { id: 4, score: 990000, constant: 14.0 },
    ];

    const groups = groupScoresByConstant(records, (r) => r.constant);

    expect(groups.map((g) => g.constant)).toEqual([15, 14.5, 14]);
    expect(groups[0].records.map((r) => r.id)).toEqual([3]);
    expect(groups[1].records.map((r) => r.id)).toEqual([2, 1]);
    expect(groups[2].records.map((r) => r.id)).toEqual([4]);
  });

  it("excludes records with score <= 0", () => {
    const records = [
      { id: 1, score: 1000000, constant: 13.5 },
      { id: 2, score: 0, constant: 13.5 },
      { id: 3, score: -1, constant: 14.0 },
    ];

    const groups = groupScoresByConstant(records, (r) => r.constant);

    expect(groups).toHaveLength(1);
    expect(groups[0].constant).toBe(13.5);
    expect(groups[0].records.map((r) => r.id)).toEqual([1]);
  });

  it("normalizes floating constants to 1 decimal place", () => {
    const records = [
      { id: 1, score: 1000000, constant: 14.5000001 },
      { id: 2, score: 999000, constant: 14.5 },
    ];

    const groups = groupScoresByConstant(records, (r) => r.constant);

    expect(groups).toHaveLength(1);
    expect(groups[0].constant).toBe(14.5);
    expect(groups[0].records).toHaveLength(2);
  });

  it("returns an empty array when there are no positive scores", () => {
    const none: { score: number; constant: number }[] = [];
    expect(groupScoresByConstant(none, (r) => r.constant)).toEqual([]);
    expect(
      groupScoresByConstant([{ score: 0, constant: 10 }], (r) => r.constant),
    ).toEqual([]);
  });
});

describe("computeScoreStats", () => {
  it("computes min, max, mean and median for odd counts", () => {
    expect(computeScoreStats([3, 1, 2])).toEqual({
      min: 1,
      max: 3,
      mean: 2,
      median: 2,
    });
  });

  it("averages the middle pair for even counts", () => {
    expect(computeScoreStats([4, 1, 3, 2]).median).toBe(2.5);
  });
});

describe("lowestMark", () => {
  const order = ["A", "B", "C"] as const;

  it("returns the lowest mark by order", () => {
    expect(lowestMark(["C", "B", "C"], order)).toBe("B");
  });

  it("returns null when any value is missing", () => {
    expect(lowestMark(["C", null], order)).toBeNull();
  });
});

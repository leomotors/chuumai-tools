import { describe, expect, it } from "vitest";

import {
  chuniLevelLadder,
  filterByLevelRange,
  maimaiLevelLadder,
} from "./levelLadder.js";

describe("chuniLevelLadder", () => {
  const { levels, indexOfConstant } = chuniLevelLadder;
  const labelOf = (c: number) => levels[indexOfConstant(c)];

  it("lists levels from 1 to 16 with + from 7 to 15", () => {
    expect(levels.slice(0, 8)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "7+",
    ]);
    expect(levels.slice(-3)).toEqual(["15", "15+", "16"]);
  });

  it("maps constants to levels with a .5 plus threshold", () => {
    expect(labelOf(13.4)).toBe("13");
    expect(labelOf(13.5)).toBe("13+");
    expect(labelOf(15.7)).toBe("15+");
    expect(labelOf(16.0)).toBe("16");
    expect(labelOf(16.5)).toBe("16");
    expect(labelOf(5)).toBe("5");
  });
});

describe("maimaiLevelLadder", () => {
  const { levels, indexOfConstant } = maimaiLevelLadder;
  const labelOf = (c: number) => levels[indexOfConstant(c)];

  it("ends at 15 with + up to 14", () => {
    expect(levels.slice(-3)).toEqual(["14", "14+", "15"]);
  });

  it("maps constants to levels with a .6 plus threshold", () => {
    expect(labelOf(13.5)).toBe("13");
    expect(labelOf(13.6)).toBe("13+");
    expect(labelOf(14.9)).toBe("14+");
    expect(labelOf(15.0)).toBe("15");
  });
});

describe("filterByLevelRange", () => {
  const records = [{ c: 12.9 }, { c: 13.0 }, { c: 13.5 }, { c: 14.2 }];
  const ladder = chuniLevelLadder;
  const idx = (label: string) => ladder.levels.indexOf(label);

  it("keeps records within the inclusive range", () => {
    expect(
      filterByLevelRange(records, (r) => r.c, ladder, idx("13"), idx("13+")),
    ).toEqual([{ c: 13.0 }, { c: 13.5 }]);
  });

  it("swaps reversed bounds", () => {
    expect(
      filterByLevelRange(records, (r) => r.c, ladder, idx("14"), idx("13+")),
    ).toEqual([{ c: 13.5 }, { c: 14.2 }]);
  });

  it("returns everything for the full range", () => {
    expect(
      filterByLevelRange(
        records,
        (r) => r.c,
        ladder,
        0,
        ladder.levels.length - 1,
      ),
    ).toBe(records);
  });
});

import { describe, expect, it } from "vitest";

import {
  parseDateInput,
  releaseDateEditSchema,
  ReleaseDateIntlAssist,
} from "./releaseDateEdit.js";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("releaseDateEditSchema", () => {
  it("accepts valid dates and nulls", () => {
    expect(
      releaseDateEditSchema.safeParse({
        releaseDate: "2025-07-17",
        releaseDateIntl: null,
      }).success,
    ).toBe(true);
  });

  it("rejects malformed or impossible dates", () => {
    for (const bad of ["2025-7-17", "2025-02-30", "17/07/2025", ""]) {
      expect(
        releaseDateEditSchema.safeParse({
          releaseDate: bad,
          releaseDateIntl: null,
        }).success,
      ).toBe(false);
    }
  });
});

describe("parseDateInput", () => {
  it("treats blank as null and trims", () => {
    expect(parseDateInput("  ")).toBeNull();
    expect(parseDateInput(" 2025-07-17 ")).toBe("2025-07-17");
  });
});

describe("ReleaseDateIntlAssist", () => {
  it("suggests the intl date remembered for a JP date", () => {
    const assist = new ReleaseDateIntlAssist(memoryStorage());
    assist.remember("2025-07-17", "2025-08-07");

    expect(assist.suggest("2025-07-17")).toBe("2025-08-07");
    expect(assist.suggest("2025-07-18")).toBeUndefined();
    expect(assist.suggest(null)).toBeUndefined();
  });

  it("ignores incomplete pairs", () => {
    const assist = new ReleaseDateIntlAssist(memoryStorage());
    assist.remember("2025-07-17", null);
    assist.remember(null, "2025-08-07");

    expect(assist.suggest("2025-07-17")).toBeUndefined();
  });

  it("restores from storage across instances", () => {
    const storage = memoryStorage();
    new ReleaseDateIntlAssist(storage).remember("2025-07-17", "2025-08-07");

    expect(new ReleaseDateIntlAssist(storage).suggest("2025-07-17")).toBe(
      "2025-08-07",
    );
  });

  it("works without storage", () => {
    const assist = new ReleaseDateIntlAssist(null);
    assist.remember("2025-07-17", "2025-08-07");

    expect(assist.suggest("2025-07-17")).toBe("2025-08-07");
  });
});

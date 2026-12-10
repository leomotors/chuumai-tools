import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { hashApiKey } from "./apiKey";

describe("hashApiKey", () => {
  it("returns the lowercase SHA-256 hex digest", async () => {
    const key = "V1StGXR8_Z5jdHi6B-myTV1StGXR8_Z5";
    expect(await hashApiKey(key)).toBe(
      createHash("sha256").update(key).digest("hex"),
    );
  });

  it("matches Postgres encode(sha256(convert_to(key, 'UTF8')), 'hex')", async () => {
    expect(await hashApiKey("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

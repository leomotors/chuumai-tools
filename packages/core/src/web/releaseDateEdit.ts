import { z } from "@repo/types/zod";

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

const releaseDateField = z
  .string()
  .refine(isValidIsoDate, "Date must be a valid YYYY-MM-DD date")
  .nullable();

/**
 * Shared validation for admin edits to a song's JP and Intl release dates.
 * A null date clears it. Used client-side before sending and server-side to
 * validate the request body.
 */
export const releaseDateEditSchema = z.object({
  releaseDate: releaseDateField,
  releaseDateIntl: releaseDateField,
});

export type ReleaseDateEdit = z.infer<typeof releaseDateEditSchema>;

/** Blank input clears the date. */
export function parseDateInput(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === "" ? null : trimmed;
}

const ASSIST_STORAGE_KEY = "releaseDateIntlAssist";

/**
 * Remembers, for the current browser tab only, which Intl release date an
 * admin set for a given JP release date, so the next song sharing that JP
 * date can be prefilled. Backed by sessionStorage (cleared when the tab
 * closes); falls back to memory when storage is unavailable.
 */
export class ReleaseDateIntlAssist {
  private memory = new Map<string, string>();

  constructor(private readonly storage: Storage | null = getSessionStorage()) {
    if (!this.storage) return;
    try {
      const raw = this.storage.getItem(ASSIST_STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") {
        for (const [jp, intl] of Object.entries(parsed)) {
          if (typeof intl === "string") this.memory.set(jp, intl);
        }
      }
    } catch {
      // Corrupt or inaccessible storage: start empty.
    }
  }

  suggest(releaseDate: string | null | undefined): string | undefined {
    return releaseDate ? this.memory.get(releaseDate) : undefined;
  }

  remember(
    releaseDate: string | null | undefined,
    releaseDateIntl: string | null | undefined,
  ): void {
    if (!releaseDate || !releaseDateIntl) return;
    this.memory.set(releaseDate, releaseDateIntl);
    try {
      this.storage?.setItem(
        ASSIST_STORAGE_KEY,
        JSON.stringify(Object.fromEntries(this.memory)),
      );
    } catch {
      // Storage full or blocked: the in-memory map still works for this page.
    }
  }
}

function getSessionStorage(): Storage | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

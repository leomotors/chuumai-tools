import { and, eq, inArray } from "drizzle-orm";

import { db } from "$lib/db";

import { SimpleCache } from "@repo/core";
import { chartLevelEditSchema, releaseDateEditSchema } from "@repo/core/web";
import { musicDataTable, musicLevelTable } from "@repo/database/chuni";
import { stdChartDifficultyValues } from "@repo/types/chuni";
import { z } from "@repo/types/zod";

export const chartLevelSchema = z
  .object({
    level: z.string(),
    constant: z.number().nullable(),
  })
  .openapi("ChartLevel");

export const musicDataViewSchema = z
  .object({
    id: z.number(),
    title: z.string(),
    artist: z.string(),
    image: z.string(),
    releaseDate: z.string().openapi({ format: "date" }).optional(),
    releaseDateIntl: z.string().openapi({ format: "date" }).optional(),
    releasedVersion: z.string().nullable(),
    basic: chartLevelSchema.optional(),
    advanced: chartLevelSchema.optional(),
    expert: chartLevelSchema.optional(),
    master: chartLevelSchema.optional(),
    ultima: chartLevelSchema.optional(),
  })
  .openapi("MusicDataView");

export type MusicDataViewSchema = z.infer<typeof musicDataViewSchema>;

export type MusicLevelHistoryItem = {
  version: string;
  difficulty: (typeof stdChartDifficultyValues)[number];
  level: string;
  constant: number | null;
};

export async function getMusicData(version: string) {
  const data = await db
    .select({
      id: musicDataTable.id,
      title: musicDataTable.title,
      artist: musicDataTable.artist,
      image: musicDataTable.image,
      releaseDate: musicDataTable.releaseDate,
      releaseDateIntl: musicDataTable.releaseDateIntl,
      releasedVersion: musicDataTable.version,
      difficulty: musicLevelTable.difficulty,
      level: musicLevelTable.level,
      constant: musicLevelTable.constant,
    })
    .from(musicDataTable)
    .innerJoin(
      musicLevelTable,
      and(
        eq(musicDataTable.id, musicLevelTable.musicId),
        eq(musicLevelTable.version, version),
      ),
    );

  const grouped = data.reduce(
    (acc, item) => {
      if (!acc[item.id]) {
        acc[item.id] = {
          id: item.id,
          title: item.title,
          artist: item.artist,
          image: item.image,
          releaseDate: item.releaseDate || undefined,
          releaseDateIntl: item.releaseDateIntl || undefined,
          releasedVersion: item.releasedVersion,
          basic: undefined,
          advanced: undefined,
          expert: undefined,
          master: undefined,
          ultima: undefined,
        };
      }

      if (
        item.difficulty &&
        stdChartDifficultyValues.includes(item.difficulty) &&
        item.level !== null
      ) {
        acc[item.id][item.difficulty] = {
          level: item.level,
          constant: item.constant ? Number(item.constant) : null,
        };
      }

      return acc;
    },
    {} as Record<number, z.infer<typeof musicDataViewSchema>>,
  );

  return Object.values(grouped);
}

const musicDataForTableCache = new SimpleCache<MusicDataViewSchema[]>(100);
const MUSIC_DATA_FOR_TABLE_TTL = 2 * 60 * 1000; // 2 minutes

export async function getMusicDataCached(version: string) {
  const cacheKey = `music_data_for_table_${version}`;

  // Try to get from cache first
  const cached = musicDataForTableCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  console.log(`[INFO]: Fetching music data (for table) for version ${version}`);
  const data = await getMusicData(version);
  musicDataForTableCache.set(cacheKey, data, MUSIC_DATA_FOR_TABLE_TTL);
  return data;
}

export function clearMusicDataCache(): void {
  musicDataForTableCache.clear();
}

export const updateMusicLevelRequestSchema = chartLevelEditSchema.extend({
  musicId: z.number().int(),
  version: z.string().min(1),
  difficulty: z.enum(stdChartDifficultyValues),
});

export type UpdateMusicLevelRequest = z.infer<
  typeof updateMusicLevelRequestSchema
>;

/**
 * Upsert a single chart's level & constant for a given version. Used by web
 * admins from the data page. Invalidates the table cache so the edit is
 * reflected immediately.
 */
export async function updateMusicLevel({
  musicId,
  version,
  difficulty,
  level,
  constant,
}: UpdateMusicLevelRequest): Promise<void> {
  const constantValue = constant === null ? null : constant.toString();

  await db
    .insert(musicLevelTable)
    .values({
      musicId,
      version,
      difficulty,
      level,
      constant: constantValue,
    })
    .onConflictDoUpdate({
      target: [
        musicLevelTable.musicId,
        musicLevelTable.difficulty,
        musicLevelTable.version,
      ],
      set: {
        level,
        constant: constantValue,
      },
    });

  clearMusicDataCache();
}

export async function getMusicLevelHistory(
  musicId: number,
  versions: string[],
): Promise<MusicLevelHistoryItem[]> {
  if (versions.length === 0) {
    return [];
  }

  const data = await db
    .select({
      version: musicLevelTable.version,
      difficulty: musicLevelTable.difficulty,
      level: musicLevelTable.level,
      constant: musicLevelTable.constant,
    })
    .from(musicLevelTable)
    .where(
      and(
        eq(musicLevelTable.musicId, musicId),
        inArray(musicLevelTable.version, versions),
      ),
    );

  return data.map((item) => ({
    ...item,
    constant: item.constant ? Number(item.constant) : null,
  }));
}

export const updateReleaseDateRequestSchema = releaseDateEditSchema.extend({
  musicId: z.number().int(),
});

export type UpdateReleaseDateRequest = z.infer<
  typeof updateReleaseDateRequestSchema
>;

/**
 * Set a song's JP and Intl release dates (null clears). Used by web admins
 * from the data page. Returns false when the song does not exist.
 */
export async function updateReleaseDate({
  musicId,
  releaseDate,
  releaseDateIntl,
}: UpdateReleaseDateRequest): Promise<boolean> {
  const updated = await db
    .update(musicDataTable)
    .set({ releaseDate, releaseDateIntl })
    .where(eq(musicDataTable.id, musicId))
    .returning({ id: musicDataTable.id });

  clearMusicDataCache();

  return updated.length > 0;
}

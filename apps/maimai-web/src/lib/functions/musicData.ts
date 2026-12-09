import { and, eq, inArray } from "drizzle-orm";

import { db } from "$lib/db";

import { SimpleCache } from "@repo/core";
import { chartLevelEditSchema, releaseDateEditSchema } from "@repo/core/web";
import {
  musicDataTable,
  musicLevelTable,
  musicVersionTable,
} from "@repo/database/maimai";
import { chartTypeValues, stdChartDifficultyValues } from "@repo/types/maimai";
import { z } from "@repo/types/zod";

export const chartLevelSchema = z
  .object({
    level: z.string(),
    constant: z.number().nullable(),
  })
  .openapi("ChartLevel");

export const musicDataViewSchema = z
  .object({
    title: z.string(),
    artist: z.string(),
    image: z.string(),
    chartType: z.enum(chartTypeValues),
    releaseDate: z.string().openapi({ format: "date" }).optional(),
    releaseDateIntl: z.string().openapi({ format: "date" }).optional(),
    releasedVersion: z.string().openapi({ example: "CiRCLE" }).optional(),
    releasedVersionIntl: z
      .string()
      .openapi({
        description:
          "Released Version in Intl. version if different, usually null meaning same as releasedVersion",
      })
      .optional(),
    basic: chartLevelSchema.optional(),
    advanced: chartLevelSchema.optional(),
    expert: chartLevelSchema.optional(),
    master: chartLevelSchema.optional(),
    remaster: chartLevelSchema.optional(),
  })
  .openapi("MusicDataView");

export type MusicDataViewSchema = z.infer<typeof musicDataViewSchema>;

export type MusicLevelHistoryItem = {
  version: string;
  chartType: (typeof chartTypeValues)[number];
  difficulty: (typeof stdChartDifficultyValues)[number];
  level: string;
  constant: number | null;
};

export async function getMusicData(version: string) {
  const data = await db
    .select({
      title: musicDataTable.title,
      artist: musicDataTable.artist,
      image: musicDataTable.image,
      chartType: musicLevelTable.chartType,
      difficulty: musicLevelTable.difficulty,
      level: musicLevelTable.level,
      constant: musicLevelTable.constant,
      releaseDate: musicVersionTable.releaseDate,
      releaseDateIntl: musicVersionTable.releaseDateIntl,
      releasedVersion: musicVersionTable.version,
      releasedVersionIntl: musicVersionTable.versionIntl,
    })
    .from(musicDataTable)
    .innerJoin(
      musicLevelTable,
      and(
        eq(musicDataTable.title, musicLevelTable.musicTitle),
        eq(musicLevelTable.version, version),
      ),
    )
    .leftJoin(
      musicVersionTable,
      and(
        eq(musicDataTable.title, musicVersionTable.title),
        eq(musicLevelTable.chartType, musicVersionTable.chartType),
      ),
    );

  const grouped = data.reduce(
    (acc, item) => {
      const key = `${item.title}-${item.chartType}`;

      if (!acc[key]) {
        acc[key] = {
          title: item.title,
          artist: item.artist,
          image: item.image,
          chartType: item.chartType,
          releaseDate: item.releaseDate || undefined,
          releaseDateIntl: item.releaseDateIntl || undefined,
          releasedVersion: item.releasedVersion || undefined,
          releasedVersionIntl: item.releasedVersionIntl || undefined,
          basic: undefined,
          advanced: undefined,
          expert: undefined,
          master: undefined,
          remaster: undefined,
        };
      }

      if (
        item.difficulty &&
        stdChartDifficultyValues.includes(item.difficulty) &&
        item.level !== null
      ) {
        acc[key][item.difficulty] = {
          level: item.level,
          constant: item.constant ? Number(item.constant) : null,
        };
      }

      return acc;
    },
    {} as Record<string, z.infer<typeof musicDataViewSchema>>,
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
  musicTitle: z.string().min(1),
  chartType: z.enum(chartTypeValues),
  version: z.string().min(1),
  difficulty: z.enum(stdChartDifficultyValues),
});

export type UpdateMusicLevelRequest = z.infer<
  typeof updateMusicLevelRequestSchema
>;

/**
 * Upsert a single chart's level & constant for a given version & chart type.
 * Used by web admins from the data page. Invalidates the table cache so the
 * edit is reflected immediately.
 */
export async function updateMusicLevel({
  musicTitle,
  chartType,
  version,
  difficulty,
  level,
  constant,
}: UpdateMusicLevelRequest): Promise<void> {
  const constantValue = constant === null ? null : constant.toString();

  await db
    .insert(musicLevelTable)
    .values({
      musicTitle,
      chartType,
      version,
      difficulty,
      level,
      constant: constantValue,
    })
    .onConflictDoUpdate({
      target: [
        musicLevelTable.musicTitle,
        musicLevelTable.chartType,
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
  musicTitle: string,
  versions: string[],
): Promise<MusicLevelHistoryItem[]> {
  if (versions.length === 0) {
    return [];
  }

  const data = await db
    .select({
      version: musicLevelTable.version,
      chartType: musicLevelTable.chartType,
      difficulty: musicLevelTable.difficulty,
      level: musicLevelTable.level,
      constant: musicLevelTable.constant,
    })
    .from(musicLevelTable)
    .where(
      and(
        eq(musicLevelTable.musicTitle, musicTitle),
        inArray(musicLevelTable.version, versions),
      ),
    );

  return data.map((item) => ({
    ...item,
    constant: item.constant ? Number(item.constant) : null,
  }));
}

export const updateReleaseDateRequestSchema = releaseDateEditSchema.extend({
  musicTitle: z.string().min(1),
  chartType: z.enum(chartTypeValues),
});

export type UpdateReleaseDateRequest = z.infer<
  typeof updateReleaseDateRequestSchema
>;

/**
 * Set a chart type's JP and Intl release dates (null clears). Used by web
 * admins from the data page. Returns false when there is no music_version
 * row for the title & chart type (its released version is unknown, so a row
 * cannot be created here).
 */
export async function updateReleaseDate({
  musicTitle,
  chartType,
  releaseDate,
  releaseDateIntl,
}: UpdateReleaseDateRequest): Promise<boolean> {
  const updated = await db
    .update(musicVersionTable)
    .set({ releaseDate, releaseDateIntl })
    .where(
      and(
        eq(musicVersionTable.title, musicTitle),
        eq(musicVersionTable.chartType, chartType),
      ),
    )
    .returning({ title: musicVersionTable.title });

  clearMusicDataCache();

  return updated.length > 0;
}

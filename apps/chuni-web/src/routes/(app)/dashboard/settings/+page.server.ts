import { fail } from "@sveltejs/kit";
import { eq, sql } from "drizzle-orm";
import { nanoid } from "nanoid";

import { db } from "$lib/db";

import { hashApiKey, validateManualRatingUploadRecords } from "@repo/core/web";
import { apiKey, manualRatingTable } from "@repo/database/chuni";

import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ parent }) => {
  const { user } = await parent();

  const [apiKeyResult] = await db
    .select({ createdAt: apiKey.createdAt })
    .from(apiKey)
    .where(eq(apiKey.userId, user.id));

  return {
    hasApiKey: Boolean(apiKeyResult),
    apiKeyCreatedAt: apiKeyResult?.createdAt ?? null,
  };
};

export const actions: Actions = {
  generateApiKey: async ({ locals }) => {
    const session = await locals.auth();

    if (!session?.user?.id) {
      return fail(401, { error: "Unauthorized" });
    }

    const newApiKey = nanoid(32);
    const newApiKeyHash = await hashApiKey(newApiKey);

    await db
      .insert(apiKey)
      .values({
        userId: session.user.id,
        apiKeyHash: newApiKeyHash,
      })
      .onConflictDoUpdate({
        target: apiKey.userId,
        set: {
          apiKeyHash: newApiKeyHash,
          createdAt: sql`now()`,
        },
      });

    return { success: true, apiKey: newApiKey };
  },

  insertManualRatingUpload: async ({ request, locals }) => {
    const session = await locals.auth();

    if (!session?.user?.id) {
      return fail(401, {
        manualRatingUpload: {
          status: "error" as const,
          message: "Unauthorized",
        },
      });
    }
    const userId = session.user.id;

    const formData = await request.formData();
    const payload = formData.get("records");

    if (typeof payload !== "string") {
      return fail(400, {
        manualRatingUpload: {
          status: "error" as const,
          message: "Preview the CSV before inserting records.",
        },
      });
    }

    try {
      const records = validateManualRatingUploadRecords(
        JSON.parse(payload),
        "chuni",
      );

      if (records.length === 0) {
        return fail(400, {
          manualRatingUpload: {
            status: "error" as const,
            message: "No rating rows are available to insert.",
          },
        });
      }

      await db.insert(manualRatingTable).values(
        records.map((record) => ({
          userId,
          rating: record.rating.toFixed(4),
          timestamp: new Date(record.timestamp),
        })),
      );

      return {
        manualRatingUpload: {
          status: "inserted" as const,
          insertedCount: records.length,
        },
      };
    } catch (error) {
      return fail(400, {
        manualRatingUpload: {
          status: "error" as const,
          message:
            error instanceof Error
              ? error.message
              : "Could not insert manual ratings.",
        },
      });
    }
  },
};

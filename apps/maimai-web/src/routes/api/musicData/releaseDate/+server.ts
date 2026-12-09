import { error, json } from "@sveltejs/kit";

import { env } from "$env/dynamic/private";
import {
  updateReleaseDate,
  updateReleaseDateRequestSchema,
} from "$lib/functions/musicData";

import { isAdminUser } from "@repo/core/web";

import type { RequestHandler } from "./$types";

export const PATCH: RequestHandler = async ({ request, locals }) => {
  const session = await locals.auth();

  if (!session?.user?.id) {
    error(401, "Unauthorized");
  }

  if (!isAdminUser(session.user.id, env.ADMIN_USER_ID)) {
    error(403, "Forbidden");
  }

  const parsed = updateReleaseDateRequestSchema.safeParse(
    await request.json().catch(() => null),
  );

  if (!parsed.success) {
    error(400, parsed.error.issues[0]?.message ?? "Invalid request body");
  }

  if (!(await updateReleaseDate(parsed.data))) {
    error(404, "No release version record exists for this chart type");
  }

  return json({ status: "success" });
};

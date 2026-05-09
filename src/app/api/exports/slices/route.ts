import type { NextRequest } from "next/server";
import { exportSlicesForActor } from "@/server/export/service";
import { jsonError, jsonOk } from "@/server/http";
import { applyContextCookies, getRequestContext } from "@/server/request-context";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const context = await getRequestContext(request);
    const result = await exportSlicesForActor({
      actor: context.actor,
      rawInput: await request.json()
    });

    return applyContextCookies(jsonOk(result), context);
  } catch (error) {
    console.error("[api/exports/slices] request failed", error);
    return jsonError(error);
  }
}

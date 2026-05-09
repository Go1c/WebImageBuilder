import type { NextRequest } from "next/server";
import { exportPsdForActor } from "@/server/export/service";
import { jsonError, jsonOk } from "@/server/http";
import { applyContextCookies, getRequestContext } from "@/server/request-context";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const context = await getRequestContext(request);
    const result = await exportPsdForActor({
      actor: context.actor,
      rawInput: await request.json()
    });

    return applyContextCookies(jsonOk(result), context);
  } catch (error) {
    console.error("[api/exports/psd] request failed", error);
    return jsonError(error);
  }
}

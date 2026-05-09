import { z } from "zod";
import { getAppConfig } from "../config";
import {
  getAssetForActor,
  recordExport,
  recordUploadedAsset,
  type AssetRecord
} from "../db/repositories";
import type { Actor } from "../db/types";
import { ApiError } from "../http";
import { uploadBuffer } from "../storage/s3";
import { loadExportSource, type LoadedExportSourceWithDimensions } from "./image-source";
import { buildPsdExport } from "./psd";
import { buildSliceExport } from "./slices";
import type { ExportSlice, PsdLayerInput } from "./types";

type ExportLimitOverrides = Partial<{
  maxSlices: number;
  maxSourceBytes: number;
  maxCanvasPixels: number;
}>;

const sourceSchema = z.object({
  assetId: z.string().trim().min(1),
  sessionId: z.string().trim().min(1).optional()
});

const boundsSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().positive(),
  height: z.number().positive()
});

const formatSchema = z.enum(["png", "webp", "jpg"]);
const backgroundSchema = z.enum(["transparent", "white"]).default("transparent");
const scaleSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).default(1);

const sliceOutputSchema = z.discriminatedUnion("mode", [
  z.object({
    format: formatSchema,
    mode: z.literal("scale"),
    scale: scaleSchema,
    background: backgroundSchema
  }),
  z.object({
    format: formatSchema,
    mode: z.literal("exact"),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    background: backgroundSchema
  })
]);

const sliceSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().max(120).default("Asset"),
  bounds: boundsSchema,
  output: sliceOutputSchema
});

const sliceExportSchema = z.object({
  source: sourceSchema,
  slices: z.array(sliceSchema).min(1),
  options: z
    .object({
      zipFileName: z.string().trim().min(1).max(120).default("lumio-assets.zip"),
      includeFullImage: z.boolean().default(true)
    })
    .optional()
});

const psdLayerSchema = z.object({
  id: z.string().trim().min(1).optional(),
  name: z.string().max(120).default("Layer"),
  bounds: boundsSchema,
  opacity: z.number().min(0).max(1).default(1),
  visible: z.boolean().default(true)
});

const psdExportSchema = z.object({
  source: sourceSchema,
  layers: z.array(psdLayerSchema).min(1),
  options: z
    .object({
      fileName: z.string().trim().min(1).max(120).default("lumio-assets.psd"),
      canvasBackground: z.enum(["transparent", "white"]).default("transparent")
    })
    .optional()
});

export type ParsedSliceExportRequest = {
  source: { assetId: string; sessionId?: string };
  slices: ExportSlice[];
  options: {
    zipFileName: string;
    includeFullImage: boolean;
  };
};

export type ParsedPsdExportRequest = {
  source: { assetId: string; sessionId?: string };
  layers: PsdLayerInput[];
  options: {
    fileName: string;
    canvasBackground: "transparent" | "white";
  };
};

export function parseSliceExportRequest(
  rawInput: unknown,
  overrides: ExportLimitOverrides = {}
): ParsedSliceExportRequest {
  const parsed = sliceExportSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ApiError(400, "bad_request", parsed.error.message);
  }

  const maxSlices = overrides.maxSlices ?? getAppConfig().export.maxSlices;
  if (parsed.data.slices.length > maxSlices) {
    throw new ApiError(413, "export_too_large", "Export contains too many slices");
  }

  return {
    ...parsed.data,
    options: {
      zipFileName: parsed.data.options?.zipFileName ?? "lumio-assets.zip",
      includeFullImage: parsed.data.options?.includeFullImage ?? true
    }
  };
}

export function parsePsdExportRequest(
  rawInput: unknown,
  overrides: ExportLimitOverrides = {}
): ParsedPsdExportRequest {
  const parsed = psdExportSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ApiError(400, "bad_request", parsed.error.message);
  }

  const maxSlices = overrides.maxSlices ?? getAppConfig().export.maxSlices;
  if (parsed.data.layers.length > maxSlices) {
    throw new ApiError(413, "export_too_large", "Export contains too many layers");
  }

  return {
    ...parsed.data,
    options: {
      fileName: parsed.data.options?.fileName ?? "lumio-assets.psd",
      canvasBackground: parsed.data.options?.canvasBackground ?? "transparent"
    }
  };
}

export function validateLoadedSource(
  source: LoadedExportSourceWithDimensions,
  overrides: ExportLimitOverrides = {}
): void {
  const config = getAppConfig().export;
  const maxSourceBytes = overrides.maxSourceBytes ?? config.maxSourceBytes;
  const maxCanvasPixels = overrides.maxCanvasPixels ?? config.maxCanvasPixels;

  if (source.buffer.byteLength > maxSourceBytes) {
    throw new ApiError(413, "export_too_large", "Source image is too large");
  }

  if (source.width * source.height > maxCanvasPixels) {
    throw new ApiError(413, "export_too_large", "Source canvas is too large");
  }
}

export async function exportSlicesForActor(input: {
  actor: Actor;
  rawInput: unknown;
}): Promise<Record<string, unknown>> {
  const request = parseSliceExportRequest(input.rawInput);
  const sourceAsset = await requireOwnedSource(input.actor, request.source.assetId);
  const source = await loadExportSource(sourceAsset);
  validateLoadedSource(source);

  const result = await buildSliceExport({
    source,
    slices: request.slices,
    options: request.options
  });
  const stored = await uploadBuffer({
    buffer: result.buffer,
    mimeType: result.mimeType,
    prefix: `exports/slices/${ownerStorageId(input.actor)}`
  });
  const resultAssetId = await recordUploadedAsset({
    userId: input.actor.type === "user" ? input.actor.userId : null,
    anonymousDeviceId:
      input.actor.type === "anonymous" ? input.actor.anonymousDeviceId : null,
    assetType: "export_result",
    storageKey: stored.key,
    url: stored.url,
    mimeType: stored.mimeType
  });
  const exportId = await recordExport({
    actor: input.actor,
    format: "slice-zip",
    sourceType: "asset",
    status: "succeeded",
    inputAssetIds: [sourceAsset.id],
    resultAssetId,
    options: request.options,
    itemCount: request.slices.length,
    sizeBytes: result.sizeBytes,
    spendCredits: 0
  });

  return {
    exportId,
    assetId: resultAssetId,
    key: stored.key,
    url: stored.url,
    mimeType: stored.mimeType,
    fileName: result.fileName,
    sizeBytes: result.sizeBytes,
    manifest: result.manifest
  };
}

export async function exportPsdForActor(input: {
  actor: Actor;
  rawInput: unknown;
}): Promise<Record<string, unknown>> {
  const config = getAppConfig();
  if (!config.export.psdEnabled) {
    throw new ApiError(404, "not_found", "PSD export is disabled");
  }

  const request = parsePsdExportRequest(input.rawInput);
  const sourceAsset = await requireOwnedSource(input.actor, request.source.assetId);
  const source = await loadExportSource(sourceAsset);
  validateLoadedSource(source);

  const result = await buildPsdExport({
    source,
    layers: request.layers,
    options: request.options
  });
  const stored = await uploadBuffer({
    buffer: result.buffer,
    mimeType: result.mimeType,
    prefix: `exports/psd/${ownerStorageId(input.actor)}`
  });
  const resultAssetId = await recordUploadedAsset({
    userId: input.actor.type === "user" ? input.actor.userId : null,
    anonymousDeviceId:
      input.actor.type === "anonymous" ? input.actor.anonymousDeviceId : null,
    assetType: "export_result",
    storageKey: stored.key,
    url: stored.url,
    mimeType: stored.mimeType
  });
  const exportId = await recordExport({
    actor: input.actor,
    format: "psd",
    sourceType: "asset",
    status: "succeeded",
    inputAssetIds: [sourceAsset.id],
    resultAssetId,
    options: request.options,
    itemCount: request.layers.length,
    sizeBytes: result.sizeBytes,
    spendCredits: 0
  });

  return {
    exportId,
    assetId: resultAssetId,
    key: stored.key,
    url: stored.url,
    mimeType: stored.mimeType,
    fileName: result.fileName,
    sizeBytes: result.sizeBytes,
    manifest: result.manifest
  };
}

async function requireOwnedSource(actor: Actor, assetId: string): Promise<AssetRecord> {
  const asset = await getAssetForActor(actor, assetId);
  if (!asset) {
    throw new ApiError(403, "forbidden", "Export source asset was not found for this user");
  }

  return asset;
}

function ownerStorageId(actor: Actor): string {
  return actor.type === "user" ? actor.userId : actor.anonymousDeviceId;
}

import JSZip from "jszip";
import sharp from "sharp";
import { ApiError } from "../http";
import type {
  ExportBounds,
  ExportImageFormat,
  ExportSlice,
  LoadedExportSource,
  SliceExportManifest,
  SliceExportResult
} from "./types";

const jpgMimeExtension = "jpg";

export async function buildSliceExport(input: {
  source: LoadedExportSource;
  slices: ExportSlice[];
  options?: {
    includeFullImage?: boolean;
    zipFileName?: string;
  };
}): Promise<SliceExportResult> {
  const sourceMetadata = await sharp(input.source.buffer).metadata();
  const sourceWidth = sourceMetadata.width;
  const sourceHeight = sourceMetadata.height;
  if (!sourceWidth || !sourceHeight) {
    throw new ApiError(400, "bad_request", "Source image dimensions could not be read");
  }

  const zip = new JSZip();
  const includeFullImage = input.options?.includeFullImage ?? true;
  const manifest: SliceExportManifest = {
    version: 1,
    kind: "slice-zip",
    source: {
      assetId: input.source.assetId,
      width: sourceWidth,
      height: sourceHeight,
      mimeType: input.source.mimeType
    },
    includeFullImage,
    assets: [],
    generatedAt: new Date().toISOString()
  };

  if (includeFullImage) {
    zip.file("full/result.png", await sharp(input.source.buffer).png().toBuffer());
  }

  const usedNames = new Map<string, number>();

  for (const slice of input.slices) {
    const bounds = normalizeBounds(slice.bounds);
    assertBoundsInsideImage(bounds, { width: sourceWidth, height: sourceHeight });
    const outputSize = resolveSliceOutputSize({ bounds, output: slice.output });
    const file = buildAssetFileName(slice, usedNames);
    const buffer = await renderSlice({
      sourceBuffer: input.source.buffer,
      bounds,
      width: outputSize.width,
      height: outputSize.height,
      format: slice.output.format,
      background: slice.output.background
    });

    zip.file(file, buffer);
    manifest.assets.push({
      id: slice.id,
      name: slice.name,
      file,
      bounds,
      format: slice.output.format,
      width: outputSize.width,
      height: outputSize.height
    });
  }

  zip.file("manifest.json", JSON.stringify(manifest, null, 2));
  const buffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 }
  });

  return {
    buffer,
    fileName: sanitizeZipFileName(input.options?.zipFileName),
    mimeType: "application/zip",
    sizeBytes: buffer.byteLength,
    manifest
  };
}

export function resolveSliceOutputSize(input: Pick<ExportSlice, "bounds" | "output">): {
  width: number;
  height: number;
} {
  if (input.output.mode === "exact") {
    return {
      width: Math.max(1, Math.round(input.output.width)),
      height: Math.max(1, Math.round(input.output.height))
    };
  }

  return {
    width: Math.max(1, Math.round(input.bounds.width * input.output.scale)),
    height: Math.max(1, Math.round(input.bounds.height * input.output.scale))
  };
}

export function normalizeBounds(bounds: ExportBounds): ExportBounds {
  return {
    x: Math.round(bounds.x),
    y: Math.round(bounds.y),
    width: Math.round(bounds.width),
    height: Math.round(bounds.height)
  };
}

export function sanitizeAssetFileName(
  slice: Pick<ExportSlice, "id" | "name" | "output">,
  usedNames: Map<string, number>
): string {
  const extension = slice.output.format === "jpg" ? jpgMimeExtension : slice.output.format;
  const fallback = `asset-${slugify(slice.id) || "slice"}`;
  const base = slugify(slice.name) || fallback;
  const key = `${base}.${extension}`;
  const seen = usedNames.get(key) ?? 0;
  usedNames.set(key, seen + 1);

  if (seen === 0) {
    return `${base}.${extension}`;
  }

  return `${base}-${seen + 1}.${extension}`;
}

function buildAssetFileName(
  slice: Pick<ExportSlice, "id" | "name" | "output">,
  usedNames: Map<string, number>
): string {
  return `assets/${sanitizeAssetFileName(slice, usedNames)}`;
}

async function renderSlice(input: {
  sourceBuffer: Buffer;
  bounds: ExportBounds;
  width: number;
  height: number;
  format: ExportImageFormat;
  background?: "transparent" | "white";
}): Promise<Buffer> {
  let pipeline = sharp(input.sourceBuffer)
    .extract({
      left: input.bounds.x,
      top: input.bounds.y,
      width: input.bounds.width,
      height: input.bounds.height
    })
    .resize(input.width, input.height, { fit: "fill" });

  if (input.format === "jpg" || input.background === "white") {
    pipeline = pipeline.flatten({ background: "#ffffff" });
  }

  if (input.format === "png") {
    return pipeline.png().toBuffer();
  }

  if (input.format === "webp") {
    return pipeline.webp({ quality: 92 }).toBuffer();
  }

  return pipeline.jpeg({ quality: 92 }).toBuffer();
}

function assertBoundsInsideImage(bounds: ExportBounds, image: { width: number; height: number }) {
  if (bounds.x < 0 || bounds.y < 0 || bounds.width < 1 || bounds.height < 1) {
    throw new ApiError(400, "bad_request", "Slice bounds must be positive image coordinates");
  }

  if (bounds.x + bounds.width > image.width || bounds.y + bounds.height > image.height) {
    throw new ApiError(400, "bad_request", "Slice bounds exceed the source image");
  }
}

function sanitizeZipFileName(fileName: string | undefined): string {
  const name = (fileName || "lumio-assets")
    .trim()
    .replace(/\.zip$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${name || "lumio-assets"}.zip`;
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
}

import { writePsdBuffer, type Layer, type Psd } from "ag-psd";
import sharp from "sharp";
import { ApiError } from "../http";
import type {
  ExportBounds,
  LoadedExportSource,
  PsdExportManifest,
  PsdExportResult,
  PsdLayerInput
} from "./types";

export async function buildPsdExport(input: {
  source: LoadedExportSource;
  layers: PsdLayerInput[];
  options?: {
    fileName?: string;
    canvasBackground?: "transparent" | "white";
  };
}): Promise<PsdExportResult> {
  const sourceMetadata = await sharp(input.source.buffer).metadata();
  const sourceWidth = sourceMetadata.width;
  const sourceHeight = sourceMetadata.height;
  if (!sourceWidth || !sourceHeight) {
    throw new ApiError(400, "bad_request", "Source image dimensions could not be read");
  }

  const canvasImageData = createCanvasImageData({
    width: sourceWidth,
    height: sourceHeight,
    background: input.options?.canvasBackground ?? "transparent"
  });
  const children: Layer[] = [];
  const manifest: PsdExportManifest = {
    version: 1,
    kind: "psd",
    source: {
      assetId: input.source.assetId,
      width: sourceWidth,
      height: sourceHeight,
      mimeType: input.source.mimeType
    },
    layers: [],
    generatedAt: new Date().toISOString()
  };

  for (const item of input.layers) {
    const bounds = normalizeLayerBounds(item.bounds);
    assertBoundsInsideImage(bounds, { width: sourceWidth, height: sourceHeight });
    const imageData = await cropLayerImage(input.source.buffer, bounds);
    const opacity = clampOpacity(item.opacity ?? 1);
    const visible = item.visible ?? true;

    children.push({
      name: item.name.trim() || item.id || "Layer",
      left: bounds.x,
      top: bounds.y,
      right: bounds.x + bounds.width,
      bottom: bounds.y + bounds.height,
      opacity,
      hidden: !visible,
      imageData
    });

    manifest.layers.push({
      id: item.id,
      name: item.name.trim() || item.id || "Layer",
      left: bounds.x,
      top: bounds.y,
      width: bounds.width,
      height: bounds.height,
      opacity,
      visible
    });
  }

  const psd: Psd = {
    width: sourceWidth,
    height: sourceHeight,
    imageData: canvasImageData,
    children
  };
  const buffer = writePsdBuffer(psd);

  return {
    buffer,
    fileName: sanitizePsdFileName(input.options?.fileName),
    mimeType: "image/vnd.adobe.photoshop",
    sizeBytes: buffer.byteLength,
    manifest
  };
}

async function cropLayerImage(sourceBuffer: Buffer, bounds: ExportBounds) {
  const { data, info } = await sharp(sourceBuffer)
    .extract({
      left: bounds.x,
      top: bounds.y,
      width: bounds.width,
      height: bounds.height
    })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  return {
    data,
    width: info.width,
    height: info.height
  };
}

function createCanvasImageData(input: {
  width: number;
  height: number;
  background: "transparent" | "white";
}) {
  const data = new Uint8Array(input.width * input.height * 4);
  if (input.background === "white") {
    for (let offset = 0; offset < data.length; offset += 4) {
      data[offset] = 255;
      data[offset + 1] = 255;
      data[offset + 2] = 255;
      data[offset + 3] = 255;
    }
  }

  return {
    data,
    width: input.width,
    height: input.height
  };
}

function normalizeLayerBounds(bounds: ExportBounds): ExportBounds {
  return {
    x: Math.round(bounds.x),
    y: Math.round(bounds.y),
    width: Math.round(bounds.width),
    height: Math.round(bounds.height)
  };
}

function assertBoundsInsideImage(bounds: ExportBounds, image: { width: number; height: number }) {
  if (bounds.x < 0 || bounds.y < 0 || bounds.width < 1 || bounds.height < 1) {
    throw new ApiError(400, "bad_request", "PSD layer bounds must be positive image coordinates");
  }

  if (bounds.x + bounds.width > image.width || bounds.y + bounds.height > image.height) {
    throw new ApiError(400, "bad_request", "PSD layer bounds exceed the source image");
  }
}

function clampOpacity(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function sanitizePsdFileName(fileName: string | undefined): string {
  const name = (fileName || "lumio-assets")
    .trim()
    .replace(/\.psd$/i, "")
    .replace(/[^\w-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${name || "lumio-assets"}.psd`;
}

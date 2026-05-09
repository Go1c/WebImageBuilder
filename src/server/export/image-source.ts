import sharp from "sharp";
import type { AssetRecord } from "../db/repositories";
import { fetchAsset } from "../providers/types";
import type { LoadedExportSource } from "./types";

export type LoadedExportSourceWithDimensions = LoadedExportSource & {
  width: number;
  height: number;
};

export async function loadExportSource(
  asset: AssetRecord
): Promise<LoadedExportSourceWithDimensions> {
  const fetched = await fetchAsset(asset.url);
  const metadata = await sharp(fetched.buffer).metadata();
  const width = metadata.width ?? asset.width;
  const height = metadata.height ?? asset.height;
  if (!width || !height) {
    throw new Error("Source image dimensions could not be read");
  }

  return {
    assetId: asset.id,
    buffer: fetched.buffer,
    mimeType: asset.mimeType || fetched.mimeType,
    width,
    height
  };
}

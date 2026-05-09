export type ExportImageFormat = "png" | "webp" | "jpg";

export type ExportBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type SliceOutput =
  | {
      format: ExportImageFormat;
      mode: "scale";
      scale: 1 | 2 | 3 | 4;
      background?: "transparent" | "white";
    }
  | {
      format: ExportImageFormat;
      mode: "exact";
      width: number;
      height: number;
      background?: "transparent" | "white";
    };

export type ExportSlice = {
  id: string;
  name: string;
  bounds: ExportBounds;
  output: SliceOutput;
};

export type LoadedExportSource = {
  assetId: string;
  buffer: Buffer;
  mimeType: string;
  fileName?: string;
};

export type SliceExportManifestAsset = {
  id: string;
  name: string;
  file: string;
  bounds: ExportBounds;
  format: ExportImageFormat;
  width: number;
  height: number;
};

export type SliceExportManifest = {
  version: 1;
  kind: "slice-zip";
  source: {
    assetId: string;
    width: number;
    height: number;
    mimeType: string;
  };
  assets: SliceExportManifestAsset[];
  includeFullImage: boolean;
  generatedAt: string;
};

export type SliceExportResult = {
  buffer: Buffer;
  fileName: string;
  mimeType: "application/zip";
  sizeBytes: number;
  manifest: SliceExportManifest;
};

export type PsdLayerInput = {
  id?: string;
  name: string;
  bounds: ExportBounds;
  opacity?: number;
  visible?: boolean;
};

export type PsdExportManifest = {
  version: 1;
  kind: "psd";
  source: {
    assetId: string;
    width: number;
    height: number;
    mimeType: string;
  };
  layers: Array<{
    id?: string;
    name: string;
    left: number;
    top: number;
    width: number;
    height: number;
    opacity: number;
    visible: boolean;
  }>;
  generatedAt: string;
};

export type PsdExportResult = {
  buffer: Buffer;
  fileName: string;
  mimeType: "image/vnd.adobe.photoshop";
  sizeBytes: number;
  manifest: PsdExportManifest;
};

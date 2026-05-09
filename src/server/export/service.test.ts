import { describe, expect, it } from "vitest";
import { ApiError } from "../http";
import {
  parsePsdExportRequest,
  parseSliceExportRequest,
  validateLoadedSource
} from "./service";

describe("export service request validation", () => {
  it("rejects slice exports above the configured slice limit", () => {
    expect(() =>
      parseSliceExportRequest(
        {
          source: { assetId: "asset-1" },
          slices: [
            {
              id: "a",
              name: "A",
              bounds: { x: 0, y: 0, width: 8, height: 8 },
              output: { format: "png", mode: "scale", scale: 1 }
            },
            {
              id: "b",
              name: "B",
              bounds: { x: 8, y: 0, width: 8, height: 8 },
              output: { format: "png", mode: "scale", scale: 1 }
            }
          ]
        },
        { maxSlices: 1 }
      )
    ).toThrowError(new ApiError(413, "export_too_large", "Export contains too many slices"));
  });

  it("rejects oversized source buffers and canvases with export_too_large", () => {
    expect(() =>
      validateLoadedSource(
        {
          assetId: "asset-1",
          buffer: Buffer.alloc(12),
          mimeType: "image/png",
          width: 3,
          height: 4
        },
        {
          maxSourceBytes: 8,
          maxCanvasPixels: 100
        }
      )
    ).toThrowError(new ApiError(413, "export_too_large", "Source image is too large"));

    expect(() =>
      validateLoadedSource(
        {
          assetId: "asset-1",
          buffer: Buffer.alloc(4),
          mimeType: "image/png",
          width: 11,
          height: 10
        },
        {
          maxSourceBytes: 8,
          maxCanvasPixels: 100
        }
      )
    ).toThrowError(new ApiError(413, "export_too_large", "Source canvas is too large"));
  });

  it("normalizes PSD export defaults", () => {
    const parsed = parsePsdExportRequest({
      source: { assetId: "asset-1" },
      layers: [
        {
          name: "Layer",
          bounds: { x: 1, y: 2, width: 3, height: 4 }
        }
      ]
    });

    expect(parsed.options).toEqual({
      canvasBackground: "transparent",
      fileName: "lumio-assets.psd"
    });
    expect(parsed.layers[0]).toMatchObject({
      opacity: 1,
      visible: true
    });
  });
});

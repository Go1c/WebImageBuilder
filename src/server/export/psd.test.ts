import { readPsd } from "ag-psd";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { buildPsdExport } from "./psd";

describe("PSD export", () => {
  it("creates a readable PSD with layers in requested order and source pixel bounds", async () => {
    const sourceBuffer = await sharp({
      create: {
        width: 16,
        height: 12,
        channels: 4,
        background: { r: 250, g: 90, b: 40, alpha: 1 }
      }
    })
      .png()
      .toBuffer();

    const result = await buildPsdExport({
      source: {
        assetId: "source-asset",
        buffer: sourceBuffer,
        mimeType: "image/png"
      },
      layers: [
        {
          id: "panel",
          name: "Shop Panel",
          bounds: { x: 1, y: 2, width: 10, height: 6 },
          opacity: 1,
          visible: true
        },
        {
          id: "button",
          name: "Play Button",
          bounds: { x: 4, y: 3, width: 8, height: 4 },
          opacity: 0.5,
          visible: false
        }
      ],
      options: {
        fileName: "ui-layout.psd",
        canvasBackground: "transparent"
      }
    });

    expect(result.fileName).toBe("ui-layout.psd");
    expect(result.mimeType).toBe("image/vnd.adobe.photoshop");
    expect(result.manifest.layers).toMatchObject([
      {
        id: "panel",
        name: "Shop Panel",
        left: 1,
        top: 2,
        width: 10,
        height: 6
      },
      {
        id: "button",
        name: "Play Button",
        left: 4,
        top: 3,
        width: 8,
        height: 4
      }
    ]);

    const psd = readPsd(result.buffer, {
      useRawData: true,
      skipCompositeImageData: true,
      skipThumbnail: true
    });
    expect(psd.width).toBe(16);
    expect(psd.height).toBe(12);
    expect(psd.children?.map((layer) => layer.name)).toEqual(["Shop Panel", "Play Button"]);
    expect(psd.children?.[0]).toMatchObject({
      left: 1,
      top: 2,
      right: 11,
      bottom: 8
    });
    expect(psd.children?.[1]).toMatchObject({
      left: 4,
      top: 3,
      right: 12,
      bottom: 7,
      hidden: true
    });
  });
});

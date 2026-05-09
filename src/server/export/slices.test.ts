import JSZip from "jszip";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { buildSliceExport, resolveSliceOutputSize } from "./slices";

describe("slice asset export", () => {
  it("exports full image, manifest, scaled slices, and exact-size slices", async () => {
    const sourceBuffer = await createSourceImage(20, 10);

    const result = await buildSliceExport({
      source: {
        assetId: "source-asset",
        buffer: sourceBuffer,
        mimeType: "image/png"
      },
      slices: [
        {
          id: "play",
          name: "Play Button",
          bounds: { x: 2, y: 1, width: 5, height: 4 },
          output: { format: "png", mode: "scale", scale: 2 }
        },
        {
          id: "shop",
          name: "Shop Panel",
          bounds: { x: 8, y: 2, width: 6, height: 4 },
          output: { format: "webp", mode: "exact", width: 12, height: 8 }
        }
      ],
      options: {
        includeFullImage: true,
        zipFileName: "lumio-assets.zip"
      }
    });

    expect(result.fileName).toBe("lumio-assets.zip");
    expect(result.mimeType).toBe("application/zip");
    expect(result.manifest.source).toMatchObject({
      assetId: "source-asset",
      width: 20,
      height: 10
    });
    expect(result.manifest.assets).toMatchObject([
      {
        id: "play",
        file: "assets/play_button.png",
        width: 10,
        height: 8
      },
      {
        id: "shop",
        file: "assets/shop_panel.webp",
        width: 12,
        height: 8
      }
    ]);

    const zip = await JSZip.loadAsync(result.buffer);
    expect(zip.file("manifest.json")).toBeTruthy();
    expect(zip.file("full/result.png")).toBeTruthy();
    expect(zip.file("assets/play_button.png")).toBeTruthy();
    expect(zip.file("assets/shop_panel.webp")).toBeTruthy();

    const play = await zip.file("assets/play_button.png")!.async("nodebuffer");
    const shop = await zip.file("assets/shop_panel.webp")!.async("nodebuffer");

    await expect(sharp(play).metadata()).resolves.toMatchObject({
      width: 10,
      height: 8,
      format: "png"
    });
    await expect(sharp(shop).metadata()).resolves.toMatchObject({
      width: 12,
      height: 8,
      format: "webp"
    });
  });

  it("sanitizes duplicate names into stable asset filenames", async () => {
    const sourceBuffer = await createSourceImage(16, 16);
    const result = await buildSliceExport({
      source: {
        assetId: "source-asset",
        buffer: sourceBuffer,
        mimeType: "image/png"
      },
      slices: [
        {
          id: "a",
          name: "Coin/Icon!",
          bounds: { x: 0, y: 0, width: 4, height: 4 },
          output: { format: "png", mode: "scale", scale: 1 }
        },
        {
          id: "b",
          name: "coin icon",
          bounds: { x: 4, y: 0, width: 4, height: 4 },
          output: { format: "png", mode: "scale", scale: 1 }
        },
        {
          id: "c",
          name: "   ",
          bounds: { x: 8, y: 0, width: 4, height: 4 },
          output: { format: "jpg", mode: "scale", scale: 1, background: "white" }
        }
      ],
      options: { includeFullImage: false }
    });

    expect(result.manifest.assets.map((asset) => asset.file)).toEqual([
      "assets/coin_icon.png",
      "assets/coin_icon-2.png",
      "assets/asset-c.jpg"
    ]);
  });

  it("resolves scaled and exact target dimensions", () => {
    expect(
      resolveSliceOutputSize({
        bounds: { x: 0, y: 0, width: 15, height: 9 },
        output: { format: "png", mode: "scale", scale: 3 }
      })
    ).toEqual({ width: 45, height: 27 });

    expect(
      resolveSliceOutputSize({
        bounds: { x: 0, y: 0, width: 15, height: 9 },
        output: { format: "webp", mode: "exact", width: 128, height: 64 }
      })
    ).toEqual({ width: 128, height: 64 });
  });
});

async function createSourceImage(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 40, g: 120, b: 220, alpha: 1 }
    }
  })
    .png()
    .toBuffer();
}

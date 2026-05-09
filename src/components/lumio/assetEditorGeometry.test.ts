import { describe, expect, it } from "vitest";
import {
  clampImageBounds,
  imageBoundsToViewportRect,
  viewportRectToImageBounds
} from "./assetEditorGeometry";

describe("asset editor geometry", () => {
  it("maps a viewport selection rectangle back to original image pixels", () => {
    const bounds = viewportRectToImageBounds({
      rect: { x: 120, y: 70, width: 200, height: 100 },
      imageViewport: { x: 100, y: 50, width: 400, height: 200 },
      imageSize: { width: 800, height: 400 }
    });

    expect(bounds).toEqual({ x: 40, y: 40, width: 400, height: 200 });
  });

  it("maps original image bounds into the current viewport", () => {
    const rect = imageBoundsToViewportRect({
      bounds: { x: 40, y: 40, width: 400, height: 200 },
      imageViewport: { x: 100, y: 50, width: 400, height: 200 },
      imageSize: { width: 800, height: 400 }
    });

    expect(rect).toEqual({ x: 120, y: 70, width: 200, height: 100 });
  });

  it("clamps dragged bounds inside the source image", () => {
    expect(
      clampImageBounds(
        { x: -12, y: 90, width: 80, height: 40 },
        { width: 100, height: 100 }
      )
    ).toEqual({ x: 0, y: 60, width: 80, height: 40 });
  });
});

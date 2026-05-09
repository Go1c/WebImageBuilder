export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Size = {
  width: number;
  height: number;
};

export function viewportRectToImageBounds(input: {
  rect: Rect;
  imageViewport: Rect;
  imageSize: Size;
}): Rect {
  const scaleX = input.imageSize.width / input.imageViewport.width;
  const scaleY = input.imageSize.height / input.imageViewport.height;

  return clampImageBounds(
    {
      x: Math.round((input.rect.x - input.imageViewport.x) * scaleX),
      y: Math.round((input.rect.y - input.imageViewport.y) * scaleY),
      width: Math.round(input.rect.width * scaleX),
      height: Math.round(input.rect.height * scaleY)
    },
    input.imageSize
  );
}

export function imageBoundsToViewportRect(input: {
  bounds: Rect;
  imageViewport: Rect;
  imageSize: Size;
}): Rect {
  const scaleX = input.imageViewport.width / input.imageSize.width;
  const scaleY = input.imageViewport.height / input.imageSize.height;

  return {
    x: Math.round(input.imageViewport.x + input.bounds.x * scaleX),
    y: Math.round(input.imageViewport.y + input.bounds.y * scaleY),
    width: Math.round(input.bounds.width * scaleX),
    height: Math.round(input.bounds.height * scaleY)
  };
}

export function clampImageBounds(bounds: Rect, imageSize: Size): Rect {
  const width = Math.max(1, Math.min(Math.round(bounds.width), imageSize.width));
  const height = Math.max(1, Math.min(Math.round(bounds.height), imageSize.height));
  const x = Math.max(0, Math.min(Math.round(bounds.x), imageSize.width - width));
  const y = Math.max(0, Math.min(Math.round(bounds.y), imageSize.height - height));

  return { x, y, width, height };
}

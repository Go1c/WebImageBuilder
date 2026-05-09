"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { AssetEditorTool, AssetSlice } from "./AssetEditor";
import { clampImageBounds, type Rect, type Size } from "./assetEditorGeometry";

type DragState =
  | {
      type: "create";
      start: { x: number; y: number };
      current: { x: number; y: number };
    }
  | {
      type: "move";
      id: string;
      start: { x: number; y: number };
      original: Rect;
    }
  | {
      type: "resize";
      id: string;
      corner: "nw" | "ne" | "sw" | "se";
      start: { x: number; y: number };
      original: Rect;
    };

export function AssetEditorCanvas({
  sourceUrl,
  tool,
  zoom,
  imageSize,
  slices,
  selectedId,
  onImageLoad,
  onCreateSlice,
  onSelectSlice,
  onChangeBounds
}: {
  sourceUrl: string;
  tool: AssetEditorTool;
  zoom: number;
  imageSize: Size | null;
  slices: AssetSlice[];
  selectedId: string | null;
  onImageLoad: (size: Size) => void;
  onCreateSlice: (bounds: Rect) => void;
  onSelectSlice: (id: string | null) => void;
  onChangeBounds: (id: string, bounds: Rect) => void;
}) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const displayWidth = imageSize ? imageSize.width * zoom : 0;
  const displayHeight = imageSize ? imageSize.height * zoom : 0;
  const preview = drag?.type === "create" && imageSize
    ? makeCreateBounds(drag.start, drag.current, imageSize)
    : null;

  function imagePoint(event: PointerEvent): { x: number; y: number } | null {
    if (!frameRef.current || !imageSize) return null;
    const rect = frameRef.current.getBoundingClientRect();
    return {
      x: Math.round((event.clientX - rect.left) / zoom),
      y: Math.round((event.clientY - rect.top) / zoom)
    };
  }

  function handleStagePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!imageSize) return;
    if (event.target !== frameRef.current) return;
    const point = imagePoint(event);
    if (!point) return;

    if (tool === "box") {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDrag({ type: "create", start: point, current: point });
      onSelectSlice(null);
      return;
    }

    onSelectSlice(null);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag || !imageSize) return;
    const point = imagePoint(event);
    if (!point) return;

    if (drag.type === "create") {
      setDrag({ ...drag, current: point });
      return;
    }

    if (drag.type === "move") {
      onChangeBounds(
        drag.id,
        clampImageBounds(
          {
            ...drag.original,
            x: drag.original.x + point.x - drag.start.x,
            y: drag.original.y + point.y - drag.start.y
          },
          imageSize
        )
      );
      return;
    }

    onChangeBounds(drag.id, resizeBounds(drag.original, drag.corner, point, drag.start, imageSize));
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!drag || !imageSize) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (drag.type === "create") {
      const bounds = makeCreateBounds(drag.start, drag.current, imageSize);
      if (bounds.width >= 4 && bounds.height >= 4) {
        onCreateSlice(bounds);
      }
    }
    setDrag(null);
  }

  return (
    <main className="asset-editor-canvas">
      <div className="asset-editor-canvas__scroll">
        <div
          ref={frameRef}
          className="asset-editor-canvas__frame"
          style={{ width: displayWidth || "auto", height: displayHeight || "auto" }}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => setDrag(null)}
        >
          <img
            src={sourceUrl}
            alt=""
            draggable={false}
            style={imageSize ? { width: displayWidth, height: displayHeight } : undefined}
            onLoad={(event) => {
              onImageLoad({
                width: event.currentTarget.naturalWidth,
                height: event.currentTarget.naturalHeight
              });
            }}
          />

          {slices.map((slice) => (
            <SliceBox
              key={slice.id}
              slice={slice}
              zoom={zoom}
              selected={slice.id === selectedId}
              onSelect={() => onSelectSlice(slice.id)}
              onMoveStart={(event) => {
                if (!imageSize || tool === "box") return;
                const point = imagePoint(event);
                if (!point) return;
                frameRef.current?.setPointerCapture(event.pointerId);
                onSelectSlice(slice.id);
                setDrag({ type: "move", id: slice.id, start: point, original: slice.bounds });
              }}
              onResizeStart={(corner, event) => {
                if (!imageSize) return;
                const point = imagePoint(event);
                if (!point) return;
                event.stopPropagation();
                frameRef.current?.setPointerCapture(event.pointerId);
                onSelectSlice(slice.id);
                setDrag({ type: "resize", id: slice.id, corner, start: point, original: slice.bounds });
              }}
            />
          ))}

          {preview && (
            <div
              className="asset-editor-canvas__selection"
              style={{
                left: preview.x * zoom,
                top: preview.y * zoom,
                width: preview.width * zoom,
                height: preview.height * zoom
              }}
            />
          )}
        </div>
      </div>
    </main>
  );
}

function SliceBox({
  slice,
  zoom,
  selected,
  onSelect,
  onMoveStart,
  onResizeStart
}: {
  slice: AssetSlice;
  zoom: number;
  selected: boolean;
  onSelect: () => void;
  onMoveStart: (event: PointerEvent<HTMLDivElement>) => void;
  onResizeStart: (
    corner: "nw" | "ne" | "sw" | "se",
    event: PointerEvent<HTMLButtonElement>
  ) => void;
}) {
  const style = {
    left: slice.bounds.x * zoom,
    top: slice.bounds.y * zoom,
    width: slice.bounds.width * zoom,
    height: slice.bounds.height * zoom
  };

  return (
    <div
      className={`asset-editor-canvas__slice${selected ? " is-selected" : ""}`}
      style={style}
      onPointerDown={onMoveStart}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
    >
      <span>{slice.name}</span>
      {(["nw", "ne", "sw", "se"] as const).map((corner) => (
        <button
          key={corner}
          type="button"
          aria-label={`Resize ${corner}`}
          className={`asset-editor-canvas__handle is-${corner}`}
          onPointerDown={(event) => onResizeStart(corner, event)}
        />
      ))}
    </div>
  );
}

function makeCreateBounds(
  start: { x: number; y: number },
  current: { x: number; y: number },
  imageSize: Size
): Rect {
  const x = Math.min(start.x, current.x);
  const y = Math.min(start.y, current.y);
  return clampImageBounds(
    {
      x,
      y,
      width: Math.abs(current.x - start.x),
      height: Math.abs(current.y - start.y)
    },
    imageSize
  );
}

function resizeBounds(
  original: Rect,
  corner: "nw" | "ne" | "sw" | "se",
  current: { x: number; y: number },
  start: { x: number; y: number },
  imageSize: Size
): Rect {
  const dx = current.x - start.x;
  const dy = current.y - start.y;
  let x = original.x;
  let y = original.y;
  let width = original.width;
  let height = original.height;

  if (corner.includes("w")) {
    x = original.x + dx;
    width = original.width - dx;
  } else {
    width = original.width + dx;
  }

  if (corner.includes("n")) {
    y = original.y + dy;
    height = original.height - dy;
  } else {
    height = original.height + dy;
  }

  if (width < 4) {
    width = 4;
    x = corner.includes("w") ? original.x + original.width - 4 : x;
  }
  if (height < 4) {
    height = 4;
    y = corner.includes("n") ? original.y + original.height - 4 : y;
  }

  return clampImageBounds({ x, y, width, height }, imageSize);
}

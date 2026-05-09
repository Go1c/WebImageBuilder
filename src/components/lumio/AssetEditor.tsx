"use client";

import { useMemo, useState } from "react";
import { AssetEditorCanvas } from "./AssetEditorCanvas";
import { ExportModal } from "./ExportModal";
import { SliceInspector } from "./SliceInspector";
import type { Rect } from "./assetEditorGeometry";

export type AssetSliceFormat = "png" | "webp" | "jpg";

export type AssetSliceOutput =
  | {
      format: AssetSliceFormat;
      mode: "scale";
      scale: 1 | 2 | 3 | 4;
      background: "transparent" | "white";
    }
  | {
      format: AssetSliceFormat;
      mode: "exact";
      width: number;
      height: number;
      background: "transparent" | "white";
    };

export type AssetSlice = {
  id: string;
  name: string;
  bounds: Rect;
  output: AssetSliceOutput;
};

export type AssetEditorSource = {
  assetId: string;
  imageUrl: string;
  title?: string;
};

export type AssetEditorTool = "select" | "box" | "move" | "erase" | "remove-bg";

export function AssetEditor({
  source,
  onClose
}: {
  source: AssetEditorSource;
  onClose: () => void;
}) {
  const [tool, setTool] = useState<AssetEditorTool>("select");
  const [zoom, setZoom] = useState(1);
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [slices, setSlices] = useState<AssetSlice[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const selectedSlice = useMemo(
    () => slices.find((slice) => slice.id === selectedId) ?? null,
    [selectedId, slices]
  );

  function addSlice(bounds: Rect) {
    const index = slices.length + 1;
    const slice: AssetSlice = {
      id: `slice-${Date.now()}-${index}`,
      name: `asset_${index}`,
      bounds,
      output: {
        format: "png",
        mode: "scale",
        scale: 1,
        background: "transparent"
      }
    };
    setSlices((items) => [...items, slice]);
    setSelectedId(slice.id);
    setTool("select");
  }

  function updateSlice(id: string, patch: Partial<AssetSlice>) {
    setSlices((items) =>
      items.map((slice) => (slice.id === id ? { ...slice, ...patch } : slice))
    );
  }

  function updateSliceBounds(id: string, bounds: Rect) {
    updateSlice(id, { bounds });
  }

  function duplicateSlice(id: string) {
    const slice = slices.find((item) => item.id === id);
    if (!slice) return;
    const duplicate: AssetSlice = {
      ...slice,
      id: `slice-${Date.now()}`,
      name: `${slice.name}_copy`,
      bounds: {
        ...slice.bounds,
        x: slice.bounds.x + 12,
        y: slice.bounds.y + 12
      }
    };
    setSlices((items) => [...items, duplicate]);
    setSelectedId(duplicate.id);
  }

  function deleteSlice(id: string) {
    setSlices((items) => items.filter((slice) => slice.id !== id));
    if (selectedId === id) {
      setSelectedId(null);
    }
  }

  function applyOutputToAll(output: AssetSliceOutput) {
    setSlices((items) => items.map((slice) => ({ ...slice, output })));
  }

  return (
    <div className="asset-editor">
      <header className="asset-editor__bar">
        <div>
          <h2>{source.title ?? "Asset Editor"}</h2>
          <span>
            {imageSize ? `${imageSize.width} × ${imageSize.height}` : "Loading image"}
            {" · "}
            {slices.length} slices
          </span>
        </div>
        <nav className="asset-editor__tools" aria-label="Asset editor tools">
          <ToolButton active={tool === "select"} onClick={() => setTool("select")}>选择</ToolButton>
          <ToolButton active={tool === "box"} onClick={() => setTool("box")}>框选</ToolButton>
          <ToolButton active={tool === "move"} onClick={() => setTool("move")}>移动</ToolButton>
          <ToolButton active={tool === "erase"} onClick={() => setTool("erase")} disabled>擦除 Beta</ToolButton>
          <ToolButton active={tool === "remove-bg"} onClick={() => setTool("remove-bg")} disabled>去背景 Beta</ToolButton>
        </nav>
        <div className="asset-editor__actions">
          <button type="button" onClick={() => setZoom(0.5)}>50%</button>
          <button type="button" onClick={() => setZoom(1)}>100%</button>
          <button type="button" onClick={() => setZoom((value) => Math.min(4, value + 0.25))}>+</button>
          <button type="button" onClick={() => setZoom((value) => Math.max(0.25, value - 0.25))}>-</button>
          <button
            type="button"
            className="asset-editor__primary"
            onClick={() => setExportOpen(true)}
            disabled={slices.length === 0}
          >
            导出
          </button>
          <button type="button" onClick={onClose}>关闭</button>
        </div>
      </header>

      <div className="asset-editor__workspace">
        <AssetEditorCanvas
          sourceUrl={source.imageUrl}
          tool={tool}
          zoom={zoom}
          imageSize={imageSize}
          slices={slices}
          selectedId={selectedId}
          onImageLoad={setImageSize}
          onCreateSlice={addSlice}
          onSelectSlice={setSelectedId}
          onChangeBounds={updateSliceBounds}
        />

        <SliceInspector
          slices={slices}
          selectedId={selectedId}
          selectedSlice={selectedSlice}
          onSelect={setSelectedId}
          onUpdate={updateSlice}
          onDuplicate={duplicateSlice}
          onDelete={deleteSlice}
          onApplyOutputToAll={applyOutputToAll}
        />
      </div>

      <ExportModal
        open={exportOpen}
        source={source}
        slices={slices}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}

function ToolButton({
  active,
  disabled,
  onClick,
  children
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" aria-pressed={active} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

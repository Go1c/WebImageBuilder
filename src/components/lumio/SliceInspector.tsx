"use client";

import type { AssetSlice, AssetSliceOutput } from "./AssetEditor";
import type { Rect } from "./assetEditorGeometry";

export function SliceInspector({
  slices,
  selectedId,
  selectedSlice,
  onSelect,
  onUpdate,
  onDuplicate,
  onDelete,
  onApplyOutputToAll
}: {
  slices: AssetSlice[];
  selectedId: string | null;
  selectedSlice: AssetSlice | null;
  onSelect: (id: string) => void;
  onUpdate: (id: string, patch: Partial<AssetSlice>) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onApplyOutputToAll: (output: AssetSliceOutput) => void;
}) {
  return (
    <aside className="slice-inspector">
      <div className="slice-inspector__head">
        <h3>素材列表</h3>
        <span>{slices.length}</span>
      </div>

      <div className="slice-inspector__list">
        {slices.length === 0 ? (
          <div className="slice-inspector__empty">在画布上框选素材</div>
        ) : (
          slices.map((slice) => (
            <button
              key={slice.id}
              type="button"
              className={slice.id === selectedId ? "is-selected" : ""}
              onClick={() => onSelect(slice.id)}
            >
              <strong>{slice.name}</strong>
              <span>
                {slice.bounds.x}, {slice.bounds.y} · {slice.bounds.width} × {slice.bounds.height}
              </span>
            </button>
          ))
        )}
      </div>

      {selectedSlice && (
        <div className="slice-inspector__form">
          <label>
            名称
            <input
              value={selectedSlice.name}
              onChange={(event) => onUpdate(selectedSlice.id, { name: event.target.value })}
            />
          </label>

          <div className="slice-inspector__grid">
            <NumberField label="X" value={selectedSlice.bounds.x} onChange={(x) => updateBounds(selectedSlice, { x }, onUpdate)} />
            <NumberField label="Y" value={selectedSlice.bounds.y} onChange={(y) => updateBounds(selectedSlice, { y }, onUpdate)} />
            <NumberField label="W" value={selectedSlice.bounds.width} onChange={(width) => updateBounds(selectedSlice, { width }, onUpdate)} />
            <NumberField label="H" value={selectedSlice.bounds.height} onChange={(height) => updateBounds(selectedSlice, { height }, onUpdate)} />
          </div>

          <label>
            格式
            <select
              value={selectedSlice.output.format}
              onChange={(event) =>
                onUpdate(selectedSlice.id, {
                  output: { ...selectedSlice.output, format: event.target.value as "png" | "webp" | "jpg" }
                })
              }
            >
              <option value="png">PNG</option>
              <option value="webp">WebP</option>
              <option value="jpg">JPG</option>
            </select>
          </label>

          <label>
            分辨率
            <select
              value={selectedSlice.output.mode}
              onChange={(event) => {
                const mode = event.target.value as "scale" | "exact";
                onUpdate(selectedSlice.id, {
                  output:
                    mode === "scale"
                      ? {
                          format: selectedSlice.output.format,
                          mode: "scale",
                          scale: 1,
                          background: selectedSlice.output.background
                        }
                      : {
                          format: selectedSlice.output.format,
                          mode: "exact",
                          width: selectedSlice.bounds.width,
                          height: selectedSlice.bounds.height,
                          background: selectedSlice.output.background
                        }
                });
              }}
            >
              <option value="scale">倍数</option>
              <option value="exact">自定义</option>
            </select>
          </label>

          {selectedSlice.output.mode === "scale" ? (
            <div className="slice-inspector__scale">
              {([1, 2, 3, 4] as const).map((scale) => (
                <button
                  key={scale}
                  type="button"
                  aria-pressed={selectedSlice.output.mode === "scale" && selectedSlice.output.scale === scale}
                  onClick={() =>
                    onUpdate(selectedSlice.id, {
                      output: { ...selectedSlice.output, mode: "scale", scale }
                    })
                  }
                >
                  {scale}x
                </button>
              ))}
            </div>
          ) : (
            <div className="slice-inspector__grid">
              <NumberField
                label="Width"
                value={selectedSlice.output.width}
                onChange={(width) => {
                  if (selectedSlice.output.mode !== "exact") return;
                  onUpdate(selectedSlice.id, {
                    output: { ...selectedSlice.output, width }
                  });
                }}
              />
              <NumberField
                label="Height"
                value={selectedSlice.output.height}
                onChange={(height) => {
                  if (selectedSlice.output.mode !== "exact") return;
                  onUpdate(selectedSlice.id, {
                    output: { ...selectedSlice.output, height }
                  });
                }}
              />
            </div>
          )}

          <label>
            背景
            <select
              value={selectedSlice.output.background}
              onChange={(event) =>
                onUpdate(selectedSlice.id, {
                  output: {
                    ...selectedSlice.output,
                    background: event.target.value as "transparent" | "white"
                  }
                })
              }
            >
              <option value="transparent">透明</option>
              <option value="white">白色</option>
            </select>
          </label>

          <div className="slice-inspector__buttons">
            <button type="button" onClick={() => onApplyOutputToAll(selectedSlice.output)}>
              应用到全部
            </button>
            <button type="button" onClick={() => onDuplicate(selectedSlice.id)}>
              复制
            </button>
            <button type="button" onClick={() => onDelete(selectedSlice.id)}>
              删除
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}

function NumberField({
  label,
  value,
  onChange
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value || 1))}
      />
    </label>
  );
}

function updateBounds(
  slice: AssetSlice,
  patch: Partial<Rect>,
  onUpdate: (id: string, patch: Partial<AssetSlice>) => void
) {
  onUpdate(slice.id, {
    bounds: {
      ...slice.bounds,
      ...patch
    }
  });
}

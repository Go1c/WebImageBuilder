"use client";

import { useMemo, useState } from "react";
import type { AssetEditorSource, AssetSlice } from "./AssetEditor";

type ExportKind = "zip" | "psd";

export function ExportModal({
  open,
  source,
  slices,
  onClose
}: {
  open: boolean;
  source: AssetEditorSource;
  slices: AssetSlice[];
  onClose: () => void;
}) {
  const [kind, setKind] = useState<ExportKind>("zip");
  const [includeFullImage, setIncludeFullImage] = useState(true);
  const [fileName, setFileName] = useState("lumio-assets.zip");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string; fileName: string; sizeBytes: number } | null>(null);

  const totalPixels = useMemo(
    () => slices.reduce((sum, slice) => sum + slice.bounds.width * slice.bounds.height, 0),
    [slices]
  );

  if (!open) {
    return null;
  }

  async function submit() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch(kind === "zip" ? "/api/exports/slices" : "/api/exports/psd", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          kind === "zip"
            ? {
                source: { assetId: source.assetId },
                slices,
                options: {
                  includeFullImage,
                  zipFileName: fileName.endsWith(".zip") ? fileName : `${fileName}.zip`
                }
              }
            : {
                source: { assetId: source.assetId },
                layers: slices.map((slice) => ({
                  id: slice.id,
                  name: slice.name,
                  bounds: slice.bounds,
                  opacity: 1,
                  visible: true
                })),
                options: {
                  fileName: fileName.endsWith(".psd") ? fileName : `${fileName}.psd`,
                  canvasBackground: "transparent"
                }
              }
        )
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error?.message ?? `HTTP ${response.status}`);
      }
      setResult({
        url: data.url,
        fileName: data.fileName,
        sizeBytes: Number(data.sizeBytes ?? 0)
      });
    } catch (event) {
      setError(event instanceof Error ? event.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="export-modal-backdrop" role="dialog" aria-modal="true">
      <div className="export-modal">
        <header>
          <div>
            <h3>导出素材</h3>
            <span>{slices.length} slices · {Math.round(totalPixels / 1000)}K px</span>
          </div>
          <button type="button" onClick={onClose}>关闭</button>
        </header>

        <div className="export-modal__tabs">
          <button
            type="button"
            aria-pressed={kind === "zip"}
            onClick={() => {
              setKind("zip");
              setFileName("lumio-assets.zip");
            }}
          >
            PNG/WebP/JPG Zip
          </button>
          <button
            type="button"
            aria-pressed={kind === "psd"}
            onClick={() => {
              setKind("psd");
              setFileName("lumio-assets.psd");
            }}
          >
            PSD
          </button>
        </div>

        <label>
          文件名
          <input value={fileName} onChange={(event) => setFileName(event.target.value)} />
        </label>

        {kind === "zip" && (
          <label className="export-modal__check">
            <input
              type="checkbox"
              checked={includeFullImage}
              onChange={(event) => setIncludeFullImage(event.target.checked)}
            />
            Include full image
          </label>
        )}

        {error && <div className="export-modal__error">{error}</div>}
        {result && (
          <a className="export-modal__download" href={result.url} download={result.fileName}>
            下载 {result.fileName} ({formatBytes(result.sizeBytes)})
          </a>
        )}

        <footer>
          <button type="button" onClick={onClose}>取消</button>
          <button type="button" className="asset-editor__primary" disabled={busy || slices.length === 0} onClick={submit}>
            {busy ? "导出中..." : "开始导出"}
          </button>
        </footer>
      </div>
    </div>
  );
}

function formatBytes(size: number): string {
  if (size >= 1024 * 1024) {
    return `${(size / 1024 / 1024).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(size / 1024))} KB`;
}

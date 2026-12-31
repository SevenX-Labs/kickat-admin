"use client";

import { useEffect, useRef, useState } from "react";
import { Move, X, ZoomIn, ZoomOut } from "lucide-react";
import { BANNER_IMAGE_SPECS, BannerCropSlot } from "@/services/adminBannersService";

interface BannerImageCropperModalProps {
  file: File;
  slot: BannerCropSlot;
  onCancel: () => void;
  onCropComplete: (croppedFile: File) => void;
}

export function BannerImageCropperModal({
  file,
  slot,
  onCancel,
  onCropComplete,
}: BannerImageCropperModalProps) {
  const spec = BANNER_IMAGE_SPECS[slot];
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const [imgUrl, setImgUrl] = useState<string>("");
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({ w: 600, h: 600 / spec.aspect });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setImgUrl(url);
    const img = new Image();
    img.onload = () => {
      setImgEl(img);
      setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const measure = () => {
      if (!frameRef.current) return;
      const rect = frameRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setFrameSize({ w: rect.width, h: rect.height });
      }
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Minimum scale so the image always covers 100% of the locked crop box (no empty bars).
  const baseScale =
    naturalSize.w > 0 && naturalSize.h > 0
      ? Math.max(frameSize.w / naturalSize.w, frameSize.h / naturalSize.h)
      : 1;
  const totalScale = baseScale * zoom;
  const renderedW = naturalSize.w * totalScale;
  const renderedH = naturalSize.h * totalScale;
  const maxOffsetX = Math.max(0, (renderedW - frameSize.w) / 2);
  const maxOffsetY = Math.max(0, (renderedH - frameSize.h) / 2);

  const clampOffset = (x: number, y: number, z = zoom) => {
    const scale = baseScale * z;
    const mx = Math.max(0, (naturalSize.w * scale - frameSize.w) / 2);
    const my = Math.max(0, (naturalSize.h * scale - frameSize.h) / 2);
    return {
      x: Math.max(-mx, Math.min(mx, x)),
      y: Math.max(-my, Math.min(my, y)),
    };
  };

  const handleZoomChange = (nextZoom: number) => {
    const clampedZ = Math.max(1, Math.min(3, nextZoom));
    setZoom(clampedZ);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZ));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleSaveCrop = async () => {
    if (!imgEl || naturalSize.w === 0) return;
    setExporting(true);
    try {
      // Map visible crop frame back to source pixel coordinates
      const srcW = frameSize.w / totalScale;
      const srcH = frameSize.h / totalScale;
      const srcLeft = Math.max(
        0,
        Math.min(naturalSize.w - srcW, (renderedW / 2 - frameSize.w / 2 - offset.x) / totalScale),
      );
      const srcTop = Math.max(
        0,
        Math.min(naturalSize.h - srcH, (renderedH / 2 - frameSize.h / 2 - offset.y) / totalScale),
      );

      // Export at recommended resolution when source allows; avoid needless blurry upscaling.
      const outW = Math.min(spec.recommendedW, Math.max(spec.minW, Math.round(srcW)));
      const outH = Math.round(outW / spec.aspect);

      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(imgEl, srcLeft, srcTop, srcW, srcH, 0, 0, outW, outH);

      const blob: Blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Could not export cropped image."))),
          "image/webp",
          0.9,
        );
      });

      const base = file.name.replace(/\.[^.]+$/, "") || slot;
      const croppedFile = new File([blob], `${base}-${slot}.webp`, { type: "image/webp" });
      onCropComplete(croppedFile);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-[#111c24]/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-fraunces text-lg font-bold text-[#2A241E]">
              Crop {spec.label} ({spec.aspectLabel})
            </h3>
            <p className="text-xs text-slate-500">
              Drag to reposition, use zoom slider. Output target: {spec.recommendedW}×{spec.recommendedH}px.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cancel crop"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="rounded-2xl bg-slate-900 p-4 flex items-center justify-center">
            <div
              ref={frameRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative w-full overflow-hidden rounded-xl cursor-grab active:cursor-grabbing select-none touch-none bg-slate-800"
              style={{
                aspectRatio: `${spec.aspect}`,
                maxWidth: slot === "mobile" ? "380px" : "100%",
              }}
            >
              {imgUrl && (
                <img
                  src={imgUrl}
                  alt="Crop preview"
                  draggable={false}
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    width: `${renderedW}px`,
                    height: `${renderedH}px`,
                    maxWidth: "none",
                    transform: `translate(calc(-50% + ${Math.max(-maxOffsetX, Math.min(maxOffsetX, offset.x))}px), calc(-50% + ${Math.max(-maxOffsetY, Math.min(maxOffsetY, offset.y))}px))`,
                    pointerEvents: "none",
                  }}
                />
              )}

              {/* Middle 90% safe-area guide */}
              <div
                aria-hidden="true"
                className="absolute inset-[5%] border-2 border-dashed border-amber-300/90 rounded-md pointer-events-none shadow-[0_0_0_9999px_rgba(17,28,36,0.18)]"
              >
                <span className="absolute top-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#111c24]/75 text-amber-200 text-[10px] font-bold whitespace-nowrap">
                  Safe area — keep important text inside middle 90%
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
              <button
                type="button"
                onClick={() => handleZoomChange(zoom - 0.15)}
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.01}
                value={zoom}
                onChange={(e) => handleZoomChange(Number(e.target.value))}
                className="flex-1 accent-orange-500"
                aria-label="Zoom level"
              />
              <button
                type="button"
                onClick={() => handleZoomChange(zoom + 0.15)}
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <span className="text-xs font-bold text-slate-600 w-11 text-right">
                {zoom.toFixed(1)}×
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
              <Move className="h-3.5 w-3.5" /> Drag image to adjust frame
            </span>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <span className="text-[11px] text-slate-500">
              Source: <strong>{naturalSize.w}×{naturalSize.h}px</strong> · Minimum: {spec.minW}×{spec.minH}px
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={exporting || naturalSize.w === 0}
                onClick={() => void handleSaveCrop()}
                className="px-5 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold hover:bg-orange-600 disabled:opacity-60"
              >
                {exporting ? "Cropping..." : "Save & Upload"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

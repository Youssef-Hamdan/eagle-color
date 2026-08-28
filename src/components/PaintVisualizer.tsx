"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SWATCHES = ["#282561", "#00AAE2", "#BCD683", "#FF9D00"] as const;
const DEFAULT_COLOR = "#00AAE2";
const MIN_BRUSH = 4;
const MAX_BRUSH = 96;
const DEFAULT_BRUSH = 32;
const MAX_CANVAS_EDGE = 4096;
const SEGMENT_URL = "http://localhost:8000/segment";
const BRUSH_DRAG_THRESHOLD_PX = 6;
const SPECKLE_PIXELS = 48;

type BlendMode = "multiply" | "color";
type Tool = "paint" | "erase";
type Point = { x: number; y: number };

function getCanvasPoint(
  event: Pick<PointerEvent, "clientX" | "clientY">,
  canvas: HTMLCanvasElement,
): Point {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function hexToRgb(hex: string) {
  const value = hex.replace("#", "");
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function displayScale(canvas: HTMLCanvasElement) {
  const rect = canvas.getBoundingClientRect();
  return rect.width > 0 ? canvas.width / rect.width : 1;
}

function regionAt(
  point: Point,
  width: number,
  height: number,
  regionIds: Int32Array,
  radius = 0,
  sizes?: number[],
) {
  const x = Math.min(width - 1, Math.max(0, Math.floor(point.x)));
  const y = Math.min(height - 1, Math.max(0, Math.floor(point.y)));
  const exact = regionIds[y * width + x] ?? -1;
  if (exact >= 0) return exact;
  if (radius <= 0) return -1;

  const nearby = new Set<number>();
  const reach = Math.max(1, Math.round(radius));
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      if (dx * dx + dy * dy > reach * reach) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const id = regionIds[ny * width + nx];
      if (id < 0) continue;
      nearby.add(id);
    }
  }

  let best = -1;
  let bestSize = Number.POSITIVE_INFINITY;
  for (const id of nearby) {
    const size = sizes?.[id] ?? Number.POSITIVE_INFINITY;
    if (size < bestSize) {
      best = id;
      bestSize = size;
    }
  }
  return best;
}

function computeRegions(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
) {
  const regionIds = new Int32Array(width * height).fill(-1);
  const sizes = new Array<number>(256).fill(0);

  for (let i = 0; i < width * height; i++) {
    const label = rgba[i * 4];
    if (label === 0) continue;
    regionIds[i] = label;
    sizes[label] += 1;
  }

  for (let i = 0; i < regionIds.length; i++) {
    const id = regionIds[i];
    if (id >= 0 && sizes[id] < SPECKLE_PIXELS) {
      regionIds[i] = -1;
    }
  }

  let sectionCount = 0;
  for (let id = 1; id < sizes.length; id++) {
    if (sizes[id] >= SPECKLE_PIXELS) sectionCount += 1;
  }

  return { regionIds, sizes, sectionCount };
}

function buildHighlightCanvas(
  regionIds: Int32Array,
  width: number,
  height: number,
  regionId: number,
  fill: { r: number; g: number; b: number },
  stroke: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const imageData = ctx.createImageData(width, height);
  const data = imageData.data;
  const radius = Math.max(0, stroke - 1);
  const radiusSq = radius * radius;

  const inRegion = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return regionIds[y * width + x] === regionId;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (regionIds[y * width + x] !== regionId) continue;
      const pixel = (y * width + x) * 4;
      data[pixel] = fill.r;
      data[pixel + 1] = fill.g;
      data[pixel + 2] = fill.b;
      data[pixel + 3] = 72;

      const edge =
        !inRegion(x - 1, y) ||
        !inRegion(x + 1, y) ||
        !inRegion(x, y - 1) ||
        !inRegion(x, y + 1);
      if (!edge) continue;

      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (radius > 0 && dx * dx + dy * dy > radiusSq) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const outline = (ny * width + nx) * 4;
          data[outline] = 0;
          data[outline + 1] = 0;
          data[outline + 2] = 0;
          data[outline + 3] = 255;
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function buildRegionMask(
  regionIds: Int32Array,
  width: number,
  height: number,
  regionId: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const imageData = ctx.createImageData(width, height);
  const data = imageData.data;
  for (let i = 0; i < regionIds.length; i++) {
    if (regionIds[i] !== regionId) continue;
    const pixel = i * 4;
    data[pixel] = 255;
    data[pixel + 1] = 255;
    data[pixel + 2] = 255;
    data[pixel + 3] = 255;
  }

  const closed = new Uint8Array(data);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const index = y * width + x;
      if (regionIds[index] === regionId) continue;
      let votes = 0;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (ox === 0 && oy === 0) continue;
          if (regionIds[(y + oy) * width + (x + ox)] === regionId) votes++;
        }
      }
      if (votes >= 5) {
        const pixel = index * 4;
        closed[pixel] = 255;
        closed[pixel + 1] = 255;
        closed[pixel + 2] = 255;
        closed[pixel + 3] = 255;
      }
    }
  }
  imageData.data.set(closed);
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

export default function PaintVisualizer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paintLayerRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const originalFileRef = useRef<File | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const drawingRef = useRef(false);
  const didDragRef = useRef(false);
  const lastPointRef = useRef<Point | null>(null);
  const pointerStartRef = useRef<Point | null>(null);
  const regionIdsRef = useRef<Int32Array | null>(null);
  const regionSizesRef = useRef<number[] | null>(null);
  const hoveredRegionRef = useRef(-1);
  const outlineCacheRef = useRef(new Map<string, HTMLCanvasElement>());
  const detectGenerationRef = useRef(0);
  const brushCursorRef = useRef<HTMLDivElement>(null);

  const [hasImage, setHasImage] = useState(false);
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH);
  const [blendMode, setBlendMode] = useState<BlendMode>("multiply");
  const [tool, setTool] = useState<Tool>("paint");
  const [error, setError] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [sectionCount, setSectionCount] = useState(0);

  const getPaintLayer = useCallback((width: number, height: number) => {
    let layer = paintLayerRef.current;
    if (!layer) {
      layer = document.createElement("canvas");
      paintLayerRef.current = layer;
    }
    if (layer.width !== width || layer.height !== height) {
      layer.width = width;
      layer.height = height;
    }
    return layer;
  }, []);

  const compositeView = useCallback(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    const layer = paintLayerRef.current;
    if (!canvas || !image) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    if (layer) {
      ctx.globalCompositeOperation = blendMode;
      ctx.drawImage(layer, 0, 0);
      ctx.globalCompositeOperation = "source-over";
    }

    const regionId = hoveredRegionRef.current;
    const regionIds = regionIdsRef.current;
    if (regionId < 0 || !regionIds) return;

    const stroke = Math.max(1, Math.round(displayScale(canvas)));
    const cacheKey = `${regionId}:${stroke}:${tool}:${color}`;
    let highlight = outlineCacheRef.current.get(cacheKey);
    if (!highlight) {
      highlight = buildHighlightCanvas(
        regionIds,
        canvas.width,
        canvas.height,
        regionId,
        tool === "erase" ? { r: 71, g: 85, b: 105 } : hexToRgb(color),
        stroke,
      );
      outlineCacheRef.current.set(cacheKey, highlight);
    }
    ctx.drawImage(highlight, 0, 0);
  }, [blendMode, color, tool]);

  const moveBrushCursor = useCallback((x: number, y: number) => {
    const el = brushCursorRef.current;
    if (!el) return;
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    el.style.opacity = "1";
  }, []);

  const hideBrushCursor = useCallback(() => {
    const el = brushCursorRef.current;
    if (!el) return;
    el.style.opacity = "0";
  }, []);

  const setHoveredRegion = useCallback(
    (regionId: number) => {
      if (hoveredRegionRef.current === regionId) return;
      hoveredRegionRef.current = regionId;
      compositeView();
    },
    [compositeView],
  );

  const strokeOnLayer = useCallback(
    (canvas: HTMLCanvasElement, from: Point, to: Point) => {
      const layer = getPaintLayer(canvas.width, canvas.height);
      const ctx = layer.getContext("2d");
      if (!ctx) return;

      ctx.globalCompositeOperation =
        tool === "erase" ? "destination-out" : "source-over";
      ctx.strokeStyle = tool === "erase" ? "#000000" : color;
      ctx.lineWidth = brushSize * displayScale(canvas);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.globalCompositeOperation = "source-over";
      compositeView();
    },
    [brushSize, color, compositeView, getPaintLayer, tool],
  );

  const fillRegion = useCallback(
    (regionId: number) => {
      const canvas = canvasRef.current;
      const regionIds = regionIdsRef.current;
      if (!canvas || !regionIds || regionId < 0) return;

      const mask = buildRegionMask(
        regionIds,
        canvas.width,
        canvas.height,
        regionId,
      );
      const colored = document.createElement("canvas");
      colored.width = canvas.width;
      colored.height = canvas.height;
      const colorCtx = colored.getContext("2d");
      const paintCtx = getPaintLayer(canvas.width, canvas.height).getContext(
        "2d",
      );
      if (!colorCtx || !paintCtx) return;

      colorCtx.fillStyle = color;
      colorCtx.fillRect(0, 0, colored.width, colored.height);
      colorCtx.globalCompositeOperation = "destination-in";
      colorCtx.drawImage(mask, 0, 0);

      paintCtx.globalCompositeOperation = "source-over";
      paintCtx.drawImage(colored, 0, 0);
      compositeView();
    },
    [color, compositeView, getPaintLayer],
  );

  const eraseRegion = useCallback(
    (regionId: number) => {
      const canvas = canvasRef.current;
      const regionIds = regionIdsRef.current;
      if (!canvas || !regionIds || regionId < 0) return;

      const mask = buildRegionMask(
        regionIds,
        canvas.width,
        canvas.height,
        regionId,
      );
      const paintCtx = getPaintLayer(canvas.width, canvas.height).getContext(
        "2d",
      );
      if (!paintCtx) return;

      paintCtx.globalCompositeOperation = "destination-out";
      paintCtx.drawImage(mask, 0, 0);
      paintCtx.globalCompositeOperation = "source-over";
      compositeView();
    },
    [compositeView, getPaintLayer],
  );

  const imageToBlob = (image: HTMLImageElement) =>
    new Promise<Blob>((resolve, reject) => {
      const exportCanvas = document.createElement("canvas");
      exportCanvas.width = image.naturalWidth;
      exportCanvas.height = image.naturalHeight;
      const ctx = exportCanvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Could not export the original photo."));
        return;
      }
      ctx.drawImage(image, 0, 0);
      exportCanvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not export the original photo."));
      }, "image/png");
    });

  const detectSections = useCallback(
    async (file?: File | Blob) => {
      const canvas = canvasRef.current;
      const image = imageRef.current;
      if (!canvas || !image) {
        setError("Upload a room photo before detecting sections.");
        return;
      }

      const generation = ++detectGenerationRef.current;
      setDetecting(true);
      setError(null);

      try {
        const payload = file ?? originalFileRef.current ?? (await imageToBlob(image));
        const formData = new FormData();
        formData.append(
          "file",
          payload,
          originalFileRef.current?.name ?? "room.png",
        );

        const response = await fetch(SEGMENT_URL, {
          method: "POST",
          body: formData,
        });
        if (!response.ok) {
          throw new Error(`Section detection failed (${response.status}).`);
        }

        const labelBlob = await response.blob();
        const labelBitmap = await createImageBitmap(labelBlob);
        if (generation !== detectGenerationRef.current) {
          labelBitmap.close();
          return;
        }

        const labelCanvas = document.createElement("canvas");
        labelCanvas.width = canvas.width;
        labelCanvas.height = canvas.height;
        const labelCtx = labelCanvas.getContext("2d", {
          willReadFrequently: true,
        });
        if (!labelCtx) {
          labelBitmap.close();
          throw new Error("Could not read the segmentation map.");
        }

        labelCtx.imageSmoothingEnabled = false;
        labelCtx.drawImage(labelBitmap, 0, 0, canvas.width, canvas.height);
        labelBitmap.close();

        const pixels = labelCtx.getImageData(0, 0, canvas.width, canvas.height);
        const { regionIds, sizes, sectionCount: count } = computeRegions(
          pixels.data,
          canvas.width,
          canvas.height,
        );

        if (generation !== detectGenerationRef.current) return;

        regionIdsRef.current = regionIds;
        regionSizesRef.current = sizes;
        outlineCacheRef.current = new Map();
        hoveredRegionRef.current = -1;
        setSectionCount(count);
        compositeView();
      } catch (err) {
        if (generation !== detectGenerationRef.current) return;
        const networkError = err instanceof TypeError;
        setError(
          networkError
            ? "Could not reach the segmentation server at localhost:8000."
            : err instanceof Error
              ? err.message
              : "Section detection failed.",
        );
      } finally {
        if (generation === detectGenerationRef.current) {
          setDetecting(false);
        }
      }
    },
    [compositeView],
  );

  const handleFile = useCallback(
    (file: File | undefined) => {
      if (!file) return;

      if (!file.type.startsWith("image/")) {
        setError("Please upload an image file (JPG, PNG, or WEBP).");
        return;
      }

      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setError("This browser could not initialize the canvas.");
        return;
      }

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }

      const objectUrl = URL.createObjectURL(file);
      objectUrlRef.current = objectUrl;
      originalFileRef.current = file;
      detectGenerationRef.current += 1;
      regionIdsRef.current = null;
      regionSizesRef.current = null;
      outlineCacheRef.current = new Map();
      hoveredRegionRef.current = -1;
      setSectionCount(0);

      const image = new Image();
      image.onload = () => {
        imageRef.current = image;

        const longestEdge = Math.max(image.naturalWidth, image.naturalHeight);
        const fitScale =
          longestEdge > MAX_CANVAS_EDGE ? MAX_CANVAS_EDGE / longestEdge : 1;
        canvas.width = Math.round(image.naturalWidth * fitScale);
        canvas.height = Math.round(image.naturalHeight * fitScale);

        const layer = getPaintLayer(canvas.width, canvas.height);
        const layerCtx = layer.getContext("2d");
        layerCtx?.clearRect(0, 0, layer.width, layer.height);

        ctx.globalCompositeOperation = "source-over";
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        setHasImage(true);
        setError(null);
        void detectSections(file);
      };
      image.onerror = () => {
        originalFileRef.current = null;
        setError("The image could not be loaded. Try another file.");
        URL.revokeObjectURL(objectUrl);
        objectUrlRef.current = null;
      };
      image.src = objectUrl;
    },
    [detectSections, getPaintLayer],
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;

    if (!hasImage || !imageRef.current) {
      setError("Upload a room photo before painting.");
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    didDragRef.current = false;
    setError(null);

    const point = getCanvasPoint(event, canvas);
    pointerStartRef.current = point;
    lastPointRef.current = point;
    const rect = canvas.getBoundingClientRect();
    moveBrushCursor(event.clientX - rect.left, event.clientY - rect.top);

    if (!regionIdsRef.current) {
      strokeOnLayer(canvas, point, point);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const point = getCanvasPoint(event, canvas);
    const rect = canvas.getBoundingClientRect();
    moveBrushCursor(event.clientX - rect.left, event.clientY - rect.top);
    const regionIds = regionIdsRef.current;
    if (regionIds) {
      setHoveredRegion(
        regionAt(
          point,
          canvas.width,
          canvas.height,
          regionIds,
          8 * displayScale(canvas),
          regionSizesRef.current ?? undefined,
        ),
      );
    }

    if (!drawingRef.current) return;

    const start = pointerStartRef.current;
    const lastPoint = lastPointRef.current;
    if (!start || !lastPoint) return;

    event.preventDefault();

    if (regionIds && !didDragRef.current) {
      const threshold = BRUSH_DRAG_THRESHOLD_PX * displayScale(canvas);
      if (Math.hypot(point.x - start.x, point.y - start.y) < threshold) {
        return;
      }
      didDragRef.current = true;
      strokeOnLayer(canvas, start, point);
      lastPointRef.current = point;
      return;
    }

    strokeOnLayer(canvas, lastPoint, point);
    lastPointRef.current = point;
  };

  const stopDrawing = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;

    const canvas = canvasRef.current;
    const start = pointerStartRef.current;
    const didDrag = didDragRef.current;
    const regionIds = regionIdsRef.current;

    drawingRef.current = false;
    didDragRef.current = false;
    lastPointRef.current = null;
    pointerStartRef.current = null;

    if (canvas && canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }

    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      if (!inside) hideBrushCursor();
    }

    if (!didDrag && start && canvas) {
      const regionId = regionIds
        ? regionAt(
            start,
            canvas.width,
            canvas.height,
            regionIds,
            8 * displayScale(canvas),
            regionSizesRef.current ?? undefined,
          )
        : -1;
      if (tool === "erase") {
        if (regionId >= 0) eraseRegion(regionId);
        else strokeOnLayer(canvas, start, start);
      } else if (regionId >= 0) {
        fillRegion(regionId);
      }
    }
  };

  const handlePointerLeave = () => {
    if (drawingRef.current) return;
    setHoveredRegion(-1);
    hideBrushCursor();
  };

  const handleClear = () => {
    if (!hasImage || !imageRef.current) {
      setError("Upload a room photo before painting.");
      return;
    }

    const layer = paintLayerRef.current;
    const layerCtx = layer?.getContext("2d");
    if (layer && layerCtx) {
      layerCtx.clearRect(0, 0, layer.width, layer.height);
    }
    compositeView();
    setError(null);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasImage) {
      setError("Upload a room photo before downloading.");
      return;
    }

    const hovered = hoveredRegionRef.current;
    hoveredRegionRef.current = -1;
    compositeView();

    canvas.toBlob((blob) => {
      hoveredRegionRef.current = hovered;
      compositeView();
      if (!blob) {
        setError("The image could not be exported.");
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "paint-visualizer.png";
      link.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  };

  useEffect(() => {
    if (hasImage) {
      compositeView();
    }
  }, [blendMode, compositeView, hasImage]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-[#00AAE2] uppercase">
          Canvas blending test
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Paint Visualizer
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          Upload a room photo. Walls and floors are detected automatically.
          Hover a section for a black outline, then click to paint it. Drag to
          brush by hand, or switch to Erase to remove paint.
        </p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  handleFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-10 items-center rounded-full bg-[#282561] px-4 text-sm font-medium text-white transition hover:bg-[#1f1c4d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00AAE2]"
              >
                Upload photo
              </button>
              <span className="text-sm text-slate-500">
                {detecting
                  ? "Detecting sections..."
                  : sectionCount > 0
                    ? `${sectionCount} sections ready`
                    : hasImage
                      ? "Photo loaded"
                      : "No photo yet"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-slate-700">Tool</span>
                {(
                  [
                    ["paint", "Paint"],
                    ["erase", "Erase"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTool(value)}
                    aria-pressed={tool === value}
                    className={`h-9 rounded-full px-3 text-sm font-medium transition ${
                      tool === value
                        ? "bg-[#282561] text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-slate-700">Blend</span>
                {(["multiply", "color"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setBlendMode(mode)}
                    className={`h-9 rounded-full px-3 text-sm font-medium capitalize transition ${
                      blendMode === mode
                        ? "bg-[#00AAE2] text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium text-slate-700">Color</span>
              <div className="flex items-center gap-2">
                {SWATCHES.map((swatch) => {
                  const selected = color.toLowerCase() === swatch.toLowerCase();
                  return (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={`Select ${swatch}`}
                      onClick={() => {
                        setColor(swatch);
                        setTool("paint");
                      }}
                      className="h-9 w-9 rounded-full border border-black/10 transition"
                      style={{
                        backgroundColor: swatch,
                        boxShadow: selected
                          ? "0 0 0 2px #fff, 0 0 0 4px #00AAE2"
                          : undefined,
                      }}
                    />
                  );
                })}
                <label className="ml-1 flex items-center gap-2 text-sm text-slate-600">
                  Custom
                  <input
                    type="color"
                    value={color}
                    onChange={(event) => {
                      setColor(event.target.value);
                      setTool("paint");
                    }}
                    className="h-9 w-10 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5"
                    aria-label="Choose a custom paint color"
                  />
                </label>
              </div>
            </div>

            <label className="flex min-w-60 flex-1 items-center gap-3 md:max-w-sm">
              <span className="shrink-0 text-sm font-medium text-slate-700">
                {tool === "erase" ? "Eraser" : "Brush"} {brushSize}px
              </span>
              <input
                type="range"
                min={MIN_BRUSH}
                max={MAX_BRUSH}
                value={brushSize}
                onChange={(event) => setBrushSize(Number(event.target.value))}
                className="h-2 w-full cursor-pointer accent-[#00AAE2]"
                aria-label={tool === "erase" ? "Eraser size" : "Brush size"}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex h-10 items-center rounded-full bg-[#282561] px-4 text-sm font-medium text-white transition hover:bg-[#1f1c4d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00AAE2]"
            >
              Clear paint
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex h-10 items-center rounded-full border border-[#282561] px-4 text-sm font-medium text-[#282561] transition hover:bg-[#282561]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00AAE2]"
            >
              Download
            </button>
            <button
              type="button"
              onClick={() => void detectSections()}
              disabled={detecting}
              aria-busy={detecting}
              className="inline-flex h-10 items-center rounded-full bg-[#00AAE2] px-4 text-sm font-medium text-white transition hover:bg-[#0094c6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00AAE2] disabled:cursor-wait disabled:opacity-80"
            >
              {detecting ? "AI processing..." : "Detect sections"}
            </button>
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-sm text-orange-800"
            >
              {error}
            </p>
          ) : null}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
        <div
          className="relative flex min-h-[280px] items-center justify-center p-3 sm:min-h-[420px] sm:p-5"
          onPointerDown={
            hasImage
              ? undefined
              : () => setError("Upload a room photo before painting.")
          }
        >
          <div
            className={`relative max-h-[70vh] max-w-full overflow-hidden rounded-xl shadow-sm ${
              hasImage ? "inline-block" : "hidden"
            }`}
          >
            <canvas
              ref={canvasRef}
              width={1600}
              height={900}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={stopDrawing}
              onPointerCancel={stopDrawing}
              onPointerLeave={handlePointerLeave}
              className="block max-h-[70vh] w-auto max-w-full cursor-none touch-none bg-white"
              style={{ height: "auto" }}
              aria-label="Paint visualizer canvas"
            />
            <div
              ref={brushCursorRef}
              aria-hidden
              className="pointer-events-none absolute top-0 left-0 rounded-full border-2 opacity-0"
              style={{
                width: brushSize,
                height: brushSize,
                borderColor: tool === "erase" ? "#ffffff" : color,
                boxShadow: "0 0 0 1px rgba(15, 23, 42, 0.75)",
                backgroundColor:
                  tool === "erase" ? "rgba(255,255,255,0.18)" : `${color}4D`,
              }}
            />
          </div>
          {!hasImage ? (
            <div className="flex items-center justify-center p-6">
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center shadow-sm">
                <p className="text-base font-medium text-slate-800">
                  Upload a room photo to start painting
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Sections are detected automatically. Hover to outline, click
                  to paint.
                </p>
              </div>
            </div>
          ) : null}
          {detecting ? (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70">
              <p className="rounded-full bg-[#282561] px-4 py-2 text-sm font-medium text-white">
                AI processing...
              </p>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

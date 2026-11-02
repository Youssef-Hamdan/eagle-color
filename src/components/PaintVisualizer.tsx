"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { InspiredGallery } from "@/components/InspiredGallery";
import { VisualizerPalette } from "@/components/VisualizerPalette";

const MIN_BRUSH = 4;
const MAX_BRUSH = 96;
const DEFAULT_BRUSH = 32;
const MAX_CANVAS_EDGE = 4096;
const SEGMENT_URL =
  process.env.NEXT_PUBLIC_SEGMENT_URL ?? "http://localhost:8000/segment";
const SPECKLE_PIXELS = 48;
/** Photopea often saves "black" as RGB 1,1,1. Treat near-black as unpaintable. */
const UNPAINTABLE_MAX = 15;
/** Snap mask greys so anti-aliased edges do not become extra walls. */
const COLOR_STEP = 16;

function quantizeChannel(value: number) {
  return Math.min(255, Math.round(value / COLOR_STEP) * COLOR_STEP);
}

type Tool = "fill" | "paint" | "erase";
type Point = { x: number; y: number };
type LightingMap = {
  shading: Float32Array;
  meanR: Float32Array;
  meanG: Float32Array;
  meanB: Float32Array;
};

/** Bounce light so paint still reads in corners, like a real matte wall. */
const LIGHT_AMBIENT = 0.16;
/** Keep a little of the photo's warm/cool light without leaking the old wall color. */
const LIGHT_COLOR_MIX = 0.28;

const SRGB_TO_LINEAR = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const x = i / 255;
  SRGB_TO_LINEAR[i] =
    x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
}

const LINEAR_TO_SRGB = new Uint8ClampedArray(2049);
for (let i = 0; i <= 2048; i++) {
  const x = i / 1024;
  const y =
    x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
  LINEAR_TO_SRGB[i] = Math.round(Math.min(1, Math.max(0, y)) * 255);
}

function linearToSrgbByte(value: number) {
  if (value <= 0) return 0;
  if (value >= 2) return 255;
  return LINEAR_TO_SRGB[(value * 1024 + 0.5) | 0];
}

function pixelLuma(r: number, g: number, b: number) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function buildLightingMap(
  orig: ImageData,
  regionIds: Int32Array | null,
  regionCount: number,
): LightingMap {
  const data = orig.data;
  const n = orig.width * orig.height;
  const slots = Math.max(1, regionCount + 1);
  const sumR = new Float64Array(slots);
  const sumG = new Float64Array(slots);
  const sumB = new Float64Array(slots);
  const sumY = new Float64Array(slots);
  const counts = new Uint32Array(slots);
  let globalY = 0;
  let globalCount = 0;

  for (let i = 0; i < n; i++) {
    const id = regionIds ? regionIds[i] : 0;
    if (regionIds && id < 0) continue;
    const offset = i * 4;
    const r = SRGB_TO_LINEAR[data[offset]];
    const g = SRGB_TO_LINEAR[data[offset + 1]];
    const b = SRGB_TO_LINEAR[data[offset + 2]];
    const y = pixelLuma(r, g, b);
    const slot = regionIds ? id : 0;
    sumR[slot] += r;
    sumG[slot] += g;
    sumB[slot] += b;
    sumY[slot] += y;
    counts[slot] += 1;
    globalY += y;
    globalCount += 1;
  }

  const meanR = new Float32Array(slots);
  const meanG = new Float32Array(slots);
  const meanB = new Float32Array(slots);
  const meanY = new Float32Array(slots);
  const globalMeanY = globalCount > 0 ? globalY / globalCount : 0.45;
  for (let i = 0; i < slots; i++) {
    if (!counts[i]) {
      meanY[i] = globalMeanY;
      continue;
    }
    meanR[i] = sumR[i] / counts[i];
    meanG[i] = sumG[i] / counts[i];
    meanB[i] = sumB[i] / counts[i];
    meanY[i] = sumY[i] / counts[i];
  }

  const shading = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const id = regionIds ? regionIds[i] : 0;
    const offset = i * 4;
    const y = pixelLuma(
      SRGB_TO_LINEAR[data[offset]],
      SRGB_TO_LINEAR[data[offset + 1]],
      SRGB_TO_LINEAR[data[offset + 2]],
    );
    const avg =
      id >= 0 ? meanY[id] || globalMeanY : globalMeanY;
    shading[i] = y / Math.max(avg, 0.06);
  }

  return { shading, meanR, meanG, meanB };
}

function applyPaintLighting(
  dest: ImageData,
  orig: ImageData,
  paint: ImageData,
  lighting: LightingMap,
  regionIds: Int32Array | null,
) {
  const out = dest.data;
  const src = orig.data;
  const layer = paint.data;
  const { shading, meanR, meanG, meanB } = lighting;
  const n = shading.length;
  out.set(src);

  for (let i = 0; i < n; i++) {
    const offset = i * 4;
    const alpha = layer[offset + 3];
    if (alpha === 0) continue;

    const t = alpha / 255;
    const origR = SRGB_TO_LINEAR[src[offset]];
    const origG = SRGB_TO_LINEAR[src[offset + 1]];
    const origB = SRGB_TO_LINEAR[src[offset + 2]];
    const paintR = SRGB_TO_LINEAR[layer[offset]];
    const paintG = SRGB_TO_LINEAR[layer[offset + 1]];
    const paintB = SRGB_TO_LINEAR[layer[offset + 2]];

    let shadeR = shading[i];
    let shadeG = shading[i];
    let shadeB = shading[i];
    const id = regionIds ? regionIds[i] : -1;
    if (id >= 0) {
      const mix = LIGHT_COLOR_MIX;
      if (meanR[id] > 0.04) {
        shadeR = shadeR * (1 - mix) + (origR / meanR[id]) * mix;
      }
      if (meanG[id] > 0.04) {
        shadeG = shadeG * (1 - mix) + (origG / meanG[id]) * mix;
      }
      if (meanB[id] > 0.04) {
        shadeB = shadeB * (1 - mix) + (origB / meanB[id]) * mix;
      }
    }

    shadeR = LIGHT_AMBIENT + (1 - LIGHT_AMBIENT) * shadeR;
    shadeG = LIGHT_AMBIENT + (1 - LIGHT_AMBIENT) * shadeG;
    shadeB = LIGHT_AMBIENT + (1 - LIGHT_AMBIENT) * shadeB;

    const outR = origR * (1 - t) + paintR * shadeR * t;
    const outG = origG * (1 - t) + paintG * shadeG * t;
    const outB = origB * (1 - t) + paintB * shadeB * t;

    out[offset] = linearToSrgbByte(outR);
    out[offset + 1] = linearToSrgbByte(outG);
    out[offset + 2] = linearToSrgbByte(outB);
    out[offset + 3] = 255;
  }
}

function getContainedDrawRect(canvas: HTMLCanvasElement) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height || !canvas.width || !canvas.height) {
    return rect;
  }
  const imageAspect = canvas.width / canvas.height;
  const boxAspect = rect.width / rect.height;
  if (boxAspect > imageAspect) {
    const width = rect.height * imageAspect;
    const left = rect.left + (rect.width - width) / 2;
    return { left, top: rect.top, width, height: rect.height, right: left + width, bottom: rect.bottom };
  }
  const height = rect.width / imageAspect;
  const top = rect.top + (rect.height - height) / 2;
  return { left: rect.left, top, width: rect.width, height, right: rect.right, bottom: top + height };
}

function getCanvasPoint(
  event: Pick<PointerEvent, "clientX" | "clientY">,
  canvas: HTMLCanvasElement,
): Point {
  const draw = getContainedDrawRect(canvas);
  return {
    x: ((event.clientX - draw.left) / draw.width) * canvas.width,
    y: ((event.clientY - draw.top) / draw.height) * canvas.height,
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
  const count = width * height;
  let maxChannel = 0;
  for (let i = 0; i < count; i++) {
    const offset = i * 4;
    if (rgba[offset] > maxChannel) maxChannel = rgba[offset];
    if (rgba[offset + 1] > maxChannel) maxChannel = rgba[offset + 1];
    if (rgba[offset + 2] > maxChannel) maxChannel = rgba[offset + 2];
  }
  // Painted masks use visible greys; AI label maps use small integer IDs.
  const emptyMax = maxChannel >= 40 ? UNPAINTABLE_MAX : 0;

  const keys = new Uint32Array(count);
  const tallies = new Map<number, number>();
  for (let i = 0; i < count; i++) {
    const offset = i * 4;
    const r = rgba[offset];
    const g = rgba[offset + 1];
    const b = rgba[offset + 2];
    if (r <= emptyMax && g <= emptyMax && b <= emptyMax) continue;
    const key =
      ((quantizeChannel(r) << 16) |
        (quantizeChannel(g) << 8) |
        quantizeChannel(b)) >>>
        0 || 0x01000000;
    keys[i] = key;
    tallies.set(key, (tallies.get(key) ?? 0) + 1);
  }

  const keyToId = new Map<number, number>();
  const sizes = [0];
  let nextId = 1;
  for (const [key, pixels] of tallies) {
    if (pixels < SPECKLE_PIXELS) continue;
    keyToId.set(key, nextId);
    sizes[nextId] = pixels;
    nextId += 1;
  }

  const regionIds = new Int32Array(count).fill(-1);
  for (let i = 0; i < count; i++) {
    const key = keys[i];
    if (!key) continue;
    const id = keyToId.get(key);
    if (id === undefined) continue;
    regionIds[i] = id;
  }

  return { regionIds, sizes, sectionCount: nextId - 1 };
}

function buildPaintableMask(
  regionIds: Int32Array,
  width: number,
  height: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const imageData = ctx.createImageData(width, height);
  const data = imageData.data;
  for (let i = 0; i < regionIds.length; i++) {
    if (regionIds[i] < 0) continue;
    const offset = i * 4;
    data[offset] = 255;
    data[offset + 1] = 255;
    data[offset + 2] = 255;
    data[offset + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function buildHighlightCanvas(
  regionIds: Int32Array,
  width: number,
  height: number,
  regionId: number,
  fill: { r: number; g: number; b: number },
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const imageData = ctx.createImageData(width, height);
  const data = imageData.data;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (regionIds[y * width + x] !== regionId) continue;
      const pixel = (y * width + x) * 4;
      data[pixel] = fill.r;
      data[pixel + 1] = fill.g;
      data[pixel + 2] = fill.b;
      data[pixel + 3] = 72;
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
  // Close 2–3px unpainted holes without expanding into other walls.
  const radius = 2;
  const neighborCount = (radius * 2 + 1) ** 2 - 1;
  const voteMin = Math.ceil((neighborCount * 2) / 3);
  for (let y = radius; y < height - radius; y++) {
    for (let x = radius; x < width - radius; x++) {
      const index = y * width + x;
      if (regionIds[index] >= 0) continue;
      let votes = 0;
      for (let oy = -radius; oy <= radius; oy++) {
        for (let ox = -radius; ox <= radius; ox++) {
          if (ox === 0 && oy === 0) continue;
          if (regionIds[(y + oy) * width + (x + ox)] === regionId) votes++;
        }
      }
      if (votes >= voteMin) {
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

export default function PaintVisualizer({
  locale,
  messages,
  preferredColorId,
  initialImageSrc,
  initialMaskSrc,
  startUpload = false,
}: {
  locale: Locale;
  messages: Messages;
  preferredColorId?: string;
  initialImageSrc?: string;
  initialMaskSrc?: string;
  startUpload?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paintLayerRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const originalFileRef = useRef<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const drawingRef = useRef(false);
  const didDragRef = useRef(false);
  const lastPointRef = useRef<Point | null>(null);
  const pointerStartRef = useRef<Point | null>(null);
  const regionIdsRef = useRef<Int32Array | null>(null);
  const regionSizesRef = useRef<number[] | null>(null);
  const paintableMaskRef = useRef<HTMLCanvasElement | null>(null);
  const hoveredRegionRef = useRef(-1);
  const outlineCacheRef = useRef(new Map<string, HTMLCanvasElement>());
  const detectGenerationRef = useRef(0);
  const brushCursorRef = useRef<HTMLDivElement>(null);
  const originalDataRef = useRef<ImageData | null>(null);
  const lightingRef = useRef<LightingMap | null>(null);
  const paintedCacheRef = useRef<HTMLCanvasElement | null>(null);
  const paintRevisionRef = useRef(0);
  const compositedRevisionRef = useRef(-1);
  const paintEmptyRef = useRef(true);

  const [hasImage, setHasImage] = useState(false);
  const [imageMode, setImageMode] = useState<"none" | "preset" | "upload">(
    "none",
  );
  const [color, setColor] = useState("");
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH);
  const [tool, setTool] = useState<Tool>("fill");
  const [error, setError] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [sectionCount, setSectionCount] = useState(0);
  const [scenesOpen, setScenesOpen] = useState(false);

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
    layer.getContext("2d", { willReadFrequently: true });
    return layer;
  }, []);

  const markPaintChanged = useCallback((empty: boolean) => {
    paintEmptyRef.current = empty;
    paintRevisionRef.current += 1;
  }, []);

  const rebuildLighting = useCallback(() => {
    const orig = originalDataRef.current;
    if (!orig) {
      lightingRef.current = null;
      return;
    }
    const sizes = regionSizesRef.current;
    lightingRef.current = buildLightingMap(
      orig,
      regionIdsRef.current,
      sizes ? sizes.length - 1 : 0,
    );
    compositedRevisionRef.current = -1;
  }, []);

  const compositeView = useCallback(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const orig = originalDataRef.current;
    const lighting = lightingRef.current;
    const layer = paintLayerRef.current;

    if (
      orig &&
      lighting &&
      layer &&
      !paintEmptyRef.current &&
      orig.width === canvas.width &&
      orig.height === canvas.height
    ) {
      if (compositedRevisionRef.current !== paintRevisionRef.current) {
        const paintCtx = layer.getContext("2d", { willReadFrequently: true });
        if (paintCtx) {
          const paint = paintCtx.getImageData(0, 0, layer.width, layer.height);
          const dest = ctx.createImageData(orig.width, orig.height);
          applyPaintLighting(
            dest,
            orig,
            paint,
            lighting,
            regionIdsRef.current,
          );
          let cache = paintedCacheRef.current;
          if (!cache) {
            cache = document.createElement("canvas");
            paintedCacheRef.current = cache;
          }
          cache.width = orig.width;
          cache.height = orig.height;
          cache.getContext("2d")?.putImageData(dest, 0, 0);
          compositedRevisionRef.current = paintRevisionRef.current;
        }
      }
      const cache = paintedCacheRef.current;
      if (cache) {
        ctx.drawImage(cache, 0, 0);
      } else {
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      }
    } else {
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    }

    const regionId = hoveredRegionRef.current;
    const regionIds = regionIdsRef.current;
    if (regionId < 0 || !regionIds || tool !== "fill" || !color) return;

    const cacheKey = `${regionId}:${tool}:${color}`;
    let highlight = outlineCacheRef.current.get(cacheKey);
    if (!highlight) {
      highlight = buildHighlightCanvas(
        regionIds,
        canvas.width,
        canvas.height,
        regionId,
        hexToRgb(color),
      );
      outlineCacheRef.current.set(cacheKey, highlight);
    }
    ctx.drawImage(highlight, 0, 0);
  }, [color, tool]);

  const compositeRafRef = useRef<number | null>(null);
  const scheduleComposite = useCallback(() => {
    if (compositeRafRef.current != null) return;
    compositeRafRef.current = window.requestAnimationFrame(() => {
      compositeRafRef.current = null;
      compositeView();
    });
  }, [compositeView]);

  const moveBrushCursor = useCallback(
    (x: number, y: number) => {
      if (tool === "fill") return;
      const el = brushCursorRef.current;
      if (!el) return;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      el.style.opacity = "1";
    },
    [tool],
  );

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
      if (tool !== "erase" && !color) return;
      const layer = getPaintLayer(canvas.width, canvas.height);
      const ctx = layer.getContext("2d");
      if (!ctx) return;

      const lineWidth = brushSize * displayScale(canvas);
      const clip = tool === "paint" ? paintableMaskRef.current : null;

      if (clip) {
        const temp = document.createElement("canvas");
        temp.width = canvas.width;
        temp.height = canvas.height;
        const tempCtx = temp.getContext("2d");
        if (!tempCtx) return;
        tempCtx.strokeStyle = color;
        tempCtx.lineWidth = lineWidth;
        tempCtx.lineCap = "round";
        tempCtx.lineJoin = "round";
        tempCtx.beginPath();
        tempCtx.moveTo(from.x, from.y);
        tempCtx.lineTo(to.x, to.y);
        tempCtx.stroke();
        tempCtx.globalCompositeOperation = "destination-in";
        tempCtx.drawImage(clip, 0, 0);
        ctx.globalCompositeOperation = "source-over";
        ctx.drawImage(temp, 0, 0);
      } else {
        ctx.globalCompositeOperation =
          tool === "erase" ? "destination-out" : "source-over";
        ctx.strokeStyle = tool === "erase" ? "#000000" : color;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        ctx.globalCompositeOperation = "source-over";
      }
      markPaintChanged(false);
      scheduleComposite();
    },
    [brushSize, color, getPaintLayer, markPaintChanged, scheduleComposite, tool],
  );

  const fillRegion = useCallback(
    (regionId: number) => {
      const canvas = canvasRef.current;
      const regionIds = regionIdsRef.current;
      if (!canvas || !regionIds || regionId < 0 || !color) return;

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
      markPaintChanged(false);
      compositeView();
    },
    [color, compositeView, getPaintLayer, markPaintChanged],
  );

  const applyPresetMask = useCallback(
    async (maskSrc: string, width: number, height: number) => {
      const response = await fetch(maskSrc);
      if (!response.ok) throw new Error("Could not load the room mask.");
      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob, {
        colorSpaceConversion: "none",
        premultiplyAlpha: "none",
      });
      const maskCanvas = document.createElement("canvas");
      maskCanvas.width = width;
      maskCanvas.height = height;
      const maskCtx = maskCanvas.getContext("2d", { willReadFrequently: true });
      if (!maskCtx) {
        bitmap.close();
        throw new Error("Could not read the room mask.");
      }
      maskCtx.imageSmoothingEnabled = false;
      maskCtx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      const pixels = maskCtx.getImageData(0, 0, width, height);
      const { regionIds, sizes, sectionCount: count } = computeRegions(
        pixels.data,
        width,
        height,
      );
      regionIdsRef.current = regionIds;
      regionSizesRef.current = sizes;
      paintableMaskRef.current = buildPaintableMask(regionIds, width, height);
      outlineCacheRef.current = new Map();
      hoveredRegionRef.current = -1;
      setSectionCount(count);
      rebuildLighting();
      compositeView();
    },
    [compositeView, rebuildLighting],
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
        setError(messages.visualizer.needUpload);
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
        paintableMaskRef.current = buildPaintableMask(
          regionIds,
          canvas.width,
          canvas.height,
        );
        outlineCacheRef.current = new Map();
        hoveredRegionRef.current = -1;
        setSectionCount(count);
        rebuildLighting();
        compositeView();
      } catch (err) {
        if (generation !== detectGenerationRef.current) return;
        const networkError = err instanceof TypeError;
        setError(
          networkError
            ? messages.visualizer.detectError
            : err instanceof Error
              ? err.message
              : messages.visualizer.detectError,
        );
      } finally {
        if (generation === detectGenerationRef.current) {
          setDetecting(false);
        }
      }
    },
    [
      compositeView,
      messages.visualizer.detectError,
      messages.visualizer.needUpload,
      rebuildLighting,
    ],
  );

  const paintImageOntoCanvas = useCallback(
    (
      image: HTMLImageElement,
      options?: { maskSrc?: string; runAi?: boolean; file?: File },
    ) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return false;

      imageRef.current = image;

      const longestEdge = Math.max(image.naturalWidth, image.naturalHeight);
      const fitScale =
        longestEdge > MAX_CANVAS_EDGE ? MAX_CANVAS_EDGE / longestEdge : 1;
      canvas.width = Math.round(image.naturalWidth * fitScale);
      canvas.height = Math.round(image.naturalHeight * fitScale);

      const layer = getPaintLayer(canvas.width, canvas.height);
      layer.getContext("2d")?.clearRect(0, 0, layer.width, layer.height);

      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      originalDataRef.current = ctx.getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      );
      lightingRef.current = null;
      paintedCacheRef.current = null;
      paintEmptyRef.current = true;
      paintRevisionRef.current = 0;
      compositedRevisionRef.current = -1;
      regionIdsRef.current = null;
      regionSizesRef.current = null;
      paintableMaskRef.current = null;
      outlineCacheRef.current = new Map();
      hoveredRegionRef.current = -1;
      rebuildLighting();
      setSectionCount(0);
      setHasImage(true);
      setScenesOpen(false);
      setError(null);
      setImageMode(options?.runAi ? "upload" : "preset");

      if (options?.maskSrc) {
        void applyPresetMask(
          options.maskSrc,
          canvas.width,
          canvas.height,
        ).catch((err) => {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load the room mask.",
          );
        });
      } else if (options?.runAi) {
        void detectSections(options.file);
      }

      return true;
    },
    [applyPresetMask, detectSections, getPaintLayer, rebuildLighting],
  );

  const openUploader = () => fileInputRef.current?.click();

  const loadUploadedFile = useCallback(
    (file: File) => {
      originalFileRef.current = file;
      const url = URL.createObjectURL(file);
      const image = new window.Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        paintImageOntoCanvas(image, { runAi: true, file });
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        setError(messages.visualizer.needUpload);
      };
      image.src = url;
    },
    [messages.visualizer.needUpload, paintImageOntoCanvas],
  );

  useEffect(() => {
    if (!startUpload || initialImageSrc) return;
    const frame = window.requestAnimationFrame(() => openUploader());
    return () => window.cancelAnimationFrame(frame);
  }, [initialImageSrc, startUpload]);

  useEffect(() => {
    if (!initialImageSrc) return;
    let cancelled = false;
    const image = new window.Image();
    image.onload = () => {
      const tryPaint = (attempt = 0) => {
        if (cancelled) return;
        if (
          paintImageOntoCanvas(image, {
            maskSrc: initialMaskSrc,
            runAi: false,
          })
        ) {
          return;
        }
        if (attempt < 40) {
          window.setTimeout(() => tryPaint(attempt + 1), 50);
          return;
        }
        setError(messages.visualizer.needPhoto);
      };
      tryPaint();
    };
    image.onerror = () => {
      if (!cancelled) setError(messages.visualizer.needPhoto);
    };
    image.src = initialImageSrc;
    return () => {
      cancelled = true;
    };
    // Load once when the preset image changes; remount covers query updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialImageSrc, initialMaskSrc]);

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;

    if (!hasImage || !imageRef.current) {
      setError(messages.visualizer.needPhoto);
      return;
    }

    if (tool !== "erase" && !color) {
      setError(messages.visualizer.needColor);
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
    moveBrushCursor(event.clientX, event.clientY);

    if (!regionIdsRef.current && tool !== "fill") {
      strokeOnLayer(canvas, point, point);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const point = getCanvasPoint(event, canvas);
    moveBrushCursor(event.clientX, event.clientY);
    const regionIds = regionIdsRef.current;
    if (tool === "fill" && regionIds) {
      setHoveredRegion(
        regionAt(
          point,
          canvas.width,
          canvas.height,
          regionIds,
          0,
          regionSizesRef.current ?? undefined,
        ),
      );
    } else if (hoveredRegionRef.current >= 0) {
      setHoveredRegion(-1);
    }

    if (!drawingRef.current || tool === "fill") return;

    const start = pointerStartRef.current;
    const lastPoint = lastPointRef.current;
    if (!start || !lastPoint) return;

    event.preventDefault();

    if (!didDragRef.current) {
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
      const draw = getContainedDrawRect(canvas);
      const inside =
        event.clientX >= draw.left &&
        event.clientX <= draw.left + draw.width &&
        event.clientY >= draw.top &&
        event.clientY <= draw.top + draw.height;
      if (!inside) hideBrushCursor();
    }

    if (!didDrag && start && canvas) {
      if (tool === "fill") {
        if (regionIds) {
          fillRegion(
            regionAt(
              start,
              canvas.width,
              canvas.height,
              regionIds,
              0,
              regionSizesRef.current ?? undefined,
            ),
          );
        }
      } else {
        strokeOnLayer(canvas, start, start);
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
      setError(messages.visualizer.needPhoto);
      return;
    }

    const layer = paintLayerRef.current;
    const layerCtx = layer?.getContext("2d");
    if (layer && layerCtx) {
      layerCtx.clearRect(0, 0, layer.width, layer.height);
    }
    markPaintChanged(true);
    compositeView();
    setError(null);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasImage) {
      setError(messages.visualizer.needPhoto);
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
      link.download = "eagle-color-visualizer.png";
      link.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  };

  useEffect(() => {
    if (hasImage) {
      compositeView();
    }
  }, [compositeView, hasImage]);

  useEffect(() => {
    if (tool === "fill") hideBrushCursor();
  }, [hideBrushCursor, tool]);

  return (
    <div className="flex h-[calc(100dvh-var(--header-h))] flex-col overflow-hidden bg-background">
      <div className="relative flex min-h-0 flex-1 bg-background">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden p-2 md:p-4">
          {hasImage ? (
            <aside className="z-10 flex rounded-[10px] bg-background p-1.5 shadow-sm max-md:mb-2 max-md:w-full max-md:flex-row max-md:items-center max-md:gap-1.5 md:absolute md:top-4 md:left-4 md:w-24 md:flex-col md:justify-between md:gap-4 md:p-2">
              <div className="flex max-md:min-w-0 max-md:flex-1 max-md:flex-row max-md:items-center max-md:gap-1.5 md:flex-col md:gap-2">
                {(
                  [
                    ["fill", messages.visualizer.fill],
                    ["paint", messages.visualizer.paint],
                    ["erase", messages.visualizer.erase],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTool(value)}
                    aria-pressed={tool === value}
                    className={`flex shrink-0 flex-col items-center justify-center rounded-[10px] font-semibold tracking-[0.1em] uppercase transition max-md:h-11 max-md:w-11 max-md:gap-0 max-md:text-[8px] md:aspect-square md:gap-1.5 md:text-[10px] ${
                      tool === value
                        ? "bg-cyan text-white shadow-sm"
                        : "border border-line bg-surface text-muted hover:border-cyan hover:text-foreground"
                    }`}
                  >
                    {value === "fill" ? <FillIcon /> : null}
                    {value === "paint" ? <PaintIcon /> : null}
                    {value === "erase" ? <EraseIcon /> : null}
                    <span className="max-md:hidden md:inline">{label}</span>
                  </button>
                ))}

                {tool === "fill" ? null : (
                  <div className="flex items-center justify-between rounded-[10px] border border-line bg-surface max-md:h-11 max-md:min-w-0 max-md:flex-1 max-md:flex-row max-md:gap-2 max-md:px-2 md:h-36 md:flex-col md:py-3">
                    <p className="text-center font-semibold tracking-[0.1em] text-muted uppercase max-md:text-[8px] md:text-[9px]">
                      {tool === "erase"
                        ? messages.visualizer.eraser
                        : messages.visualizer.brush}
                    </p>
                    <div className="flex flex-1 items-center justify-center max-md:min-w-0">
                      <input
                        type="range"
                        min={MIN_BRUSH}
                        max={MAX_BRUSH}
                        value={brushSize}
                        onChange={(event) =>
                          setBrushSize(Number(event.target.value))
                        }
                        className="h-1.5 cursor-pointer accent-cyan max-md:w-full md:w-20 md:-rotate-90"
                        aria-label={
                          tool === "erase"
                            ? messages.visualizer.eraser
                            : messages.visualizer.brush
                        }
                      />
                    </div>
                    <span className="shrink-0 text-[10px] font-medium text-foreground">
                      {brushSize}px
                    </span>
                  </div>
                )}
              </div>

              <div className="flex shrink-0 flex-col gap-1 max-md:ml-auto">
                <button
                  type="button"
                  onClick={handleClear}
                  className="rounded-[10px] px-1.5 py-1.5 font-semibold tracking-[0.12em] text-muted uppercase hover:bg-surface hover:text-foreground max-md:max-w-16 max-md:text-[8px] max-md:leading-tight md:w-full md:text-[9px]"
                >
                  {messages.visualizer.clearAreas}
                </button>
                {imageMode === "upload" ? (
                  <button
                    type="button"
                    onClick={() => void detectSections()}
                    disabled={detecting}
                    className="w-full rounded-[10px] px-1 py-1.5 text-[9px] font-semibold tracking-[0.12em] text-cyan uppercase disabled:opacity-70"
                  >
                    {detecting
                      ? messages.visualizer.processing
                      : messages.visualizer.detect}
                  </button>
                ) : null}
              </div>
            </aside>
          ) : null}
          <div
            className={
              hasImage
                ? "relative min-h-0 w-full flex-1"
                : "pointer-events-none absolute top-0 left-0 h-px w-px overflow-hidden opacity-0"
            }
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
              className={`block h-full w-full touch-none bg-transparent object-contain ${
                tool === "fill" ? "cursor-pointer" : "cursor-none"
              }`}
              aria-label={messages.visualizer.title}
            />
          </div>
          <div
            ref={brushCursorRef}
            aria-hidden
            className="pointer-events-none fixed top-0 left-0 z-30 rounded-full border-2 opacity-0"
            style={{
              width: brushSize,
              height: brushSize,
              borderColor: tool === "erase" ? "#ffffff" : color || "#236bc1",
              boxShadow: "0 0 0 1px rgba(40, 40, 40, 0.75)",
              backgroundColor:
                tool === "erase"
                  ? "rgba(255,255,255,0.18)"
                  : color
                    ? `${color}4D`
                    : "transparent",
            }}
          />
          {!hasImage && !initialImageSrc ? (
            <div className="mx-auto min-h-0 w-full max-w-6xl flex-1 overflow-auto px-3 py-6 sm:px-6 sm:py-8">
              <p className="text-lg font-semibold text-foreground">
                {messages.visualizer.emptyTitle}
              </p>
              <p className="mt-1 text-sm text-muted">
                {messages.visualizer.emptyHint}
              </p>
              <div className="mt-5">
                <InspiredGallery
                  locale={locale}
                  messages={messages}
                  compact
                  showUpload
                  colorId={preferredColorId}
                  onUpload={openUploader}
                />
              </div>
            </div>
          ) : null}
          {!hasImage && initialImageSrc ? (
            <p className="text-sm text-muted">
              {messages.visualizer.photoLoaded}
            </p>
          ) : null}
          {detecting ? (
            <div className="absolute inset-0 flex items-center justify-center bg-background/70">
              <p className="bg-indigo px-4 py-2 text-sm font-medium text-white">
                {messages.visualizer.processing}
              </p>
            </div>
          ) : null}
        </div>

          {hasImage ? (
          <div className="absolute top-2 right-2 z-10 flex flex-col items-end gap-1 md:top-4 md:right-4">
            <button
              type="button"
              onClick={() => setScenesOpen(true)}
              className="bg-background px-2 py-1.5 text-[10px] font-semibold tracking-[0.14em] text-foreground uppercase shadow-sm md:px-4 md:py-2 md:text-xs"
            >
              {messages.visualizer.moreScenes}
            </button>
            <button
              type="button"
              onClick={openUploader}
              className="bg-cyan px-2 py-1.5 text-[10px] font-semibold tracking-[0.14em] text-white uppercase shadow-sm md:px-4 md:py-2 md:text-xs"
            >
              {messages.visualizer.upload}
            </button>
          </div>
        ) : null}

        {scenesOpen ? (
          <div className="absolute inset-0 z-20 overflow-auto bg-background p-5 sm:p-8">
            <div className="mb-6 flex items-center justify-between gap-4">
              <p className="text-sm font-semibold tracking-[0.14em] uppercase">
                {messages.visualizer.moreScenes}
              </p>
              <button
                type="button"
                onClick={() => setScenesOpen(false)}
                className="text-sm text-muted hover:text-foreground"
              >
                {messages.visualizer.closeScenes}
              </button>
            </div>
            <InspiredGallery
              locale={locale}
              messages={messages}
              compact
              showUpload
              colorId={preferredColorId}
              onUpload={openUploader}
            />
          </div>
        ) : null}
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="border-t border-orange/40 bg-orange/10 px-4 py-2 text-sm text-orange"
        >
          {error}
        </p>
      ) : null}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) loadUploadedFile(file);
        }}
      />

      <VisualizerPalette
        locale={locale}
        messages={messages}
        color={color}
        preferredColorId={preferredColorId}
        onChange={setColor}
        allowFallback={false}
        onDownload={hasImage ? handleDownload : undefined}
      />
    </div>
  );
}

function FillIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5 20h14M7 16 14.5 8.5a2.12 2.12 0 0 0 0-3L13 4l-8 8 2 4Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 14c1.5 0 3 1.2 3 2.7 0 1.8-3 3.3-3 3.3s-3-1.5-3-3.3c0-1.5 1.5-2.7 3-2.7Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PaintIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M14.7 5.3 18.7 9.3 9 19H5v-4l9.7-9.7Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="m16.5 7.5 2.8-2.8a1.5 1.5 0 0 1 2.1 2.1L18.6 9.6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function EraseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="m7 15 8.5-8.5a2 2 0 0 1 2.8 0l1.2 1.2a2 2 0 0 1 0 2.8L14 16M7 15 4.6 17.4a2 2 0 0 0 0 2.8l.2.2H10l4-4M7 15l7 1"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

"""Semantic segmentation API with refined, paintable sections."""

from __future__ import annotations

import gc
import io
import os
from contextlib import asynccontextmanager
from typing import Any

# Hugging Face Xet often stalls at 0% on large SAM weights. Fall back to HTTP.
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

import cv2
import numpy as np
import torch
import torch.nn.functional as F
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from PIL import Image, ImageOps
from transformers import (
    Sam2Model,
    Sam2Processor,
    SegformerForSemanticSegmentation,
    SegformerImageProcessor,
)

MODEL_ID = "nvidia/segformer-b2-finetuned-ade-512-512"
SAM_MODEL_IDS = (
    "facebook/sam2.1-hiera-large",
    "facebook/sam2.1-hiera-base-plus",
    "facebook/sam2.1-hiera-small",
    "facebook/sam2.1-hiera-tiny",
)
MAX_INFERENCE_EDGE = 1536
SAM_MAX_SECTIONS = 12
SAM_MIN_AREA = 800
SAM_IOU_MIN = 0.12
SAM_PICK_IOU_MIN = 0.08
SAM_AREA_MIN_RATIO = 0.15
SAM_CROP_BATCH = 4
SAM_CROP_MAX_EDGE = 1024
SAM_CROP_PAD = 0.12
SAM_BORDER = 41
SAM_SEED = 31
SAM_REF_EDGE = 1024
IGNORE = 255
CONF_MIN = 0.45
MARGIN_MIN = 0.10
STRUCTURAL_NAMES = {"wall", "floor", "ceiling", "flooring"}
WALL_NAMES = {"wall"}
FLOOR_NAMES = {"floor", "flooring"}
CUTOUT_NAMES = {
    "windowpane",
    "painting",
    "mirror",
    "door",
    "curtain",
    "person",
    "plant",
    "lamp",
    "cabinet",
    "shelf",
    "wardrobe",
    "fan",
    "clock",
    "sconce",
    "blind",
}

processor: SegformerImageProcessor | None = None
model: SegformerForSemanticSegmentation | None = None
sam_processor: Sam2Processor | None = None
sam_model: Sam2Model | None = None
sam_loaded_id: str | None = None
device: torch.device | None = None
structural_ids: set[int] = set()
wall_ids: set[int] = set()
floor_ids: set[int] = set()
paintable_ids: set[int] = set()
cutout_ids: set[int] = set()


def resolve_device() -> torch.device:
    if torch.backends.mps.is_available():
        return torch.device("mps")
    return torch.device("cpu")


def class_ids_named(id2label: dict[Any, str], names: set[str]) -> set[int]:
    wanted = {name.lower() for name in names}
    ids: set[int] = set()
    for class_id, label in id2label.items():
        if str(label).strip().lower() in wanted:
            ids.add(int(class_id))
    return ids


def empty_accelerator() -> None:
    gc.collect()
    if torch.backends.mps.is_available():
        torch.mps.empty_cache()


def unload_segformer() -> None:
    global model
    if model is None:
        return
    del model
    model = None
    empty_accelerator()


def unload_sam() -> None:
    global sam_model, sam_loaded_id
    if sam_model is None:
        return
    del sam_model
    sam_model = None
    sam_loaded_id = None
    empty_accelerator()


def ensure_segformer() -> None:
    global model
    if model is not None or processor is None or device is None:
        return
    unload_sam()
    loaded = SegformerForSemanticSegmentation.from_pretrained(MODEL_ID)
    loaded.to(device)
    loaded.eval()
    model = loaded


def load_sam(target: torch.device) -> str | None:
    global sam_processor, sam_model, sam_loaded_id
    for model_id in SAM_MODEL_IDS:
        try:
            if sam_processor is None or sam_loaded_id != model_id:
                sam_processor = Sam2Processor.from_pretrained(model_id)
            loaded_model = Sam2Model.from_pretrained(model_id, torch_dtype=torch.float32)
            loaded_model.to(target)
            loaded_model.eval()
            sam_model = loaded_model
            sam_loaded_id = model_id
            return model_id
        except Exception as exc:
            sam_model = None
            sam_loaded_id = None
            print(f"Could not load {model_id}: {exc}")
            empty_accelerator()
    return None


def ensure_sam() -> str | None:
    if sam_model is not None:
        return sam_loaded_id
    if device is None:
        return None
    unload_segformer()
    loaded = load_sam(device)
    if loaded:
        print(f"SAM loaded on demand: {loaded}")
    return loaded


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global processor, model, device, structural_ids, wall_ids, floor_ids, paintable_ids, cutout_ids

    device = resolve_device()
    processor = SegformerImageProcessor.from_pretrained(MODEL_ID)
    model = SegformerForSemanticSegmentation.from_pretrained(MODEL_ID)
    model.to(device)
    model.eval()
    structural_ids = class_ids_named(model.config.id2label, STRUCTURAL_NAMES)
    wall_ids = class_ids_named(model.config.id2label, WALL_NAMES) or {0}
    floor_ids = class_ids_named(model.config.id2label, FLOOR_NAMES) or {3}
    paintable_ids = wall_ids | floor_ids
    cutout_ids = class_ids_named(model.config.id2label, CUTOUT_NAMES)
    if not structural_ids:
        structural_ids = paintable_ids | {5}

    print(
        f"SegFormer B2 loaded on {device} "
        f"(wall={sorted(wall_ids)}, floor={sorted(floor_ids)}, "
        f"structural={sorted(structural_ids)}, "
        f"snap={SAM_MODEL_IDS[0]} on demand, infer<={MAX_INFERENCE_EDGE}, "
        f"sam crops from original photo)"
    )
    yield


app = FastAPI(title="Paint Visualizer Segmentation", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def prepare_image(image: Image.Image) -> tuple[Image.Image, Image.Image]:
    image = ImageOps.exif_transpose(image) or image
    image = image.convert("RGB")
    original = image
    width, height = original.size
    longest_edge = max(width, height)
    if longest_edge > MAX_INFERENCE_EDGE:
        scale = MAX_INFERENCE_EDGE / longest_edge
        image = image.resize(
            (max(1, round(width * scale)), max(1, round(height * scale))),
            Image.Resampling.LANCZOS,
        )
    return image, original


def _scale_px(base: int, shape: tuple[int, ...], ref: int = SAM_REF_EDGE) -> int:
    longest = max(int(shape[0]), int(shape[1]))
    return max(base, int(round(base * longest / ref)))


def guided_filter(guide_rgb: np.ndarray, source: np.ndarray, radius: int = 6, eps: float = 1e-4) -> np.ndarray:
    gray = cv2.cvtColor(guide_rgb, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255.0
    src = source.astype(np.float32)
    ksize = (radius * 2 + 1, radius * 2 + 1)
    mean_i = cv2.blur(gray, ksize)
    mean_p = cv2.blur(src, ksize)
    corr_i = cv2.blur(gray * gray, ksize)
    corr_ip = cv2.blur(gray * src, ksize)
    var_i = corr_i - mean_i * mean_i
    cov_ip = corr_ip - mean_i * mean_p
    a = cov_ip / (var_i + eps)
    b = mean_p - a * mean_i
    return cv2.blur(a, ksize) * gray + cv2.blur(b, ksize)


def fill_unknown(pred: np.ndarray) -> np.ndarray:
    out = pred.copy()
    kernel = np.ones((3, 3), np.uint8)
    for _ in range(16):
        unknown = out == IGNORE
        if not np.any(unknown):
            break
        known_values = np.unique(out[~unknown])
        assigned = np.zeros_like(unknown)
        for value in known_values:
            if value == IGNORE:
                continue
            dilated = cv2.dilate((out == value).astype(np.uint8), kernel).astype(bool)
            grow = unknown & dilated & ~assigned
            out[grow] = value
            assigned |= grow
    return out


def morph_structural(pred: np.ndarray, class_ids: set[int]) -> np.ndarray:
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    out = pred.copy()
    for class_id in class_ids:
        mask = (out == class_id).astype(np.uint8)
        if mask.sum() == 0:
            continue
        closed = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
        opened = cv2.morphologyEx(closed, cv2.MORPH_OPEN, kernel)
        grow = (opened == 1) & ((out == class_id) | (out == IGNORE))
        out[grow] = class_id
        shrink = (out == class_id) & (opened == 0)
        out[shrink] = IGNORE
    return fill_unknown(out)


def hough_vertical_cuts(rgb: np.ndarray, mask: np.ndarray) -> np.ndarray:
    binary = mask.astype(np.uint8)
    cut = np.zeros_like(binary)
    if binary.sum() < 2000:
        return cut

    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    gray = cv2.GaussianBlur(gray, (5, 5), 0)
    height = binary.shape[0]
    edges = cv2.Canny(gray, 45, 130)
    interior = cv2.erode(binary, np.ones((9, 9), np.uint8), iterations=1)
    edges = cv2.bitwise_and(edges, edges, mask=interior)
    lines = cv2.HoughLinesP(
        edges,
        rho=1,
        theta=np.pi / 180,
        threshold=max(36, height // 16),
        minLineLength=max(24, int(height * 0.18)),
        maxLineGap=16,
    )
    if lines is not None:
        for x1, y1, x2, y2 in np.asarray(lines).reshape(-1, 4):
            dx = abs(int(x2) - int(x1))
            dy = abs(int(y2) - int(y1))
            if dy < 8 or dx > dy * 0.38:
                continue
            cv2.line(cut, (int(x1), int(y1)), (int(x2), int(y2)), 1, 3)
    return cv2.bitwise_and(cut, interior)


def split_wall_mask(rgb: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """Cut wall blobs along near-vertical corners."""
    binary = mask.astype(np.uint8)
    if binary.sum() < 2000:
        return binary

    cut = hough_vertical_cuts(rgb, binary)
    if cut.sum() == 0:
        gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
        interior = cv2.erode(binary, np.ones((9, 9), np.uint8), iterations=1)
        mag = np.abs(cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3))
        mag[interior == 0] = 0
        if mag.max() > 0:
            cut = ((mag > np.percentile(mag[interior > 0], 92)) & (interior > 0)).astype(np.uint8)
            cut = cv2.dilate(cut, np.ones((3, 3), np.uint8))

    split = binary.copy()
    split[cut > 0] = 0
    return split


def grabcut_snap(rgb: np.ndarray, section: np.ndarray) -> np.ndarray:
    """Pull the paintable silhouette onto color edges (trim, frames) with one GrabCut pass."""
    if section.max() == 0:
        return section

    foreground = section > 0
    background = ~foreground
    if int(foreground.sum()) < 500 or int(background.sum()) < 500:
        return section

    kernel = np.ones((5, 5), np.uint8)
    gc_mask = np.full(section.shape, cv2.GC_PR_BGD, dtype=np.uint8)
    gc_mask[foreground] = cv2.GC_PR_FGD
    gc_mask[cv2.erode(foreground.astype(np.uint8), kernel) > 0] = cv2.GC_FGD
    gc_mask[cv2.erode(background.astype(np.uint8), kernel) > 0] = cv2.GC_BGD

    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    try:
        cv2.grabCut(bgr, gc_mask, None, bgd_model, fgd_model, 1, cv2.GC_INIT_WITH_MASK)
    except cv2.error:
        return section

    snapped_fg = (gc_mask == cv2.GC_FGD) | (gc_mask == cv2.GC_PR_FGD)
    allowed = cv2.dilate(foreground.astype(np.uint8), np.ones((11, 11), np.uint8)).astype(bool)
    snapped_fg &= allowed

    out = np.zeros_like(section)
    keep = snapped_fg & foreground
    out[keep] = section[keep]
    out = propagate_ids(out, snapped_fg)
    out[~snapped_fg] = 0
    return out


def _ranked_section_ids(section: np.ndarray) -> list[int]:
    min_area = max(
        SAM_MIN_AREA,
        int(SAM_MIN_AREA * (section.shape[0] * section.shape[1]) / (SAM_REF_EDGE * SAM_REF_EDGE)),
    )
    ranked: list[tuple[int, int]] = []
    for section_id in np.unique(section):
        if section_id == 0:
            continue
        area = int((section == section_id).sum())
        if area >= min_area:
            ranked.append((area, int(section_id)))
    ranked.sort(reverse=True)
    return [section_id for _, section_id in ranked[:SAM_MAX_SECTIONS]]


def _eroded_seed(mask: np.ndarray) -> np.ndarray:
    seed = cv2.erode(mask.astype(np.uint8), np.ones((SAM_SEED, SAM_SEED), np.uint8))
    if int(seed.sum()) < 20:
        seed = cv2.erode(mask.astype(np.uint8), np.ones((9, 9), np.uint8))
    if int(seed.sum()) < 20:
        seed = mask.astype(np.uint8)
    return seed


def _crop_bounds(mask: np.ndarray, pad_frac: float = SAM_CROP_PAD) -> tuple[int, int, int, int]:
    height, width = mask.shape
    ys, xs = np.nonzero(mask)
    box_w = int(xs.max() - xs.min()) + 1
    box_h = int(ys.max() - ys.min()) + 1
    pad_x = max(12, int(box_w * pad_frac))
    pad_y = max(12, int(box_h * pad_frac))
    x1 = max(0, int(xs.min()) - pad_x)
    y1 = max(0, int(ys.min()) - pad_y)
    x2 = min(width - 1, int(xs.max()) + pad_x)
    y2 = min(height - 1, int(ys.max()) + pad_y)
    return x1, y1, x2, y2


def _mask_box(mask: np.ndarray, pad: int = 4) -> list[float]:
    height, width = mask.shape
    ys, xs = np.nonzero(mask)
    if len(xs) == 0:
        return [0.0, 0.0, float(max(width - 1, 0)), float(max(height - 1, 0))]
    return [
        float(max(0, int(xs.min()) - pad)),
        float(max(0, int(ys.min()) - pad)),
        float(min(width - 1, int(xs.max()) + pad)),
        float(min(height - 1, int(ys.max()) + pad)),
    ]


def _prompt_points(mask: np.ndarray) -> tuple[list[list[float]], list[int]]:
    seed = _eroded_seed(mask)
    sy, sx = np.nonzero(seed)
    points: list[list[float]] = []
    labels: list[int] = []
    if len(sx) == 0:
        return [[0.0, 0.0]], [1]

    order = np.argsort(sy.astype(np.int64) * mask.shape[1] + sx)
    picks = np.linspace(0, len(order) - 1, num=min(5, len(order)), dtype=int)
    for pick in picks:
        index = int(order[pick])
        points.append([float(sx[index]), float(sy[index])])
        labels.append(1)

    ring_k = _scale_px(17, mask.shape)
    ring = cv2.dilate(mask.astype(np.uint8), np.ones((ring_k, ring_k), np.uint8))
    ring = (ring > 0) & (mask == 0)
    ny, nx = np.nonzero(ring)
    if len(nx) > 0:
        neg_picks = np.linspace(0, len(nx) - 1, num=min(8, len(nx)), dtype=int)
        for pick in neg_picks:
            points.append([float(nx[int(pick)]), float(ny[int(pick)])])
            labels.append(0)
    return points, labels


def _fit_sam_crop(
    crop_rgb: np.ndarray,
    crop_mask: np.ndarray,
    box: list[float],
    points: list[list[float]],
) -> tuple[np.ndarray, np.ndarray, list[float], list[list[float]], tuple[int, int]]:
    crop_h, crop_w = crop_mask.shape[:2]
    longest = max(crop_h, crop_w)
    if longest <= SAM_CROP_MAX_EDGE:
        return crop_rgb, crop_mask, box, points, (crop_w, crop_h)

    scale = SAM_CROP_MAX_EDGE / longest
    new_w = max(1, round(crop_w * scale))
    new_h = max(1, round(crop_h * scale))
    rgb_small = cv2.resize(crop_rgb, (new_w, new_h), interpolation=cv2.INTER_AREA)
    mask_small = cv2.resize(
        crop_mask.astype(np.uint8),
        (new_w, new_h),
        interpolation=cv2.INTER_NEAREST,
    )
    box_small = [coord * scale for coord in box]
    points_small = [[x * scale, y * scale] for x, y in points]
    return rgb_small, mask_small, box_small, points_small, (crop_w, crop_h)


def _pick_detailed_mask(candidates: np.ndarray, original: np.ndarray, edges: np.ndarray) -> np.ndarray:
    """Choose the SAM candidate that both overlaps the blob and sits on photo edges."""
    best = candidates[0] > 0.5
    best_score = -1.0
    kernel = np.ones((3, 3), np.uint8)
    for index in range(candidates.shape[0]):
        pred = candidates[index] > 0.5
        inter = int(np.logical_and(pred, original).sum())
        union = int(np.logical_or(pred, original).sum())
        if union == 0:
            continue
        iou = inter / union
        if iou < SAM_PICK_IOU_MIN:
            continue
        pred_u8 = pred.astype(np.uint8)
        boundary = (cv2.dilate(pred_u8, kernel) > 0) & (cv2.erode(pred_u8, kernel) == 0)
        align = float(np.logical_and(boundary, edges > 0).sum()) / max(int(boundary.sum()), 1)
        score = 0.35 * iou + 0.65 * align
        if score > best_score:
            best_score = score
            best = pred
    return best


def _tensors_to_device(batch: dict[str, Any], target: torch.device) -> dict[str, Any]:
    moved: dict[str, Any] = {}
    for key, value in batch.items():
        moved[key] = value.to(target) if hasattr(value, "to") else value
    return moved


def sam_refine_sections(rgb: np.ndarray, section: np.ndarray) -> np.ndarray:
    """Snap each section on a native-res crop so SAM sees trim at encoder resolution."""
    if sam_model is None or sam_processor is None or device is None:
        return section
    if section.max() == 0:
        return section

    ids = _ranked_section_ids(section)
    if not ids:
        return section

    jobs: list[dict[str, Any]] = []
    for section_id in ids:
        original = (section == section_id).astype(np.uint8)
        x1, y1, x2, y2 = _crop_bounds(original)
        crop_rgb = rgb[y1 : y2 + 1, x1 : x2 + 1]
        crop_mask = original[y1 : y2 + 1, x1 : x2 + 1]
        if crop_rgb.size == 0 or crop_mask.size == 0:
            continue
        box = _mask_box(crop_mask, pad=_scale_px(4, crop_mask.shape))
        points, point_labels = _prompt_points(crop_mask)
        sam_rgb, sam_mask, sam_box, sam_points, native_size = _fit_sam_crop(
            crop_rgb, crop_mask, box, points
        )
        sam_gray = cv2.cvtColor(sam_rgb, cv2.COLOR_RGB2GRAY)
        sam_edges = cv2.Canny(cv2.bilateralFilter(sam_gray, 7, 50, 50), 40, 120)
        jobs.append(
            {
                "section_id": section_id,
                "origin": (x1, y1),
                "native_size": native_size,
                "image": Image.fromarray(sam_rgb),
                "crop_mask": crop_mask.astype(bool),
                "sam_mask": sam_mask.astype(bool),
                "sam_edges": sam_edges,
                "box": sam_box,
                "points": sam_points,
                "labels": point_labels,
            }
        )

    if not jobs:
        return section

    pred_by_id: dict[int, np.ndarray] = {}
    try:
        for start in range(0, len(jobs), SAM_CROP_BATCH):
            batch = jobs[start : start + SAM_CROP_BATCH]
            inputs = sam_processor(
                images=[job["image"] for job in batch],
                input_boxes=[[job["box"]] for job in batch],
                input_points=[[job["points"]] for job in batch],
                input_labels=[[job["labels"]] for job in batch],
                return_tensors="pt",
            )
            inputs = _tensors_to_device(dict(inputs), device)
            with torch.inference_mode():
                outputs = sam_model(**inputs, multimask_output=True)
            processed = sam_processor.post_process_masks(
                outputs.pred_masks.cpu(),
                inputs["original_sizes"],
                binarize=True,
                apply_non_overlapping_constraints=False,
            )
            for job, masks in zip(batch, processed, strict=True):
                candidates = masks[0].numpy()
                if candidates.ndim == 2:
                    candidates = candidates[None, ...]
                cand_h, cand_w = candidates.shape[-2:]
                sam_mask = job["sam_mask"]
                sam_edges = job["sam_edges"]
                if sam_mask.shape != (cand_h, cand_w):
                    sam_mask = cv2.resize(
                        sam_mask.astype(np.uint8),
                        (cand_w, cand_h),
                        interpolation=cv2.INTER_NEAREST,
                    ).astype(bool)
                    sam_edges = cv2.resize(
                        sam_edges,
                        (cand_w, cand_h),
                        interpolation=cv2.INTER_NEAREST,
                    )
                chosen = _pick_detailed_mask(candidates, sam_mask, sam_edges)
                native_w, native_h = job["native_size"]
                chosen_u8 = (chosen.astype(np.uint8)) * 255
                if chosen_u8.shape[0] != native_h or chosen_u8.shape[1] != native_w:
                    chosen_u8 = cv2.resize(
                        chosen_u8,
                        (native_w, native_h),
                        interpolation=cv2.INTER_LINEAR,
                    )
                chosen_bool = chosen_u8 > 127
                x1, y1 = job["origin"]
                full = np.zeros(section.shape, dtype=bool)
                full[y1 : y1 + native_h, x1 : x1 + native_w] = chosen_bool[:native_h, :native_w]
                pred_by_id[int(job["section_id"])] = full
    except Exception as exc:
        print(f"SAM refine failed ({exc}); keeping SegFormer sections.")
        return section

    if len(pred_by_id) != len(jobs):
        print("SAM returned unexpected mask count; keeping SegFormer sections.")
        return section

    out = section.copy()
    claimed = np.zeros(section.shape, dtype=bool)
    border = _scale_px(SAM_BORDER, section.shape)
    expand = np.ones((border, border), np.uint8)
    seeds: dict[int, np.ndarray] = {}

    for section_id in ids:
        if section_id not in pred_by_id:
            continue
        original = section == section_id
        seed_bool = _eroded_seed(original.astype(np.uint8)).astype(bool)
        seeds[section_id] = seed_bool
        pred = pred_by_id[section_id]
        inter = int(np.logical_and(pred, original).sum())
        union = int(np.logical_or(pred, original).sum())
        if union == 0 or inter / union < SAM_IOU_MIN:
            claimed |= seed_bool
            continue

        allowed = cv2.dilate(original.astype(np.uint8), expand).astype(bool)
        growth = pred & allowed & ~claimed
        if int((growth | seed_bool).sum()) < int(original.sum()) * SAM_AREA_MIN_RATIO:
            claimed |= seed_bool
            continue

        edge_band = original & ~seed_bool
        out[edge_band & ~pred] = 0
        write = growth & ((out == 0) | (out == section_id))
        out[write] = section_id
        out[seed_bool] = section_id
        claimed |= seed_bool | write

    for section_id, seed_bool in seeds.items():
        out[seed_bool] = section_id
    return out


def merge_tiny_sections(section: np.ndarray, min_area: int) -> np.ndarray:
    out = section.copy()
    kernel = np.ones((3, 3), np.uint8)
    island_keep = max(80, min_area // 5)
    for _ in range(4):
        ids, counts = np.unique(out, return_counts=True)
        tiny = {int(section_id) for section_id, count in zip(ids, counts) if section_id != 0 and count < min_area}
        if not tiny:
            break
        changed = False
        for section_id in tiny:
            mask = (out == section_id).astype(np.uint8)
            dilated = cv2.dilate(mask, kernel)
            border = dilated.astype(bool) & (mask == 0)
            neighbors, neighbor_counts = np.unique(out[border], return_counts=True)
            usable = [
                (int(neighbor), int(count))
                for neighbor, count in zip(neighbors, neighbor_counts)
                if neighbor != 0 and int(neighbor) not in tiny
            ]
            if (
                len(usable) == 1
                and int((out == section_id).sum()) >= island_keep
            ):
                continue
            best = 0
            best_count = 0
            for neighbor, count in usable:
                if count > best_count:
                    best = neighbor
                    best_count = count
            if best > 0:
                out[mask == 1] = best
                changed = True
        if not changed:
            break
    remaining_tiny = [
        int(section_id)
        for section_id, count in zip(*np.unique(out, return_counts=True))
        if section_id != 0 and count < island_keep
    ]
    if remaining_tiny:
        out[np.isin(out, remaining_tiny)] = 0
    return out


def relabel_sections(section: np.ndarray) -> np.ndarray:
    out = np.zeros_like(section, dtype=np.uint8)
    next_id = 1
    for section_id in np.unique(section):
        if section_id == 0 or next_id > 254:
            continue
        out[section == section_id] = next_id
        next_id += 1
    return out


def propagate_ids(labeled: np.ndarray, allowed: np.ndarray) -> np.ndarray:
    out = labeled.copy()
    kernel = np.ones((3, 3), np.uint8)
    unassigned = allowed & (out == 0)
    for _ in range(14):
        if not np.any(unassigned):
            break
        for section_id in np.unique(out):
            if section_id == 0:
                continue
            grow = unassigned & cv2.dilate((out == section_id).astype(np.uint8), kernel).astype(bool)
            out[grow] = section_id
            unassigned = allowed & (out == 0)
    return out


def build_section_map(rgb: np.ndarray, pred: np.ndarray) -> np.ndarray:
    height, width = pred.shape
    min_area = max(120, int(height * width * 0.0004))
    section = np.zeros((height, width), dtype=np.uint8)
    next_id = 1

    for class_id in np.unique(pred):
        if class_id == IGNORE or class_id not in paintable_ids:
            continue

        original = (pred == class_id).astype(np.uint8)
        mask = split_wall_mask(rgb, original) if class_id in wall_ids else original
        count, labels = cv2.connectedComponents(mask, connectivity=8)
        local = np.zeros((height, width), dtype=np.uint8)

        for index in range(1, count):
            area = int((labels == index).sum())
            if area < min_area or next_id > 254:
                continue
            local[labels == index] = next_id
            next_id += 1

        if class_id in wall_ids and np.any(local):
            allowed = original.astype(bool)
            if cutout_ids:
                allowed &= ~np.isin(pred, list(cutout_ids))
            local = propagate_ids(local, allowed)

        assigned = local > 0
        section[assigned] = local[assigned]

    section = merge_tiny_sections(section, min_area)
    return relabel_sections(section)


def refine_prediction(rgb: np.ndarray, probs: torch.Tensor) -> np.ndarray:
    """probs: (C, H, W) float tensor on CPU."""
    conf, pred = probs.max(dim=0)
    top2 = torch.topk(probs, k=min(2, probs.shape[0]), dim=0).values
    margin = top2[0] - top2[1] if top2.shape[0] > 1 else conf
    orig_pred = pred.numpy().astype(np.uint8)
    orig_conf = conf.numpy()
    pred_np = orig_pred.copy()
    uncertain = ((conf < CONF_MIN) | (margin < MARGIN_MIN)).numpy()
    pred_np[uncertain] = IGNORE

    other_confident = (~np.isin(pred_np, list(structural_ids | {IGNORE}))) & ~uncertain
    best_score = np.full(pred_np.shape, -1.0, dtype=np.float32)
    best_class = pred_np.copy()
    for class_id in structural_ids:
        if class_id >= probs.shape[0]:
            continue
        filtered = guided_filter(rgb, probs[class_id].numpy(), radius=6, eps=1e-4)
        winner = (filtered >= 0.5) & (filtered > best_score) & ~other_confident
        best_score[winner] = filtered[winner]
        best_class[winner] = class_id
    pred_np = best_class

    pred_np = fill_unknown(pred_np)
    pred_np = morph_structural(pred_np, structural_ids)
    if cutout_ids:
        keep_cutouts = np.isin(orig_pred, list(cutout_ids)) & (orig_conf >= 0.25)
        pred_np[keep_cutouts] = orig_pred[keep_cutouts]
    return pred_np


@app.post("/segment")
async def segment(file: UploadFile = File(...)) -> Response:
    ensure_segformer()
    if processor is None or model is None or device is None:
        raise HTTPException(status_code=503, detail="Model is still loading.")

    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        image = Image.open(io.BytesIO(contents))
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Could not read the image file.") from exc

    inference_image, original_image = prepare_image(image)
    inputs = processor(images=inference_image, return_tensors="pt")
    inputs = {key: value.to(device) for key, value in inputs.items()}

    with torch.inference_mode():
        logits = model(**inputs).logits

    width, height = inference_image.size
    probs = torch.softmax(
        F.interpolate(logits, size=(height, width), mode="bilinear", align_corners=False),
        dim=1,
    )[0].cpu()

    guide = np.array(inference_image, dtype=np.uint8)
    pred = refine_prediction(guide, probs)
    section = build_section_map(guide, pred)

    original_rgb = np.array(original_image, dtype=np.uint8)
    orig_w, orig_h = original_image.size
    if section.shape[1] != orig_w or section.shape[0] != orig_h:
        section = cv2.resize(section, (orig_w, orig_h), interpolation=cv2.INTER_NEAREST)

    ensure_sam()
    if sam_model is not None:
        section = sam_refine_sections(original_rgb, section)
    else:
        infer_w, infer_h = inference_image.size
        small = cv2.resize(section, (infer_w, infer_h), interpolation=cv2.INTER_NEAREST)
        small = grabcut_snap(guide, small)
        section = cv2.resize(small, (orig_w, orig_h), interpolation=cv2.INTER_NEAREST)

    min_area = max(120, int(orig_h * orig_w * 0.0004))
    section = merge_tiny_sections(section, min_area)
    section = relabel_sections(section)

    section_image = Image.fromarray(section, mode="L")
    if section_image.size != original_image.size:
        section_image = section_image.resize(original_image.size, Image.Resampling.NEAREST)

    buffer = io.BytesIO()
    section_image.save(buffer, format="PNG")
    return Response(content=buffer.getvalue(), media_type="image/png")

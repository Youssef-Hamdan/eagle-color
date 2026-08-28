"""Semantic segmentation API with refined, paintable sections."""

from __future__ import annotations

import io
from contextlib import asynccontextmanager
from typing import Any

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
    "facebook/sam2.1-hiera-base-plus",
    "facebook/sam2.1-hiera-small",
    "facebook/sam2.1-hiera-tiny",
)
MAX_INFERENCE_EDGE = 1024
SAM_MAX_SECTIONS = 10
SAM_MIN_AREA = 800
SAM_IOU_MIN = 0.28
SAM_AREA_MIN_RATIO = 0.35
IGNORE = 255
CONF_MIN = 0.45
MARGIN_MIN = 0.10
STRUCTURAL_NAMES = {"wall", "floor", "ceiling", "flooring"}
WALL_NAMES = {"wall"}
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
device: torch.device | None = None
structural_ids: set[int] = set()
wall_ids: set[int] = set()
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


def load_sam(target: torch.device) -> str | None:
    global sam_processor, sam_model
    for model_id in SAM_MODEL_IDS:
        try:
            loaded_processor = Sam2Processor.from_pretrained(model_id)
            loaded_model = Sam2Model.from_pretrained(model_id, torch_dtype=torch.float32)
            loaded_model.to(target)
            loaded_model.eval()
            sam_processor = loaded_processor
            sam_model = loaded_model
            return model_id
        except Exception as exc:
            sam_processor = None
            sam_model = None
            print(f"Could not load {model_id}: {exc}")
    return None


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global processor, model, device, structural_ids, wall_ids, cutout_ids

    device = resolve_device()
    processor = SegformerImageProcessor.from_pretrained(MODEL_ID)
    model = SegformerForSemanticSegmentation.from_pretrained(MODEL_ID)
    model.to(device)
    model.eval()
    structural_ids = class_ids_named(model.config.id2label, STRUCTURAL_NAMES)
    wall_ids = class_ids_named(model.config.id2label, WALL_NAMES) or {0}
    cutout_ids = class_ids_named(model.config.id2label, CUTOUT_NAMES)
    if not structural_ids:
        structural_ids = wall_ids | {3, 5}

    sam_id = load_sam(device)
    snap = sam_id or "grabcut"
    print(
        f"SegFormer B2 loaded on {device} "
        f"(wall={sorted(wall_ids)}, structural={sorted(structural_ids)}, snap={snap})"
    )
    yield


app = FastAPI(title="Paint Visualizer Segmentation", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def prepare_image(image: Image.Image) -> tuple[Image.Image, tuple[int, int]]:
    image = ImageOps.exif_transpose(image) or image
    image = image.convert("RGB")
    original_size = image.size
    width, height = original_size
    longest_edge = max(width, height)
    if longest_edge > MAX_INFERENCE_EDGE:
        scale = MAX_INFERENCE_EDGE / longest_edge
        image = image.resize(
            (max(1, round(width * scale)), max(1, round(height * scale))),
            Image.Resampling.LANCZOS,
        )
    return image, original_size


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


def _section_sam_prompts(section: np.ndarray) -> tuple[list[int], list[list[float]], list[list[list[int]]]]:
    height, width = section.shape
    ranked: list[tuple[int, int]] = []
    for section_id in np.unique(section):
        if section_id == 0:
            continue
        area = int((section == section_id).sum())
        if area >= SAM_MIN_AREA:
            ranked.append((area, int(section_id)))
    ranked.sort(reverse=True)

    ids: list[int] = []
    boxes: list[list[float]] = []
    points: list[list[list[int]]] = []
    kernel = np.ones((15, 15), np.uint8)
    for _, section_id in ranked[:SAM_MAX_SECTIONS]:
        mask = (section == section_id).astype(np.uint8)
        ys, xs = np.nonzero(mask)
        x1 = max(0, int(xs.min()) - 4)
        y1 = max(0, int(ys.min()) - 4)
        x2 = min(width - 1, int(xs.max()) + 4)
        y2 = min(height - 1, int(ys.max()) + 4)
        seed = cv2.erode(mask, kernel)
        if int(seed.sum()) < 20:
            seed = mask
        seed_y, seed_x = np.nonzero(seed)
        ids.append(section_id)
        boxes.append([x1, y1, x2, y2])
        points.append([[int(np.median(seed_x)), int(np.median(seed_y))]])
    return ids, boxes, points


def _tensors_to_device(batch: dict[str, Any], target: torch.device) -> dict[str, Any]:
    moved: dict[str, Any] = {}
    for key, value in batch.items():
        moved[key] = value.to(target) if hasattr(value, "to") else value
    return moved


def sam_refine_sections(rgb: np.ndarray, section: np.ndarray) -> np.ndarray:
    """Replace coarse section blobs with SAM 2.1 masks that follow photo edges."""
    if sam_model is None or sam_processor is None or device is None:
        return section
    if section.max() == 0:
        return section

    ids, boxes, points = _section_sam_prompts(section)
    if not ids:
        return section

    labels = [[1] for _ in ids]
    image = Image.fromarray(rgb)
    try:
        inputs = sam_processor(
            images=image,
            input_boxes=[boxes],
            input_points=[points],
            input_labels=[labels],
            return_tensors="pt",
        )
        inputs = _tensors_to_device(dict(inputs), device)
        with torch.inference_mode():
            outputs = sam_model(**inputs, multimask_output=False)
        masks = sam_processor.post_process_masks(
            outputs.pred_masks.cpu(),
            inputs["original_sizes"],
            binarize=True,
            apply_non_overlapping_constraints=True,
        )[0]
    except Exception as exc:
        print(f"SAM refine failed ({exc}); falling back to GrabCut.")
        return grabcut_snap(rgb, section)

    if masks.ndim != 4 or masks.shape[0] != len(ids):
        print("SAM returned unexpected mask shape; falling back to GrabCut.")
        return grabcut_snap(rgb, section)

    out = section.copy()
    claimed = np.zeros(section.shape, dtype=bool)
    expand = np.ones((21, 21), np.uint8)
    for index, section_id in enumerate(ids):
        pred = masks[index, 0].numpy().astype(bool)
        original = section == section_id
        inter = int(np.logical_and(pred, original).sum())
        union = int(np.logical_or(pred, original).sum())
        if union == 0 or inter / union < SAM_IOU_MIN:
            continue
        allowed = cv2.dilate(original.astype(np.uint8), expand).astype(bool)
        pred = pred & allowed & ~claimed
        if int(pred.sum()) < int(original.sum()) * SAM_AREA_MIN_RATIO:
            continue
        out[out == section_id] = 0
        out[pred] = section_id
        claimed |= pred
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
    min_area = max(350, int(height * width * 0.0012))
    section = np.zeros((height, width), dtype=np.uint8)
    next_id = 1

    for class_id in np.unique(pred):
        if class_id == IGNORE:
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
    if sam_model is not None:
        section = sam_refine_sections(rgb, section)
    else:
        section = grabcut_snap(rgb, section)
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
    if processor is None or model is None or device is None:
        raise HTTPException(status_code=503, detail="Model is still loading.")

    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        image = Image.open(io.BytesIO(contents))
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Could not read the image file.") from exc

    inference_image, original_size = prepare_image(image)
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

    section_image = Image.fromarray(section, mode="L")
    if section_image.size != original_size:
        section_image = section_image.resize(original_size, Image.Resampling.NEAREST)

    buffer = io.BytesIO()
    section_image.save(buffer, format="PNG")
    return Response(content=buffer.getvalue(), media_type="image/png")

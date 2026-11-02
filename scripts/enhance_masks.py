#!/usr/bin/env python3
"""Clean Photopea room masks: snap greys, fill small holes, smooth jagged edges."""

from __future__ import annotations

import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

UNPAINTABLE_MAX = 15
COLOR_STEP = 16
HOLE_MAX = 600
CLOSE_KSIZE = 5
MAJORITY_KSIZE = 3
SPECKLE_MAX = 48
COMPONENT_MAX = 200
BORDER_MAJORITY = 0.8


def quantize_channel(values: np.ndarray) -> np.ndarray:
    snapped = np.minimum(255, np.round(values / COLOR_STEP) * COLOR_STEP).astype(
        np.uint8
    )
    snapped[values <= UNPAINTABLE_MAX] = 0
    return snapped


def rgb_to_labels(rgb: np.ndarray) -> np.ndarray:
    grey = np.max(rgb[:, :, :3], axis=2)
    return quantize_channel(grey)


def labels_to_rgb(labels: np.ndarray) -> np.ndarray:
    return np.stack([labels, labels, labels], axis=2)


def majority_neighbor(
    labels: np.ndarray,
    component: np.ndarray,
    skip: int,
    *,
    require_nonzero: bool = False,
) -> int | None:
    dilated = cv2.dilate(component.astype(np.uint8), np.ones((3, 3), np.uint8))
    border = dilated.astype(bool) & ~component
    neighbors, neighbor_counts = np.unique(labels[border], return_counts=True)
    usable = [
        (int(neighbor), int(ncount))
        for neighbor, ncount in zip(neighbors, neighbor_counts)
        if neighbor != skip and (not require_nonzero or neighbor != 0)
    ]
    if not usable:
        return None
    best, _ = max(usable, key=lambda item: item[1])
    return best


def merge_speckles(labels: np.ndarray, speckle_max: int) -> np.ndarray:
    out = labels.copy()
    values, counts = np.unique(out, return_counts=True)
    for value, count in zip(values, counts):
        if value == 0 or int(count) >= speckle_max:
            continue
        mask = out == value
        best = majority_neighbor(out, mask, int(value))
        if best is None:
            continue
        out[mask] = best
    return out


def absorb_small_components(labels: np.ndarray, component_max: int) -> np.ndarray:
    out = labels.copy()
    for value in np.unique(out):
        if value == 0:
            continue
        mask = (out == value).astype(np.uint8)
        count, components = cv2.connectedComponents(mask, connectivity=8)
        for index in range(1, count):
            component = components == index
            size = int(component.sum())
            if size == 0:
                continue
            ys, xs = np.nonzero(component)
            thin = (int(xs.max()) - int(xs.min()) <= 1) or (
                int(ys.max()) - int(ys.min()) <= 1
            )
            if size >= component_max and not thin:
                continue
            best = majority_neighbor(out, component, int(value))
            if best is None:
                continue
            out[component] = best
    return out


def morph_close_labels(labels: np.ndarray, ksize: int) -> np.ndarray:
    out = labels.copy()
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (ksize, ksize))
    for value in np.unique(labels):
        if value == 0:
            continue
        mask = (labels == value).astype(np.uint8)
        closed = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
        grow = (closed == 1) & ((out == value) | (out == 0))
        out[grow] = value
    return out


def fill_enclosed_holes(labels: np.ndarray, hole_max: int) -> np.ndarray:
    out = labels.copy()
    height, width = out.shape
    black = (out == 0).astype(np.uint8)
    count, components = cv2.connectedComponents(black, connectivity=8)
    for index in range(1, count):
        component = components == index
        size = int(component.sum())
        if size == 0 or size > hole_max:
            continue
        ys, xs = np.nonzero(component)
        if (
            int(ys.min()) == 0
            or int(xs.min()) == 0
            or int(ys.max()) == height - 1
            or int(xs.max()) == width - 1
        ):
            continue
        dilated = cv2.dilate(component.astype(np.uint8), np.ones((3, 3), np.uint8))
        border = dilated.astype(bool) & ~component
        neighbors, neighbor_counts = np.unique(out[border], return_counts=True)
        usable = [
            (int(neighbor), int(ncount))
            for neighbor, ncount in zip(neighbors, neighbor_counts)
            if neighbor != 0
        ]
        if not usable:
            continue
        best, best_count = max(usable, key=lambda item: item[1])
        border_pixels = int(border.sum())
        if border_pixels == 0 or best_count / border_pixels < BORDER_MAJORITY:
            continue
        out[component] = best
    return out


def majority_filter(labels: np.ndarray, ksize: int) -> np.ndarray:
    unique = np.unique(labels)
    votes = np.empty((len(unique), *labels.shape), dtype=np.float32)
    for index, value in enumerate(unique):
        votes[index] = cv2.boxFilter(
            (labels == value).astype(np.float32),
            ddepth=-1,
            ksize=(ksize, ksize),
            normalize=False,
            borderType=cv2.BORDER_REPLICATE,
        )
    return unique[np.argmax(votes, axis=0)].astype(np.uint8)


def enhance_labels(
    labels: np.ndarray,
    *,
    hole_max: int,
    close_ksize: int,
    majority_ksize: int,
    speckle_max: int,
    component_max: int,
) -> np.ndarray:
    out = merge_speckles(labels, speckle_max)
    out = absorb_small_components(out, component_max)
    out = morph_close_labels(out, close_ksize)
    out = fill_enclosed_holes(out, hole_max)
    out = majority_filter(out, majority_ksize)
    out = absorb_small_components(out, component_max)
    out = fill_enclosed_holes(out, hole_max)
    return out


def summarize(before: np.ndarray, after: np.ndarray) -> str:
    changed = int(np.count_nonzero(before != after))
    before_filled = int(np.count_nonzero(before > 0))
    after_filled = int(np.count_nonzero(after > 0))
    before_greys = len(np.unique(before[before > 0]))
    after_greys = len(np.unique(after[after > 0]))
    return (
        f"changed={changed} filled={before_filled}->{after_filled} "
        f"greys={before_greys}->{after_greys}"
    )


def enhance_file(path: Path, args: argparse.Namespace) -> None:
    image = Image.open(path).convert("RGB")
    rgb = np.array(image)
    before = rgb_to_labels(rgb)
    after = enhance_labels(
        before,
        hole_max=args.hole_max,
        close_ksize=args.close_ksize,
        majority_ksize=args.majority_ksize,
        speckle_max=args.speckle_max,
        component_max=args.component_max,
    )
    output = labels_to_rgb(after)
    Image.fromarray(output).save(path, format="PNG", optimize=True)
    print(f"{path.name}: {summarize(before, after)}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "paths",
        nargs="*",
        type=Path,
        default=[Path("public/images/rooms")],
        help="Mask files or directories (default: public/images/rooms)",
    )
    parser.add_argument("--hole-max", type=int, default=HOLE_MAX)
    parser.add_argument("--close-ksize", type=int, default=CLOSE_KSIZE)
    parser.add_argument("--majority-ksize", type=int, default=MAJORITY_KSIZE)
    parser.add_argument("--speckle-max", type=int, default=SPECKLE_MAX)
    parser.add_argument("--component-max", type=int, default=COMPONENT_MAX)
    return parser.parse_args()


def iter_masks(paths: list[Path]) -> list[Path]:
    files: list[Path] = []
    for path in paths:
        if path.is_dir():
            files.extend(sorted(path.glob("*.mask.png")))
        elif path.is_file():
            files.append(path)
        else:
            raise SystemExit(f"Path not found: {path}")
    if not files:
        raise SystemExit("No mask files found.")
    return files


def main() -> None:
    args = parse_args()
    for path in iter_masks(args.paths):
        enhance_file(path, args)


if __name__ == "__main__":
    main()

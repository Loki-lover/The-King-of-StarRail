"""
Automated Chroma-Key & Grid Sprite Sheet Processor for The King of StarRail.

Takes a 4x3 Nano Banana sprite sheet on a solid pure magenta (#FF00FF) background:
1. Removes background cleanly via border flood-fill + enclosed pocket cleanup + anti-halo despill.
2. Uses `idle` pose height as the canonical scale so all 12 poses share consistent character height.
3. Aligns grounded poses horizontally by the character's feet/body centroid (so long forward
   slashes/spears project forward instead of pushing the character's torso backward!).
4. Packs into a clean uniform transparent PNG atlas + JSON manifest.
"""
from __future__ import annotations

import argparse
import json
import math
from collections import deque
from pathlib import Path
from PIL import Image


def color_dist(rgb1: tuple[int, int, int], rgb2: tuple[int, int, int]) -> float:
    return math.sqrt(
        (rgb1[0] - rgb2[0]) ** 2
        + (rgb1[1] - rgb2[1]) ** 2
        + (rgb1[2] - rgb2[2]) ** 2
    )


def is_magenta_like(r: int, g: int, b: int, bg: tuple[int, int, int], tol: float) -> bool:
    if color_dist((r, g, b), bg) <= tol:
        return True
    # Catch JPEG-compressed/anti-aliased magenta fringe around pixel outlines
    if bg[0] > 180 and bg[2] > 180 and bg[1] < 90:
        if r > 120 and b > 120 and g < min(r, b) - 44 and abs(r - b) < 82:
            return True
    return False


def remove_background_floodfill(img: Image.Image, tol: float = 105.0) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    assert px is not None

    corners = [px[4, 4][:3], px[w - 5, 4][:3], px[4, h - 5][:3], px[w - 5, h - 5][:3]]
    bg = (
        round(sum(c[0] for c in corners) / 4),
        round(sum(c[1] for c in corners) / 4),
        round(sum(c[2] for c in corners) / 4),
    )

    visited = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()

    def try_seed(x: int, y: int) -> None:
        idx = y * w + x
        if visited[idx]:
            return
        r, g, b, a = px[x, y]
        if a == 0 or is_magenta_like(r, g, b, bg, tol):
            visited[idx] = 1
            q.append((x, y))

    for x in range(w):
        try_seed(x, 0)
        try_seed(x, h - 1)
    for y in range(h):
        try_seed(0, y)
        try_seed(w - 1, y)

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not visited[nidx]:
                    r, g, b, a = px[nx, ny]
                    if a == 0 or is_magenta_like(r, g, b, bg, tol):
                        visited[nidx] = 1
                        q.append((nx, ny))

    # Clear enclosed magenta pockets (between legs, under capes, inside energy arcs)
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and is_magenta_like(r, g, b, bg, tol * 0.82):
                px[x, y] = (0, 0, 0, 0)

    # Anti-halo 2-pass edge despill for crisp pixel silhouettes without pink fringe
    for _ in range(2):
        to_clear: list[tuple[int, int]] = []
        to_despill: list[tuple[int, int]] = []
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                touches_alpha = (
                    px[x - 1, y][3] == 0
                    or px[x + 1, y][3] == 0
                    or px[x, y - 1][3] == 0
                    or px[x, y + 1][3] == 0
                )
                if touches_alpha and r > 95 and b > 95 and g < min(r, b) - 22:
                    if color_dist((r, g, b), bg) < tol * 1.45:
                        to_clear.append((x, y))
                    else:
                        to_despill.append((x, y))
        for x, y in to_clear:
            px[x, y] = (0, 0, 0, 0)
        for x, y in to_despill:
            r, g, b, a = px[x, y]
            # Clamp pink cast into clean dark outline tone
            cap = min(r, b, g + 16)
            px[x, y] = (cap, g, cap, a)

    return rgba


def find_foot_pivot_x(sprite: Image.Image) -> int:
    """Estimate horizontal center of the character's boots/legs in the bottom band."""
    w, h = sprite.size
    px = sprite.load()
    assert px is not None
    y_start = int(h * 0.72)
    xs: list[int] = []
    for y in range(y_start, h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 128:
                # Ignore bright glowing cyan/green/orange energy effects on the ground/tips
                is_dark_boot = (r + g + b) < 360
                if is_dark_boot:
                    xs.append(x)
    if len(xs) >= 12:
        xs.sort()
        return xs[len(xs) // 2]
    return w // 2


def find_valley_cuts(img: Image.Image, nominal_cuts: list[int], vertical: bool, search_radius: int) -> list[int]:
    """Find cleanest empty-pixel cut line near each nominal divider so long blades never clip."""
    w, h = img.size
    px = img.load()
    assert px is not None
    cuts: list[int] = []
    limit = w if vertical else h
    span = h if vertical else w

    for nom in nominal_cuts:
        lo = max(1, nom - search_radius)
        hi = min(limit - 2, nom + search_radius)
        best_pos = nom
        best_score = float("inf")
        for pos in range(lo, hi + 1):
            ink = 0
            for t in range(span):
                a = px[pos, t][3] if vertical else px[t, pos][3]
                if a > 32:
                    ink += 1
            # Prefer exact zero-ink columns closest to nominal center
            score = ink * 1000 + abs(pos - nom)
            if score < best_score:
                best_score = score
                best_pos = pos
        cuts.append(best_pos)
    return cuts


def process_grid_sheet(
    input_path: Path,
    output_png: Path,
    cols: int,
    rows: int,
    cell_size: int,
    target_char_height: int,
    tol: float,
) -> dict:
    src = Image.open(input_path)
    clean = remove_background_floodfill(src, tol=tol)
    sw, sh = clean.size

    # First find clean horizontal row dividers across full sheet
    nom_y = [int(round(r * sh / rows)) for r in range(1, rows)]
    y_cuts = [0] + find_valley_cuts(clean, nom_y, vertical=False, search_radius=int(sh * 0.06)) + [sh]

    pose_names = [
        "idle",
        "dash_f",
        "airborne",
        "crouch",
        "light_1",
        "light_2",
        "heavy",
        "air_attack",
        "skill",
        "ultimate",
        "guard",
        "hitstun",
    ]
    foot_anchored_poses = {"idle", "crouch", "light_1", "light_2", "heavy", "guard", "ultimate", "skill"}

    atlas = Image.new("RGBA", (cols * cell_size, rows * cell_size), (0, 0, 0, 0))
    frames_meta: dict[str, dict] = {}

    # Measure idle pose height as canonical character height scale!
    row0_strip = clean.crop((0, y_cuts[0], sw, y_cuts[1]))
    nom_x = [int(round(c * sw / cols)) for c in range(1, cols)]
    row0_x = [0] + find_valley_cuts(row0_strip, nom_x, vertical=True, search_radius=int(sw * 0.06)) + [sw]
    idle_crop = row0_strip.crop((row0_x[0], 0, row0_x[1], row0_strip.size[1]))
    idle_bbox = idle_crop.getbbox()
    ref_h = (idle_bbox[3] - idle_bbox[1]) if idle_bbox else int((sh / rows) * 0.7)
    base_scale = target_char_height / max(1, ref_h)

    idx = 0
    for r in range(rows):
        y0, y1 = y_cuts[r], y_cuts[r + 1]
        row_strip = clean.crop((0, y0, sw, y1))
        x_cuts = [0] + find_valley_cuts(row_strip, nom_x, vertical=True, search_radius=int(sw * 0.065)) + [sw]

        for c in range(cols):
            x0, x1 = x_cuts[c], x_cuts[c + 1]
            cell = row_strip.crop((x0, 0, x1, y1 - y0))
            bbox = cell.getbbox()
            dest_x = c * cell_size
            dest_y = r * cell_size
            pose = pose_names[idx] if idx < len(pose_names) else f"pose_{idx}"
            anchor_x = cell_size // 2
            anchor_y = cell_size - 6

            if bbox:
                cropped = cell.crop(bbox)
                cw, ch = cropped.size
                fit_scale = min(
                    base_scale,
                    (cell_size - 8) / max(1, cw),
                    (cell_size - 8) / max(1, ch),
                )
                nw = max(1, int(round(cw * fit_scale)))
                nh = max(1, int(round(ch * fit_scale)))
                resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

                # Snap alpha for crisp pixel outlines
                rpx = resized.load()
                assert rpx is not None
                for py in range(nh):
                    for px_i in range(nw):
                        rr, gg, bb, aa = rpx[px_i, py]
                        if aa < 110:
                            rpx[px_i, py] = (0, 0, 0, 0)
                        elif aa < 235:
                            rpx[px_i, py] = (rr, gg, bb, 255)

                pivot_in_sprite = (
                    find_foot_pivot_x(resized) if pose in foot_anchored_poses else nw // 2
                )
                # Place sprite so its foot pivot lands near cell center (clamped inside cell!)
                local_x = anchor_x - pivot_in_sprite
                if local_x < 2:
                    local_x = 2
                elif local_x + nw > cell_size - 2:
                    local_x = cell_size - 2 - nw

                # Recompute exact anchorX after clamping so fighter feet NEVER shift horizontally!
                exact_anchor_x = local_x + pivot_in_sprite
                local_y = anchor_y - nh
                if local_y < 2:
                    local_y = 2

                atlas.alpha_composite(resized, (dest_x + local_x, dest_y + local_y))
                anchor_x = exact_anchor_x

            frames_meta[pose] = {
                "x": dest_x,
                "y": dest_y,
                "w": cell_size,
                "h": cell_size,
                "anchorX": anchor_x,
                "anchorY": anchor_y,
            }
            idx += 1

    output_png.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(output_png, optimize=True)
    return {
        "cellSize": cell_size,
        "cols": cols,
        "rows": rows,
        "frames": frames_meta,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--cols", type=int, default=4)
    parser.add_argument("--rows", type=int, default=3)
    parser.add_argument("--cell-size", type=int, default=160)
    parser.add_argument("--char-height", type=int, default=84)
    parser.add_argument("--tol", type=float, default=105.0)
    args = parser.parse_args()

    meta = process_grid_sheet(
        args.input,
        args.output,
        args.cols,
        args.rows,
        args.cell_size,
        args.char_height,
        args.tol,
    )
    if args.manifest:
        args.manifest.parent.mkdir(parents=True, exist_ok=True)
        args.manifest.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"Processed {args.input.name} -> {args.output} ({args.cols}x{args.rows} @ {args.cell_size}px)")


if __name__ == "__main__":
    main()

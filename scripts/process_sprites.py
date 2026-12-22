"""
Automated Chroma-Key & Multi-Frame Sprite Atlas Processor for The King of StarRail.

Key Features:
1. Border flood-fill chroma-key removal (#FF00FF) + strict enclosed-magenta pocket removal
   (protects purple/cyan eyes) + 2-pass anti-halo edge despill.
2. Row/column valley-cut slicing so wide slashes/spears never clip into adjacent cells.
3. PER-SHEET canonical character body-height scaling so Move sheets and Combat sheets
   always render the character's body at the EXACT SAME pixel height (no shrinking during attacks!).
4. Generous 200x200 atlas cells so wide sword slashes, spears, and SAM wings never trigger
   cell-clamping downscale.
5. Boot-centroid horizontal foot locking so forward attacks project cleanly into hitboxes.
"""
from __future__ import annotations

import argparse
import json
import math
from collections import deque
from pathlib import Path
from PIL import Image


MOVE_16_NAMES = [
    "idle_0", "idle_1", "idle_2", "idle_3",
    "run_0", "run_1", "run_2", "run_3",
    "turn_0", "turn_1", "jump_up", "jump_fall",
    "crouch", "guard", "hit_0", "hit_1",
]

COMBAT_16_NAMES = [
    "light_1_0", "light_1_1", "light_2_0", "light_2_1",
    "heavy_0", "heavy_1", "air_0", "air_1",
    "skill_0", "skill_1", "skill_2", "skill_3",
    "ult_0", "ult_1", "ult_2", "ult_3",
]

FOOT_ANCHORED_PREFIXES = (
    "idle", "run", "turn", "crouch", "guard", "light_", "heavy_", "skill_", "ult_",
)


def color_dist(rgb1: tuple[int, int, int], rgb2: tuple[int, int, int]) -> float:
    return math.sqrt(
        (rgb1[0] - rgb2[0]) ** 2
        + (rgb1[1] - rgb2[1]) ** 2
        + (rgb1[2] - rgb2[2]) ** 2
    )


def is_magenta_like(r: int, g: int, b: int, bg: tuple[int, int, int], tol: float) -> bool:
    if color_dist((r, g, b), bg) <= tol:
        return True
    if bg[0] > 180 and bg[2] > 180 and bg[1] < 90:
        if r > 125 and b > 125 and g < min(r, b) - 46 and abs(r - b) < 80:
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

    # Strict enclosed pure-magenta pocket removal (protects eye iris tints)
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r > 195 and b > 195 and g < 68 and abs(r - b) < 55:
                px[x, y] = (0, 0, 0, 0)

    # 2-pass anti-halo edge despill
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
            cap = min(r, b, g + 16)
            px[x, y] = (cap, g, cap, a)

    return rgba


def find_valley_cuts(
    img: Image.Image,
    nominal_cuts: list[int],
    vertical: bool,
    search_radius: int,
) -> list[int]:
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
            score = ink * 1000 + abs(pos - nom)
            if score < best_score:
                best_score = score
                best_pos = pos
        cuts.append(best_pos)
    return cuts


def find_foot_pivot_x(sprite: Image.Image) -> int:
    w, h = sprite.size
    px = sprite.load()
    assert px is not None
    y_start = int(h * 0.72)
    xs: list[int] = []
    for y in range(y_start, h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 128 and (r + g + b) < 360:
                xs.append(x)
    if len(xs) >= 10:
        xs.sort()
        return xs[len(xs) // 2]
    return w // 2


def measure_cell_height(cell: Image.Image) -> int:
    bbox = cell.getbbox()
    return (bbox[3] - bbox[1]) if bbox else 160


def extract_grid_cells(
    input_path: Path,
    cols: int,
    rows: int,
    tol: float,
) -> list[Image.Image]:
    src = Image.open(input_path)
    clean = remove_background_floodfill(src, tol=tol)
    sw, sh = clean.size

    nom_y = [int(round(r * sh / rows)) for r in range(1, rows)]
    y_cuts = [0] + find_valley_cuts(clean, nom_y, vertical=False, search_radius=int(sh * 0.06)) + [sh]
    nom_x = [int(round(c * sw / cols)) for c in range(1, cols)]

    cells: list[Image.Image] = []
    for r in range(rows):
        y0, y1 = y_cuts[r], y_cuts[r + 1]
        row_strip = clean.crop((0, y0, sw, y1))
        x_cuts = [0] + find_valley_cuts(row_strip, nom_x, vertical=True, search_radius=int(sw * 0.065)) + [sw]
        for c in range(cols):
            cells.append(row_strip.crop((x_cuts[c], 0, x_cuts[c + 1], y1 - y0)))
    return cells


def pack_cells_into_atlas(
    named_cells: list[tuple[str, Image.Image, float]],
    atlas_cols: int,
    cell_size: int,
    output_png: Path,
) -> dict:
    atlas_rows = math.ceil(len(named_cells) / atlas_cols)
    atlas = Image.new("RGBA", (atlas_cols * cell_size, atlas_rows * cell_size), (0, 0, 0, 0))
    frames_meta: dict[str, dict] = {}

    for idx, (pose, cell, sheet_scale) in enumerate(named_cells):
        r = idx // atlas_cols
        c = idx % atlas_cols
        dest_x = c * cell_size
        dest_y = r * cell_size
        anchor_x = cell_size // 2
        anchor_y = cell_size - 8

        bbox = cell.getbbox()
        if bbox:
            cropped = cell.crop(bbox)
            cw, ch = cropped.size
            fit_scale = min(
                sheet_scale,
                (cell_size - 6) / max(1, cw),
                (cell_size - 6) / max(1, ch),
            )
            nw = max(1, int(round(cw * fit_scale)))
            nh = max(1, int(round(ch * fit_scale)))
            resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

            rpx = resized.load()
            assert rpx is not None
            for py in range(nh):
                for px_i in range(nw):
                    rr, gg, bb, aa = rpx[px_i, py]
                    if aa < 110:
                        rpx[px_i, py] = (0, 0, 0, 0)
                    elif aa < 235:
                        rpx[px_i, py] = (rr, gg, bb, 255)

            use_foot = pose.startswith(FOOT_ANCHORED_PREFIXES)
            pivot_in_sprite = find_foot_pivot_x(resized) if use_foot else nw // 2
            local_x = anchor_x - pivot_in_sprite
            if local_x < 2:
                local_x = 2
            elif local_x + nw > cell_size - 2:
                local_x = cell_size - 2 - nw

            exact_anchor_x = local_x + pivot_in_sprite
            local_y = max(2, anchor_y - nh)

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

    output_png.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(output_png, optimize=True)
    return {
        "cellSize": cell_size,
        "cols": atlas_cols,
        "rows": atlas_rows,
        "frames": frames_meta,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--single-sheet", type=Path, help="Pack a single 4x4 (16-frame) modular sheet into 800x800.")
    parser.add_argument("--ref-height", type=float, default=0.0, help="Explicit upright body height reference for --single-sheet.")
    parser.add_argument("--auto-ref-mode", choices=["idle", "stance", "median"], default="median")
    parser.add_argument("--move-sheet", type=Path)
    parser.add_argument("--legacy-move-sheet", type=Path)
    parser.add_argument("--combat-sheet", type=Path)
    parser.add_argument("--legacy-combat-sheet", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--cell-size", type=int, default=200)
    parser.add_argument("--char-height", type=int, default=84)
    parser.add_argument("--move-ref-height", type=float, default=0.0)
    parser.add_argument("--combat-ref-height", type=float, default=0.0)
    parser.add_argument("--legacy-ref-height", type=float, default=0.0)
    parser.add_argument("--tol", type=float, default=105.0)
    args = parser.parse_args()

    if args.single_sheet:
        cells = extract_grid_cells(args.single_sheet, 4, 4, args.tol)
        heights = sorted(measure_cell_height(c) for c in cells)
        if args.ref_height > 0:
            ref_h = args.ref_height
        elif args.auto_ref_mode == "idle":
            ref_h = float(measure_cell_height(cells[0]))
        elif args.auto_ref_mode == "stance":
            stance_samples = [measure_cell_height(cells[i]) for i in (1, 2, 3)]
            ref_h = (sum(stance_samples) / len(stance_samples)) * 1.04
        else:
            # 75th-percentile height approximates upright standing height cleanly across action sheets
            ref_h = float(heights[min(len(heights) - 1, int(len(heights) * 0.72))])
        scale = args.char_height / max(1.0, ref_h)
        print(f"Single 4x4 sheet ref_h={ref_h:.1f} (min={heights[0]}, med={heights[len(heights)//2]}, max={heights[-1]}) -> scale={scale:.4f}")
        named = [(f"f_{i:02d}", cell, scale) for i, cell in enumerate(cells)]
        meta = pack_cells_into_atlas(named, atlas_cols=4, cell_size=args.cell_size, output_png=args.output)
        if args.manifest:
            args.manifest.parent.mkdir(parents=True, exist_ok=True)
            args.manifest.write_text(json.dumps(meta, indent=2), encoding="utf-8")
        print(f"Packed 16 modular frames -> {args.output} (@ {args.cell_size}px cells)")
        return

    named_cells: list[tuple[str, Image.Image, float]] = []

    if args.move_sheet:
        move_cells = extract_grid_cells(args.move_sheet, 4, 4, args.tol)
        ref_h = args.move_ref_height if args.move_ref_height > 0 else float(measure_cell_height(move_cells[0]))
        move_scale = args.char_height / max(1.0, ref_h)
        print(f"Move sheet ref_h={ref_h:.1f} -> scale={move_scale:.4f}")
        for name, cell in zip(MOVE_16_NAMES, move_cells):
            named_cells.append((name, cell, move_scale))

    if args.legacy_move_sheet:
        # Extract the 6 sleek 3.5-head movement/reaction poses from a 4x3 sheet:
        # (0: idle, 1: dash/run, 2: jump, 3: crouch, 10: guard, 11: hit)
        leg_move = extract_grid_cells(args.legacy_move_sheet, 4, 3, args.tol)
        ref_h = args.move_ref_height if args.move_ref_height > 0 else float(measure_cell_height(leg_move[0]))
        move_scale = args.char_height / max(1.0, ref_h)
        print(f"Legacy move sheet ref_h={ref_h:.1f} -> scale={move_scale:.4f}")
        leg_move_map = [
            ("idle_0", 0),
            ("run_0", 1),
            ("jump_up", 2),
            ("crouch", 3),
            ("guard", 10),
            ("hit_0", 11),
        ]
        for name, idx in leg_move_map:
            if idx < len(leg_move):
                named_cells.append((name, leg_move[idx], move_scale))

    if args.combat_sheet:
        combat_cells = extract_grid_cells(args.combat_sheet, 4, 4, args.tol)
        # Auto-estimate upright body height from standard standing slash poses (light_1_1, light_2_0, light_2_1)
        # adjusted by 1.04 for wide combat stance leg bend!
        if args.combat_ref_height > 0:
            ref_h = args.combat_ref_height
        else:
            stance_samples = [measure_cell_height(combat_cells[i]) for i in (1, 2, 3)]
            ref_h = (sum(stance_samples) / len(stance_samples)) * 1.04
        combat_scale = args.char_height / max(1.0, ref_h)
        print(f"Combat sheet ref_h={ref_h:.1f} -> scale={combat_scale:.4f}")
        for name, cell in zip(COMBAT_16_NAMES, combat_cells):
            named_cells.append((name, cell, combat_scale))

    if args.legacy_combat_sheet:
        legacy_cells = extract_grid_cells(args.legacy_combat_sheet, 4, 3, args.tol)
        # Cell 0 of a 4x3 sheet is `idle`, giving the EXACT upright body height of that sheet!
        ref_h = args.legacy_ref_height if args.legacy_ref_height > 0 else float(measure_cell_height(legacy_cells[0]))
        legacy_scale = args.char_height / max(1.0, ref_h)
        print(f"Legacy combat sheet ref_h={ref_h:.1f} -> scale={legacy_scale:.4f}")
        legacy_map = [
            ("light_1_1", 4),
            ("light_2_1", 5),
            ("heavy_1", 6),
            ("air_1", 7),
            ("skill_2", 8),
            ("ult_2", 9),
        ]
        for name, idx in legacy_map:
            if idx < len(legacy_cells):
                named_cells.append((name, legacy_cells[idx], legacy_scale))

    if not named_cells:
        raise SystemExit("Provide --move-sheet and/or --combat-sheet.")

    meta = pack_cells_into_atlas(
        named_cells,
        atlas_cols=8 if len(named_cells) > 16 else 4,
        cell_size=args.cell_size,
        output_png=args.output,
    )
    if args.manifest:
        args.manifest.parent.mkdir(parents=True, exist_ok=True)
        args.manifest.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"Packed {len(named_cells)} normalized frames -> {args.output} (@ {args.cell_size}px cells)")


if __name__ == "__main__":
    main()

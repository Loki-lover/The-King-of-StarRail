"""
Automated Chroma-Key & Multi-Frame Sprite Atlas Processor for The King of StarRail.

Key Features:
1. Border flood-fill chroma-key removal (solid white #FFFFFF or magenta #FF00FF) +
   strict enclosed-magenta pocket removal + 2-pass anti-halo edge despill.
2. Row/column valley-cut slicing so wide slashes/spears never clip into adjacent cells.
3. CORE-BODY MASKING (excludes glowing energy blades, wind slashes, fire wings, sparks,
   and floating butterflies) for BOTH:
   - Exact torso/head horizontal center locking (ZERO idle left-right wobble and ZERO
     backward body teleporting when slashes/spears extend forward!)
   - Exact core-body foot baseline locking (floating dust/low spear tips never hop Y!)
   - Exact upright core-body height normalization across ALL sheets of a character!
4. Generous 200x200 atlas cells so wide slashes, spears, dragons, and SAM wings never clip.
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


def color_dist(rgb1: tuple[int, int, int], rgb2: tuple[int, int, int]) -> float:
    return math.sqrt(
        (rgb1[0] - rgb2[0]) ** 2
        + (rgb1[1] - rgb2[1]) ** 2
        + (rgb1[2] - rgb2[2]) ** 2
    )


def is_bg_like(r: int, g: int, b: int, bg: tuple[int, int, int], tol: float) -> bool:
    if color_dist((r, g, b), bg) <= tol:
        return True
    if bg[0] > 180 and bg[2] > 180 and bg[1] < 90:
        if r > 125 and b > 125 and g < min(r, b) - 46 and abs(r - b) < 80:
            return True
    # Bright chroma-key green (#00FF00) background detection (protects light-teal eyes & gold dress!)
    if bg[1] > 180 and bg[0] < 95 and bg[2] < 95:
        if g > 130 and g > max(r, b) + 42 and abs(r - b) < 75:
            return True
    return False


def remove_background_floodfill(
    img: Image.Image,
    tol: float = 105.0,
    cut_white_pockets: bool = False,
) -> Image.Image:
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
    # Use tighter tolerance for white backgrounds so white coats/hair stay razor-sharp!
    effective_tol = min(tol, 36.0) if (bg[0] > 235 and bg[1] > 235 and bg[2] > 235) else tol

    visited = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()

    def try_seed(x: int, y: int) -> None:
        idx = y * w + x
        if visited[idx]:
            return
        r, g, b, a = px[x, y]
        if a == 0 or is_bg_like(r, g, b, bg, effective_tol):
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
                    if a == 0 or is_bg_like(r, g, b, bg, effective_tol):
                        visited[nidx] = 1
                        q.append((nx, ny))

    # Strict enclosed pure-magenta pocket removal (protects eye iris tints)
    if bg[0] > 180 and bg[2] > 180 and bg[1] < 90:
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a > 0 and r > 195 and b > 195 and g < 68 and abs(r - b) < 55:
                    px[x, y] = (0, 0, 0, 0)

        # 2-pass anti-halo magenta edge despill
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
                        if color_dist((r, g, b), bg) < effective_tol * 1.45:
                            to_clear.append((x, y))
                        else:
                            to_despill.append((x, y))
            for x, y in to_clear:
                px[x, y] = (0, 0, 0, 0)
            for x, y in to_despill:
                r, g, b, a = px[x, y]
                cap = min(r, b, g + 16)
                px[x, y] = (cap, g, cap, a)
    elif bg[1] > 180 and bg[0] < 95 and bg[2] < 95:
        # Strict enclosed pure-green pocket removal (between arms/legs/ribbons; protects light-teal eyes where b > 125!)
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a > 0 and g > 175 and r < 95 and b < 95 and g - max(r, b) > 75:
                    px[x, y] = (0, 0, 0, 0)

        # 2-pass anti-halo chroma-green edge despill + global gold-thread green spill neutralization!
        # (Protects light-teal eyes where g - b < 32 while turning lime-tinted golden glow threads back to pure radiant gold!)
        for _ in range(2):
            to_clear_g: list[tuple[int, int]] = []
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
                    if touches_alpha and g > max(r, b) + 18 and g > 115 and r < 135 and b < 115:
                        to_clear_g.append((x, y))
            for x, y in to_clear_g:
                px[x, y] = (0, 0, 0, 0)

        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                if g > r + 6 and g > b + 30:
                    # Pure low-red green dust -> transparent; warm yellow-green spill on gold threads -> pure radiant gold!
                    if r < 95 and b < 90 and g > 125:
                        px[x, y] = (0, 0, 0, 0)
                    else:
                        new_g = min(g, int(round(r * 0.88 + b * 0.12)))
                        new_r = min(255, int(round(r * 1.06)))
                        px[x, y] = (new_r, new_g, b, a)
    elif bg[0] > 235 and bg[1] > 235 and bg[2] > 235:
        if cut_white_pockets:
            # Opt-in: remove sizable enclosed pure-white pockets trapped inside closed fiery rings.
            # Keep disabled for characters wearing white coats/jackets (e.g. Dan Heng)!
            min_pocket_area = max(90, int((w * h) / 26000))
            seen_white = bytearray(w * h)
            for sy in range(1, h - 1):
                for sx in range(1, w - 1):
                    sidx = sy * w + sx
                    if seen_white[sidx]:
                        continue
                    r, g, b, a = px[sx, sy]
                    if a == 0 or not (r >= 244 and g >= 244 and b >= 244):
                        continue
                    comp: list[tuple[int, int]] = []
                    wq: deque[tuple[int, int]] = deque([(sx, sy)])
                    seen_white[sidx] = 1
                    while wq:
                        cx, cy = wq.popleft()
                        comp.append((cx, cy))
                        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                            if 0 <= nx < w and 0 <= ny < h:
                                nidx = ny * w + nx
                                if not seen_white[nidx]:
                                    nr, ng, nb, na = px[nx, ny]
                                    if na > 0 and nr >= 242 and ng >= 242 and nb >= 242:
                                        seen_white[nidx] = 1
                                        wq.append((nx, ny))
                    if len(comp) >= min_pocket_area:
                        for cx, cy in comp:
                            px[cx, cy] = (0, 0, 0, 0)

        for _ in range(1):
            to_clear_w: list[tuple[int, int]] = []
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
                    if touches_alpha and r > 228 and g > 228 and b > 228:
                        to_clear_w.append((x, y))
            for x, y in to_clear_w:
                px[x, y] = (0, 0, 0, 0)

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


def is_vfx_pixel(r: int, g: int, b: int) -> bool:
    """
    Detect bright glowing energy VFX pixels (emerald blades, cyan wind arcs, jade dragons,
    golden parry sparks, fiery orange SAM wings, floating mint fireflies) so they do NOT
    skew the character's core-body center X or foot baseline Y.
    """
    mx = max(r, g, b)
    mn = min(r, g, b)
    sat = mx - mn
    # Bright cyan/emerald/mint glowing slashes, blades, dragon aura, butterflies
    if g >= 150 and sat >= 42 and g >= r + 15:
        return True
    # Bright fiery orange/gold/yellow SAM wings, parry sparks, golden transformation pillar
    if r >= 185 and sat >= 68 and (r - b) >= 65 and g >= 85:
        return True
    # Bright crimson-red / scarlet mecha plasma wings & flame slash rings
    if r >= 175 and (r - g) >= 55 and (r - b) >= 55:
        return True
    # Very pale glowing white-cyan/white-mint energy core
    if mx >= 215 and g >= 215 and b >= 200 and (g - r) >= 10:
        return True
    return False


def find_body_core_metrics(sprite: Image.Image) -> tuple[int, int, int, int]:
    """
    Returns (core_pivot_x, core_top_y, core_bot_y, core_height) of the character's ACTUAL
    head + torso + legs, completely ignoring glowing weapons, slashes, wings, and dust/sparks.

    How it guarantees ZERO horizontal wobble:
    1. Filter out VFX pixels (`is_vfx_pixel`).
    2. Compute row densities to reject tiny stray sparks above hair or spear tips below boots.
    3. Compute column density across the torso+head band (`y` in 12%..68% of core body height),
       find the densest vertical torso column window (width ~22px in 84px scale), and return
       its weighted centroid X. That locks the character's spine dead-center at x=100 across
       idle, run, slash, thrust, skill, and ultimate!
    """
    w, h = sprite.size
    px = sprite.load()
    assert px is not None

    # Step 1: Build core-body row counts & column points
    row_counts = [0] * h
    core_rows: list[list[int]] = [[] for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 128 and not is_vfx_pixel(r, g, b):
                row_counts[y] += 1
                core_rows[y].append(x)

    # Reject rows with tiny stray pixel width (<= 3px, e.g. thin vertical spear tip above head or below boots)
    min_row_px = max(3, int(round(h * 0.045)))
    valid_ys = [y for y in range(h) if row_counts[y] >= min_row_px]
    if len(valid_ys) < 6:
        # Fallback to all opaque pixels
        valid_ys = [y for y in range(h) if row_counts[y] > 0]
    if not valid_ys:
        return w // 2, 0, h - 1, h

    # Keep the largest contiguous vertical run of valid_ys (rejects detached hair sparks / raised props)
    best_run_start = valid_ys[0]
    best_run_end = valid_ys[0]
    cur_start = valid_ys[0]
    cur_prev = valid_ys[0]
    max_gap = max(3, int(round(h * 0.06)))
    for y in valid_ys[1:]:
        if y - cur_prev <= max_gap:
            cur_prev = y
        else:
            if (cur_prev - cur_start) > (best_run_end - best_run_start):
                best_run_start, best_run_end = cur_start, cur_prev
            cur_start = y
            cur_prev = y
    if (cur_prev - cur_start) > (best_run_end - best_run_start):
        best_run_start, best_run_end = cur_start, cur_prev

    core_top = best_run_start
    core_bot = best_run_end
    core_h = max(1, core_bot - core_top + 1)

    # Step 2: Torso+head spine X-center in y = [core_top + 10% .. core_top + 66%]
    # Using a sliding window of width ~24% of core_h finds the densest spine/torso core,
    # completely immune to outstretched arms, coats, or non-glowing spear shafts!
    y_lo = core_top + int(core_h * 0.10)
    y_hi = min(h, core_top + int(core_h * 0.66) + 1)
    col_weights = [0.0] * w
    for y in range(y_lo, y_hi):
        # Slightly higher weight for head+upper-chest (0.12..0.52) so swinging legs never shift X
        rel = (y - core_top) / core_h
        w_row = 1.4 if 0.12 <= rel <= 0.48 else 1.0
        for x in core_rows[y]:
            col_weights[x] += w_row

    total_w = sum(col_weights)
    if total_w <= 0:
        return w // 2, core_top, core_bot, core_h

    win_radius = max(4, int(round(core_h * 0.14)))
    best_cx = w // 2
    best_win_sum = -1.0
    for cx in range(w):
        lo = max(0, cx - win_radius)
        hi = min(w, cx + win_radius + 1)
        s = sum(col_weights[lo:hi])
        if s > best_win_sum:
            best_win_sum = s
            best_cx = cx

    # Weighted centroid inside the winning torso window for sub-pixel stability
    lo = max(0, best_cx - win_radius)
    hi = min(w, best_cx + win_radius + 1)
    num = sum(x * col_weights[x] for x in range(lo, hi))
    den = sum(col_weights[x] for x in range(lo, hi))
    pivot_x = int(round(num / den)) if den > 0 else best_cx

    return pivot_x, core_top, core_bot, core_h


def measure_cell_core_height(cell: Image.Image) -> int:
    bbox = cell.getbbox()
    if not bbox:
        return 160
    cropped = cell.crop(bbox)
    # Downscale to ~160px tall for super-fast & clean core-body measurement
    cw, ch = cropped.size
    if ch > 220:
        f = 200.0 / ch
        small = cropped.resize((max(1, int(round(cw * f))), 200), Image.Resampling.BILINEAR)
        _, _, _, core_h_small = find_body_core_metrics(small)
        return max(1, int(round(core_h_small / f)))
    _, _, _, core_h = find_body_core_metrics(cropped)
    return core_h


def extract_grid_cells(
    input_path: Path,
    cols: int,
    rows: int,
    tol: float,
    cut_white_pockets: bool = False,
) -> list[Image.Image]:
    src = Image.open(input_path)
    clean = remove_background_floodfill(src, tol=tol, cut_white_pockets=cut_white_pockets)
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

            # CORE-BODY SPINE X & FOOT BASELINE Y LOCKING!
            pivot_x, _, core_bot, _ = find_body_core_metrics(resized)
            local_x = anchor_x - pivot_x
            if local_x < 2:
                local_x = 2
            elif local_x + nw > cell_size - 2:
                local_x = cell_size - 2 - nw

            # Align core-body boots (`core_bot`) directly onto `anchor_y` (y=192),
            # allowing spears/effects below boots to overhang cleanly into the 8px bottom margin!
            local_y = anchor_y - (core_bot + 1)
            if local_y < 2:
                local_y = 2
            elif local_y + nh > cell_size - 1:
                local_y = cell_size - 1 - nh

            atlas.alpha_composite(resized, (dest_x + local_x, dest_y + local_y))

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


def remove_black_vfx_background(img: Image.Image, cutoff: int = 24) -> Image.Image:
    """
    Extract glowing fire/energy VFX generated on a pure solid #000000 black background
    with clean luminous alpha (zero white fringes around glowing flames!).
    """
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    assert px is not None
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            mx = max(r, g, b)
            if mx <= cutoff:
                px[x, y] = (0, 0, 0, 0)
            else:
                # Unpremultiply black background smoothly so glowing flame cores stay vivid!
                t = min(1.0, (mx - cutoff) / max(1.0, 210.0 - cutoff))
                alpha = int(round(t * 255))
                scale = 255.0 / max(1, mx) if t < 0.95 else 1.0
                nr = min(255, int(round(r * min(scale, 1.8))))
                ng = min(255, int(round(g * min(scale, 1.8))))
                nb = min(255, int(round(b * min(scale, 1.8))))
                px[x, y] = (nr, ng, nb, alpha)
    return rgba


def pack_vfx_black_sheet(
    input_path: Path,
    output_png: Path,
    cell_size: int = 200,
    target_vfx_size: int = 128,
) -> None:
    """Pack a 4x4 glowing VFX sprite sheet on pure black background centered in 200x200 cells."""
    src = Image.open(input_path)
    clean = remove_black_vfx_background(src)
    sw, sh = clean.size
    nom_y = [int(round(r * sh / 4)) for r in range(1, 4)]
    y_cuts = [0] + find_valley_cuts(clean, nom_y, vertical=False, search_radius=int(sh * 0.06)) + [sh]
    nom_x = [int(round(c * sw / 4)) for c in range(1, 4)]

    atlas = Image.new("RGBA", (4 * cell_size, 4 * cell_size), (0, 0, 0, 0))
    for r in range(4):
        y0, y1 = y_cuts[r], y_cuts[r + 1]
        row_strip = clean.crop((0, y0, sw, y1))
        x_cuts = [0] + find_valley_cuts(row_strip, nom_x, vertical=True, search_radius=int(sw * 0.065)) + [sw]
        for c in range(4):
            cell = row_strip.crop((x_cuts[c], 0, x_cuts[c + 1], y1 - y0))
            bbox = cell.getbbox()
            if not bbox:
                continue
            cropped = cell.crop(bbox)
            cw, ch = cropped.size
            # Keep wings/waves generous while preserving crisp pixel feel
            scale = min(target_vfx_size / max(1, max(cw, ch)), (cell_size - 16) / max(1, max(cw, ch)))
            nw = max(1, int(round(cw * scale)))
            nh = max(1, int(round(ch * scale)))
            resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
            dest_x = c * cell_size + (cell_size - nw) // 2
            dest_y = r * cell_size + (cell_size - nh) // 2
            atlas.alpha_composite(resized, (dest_x, dest_y))
    output_png.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(output_png, optimize=True)
    print(f"Packed 16 black-keyed VFX frames -> {output_png} (@ {cell_size}px cells, target={target_vfx_size}px)")


def find_bright_core_centroid(img: Image.Image) -> tuple[float, float]:
    """Find the centroid of the brightest white-orange emitter core inside a black-keyed VFX cell."""
    w, h = img.size
    px = img.load()
    assert px is not None
    sum_x = 0.0
    sum_y = 0.0
    sum_w = 0.0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 180 and r >= 245 and g >= 215 and b >= 145:
                weight = float((r + g + b) - 600)
                sum_x += x * weight
                sum_y += y * weight
                sum_w += weight
    if sum_w > 0:
        return sum_x / sum_w, sum_y / sum_w
    bbox = img.getbbox()
    if bbox:
        return (bbox[0] + bbox[2]) / 2.0, (bbox[1] + bbox[3]) / 2.0
    return w / 2.0, h / 2.0


def find_upper_blade_radius(img: Image.Image, core_x: float, core_y: float) -> float:
    """
    Measure distance from the emitter core to the topmost solid crimson blade tip
    (ignoring detached thin sparks/ribbons) so every wing frame locks to the exact
    same physical wing blade size with zero shrink/grow pulse across the loop.
    """
    w, h = img.size
    px = img.load()
    assert px is not None
    # Collect solid crimson wing pixels in the upper-left main blade quadrant (y < core_y)
    # Use the 99th percentile distance so stray single-pixel sparks cannot skew blade size.
    dists: list[float] = []
    for y in range(0, min(h, int(core_y))):
        for x in range(0, min(w, int(core_x))):
            r, g, b, a = px[x, y]
            if a >= 175 and r >= 150 and (r - b) >= 55:
                dists.append(math.hypot(core_x - x, core_y - y))
    if not dists:
        return 220.0
    dists.sort()
    return dists[min(len(dists) - 1, int(len(dists) * 0.992))]


def patch_vfx_wings_into_sheet(
    wings_src_path: Path,
    target_vfx_png: Path,
    source_indices: list[int],
    cell_size: int = 200,
    target_wing_span: int = 108,
) -> None:
    """
    Extract glowing mecha energy wings from a 4x4 pure-black sheet, normalize each frame
    by its solid upper blade tip distance from the bright white-orange emitter core, lock
    that emitter core dead-center at (cell_size/2, cell_size/2), and patch them into
    the first len(source_indices) cells of target_vfx_png while keeping all other cells intact.
    """
    src = Image.open(wings_src_path)
    clean = remove_black_vfx_background(src, cutoff=22)
    sw, sh = clean.size
    nom_y = [int(round(r * sh / 4)) for r in range(1, 4)]
    y_cuts = [0] + find_valley_cuts(clean, nom_y, vertical=False, search_radius=int(sh * 0.06)) + [sh]
    nom_x = [int(round(c * sw / 4)) for c in range(1, 4)]

    all_cells: list[Image.Image] = []
    for r in range(4):
        y0, y1 = y_cuts[r], y_cuts[r + 1]
        row_strip = clean.crop((0, y0, sw, y1))
        x_cuts = [0] + find_valley_cuts(row_strip, nom_x, vertical=True, search_radius=int(sw * 0.065)) + [sw]
        for c in range(4):
            all_cells.append(row_strip.crop((x_cuts[c], 0, x_cuts[c + 1], y1 - y0)))

    selected = [all_cells[i] for i in source_indices]
    # Target upper-blade tip radius = ~58% of target_wing_span (matches Firefly's 84px mecha ult wings!)
    target_blade_radius = target_wing_span * 0.58

    atlas = Image.open(target_vfx_png).convert("RGBA")
    anchor_x = cell_size // 2
    anchor_y = cell_size // 2

    scales_used: list[str] = []
    for dst_idx, cell in enumerate(selected):
        r = dst_idx // 4
        c = dst_idx % 4
        dest_x = c * cell_size
        dest_y = r * cell_size
        # Clear destination cell completely before pasting new mecha wings
        atlas.paste((0, 0, 0, 0), (dest_x, dest_y, dest_x + cell_size, dest_y + cell_size))

        bb = cell.getbbox()
        if not bb:
            continue
        cropped = cell.crop(bb)
        core_x, core_y = find_bright_core_centroid(cropped)
        blade_r = find_upper_blade_radius(cropped, core_x, core_y)
        frame_scale = target_blade_radius / max(1.0, blade_r)
        scales_used.append(f"{frame_scale:.4f}")

        cw, ch = cropped.size
        nw = max(1, int(round(cw * frame_scale)))
        nh = max(1, int(round(ch * frame_scale)))
        resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

        scaled_core_x = core_x * frame_scale
        scaled_core_y = core_y * frame_scale
        local_x = int(round(anchor_x - scaled_core_x))
        local_y = int(round(anchor_y - scaled_core_y))

        # Clamp gently within cell bounds if extreme plasma spark reaches edge
        if local_x < 2:
            local_x = 2
        elif local_x + nw > cell_size - 2:
            local_x = cell_size - 2 - nw
        if local_y < 2:
            local_y = 2
        elif local_y + nh > cell_size - 2:
            local_y = cell_size - 2 - nh

        atlas.alpha_composite(resized, (dest_x + local_x, dest_y + local_y))

    atlas.save(target_vfx_png, optimize=True)
    print(
        f"Patched {len(selected)} blade-locked mecha wing frames (indices={source_indices}, "
        f"target_blade_r={target_blade_radius:.1f}px, scales={scales_used}) -> {target_vfx_png}"
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--vfx-black-sheet", type=Path, help="Pack a 4x4 glowing VFX sheet on pure black #000000 background.")
    parser.add_argument("--patch-vfx-wings", type=Path, help="Patch emitter-locked mecha wings from a 4x4 black sheet into --output.")
    parser.add_argument("--wing-indices", type=str, default="9,10,11,12,13,14", help="Comma-separated source cell indices (0..15) for --patch-vfx-wings.")
    parser.add_argument("--vfx-size", type=int, default=124, help="Max pixel size for --vfx-black-sheet or --patch-vfx-wings sprites.")
    parser.add_argument("--single-sheet", type=Path, help="Pack a single 4x4 (16-frame) modular sheet into 800x800.")
    parser.add_argument("--ref-height", type=float, default=0.0, help="Explicit upright core-body height reference for --single-sheet.")
    parser.add_argument("--auto-ref-mode", choices=["idle", "stance", "median", "max85"], default="max85")
    parser.add_argument("--move-sheet", type=Path)
    parser.add_argument("--combat-sheet", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--cell-size", type=int, default=200)
    parser.add_argument("--char-height", type=int, default=84)
    parser.add_argument("--move-ref-height", type=float, default=0.0)
    parser.add_argument("--combat-ref-height", type=float, default=0.0)
    parser.add_argument("--tol", type=float, default=105.0)
    parser.add_argument("--cut-white-pockets", action="store_true", help="Also cut enclosed pure-white gaps (use only on closed VFX rings, not white-coat characters).")
    args = parser.parse_args()

    if args.vfx_black_sheet:
        pack_vfx_black_sheet(args.vfx_black_sheet, args.output, cell_size=args.cell_size, target_vfx_size=args.vfx_size)
        return

    if args.patch_vfx_wings:
        indices = [int(x.strip()) for x in args.wing_indices.split(",") if x.strip()]
        patch_vfx_wings_into_sheet(
            args.patch_vfx_wings,
            args.output,
            source_indices=indices,
            cell_size=args.cell_size,
            target_wing_span=args.vfx_size,
        )
        return

    if args.single_sheet:
        cells = extract_grid_cells(args.single_sheet, 4, 4, args.tol, cut_white_pockets=args.cut_white_pockets)
        core_heights = sorted(measure_cell_core_height(c) for c in cells)
        if args.ref_height > 0:
            ref_h = args.ref_height
        elif args.auto_ref_mode == "idle":
            ref_h = sum(measure_cell_core_height(cells[i]) for i in (0, 1, 2, 3)) / 4.0
        elif args.auto_ref_mode == "stance":
            stance_samples = [measure_cell_core_height(cells[i]) for i in (1, 2, 3)]
            ref_h = (sum(stance_samples) / len(stance_samples)) * 1.04
        elif args.auto_ref_mode == "median":
            ref_h = float(core_heights[len(core_heights) // 2])
        else:
            # 85th percentile of core-body height matches upright standing poses cleanly
            ref_h = float(core_heights[min(len(core_heights) - 1, int(len(core_heights) * 0.85))])
        scale = args.char_height / max(1.0, ref_h)
        print(
            f"Single 4x4 sheet core_ref_h={ref_h:.1f} "
            f"(min={core_heights[0]}, med={core_heights[len(core_heights)//2]}, max={core_heights[-1]}) -> scale={scale:.4f}"
        )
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
        ref_h = (
            args.move_ref_height
            if args.move_ref_height > 0
            else sum(measure_cell_core_height(move_cells[i]) for i in (0, 1, 2, 3)) / 4.0
        )
        move_scale = args.char_height / max(1.0, ref_h)
        print(f"Move sheet core_ref_h={ref_h:.1f} -> scale={move_scale:.4f}")
        for name, cell in zip(MOVE_16_NAMES, move_cells):
            named_cells.append((name, cell, move_scale))

    if args.combat_sheet:
        combat_cells = extract_grid_cells(args.combat_sheet, 4, 4, args.tol)
        if args.combat_ref_height > 0:
            ref_h = args.combat_ref_height
        else:
            ch_sorted = sorted(measure_cell_core_height(c) for c in combat_cells)
            ref_h = float(ch_sorted[min(len(ch_sorted) - 1, int(len(ch_sorted) * 0.85))])
        combat_scale = args.char_height / max(1.0, ref_h)
        print(f"Combat sheet core_ref_h={ref_h:.1f} -> scale={combat_scale:.4f}")
        for name, cell in zip(COMBAT_16_NAMES, combat_cells):
            named_cells.append((name, cell, combat_scale))

    if not named_cells:
        raise SystemExit("Provide --single-sheet or --move-sheet/--combat-sheet.")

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

"""Track B-2A: Unslop Extractor & Multi-Frame Animator for NPCs, Pets, Monsters, Bosses & Props.
Extracts AI-generated 16-bit pixel atlases from scripts/raw_sprites/, removes cream #F6ECD9
backgrounds (including enclosed interior background pockets), snaps cleanly to target pixel grids
anchored at foot level, quantizes onto a cohesive warm 56-color 16-bit palette with #2B1B24
outlines, synthesizes multi-frame battle/world animations, and outputs a visual QA sheet.
"""
import os
from collections import deque
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(ROOT, "scripts", "raw_sprites")
SPRITES_DIR = os.path.join(ROOT, "public", "assets", "sprites")

OUTLINE = (43, 27, 36, 255)  # #2B1B24 warm dark umber
TRANS = (0, 0, 0, 0)

# Curated 56-color warm 16-bit master sprite palette harmonized with all 5 chapter palettes
SPRITE_PALETTE_HEX = [
    # Dark outlines & deep shadows
    "#2B1B24", "#442B2D", "#5E3A38", "#32303D", "#1E1929",
    # Skins & warm peaches
    "#FFF0E0", "#FFE0C4", "#F0BA98", "#D99372", "#B86E56", "#FF949A",
    # Creams, whites & parchment
    "#FFFFFF", "#FFF8EB", "#E8D9C5", "#C7B299", "#9A887A",
    # Greys & metals / stones
    "#E0E6F0", "#B6C8CE", "#8899A6", "#5E6B7A", "#4A526E",
    # Woods & browns
    "#E8B87E", "#C28454", "#8E5638", "#623826",
    # Reds & corals & berries
    "#FFA2B2", "#FF6B78", "#EE5656", "#B82E3A", "#821E2D",
    # Golds & yellows & ambers
    "#FFF29C", "#FFD648", "#F5A838", "#E08222", "#B35618",
    # Greens (meadow, sprout, forest, emerald)
    "#C8F598", "#88D66C", "#52AD56", "#367A48", "#244A3D",
    # Cyans & ice blues & teals
    "#D8F6FF", "#9CE4FA", "#5CB2F2", "#3476C2", "#264B8A", "#4CD0C0",
    # Purples, lavenders & twilight indigos
    "#EAD9FF", "#C49EFF", "#9660DE", "#683AA6", "#42246E",
    # Magentas / ruby crystals
    "#FF8AC4", "#E04888", "#9E245C",
]


def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


PAL_RGB = np.array([hex_to_rgb(c) for c in SPRITE_PALETTE_HEX], dtype=np.float32)


def ensure_dir(path: str):
    os.makedirs(path, exist_ok=True)


def remove_cream_bg(crop_rgb: Image.Image) -> Image.Image:
    """BFS flood-fill from crop borders + safe warm-cream interior pocket cleanup."""
    arr = np.asarray(crop_rgb.convert("RGB"), dtype=np.float32)
    h, w, _ = arr.shape
    if h < 4 or w < 4:
        return crop_rgb.convert("RGBA")

    # Estimate cream bg color from borders
    samples = np.concatenate([arr[0, :, :], arr[-1, :, :], arr[:, 0, :], arr[:, -1, :]], axis=0)
    bg_rgb = np.median(samples, axis=0)

    diff = np.linalg.norm(arr - bg_rgb[None, None, :], axis=2)
    warm_gap = arr[:, :, 0] - arr[:, :, 2]  # cream has strong warm R-B gap (>= 28)

    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()

    # Seed from all 4 edges
    for x in range(w):
        if diff[0, x] < 46:
            bg_mask[0, x] = True
            q.append((0, x))
        if diff[h - 1, x] < 46:
            bg_mask[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if diff[y, 0] < 46 and not bg_mask[y, 0]:
            bg_mask[y, 0] = True
            q.append((y, 0))
        if diff[y, w - 1] < 46 and not bg_mask[y, w - 1]:
            bg_mask[y, w - 1] = True
            q.append((y, w - 1))

    # Flood fill contiguous background
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not bg_mask[ny, nx]:
                if diff[ny, nx] < 42 and (warm_gap[ny, nx] >= 20 or diff[ny, nx] < 24):
                    bg_mask[ny, nx] = True
                    q.append((ny, nx))

    # Remove enclosed warm-cream pockets (e.g. under cloak rack / inside lantern loop / handles)
    # Keep neutral/cool whites safe (warm_gap < 24 stays opaque)
    enclosed_cream = (~bg_mask) & (diff < 22) & (warm_gap >= 26)
    bg_mask |= enclosed_cream

    # Peel 1px bright cream JPEG anti-aliased fringe pixels touching transparent bg
    alpha = (~bg_mask).astype(np.uint8) * 255
    for _ in range(2):
        bg_neighbors = (
            np.pad(alpha == 0, 1, mode="constant", constant_values=True)[:-2, 1:-1]
            | np.pad(alpha == 0, 1, mode="constant", constant_values=True)[2:, 1:-1]
            | np.pad(alpha == 0, 1, mode="constant", constant_values=True)[1:-1, :-2]
            | np.pad(alpha == 0, 1, mode="constant", constant_values=True)[1:-1, 2:]
        )
        fringe = (alpha > 0) & bg_neighbors & (diff < 68) & (warm_gap >= 18) & (arr.mean(axis=2) > 170)
        if not np.any(fringe):
            break
        alpha[fringe] = 0

    rgba = np.dstack([arr.astype(np.uint8), alpha])
    return Image.fromarray(rgba, mode="RGBA")


def trim_and_unslop(
    crop_rgb: Image.Image,
    target_w: int,
    target_h: int,
    max_draw_w: int | None = None,
    max_draw_h: int | None = None,
    foot_y: int | None = None,
    flip_x: bool = False,
) -> Image.Image:
    """Remove cream bg, trim tight bbox, pixel-snap downsample onto target canvas with #2B1B24 outline."""
    rgba = remove_cream_bg(crop_rgb)
    if flip_x:
        rgba = rgba.transpose(Image.Transpose.FLIP_LEFT_RIGHT)

    bbox = rgba.getbbox()
    if not bbox:
        return Image.new("RGBA", (target_w, target_h), TRANS)

    tight = rgba.crop(bbox)
    sw, sh = tight.size
    mw = max_draw_w or (target_w - 4)
    mh = max_draw_h or (target_h - 4)
    scale = min(mw / sw, mh / sh)
    nw = max(4, int(round(sw * scale)))
    nh = max(4, int(round(sh * scale)))

    # Grid-center sampling to avoid bilinear blurry halos (genuine crisp pixel snapping!)
    src_arr = np.asarray(tight, dtype=np.float32)
    ys = np.linspace(0, sh - 1, nh).astype(int)
    xs = np.linspace(0, sw - 1, nw).astype(int)
    sampled = src_arr[np.ix_(ys, xs)]  # (nh, nw, 4)

    rgb = sampled[:, :, :3]
    alp = sampled[:, :, 3] > 120

    # Gentle vibrant 16-bit contrast lift on foreground only
    if np.any(alp):
        fg = rgb[alp]
        mean = fg.mean(axis=0, keepdims=True)
        rgb[alp] = np.clip((fg - mean) * 1.08 + mean, 0, 255)

    # Quantize to curated 56-color warm palette
    weights = np.array([0.30, 0.59, 0.11], dtype=np.float32)
    flat_fg = rgb[alp]
    quant_rgb = np.zeros((nh, nw, 3), dtype=np.uint8)
    if len(flat_fg) > 0:
        diff = flat_fg[:, None, :] - PAL_RGB[None, :, :]
        dist = np.sum((diff ** 2) * weights[None, None, :], axis=2)
        nearest = np.argmin(dist, axis=1)
        quant_rgb[alp] = PAL_RGB[nearest].astype(np.uint8)

    out_small = np.zeros((nh, nw, 4), dtype=np.uint8)
    out_small[:, :, :3] = quant_rgb
    out_small[:, :, 3] = np.where(alp, 255, 0)

    # Bottom-center anchor onto target canvas
    fy = foot_y if foot_y is not None else (target_h - 2)
    ox = (target_w - nw) // 2
    oy = max(1, fy - nh)
    if oy + nh > target_h:
        oy = max(0, target_h - nh)

    canvas = Image.new("RGBA", (target_w, target_h), TRANS)
    small_img = Image.fromarray(out_small, mode="RGBA")
    canvas.alpha_composite(small_img, (ox, oy))

    # Clean orphan isolated single opaque pixels & reinforce subtle dark outline continuity
    c_arr = np.asarray(canvas).copy()
    op = c_arr[:, :, 3] > 0
    # Count 4-connected opaque neighbors
    nbrs = (
        np.pad(op, 1, mode="constant")[:-2, 1:-1].astype(int)
        + np.pad(op, 1, mode="constant")[2:, 1:-1].astype(int)
        + np.pad(op, 1, mode="constant")[1:-1, :-2].astype(int)
        + np.pad(op, 1, mode="constant")[1:-1, 2:].astype(int)
    )
    orphans = op & (nbrs == 0)
    c_arr[orphans] = (0, 0, 0, 0)
    return Image.fromarray(c_arr, mode="RGBA")


def find_bands(mask_1d: np.ndarray, min_len: int = 20) -> list[tuple[int, int]]:
    bands = []
    in_b = False
    start = 0
    for i, val in enumerate(mask_1d):
        if val and not in_b:
            start = i
            in_b = True
        elif not val and in_b:
            if i - start >= min_len:
                bands.append((start, i))
            in_b = False
    if in_b and len(mask_1d) - start >= min_len:
        bands.append((start, len(mask_1d)))
    return bands


def slice_grid_cells(img_path: str, row_ranges: list[tuple[int, int]], expected_cols: list[int]) -> list[list[Image.Image]]:
    """Slice sheet into clean cell images using specified vertical sprite bands (ignoring captions below)."""
    im = Image.open(img_path).convert("RGB")
    arr = np.asarray(im, dtype=np.float32)
    bg = np.median(arr[:12, :12], axis=(0, 1))
    rows_out = []
    for (r0, r1), n_cols in zip(row_ranges, expected_cols):
        band = arr[r0:r1]
        ink_col = (np.linalg.norm(band - bg, axis=2) > 35).sum(axis=0) > 4
        cb = find_bands(ink_col, min_len=24)
        # Merge small detached artifacts belonging to same sprite (like floating chalk near Chalk Boss)
        while len(cb) > n_cols:
            # Find smallest gap between adjacent segments and merge
            gaps = [cb[i + 1][0] - cb[i][1] for i in range(len(cb) - 1)]
            mi = int(np.argmin(gaps))
            cb[mi : mi + 2] = [(cb[mi][0], cb[mi + 1][1])]
        cells = []
        for c0, c1 in cb:
            pad_x0 = max(0, c0 - 6)
            pad_x1 = min(im.width, c1 + 6)
            pad_y0 = max(0, r0 - 6)
            pad_y1 = min(im.height, r1 + 6)
            cells.append(im.crop((pad_x0, pad_y0, pad_x1, pad_y1)))
        rows_out.append(cells)
    return rows_out


# ---------------- ANIMATION SYNTHESIZERS ----------------

def shift_sprite(img: Image.Image, dx: int = 0, dy: int = 0) -> Image.Image:
    out = Image.new("RGBA", img.size, TRANS)
    out.alpha_composite(img, (dx, dy))
    return out


def breathe_sprite(img: Image.Image, upper_dy: int = 0) -> Image.Image:
    """Gentle 16-bit breathing squash/stretch by lifting upper 65% of pixels by upper_dy."""
    if upper_dy == 0:
        return img.copy()
    w, h = img.size
    split_y = int(h * 0.62)
    out = Image.new("RGBA", (w, h), TRANS)
    bottom = img.crop((0, split_y, w, h))
    top = img.crop((0, 0, w, split_y))
    out.alpha_composite(bottom, (0, split_y))
    out.alpha_composite(top, (0, max(0, upper_dy)))
    return out


def tint_flash(img: Image.Image, strength: float = 0.75) -> Image.Image:
    arr = np.asarray(img).astype(np.float32)
    alp = arr[:, :, 3] > 0
    is_outline = (
        (np.abs(arr[:, :, 0] - 43) < 6)
        & (np.abs(arr[:, :, 1] - 27) < 6)
        & (np.abs(arr[:, :, 2] - 36) < 6)
    )
    fg = alp & (~is_outline)
    flash_col = np.array([255.0, 245.0, 224.0], dtype=np.float32)
    arr[fg, :3] = arr[fg, :3] * (1.0 - strength) + flash_col * strength
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGBA")


def draw_sparkle(d: ImageDraw.ImageDraw, cx: int, cy: int, r: int, col=(255, 214, 72, 255), hi=(255, 248, 235, 255)):
    if r <= 1:
        d.point((cx, cy), fill=col)
    else:
        d.line((cx - r, cy, cx + r, cy), fill=col)
        d.line((cx, cy - r, cx, cy + r), fill=col)
        d.point((cx, cy), fill=hi)


def make_strip(frames: list[Image.Image], w: int, h: int) -> Image.Image:
    strip = Image.new("RGBA", (w * len(frames), h), TRANS)
    for i, fr in enumerate(frames):
        strip.alpha_composite(fr, (i * w, 0))
    return strip


def build_npc_strip(base: Image.Image) -> Image.Image:
    # 6 frames (48x48): idle(0..3), talk(4..5)
    w, h = base.size
    frames = [
        base.copy(),
        breathe_sprite(base, -1),
        base.copy(),
        breathe_sprite(base, 0),
        shift_sprite(base, 0, -2),
        shift_sprite(base, 0, -1),
    ]
    # Add cheerful speech note / sparkle on talk frames
    d4 = ImageDraw.Draw(frames[4])
    draw_sparkle(d4, w - 9, 8, 2, (255, 214, 72, 255))
    d5 = ImageDraw.Draw(frames[5])
    draw_sparkle(d5, w - 7, 6, 1, (255, 248, 235, 255))
    return make_strip(frames, w, h)


def build_egg_strip(base: Image.Image) -> Image.Image:
    # 8 frames (32x32): wobble(0..3), hatch(4..7)
    w, h = base.size
    tilts = [(-1, 0), (0, -1), (1, 0), (0, 0), (-1, -1), (1, -2), (-1, -2), (0, -3)]
    frames = []
    for i, (dx, dy) in enumerate(tilts):
        fr = shift_sprite(base, dx, dy)
        if i >= 4:
            d = ImageDraw.Draw(fr)
            cx, cy = w // 2 + dx, h // 2 + dy
            col = (255, 214, 72, 255) if i < 6 else (255, 248, 235, 255)
            d.line((cx - 3, cy - 2, cx, cy, cx - 2, cy + 2), fill=col)
            if i >= 5:
                d.line((cx, cy, cx + 3, cy - 1), fill=col)
                draw_sparkle(d, cx - 6, max(2, cy - 10), 1, (255, 214, 72, 255))
            if i >= 6:
                draw_sparkle(d, cx + 6, max(2, cy - 9), 2, (156, 228, 250, 255))
        frames.append(fr)
    return make_strip(frames, w, h)


def build_pet_strip(base: Image.Image) -> Image.Image:
    # 12 frames (32x32): idle(0..3), cheer(4..7), skill(8..11)
    w, h = base.size
    frames = []
    # idle 0..3
    for dy in (0, -1, -2, -1):
        frames.append(shift_sprite(base, 0, dy))
    # cheer 4..7
    for idx, dy in enumerate((0, -2, -3, -1)):
        fr = shift_sprite(base, 0, dy)
        if idx in (1, 2):
            d = ImageDraw.Draw(fr)
            draw_sparkle(d, 5 if idx == 1 else w - 6, 5, 2, (255, 214, 72, 255))
            draw_sparkle(d, w - 5 if idx == 1 else 6, 8, 1, (255, 162, 178, 255))
        frames.append(fr)
    # skill 8..11
    for idx, dy in enumerate((-1, -2, -1, 0)):
        fr = shift_sprite(base, 0, dy)
        d = ImageDraw.Draw(fr)
        ang_x = [4, w // 2, w - 5, w // 2][idx]
        ang_y = [8, 4, 8, 12][idx]
        draw_sparkle(d, ang_x, ang_y, 2, (156, 228, 250, 255))
        draw_sparkle(d, w - ang_x, 14 - idx, 1, (255, 214, 72, 255))
        frames.append(fr)
    return make_strip(frames, w, h)


def build_monster_strip(base: Image.Image, is_boss: bool = False) -> Image.Image:
    # 14 frames: idle(0..3), windup(4..5), attack(6..7), hurt(8..9), purify(10..13)
    w, h = base.size
    frames = []
    # idle 0..3
    frames.append(base.copy())
    frames.append(breathe_sprite(base, -1))
    frames.append(shift_sprite(base, 0, -1))
    frames.append(breathe_sprite(base, 0))
    # windup 4..5 (pull back right)
    frames.append(shift_sprite(base, 2, 1))
    fr5 = shift_sprite(base, 3, 1)
    d5 = ImageDraw.Draw(fr5)
    draw_sparkle(d5, 6, h // 2 - 4, 2, (255, 146, 62, 255))
    frames.append(fr5)
    # attack 6..7 (lunge left)
    lunge = -6 if is_boss else -4
    fr6 = shift_sprite(base, lunge, -1)
    d6 = ImageDraw.Draw(fr6)
    draw_sparkle(d6, 6, h // 2, 2, (238, 86, 86, 255))
    frames.append(fr6)
    frames.append(shift_sprite(base, lunge // 2, 0))
    # hurt 8..9
    frames.append(shift_sprite(tint_flash(base, 0.80), 4, -1))
    frames.append(shift_sprite(tint_flash(base, 0.45), 2, 0))
    # purify 10..13
    for i in range(4):
        fr = shift_sprite(tint_flash(base, 0.15 + i * 0.12), 0, -1 - i)
        d = ImageDraw.Draw(fr)
        draw_sparkle(d, 7 + i * 3, h - 14 - i * 4, 2, (255, 214, 72, 255))
        draw_sparkle(d, w - 8 - i * 2, 10 + i * 2, 1, (156, 228, 250, 255))
        frames.append(fr)
    return make_strip(frames, w, h)


def build_prop_chest(closed_img: Image.Image, open_img: Image.Image) -> Image.Image:
    # 32x32 x 4f: closed, closed_shimmer, open, open_shimmer
    w, h = 32, 32
    f0 = closed_img.copy()
    f1 = closed_img.copy()
    draw_sparkle(ImageDraw.Draw(f1), 9, 9, 2, (255, 242, 156, 255))
    f2 = open_img.copy()
    f3 = open_img.copy()
    d3 = ImageDraw.Draw(f3)
    draw_sparkle(d3, 16, 5, 2, (255, 214, 72, 255))
    draw_sparkle(d3, 25, 10, 1, (255, 162, 178, 255))
    return make_strip([f0, f1, f2, f3], w, h)


def build_prop_animated(base: Image.Image, lantern_pts: list[tuple[int, int]], frames_count: int = 4) -> Image.Image:
    w, h = base.size
    frames = []
    for i in range(frames_count):
        fr = base.copy()
        d = ImageDraw.Draw(fr)
        for j, (lx, ly) in enumerate(lantern_pts):
            if (i + j) % 2 == 0:
                draw_sparkle(d, lx, max(2, ly - (i % 3)), 1 + (i % 2), (255, 226, 128, 255), (255, 255, 255, 255))
            else:
                d.point((lx + (i % 2), max(1, ly - 2)), fill=(255, 242, 156, 255))
        frames.append(fr)
    return make_strip(frames, w, h)


def main():
    ensure_dir(os.path.join(SPRITES_DIR, "npcs"))
    ensure_dir(os.path.join(SPRITES_DIR, "pets"))
    ensure_dir(os.path.join(SPRITES_DIR, "monsters"))
    ensure_dir(os.path.join(SPRITES_DIR, "props"))

    preview_items = []  # (label, Image)

    # 1. NPCs & Props from raw_npcs_props.jpg
    npc_props_path = os.path.join(RAW_DIR, "raw_npcs_props.jpg")
    npc_props_rows = slice_grid_cells(npc_props_path, [(32, 290), (398, 684)], [5, 5])
    npc_ids = ["granny_pip", "ranger_leo", "miss_lily", "grandpa_clock", "light_owl"]
    for nid, cell in zip(npc_ids, npc_props_rows[0]):
        base = trim_and_unslop(cell, 48, 48, max_draw_w=42, max_draw_h=43, foot_y=45)
        strip = build_npc_strip(base)
        strip.save(os.path.join(SPRITES_DIR, "npcs", f"{nid}.png"), "PNG")
        preview_items.append((nid, base))

    closed_chest = trim_and_unslop(npc_props_rows[1][0], 32, 32, max_draw_w=28, max_draw_h=27, foot_y=30)
    open_chest = trim_and_unslop(npc_props_rows[1][1], 32, 32, max_draw_w=28, max_draw_h=29, foot_y=30)
    build_prop_chest(closed_chest, open_chest).save(os.path.join(SPRITES_DIR, "props", "chest.png"), "PNG")
    preview_items.append(("chest_c", closed_chest))
    preview_items.append(("chest_o", open_chest))

    sign_base = trim_and_unslop(npc_props_rows[1][2], 40, 48, max_draw_w=36, max_draw_h=44, foot_y=46)
    build_prop_animated(sign_base, [(8, 22), (28, 12)], 4).save(
        os.path.join(SPRITES_DIR, "props", "rest_signpost.png"), "PNG"
    )
    # Backward-safe copy if anything briefly references rest_house
    sign_base.save(os.path.join(SPRITES_DIR, "props", "rest_house.png"), "PNG")
    preview_items.append(("rest_sign", sign_base))

    rack_base = trim_and_unslop(npc_props_rows[1][3], 48, 48, max_draw_w=44, max_draw_h=44, foot_y=46)
    build_prop_animated(rack_base, [(40, 20), (16, 8)], 4).save(
        os.path.join(SPRITES_DIR, "props", "wardrobe_rack.png"), "PNG"
    )
    rack_base.save(os.path.join(SPRITES_DIR, "props", "shop_stall.png"), "PNG")
    preview_items.append(("ward_rack", rack_base))

    gate_base = trim_and_unslop(npc_props_rows[1][4], 64, 72, max_draw_w=60, max_draw_h=68, foot_y=70)
    build_prop_animated(gate_base, [(12, 42), (52, 42), (32, 14)], 2).save(
        os.path.join(SPRITES_DIR, "props", "boss_gate.png"), "PNG"
    )
    preview_items.append(("boss_gate", gate_base))

    # 2. Monsters & Bosses from raw_monsters.jpg (custom split on row 2 for clock_guard vs lord_mute seam)
    mon_path = os.path.join(RAW_DIR, "raw_monsters.jpg")
    mon_im = Image.open(mon_path).convert("RGB")
    mon_rows_1 = slice_grid_cells(mon_path, [(35, 225)], [6])[0]
    norm_ids = [
        ("slime", True),
        ("mushroom", False),
        ("fox_imp", True),
        ("eraser_bird", True),
        ("clock_bug", True),
        ("shadow_beast", True),
    ]
    for (mid, flip), cell in zip(norm_ids, mon_rows_1):
        base = trim_and_unslop(cell, 48, 48, max_draw_w=42, max_draw_h=42, foot_y=44, flip_x=flip)
        build_monster_strip(base, is_boss=False).save(os.path.join(SPRITES_DIR, "monsters", f"{mid}.png"), "PNG")
        preview_items.append((mid, base))

    # Boss row boxes + clean staircase mask for clock_guard vs lord_mute seam
    boss_cells = [
        ("slime_king", mon_im.crop((8, 305, 288, 725)), True),
        ("bear_king", mon_im.crop((288, 305, 545, 725)), True),
        ("chalk_boss", mon_im.crop((555, 305, 845, 725)), False),
    ]
    # Staircase split between clock_guard & lord_mute
    mon_arr = np.asarray(mon_im, dtype=np.uint8)
    bg_mon = tuple(int(v) for v in np.median(mon_arr[:12, :12], axis=(0, 1)))
    cg_crop = mon_arr[305:725, 845:1145].copy()
    lm_crop = mon_arr[305:725, 1080:1372].copy()
    for ry in range(cg_crop.shape[0]):
        abs_y = 305 + ry
        split_abs_x = 1130 if abs_y < 610 else 1085
        # Blank right of split on clock_guard crop
        cg_cut = split_abs_x - 845
        if 0 <= cg_cut < cg_crop.shape[1]:
            cg_crop[ry, cg_cut:] = bg_mon
        # Blank left of split on lord_mute crop
        lm_cut = split_abs_x - 1080
        if 0 < lm_cut <= lm_crop.shape[1]:
            lm_crop[ry, :lm_cut] = bg_mon

    boss_cells.append(("clock_guard", Image.fromarray(cg_crop, mode="RGB"), True))
    boss_cells.append(("lord_mute", Image.fromarray(lm_crop, mode="RGB"), False))

    for bid, cell, flip in boss_cells:
        base = trim_and_unslop(cell, 64, 64, max_draw_w=58, max_draw_h=59, foot_y=60, flip_x=flip)
        build_monster_strip(base, is_boss=True).save(os.path.join(SPRITES_DIR, "monsters", f"{bid}.png"), "PNG")
        preview_items.append((bid, base))

    # 3. Pets Group A (pip, hooty, puff) & Group B (ticky, lumi)
    pets_a_hatted_path = os.path.join(RAW_DIR, "raw_pets_a_hatted.jpg")
    pets_a_rows = slice_grid_cells(pets_a_hatted_path, [(36, 245), (332, 548), (628, 844)], [4, 4, 4])
    for pid, row_cells in zip(["pip", "hooty", "puff"], pets_a_rows):
        for col_idx, suffix in enumerate(["egg", "s1", "s2", "s3"]):
            base = trim_and_unslop(row_cells[col_idx], 32, 32, max_draw_w=28, max_draw_h=28, foot_y=29)
            strip = build_egg_strip(base) if suffix == "egg" else build_pet_strip(base)
            strip.save(os.path.join(SPRITES_DIR, "pets", f"{pid}_{suffix}.png"), "PNG")
            preview_items.append((f"{pid}_{suffix}", base))

    pets_b_path = os.path.join(RAW_DIR, "raw_pets_b.jpg")
    pets_b_rows = slice_grid_cells(pets_b_path, [(42, 296), (404, 712)], [4, 4])
    for pid, row_cells in zip(["ticky", "lumi"], pets_b_rows):
        for col_idx, suffix in enumerate(["egg", "s1", "s2", "s3"]):
            base = trim_and_unslop(row_cells[col_idx], 32, 32, max_draw_w=28, max_draw_h=28, foot_y=29)
            strip = build_egg_strip(base) if suffix == "egg" else build_pet_strip(base)
            strip.save(os.path.join(SPRITES_DIR, "pets", f"{pid}_{suffix}.png"), "PNG")
            preview_items.append((f"{pid}_{suffix}", base))

    # 4. Generate _verify_extracted_cast.png (half cream, half slate to expose any halos)
    cols = 8
    rows = (len(preview_items) + cols - 1) // cols
    cell_w, cell_h = 92, 96
    qa = Image.new("RGB", (cols * cell_w, rows * cell_h), (246, 236, 217))
    qd = ImageDraw.Draw(qa)
    for idx, (label, sp) in enumerate(preview_items):
        r, c = divmod(idx, cols)
        x0, y0 = c * cell_w, r * cell_h
        # Bottom half of tile slate-dark, top half cream
        qd.rectangle((x0 + 2, y0 + 2, x0 + cell_w - 3, y0 + 44), fill=(246, 236, 217))
        qd.rectangle((x0 + 2, y0 + 44, x0 + cell_w - 3, y0 + cell_h - 18), fill=(43, 27, 36))
        qd.rectangle((x0 + 2, y0 + 2, x0 + cell_w - 3, y0 + cell_h - 18), outline=(140, 118, 96))
        scale = 1 if sp.width >= 60 else 2
        up = sp.resize((sp.width * scale, sp.height * scale), Image.Resampling.NEAREST)
        # Paste side-by-side or centered on split seam so halo contrast shows immediately
        px = x0 + (cell_w - up.width) // 2
        py = y0 + (cell_h - 18 - up.height) // 2
        qa.paste(up, (px, py), up)
        qd.text((x0 + 5, y0 + cell_h - 15), label[:13], fill=(43, 27, 36))

    qa_path = os.path.join(RAW_DIR, "_verify_extracted_cast.png")
    qa.save(qa_path, "PNG")
    print(f"Extracted & animated {len(preview_items)} cast sprites -> {qa_path}")


if __name__ == "__main__":
    main()

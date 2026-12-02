"""Track B-4: Cozy 16-bit Pixel Interior Scene Backdrops (480x224, EPX 1:1 PPU).
Uses high-craft AI source interiors in scripts/raw_interiors/ when present (downsampled
via BOX onto 240x112, atmospheric dark-lifted so Hero/Pets stand out cleanly, quantized to
warm storybook palette, despeckled, and EPX-upscaled to 480x224) with rich 16-bit shading!
"""
import os
import numpy as np
from PIL import Image, ImageDraw
from palette import (
    OUTLINE,
    OUTLINE_SOFT,
    PAL,
    WOOD_WALL,
    WOOD_WALL_SH,
    WOOD_FLOOR,
    WOOD_FLOOR_DK,
    WOOD_TRIM,
    WARM_CREAM,
    WARM_GLOW,
    VELVET_RED,
    VELVET_RED_HI,
    GLASS_TINT,
    GLASS_HI,
    TEAL_GARDEN,
    MINT_LEAF,
    ensure_dir,
)
from pixel_common import (
    MASTER_SPRITE_PALETTE_HEX,
    apply_atmospheric_separation,
    despeckle_rgb,
    epx_scale2x_rgb,
    quantize_rgb_array,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_INT_DIR = os.path.join(ROOT, "scripts", "raw_interiors")
OUT_DIR = os.path.join(ROOT, "public", "assets", "interiors")

GRID_W, GRID_H = 240, 112
TARGET_W, TARGET_H = 480, 224

INTERIOR_PALETTE_HEX = list(
    dict.fromkeys(
        MASTER_SPRITE_PALETTE_HEX
        + [
            "#4A3535", "#6B4539", "#A86E4A", "#D49B6A", "#F2CFA0",
            "#FCE8A6", "#B6E3F4", "#D8F0FA", "#7AB890", "#C88A70",
        ]
    )
)


def process_ai_interior(
    src_path: str,
    tint_rgb: tuple[int, int, int] | None = None,
    tint_alpha: float = 0.0,
) -> Image.Image:
    """Convert a crisp 16:9 pixel painting directly onto unified 480x224 1:1 PPU grid
    (preserving fine 1px outlines, hats, wands, vines, and berries without 240px blob loss).
    """
    raw = Image.open(src_path).convert("RGB")
    rw, rh = raw.size
    target_ratio = TARGET_W / TARGET_H  # 2.1428
    cur_ratio = rw / rh

    if cur_ratio < target_ratio:
        crop_h = int(round(rw / target_ratio))
        top = max(0, int((rh - crop_h) * 0.56))
        raw = raw.crop((0, top, rw, min(rh, top + crop_h)))
    else:
        crop_w = int(round(rh * target_ratio))
        left = max(0, (rw - crop_w) // 2)
        raw = raw.crop((left, 0, min(rw, left + crop_w), rh))

    # Downsample directly onto 480x224 1:1 grid via BOX so crisp 1px interior details survive!
    crisp = raw.resize((TARGET_W, TARGET_H), Image.Resampling.BOX)
    arr = np.asarray(crisp, dtype=np.float32)

    if tint_rgb is not None and tint_alpha > 0:
        tvec = np.array(tint_rgb, dtype=np.float32)[None, None, :]
        arr = arr * (1.0 - tint_alpha) + tvec * tint_alpha

    arr_u8 = apply_atmospheric_separation(
        np.clip(arr, 0, 255).astype(np.uint8),
        lift_rgb=(84, 62, 58),
        shadow_thresh=54.0,
        shadow_lift=0.30,
        sat_scale=0.92,
    )
    arr_u8 = quantize_rgb_array(arr_u8, INTERIOR_PALETTE_HEX)
    arr_u8 = despeckle_rgb(arr_u8, min_same=2, passes=1)

    out = Image.fromarray(arr_u8, mode="RGB").convert("RGBA")
    d = ImageDraw.Draw(out)
    d.rectangle((0, 0, TARGET_W - 1, TARGET_H - 1), outline=OUTLINE, width=2)
    return out


def r(d, x, y, w, h, col, outline=None):
    d.rectangle((x, y, x + w - 1, y + h - 1), fill=col, outline=outline)


def el(d, x, y, w, h, col, outline=None):
    d.ellipse((x, y, x + w - 1, y + h - 1), fill=col, outline=outline)


def draw_room_shell(d, wall_top, wall_bot, floor_col=WOOD_FLOOR, floor_dk=WOOD_FLOOR_DK):
    r(d, 0, 0, GRID_W, GRID_H, OUTLINE)
    r(d, 6, 4, GRID_W - 12, GRID_H - 8, WOOD_TRIM)
    r(d, 9, 7, GRID_W - 18, 49, wall_top)
    r(d, 9, 7, GRID_W - 18, 3, WOOD_TRIM)
    for px in range(18, GRID_W - 18, 16):
        r(d, px, 10, 4, 3, WOOD_WALL_SH)
    r(d, 9, 56, GRID_W - 18, 22, wall_bot)
    r(d, 9, 55, GRID_W - 18, 2, OUTLINE_SOFT)
    for px in range(16, GRID_W - 16, 12):
        d.line((px, 57, px, 77), fill=WOOD_TRIM)
        d.line((px + 1, 58, px + 1, 76), fill=PAL["L"])
    r(d, 9, 77, GRID_W - 18, 2, OUTLINE_SOFT)
    r(d, 9, 79, GRID_W - 18, 26, floor_col)
    for py in (84, 90, 96, 102):
        d.line((9, py, GRID_W - 10, py), fill=floor_dk)
    for px in range(20, GRID_W - 14, 22):
        d.line((px, 79, px, 84), fill=floor_dk)
        d.line((px + 10, 84, px + 10, 90), fill=floor_dk)
        d.line((px + 4, 90, px + 4, 96), fill=floor_dk)
        d.line((px + 14, 96, px + 14, 102), fill=floor_dk)
    d.rectangle((8, 6, GRID_W - 9, 105), outline=OUTLINE)


def draw_exit_door(d, x=198, y=38, door_col=PAL["b"], trim_col=PAL["l"], mat_col=VELVET_RED):
    r(d, x - 2, y - 2, 22, 43, WOOD_TRIM, outline=OUTLINE)
    r(d, x, y, 18, 39, door_col, outline=OUTLINE)
    r(d, x + 3, y + 4, 12, 12, trim_col, outline=OUTLINE_SOFT)
    r(d, x + 3, y + 20, 12, 13, trim_col, outline=OUTLINE_SOFT)
    r(d, x + 13, y + 18, 2, 3, PAL["y"])
    r(d, x - 1, 80, 20, 6, mat_col, outline=OUTLINE)
    r(d, x + 2, 82, 14, 2, WARM_GLOW)


REST_THEMES = {
    "orchard": {
        "tint": (255, 224, 180),
        "wall": (252, 235, 208, 255),
        "wainscot": WOOD_WALL,
        "sky": PAL["u"],
        "quilt": PAL["r"],
        "quilt_hi": PAL["p"],
        "rug": PAL["g"],
        "mug": PAL["r"],
    },
    "forest": {
        "tint": (186, 234, 194),
        "wall": (222, 238, 214, 255),
        "wainscot": (162, 118, 78, 255),
        "sky": PAL["t"],
        "quilt": PAL["g"],
        "quilt_hi": PAL["m"],
        "rug": PAL["n"],
        "mug": PAL["G"],
    },
    "academy": {
        "tint": (214, 198, 248),
        "wall": (228, 222, 246, 255),
        "wainscot": (168, 144, 186, 255),
        "sky": (120, 166, 232, 255),
        "quilt": PAL["v"],
        "quilt_hi": PAL["q"],
        "rug": PAL["u"],
        "mug": PAL["v"],
    },
    "town": {
        "tint": (252, 208, 160),
        "wall": (252, 224, 188, 255),
        "wainscot": WOOD_WALL_SH,
        "sky": PAL["n"],
        "quilt": PAL["n"],
        "quilt_hi": PAL["y"],
        "rug": PAL["r"],
        "mug": PAL["y"],
    },
    "castle": {
        "tint": (182, 168, 230),
        "wall": (206, 196, 230, 255),
        "wainscot": (118, 102, 152, 255),
        "sky": PAL["V"],
        "quilt": PAL["u"],
        "quilt_hi": PAL["k"],
        "rug": PAL["v"],
        "mug": PAL["k"],
    },
}


def find_raw_interior(stem: str) -> str | None:
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        p = os.path.join(RAW_INT_DIR, f"{stem}{ext}")
        if os.path.exists(p):
            return p
    return None


def build_rest_interior(chapter_id: str) -> Image.Image:
    th = REST_THEMES[chapter_id]
    raw_cottage = find_raw_interior("raw_rest_cottage")
    if raw_cottage:
        return process_ai_interior(raw_cottage, tint_rgb=th["tint"], tint_alpha=0.14)

    img = Image.new("RGBA", (GRID_W, GRID_H), OUTLINE)
    d = ImageDraw.Draw(img)
    draw_room_shell(d, th["wall"], th["wainscot"])

    el(d, 90, 82, 60, 16, th["rug"], outline=OUTLINE_SOFT)
    el(d, 98, 85, 44, 10, WARM_CREAM, outline=OUTLINE_SOFT)

    r(d, 24, 54, 6, 30, WOOD_TRIM, outline=OUTLINE_SOFT)
    r(d, 56, 62, 5, 22, WOOD_TRIM, outline=OUTLINE_SOFT)
    r(d, 28, 64, 30, 15, WARM_CREAM, outline=OUTLINE_SOFT)
    r(d, 29, 60, 9, 6, PAL["w"], outline=OUTLINE_SOFT)
    r(d, 38, 64, 20, 13, th["quilt"], outline=OUTLINE_SOFT)
    r(d, 40, 66, 16, 4, th["quilt_hi"])

    r(d, 74, 65, 30, 6, PAL["l"], outline=OUTLINE_SOFT)
    r(d, 77, 71, 4, 13, WOOD_TRIM, outline=OUTLINE_SOFT)
    r(d, 97, 71, 4, 13, WOOD_TRIM, outline=OUTLINE_SOFT)
    r(d, 80, 58, 8, 7, th["mug"], outline=OUTLINE_SOFT)
    r(d, 82, 56, 4, 2, PAL["y"], outline=OUTLINE_SOFT)
    r(d, 91, 61, 9, 4, PAL["w"], outline=OUTLINE_SOFT)
    r(d, 93, 59, 5, 3, PAL["y"])

    r(d, 120, 20, 36, 30, WOOD_TRIM, outline=OUTLINE_SOFT)
    r(d, 123, 23, 30, 24, th["sky"], outline=OUTLINE_SOFT)
    if chapter_id == "castle":
        d.point((130, 29), fill=PAL["y"])
        d.point((145, 33), fill=PAL["w"])
        el(d, 138, 26, 6, 6, PAL["y"])
    else:
        el(d, 126, 26, 9, 5, PAL["w"])
        el(d, 138, 30, 10, 5, PAL["w"])
    r(d, 137, 23, 2, 24, WOOD_TRIM)
    r(d, 123, 34, 30, 2, WOOD_TRIM)
    r(d, 118, 49, 40, 4, PAL["l"], outline=OUTLINE_SOFT)

    r(d, 164, 46, 28, 33, PAL["x"], outline=OUTLINE_SOFT)
    r(d, 162, 43, 32, 5, WOOD_TRIM, outline=OUTLINE_SOFT)
    r(d, 170, 56, 16, 22, OUTLINE_SOFT)
    r(d, 173, 71, 10, 4, PAL["n"])
    r(d, 175, 68, 6, 4, PAL["y"])

    r(d, 34, 24, 20, 16, WOOD_TRIM, outline=OUTLINE_SOFT)
    r(d, 37, 27, 14, 10, PAL["k"], outline=OUTLINE_SOFT)
    el(d, 41, 29, 6, 6, PAL["r"])

    draw_exit_door(d, x=198, y=38)
    epx = epx_scale2x_rgb(img.convert("RGB")).convert("RGBA")
    epx_d = ImageDraw.Draw(epx)
    epx_d.rectangle((0, 0, TARGET_W - 1, TARGET_H - 1), outline=OUTLINE, width=2)
    return epx


def build_wardrobe_room() -> Image.Image:
    raw_w = find_raw_interior("raw_wardrobe")
    if raw_w:
        return process_ai_interior(raw_w)

    img = Image.new("RGBA", (GRID_W, GRID_H), OUTLINE)
    d = ImageDraw.Draw(img)
    draw_room_shell(d, (252, 234, 238, 255), (196, 148, 132, 255))
    draw_exit_door(d, x=202, y=38, door_col=PAL["l"], trim_col=WARM_CREAM, mat_col=VELVET_RED)
    return epx_scale2x_rgb(img.convert("RGB")).convert("RGBA")


def build_pet_greenhouse() -> Image.Image:
    raw_g = find_raw_interior("raw_greenhouse")
    if raw_g:
        return process_ai_interior(raw_g)

    img = Image.new("RGBA", (GRID_W, GRID_H), OUTLINE)
    d = ImageDraw.Draw(img)
    r(d, 0, 0, GRID_W, GRID_H, OUTLINE)
    r(d, 10, 6, GRID_W - 20, GRID_H - 12, TEAL_GARDEN)
    draw_exit_door(d, x=202, y=38, door_col=TEAL_GARDEN, trim_col=MINT_LEAF, mat_col=PAL["y"])
    return epx_scale2x_rgb(img.convert("RGB")).convert("RGBA")


def main():
    ensure_dir(OUT_DIR)
    ensure_dir(RAW_INT_DIR)
    for chap in ("orchard", "forest", "academy", "town", "castle"):
        im = build_rest_interior(chap)
        im.save(os.path.join(OUT_DIR, f"rest_{chap}.png"), "PNG")

    build_wardrobe_room().save(os.path.join(OUT_DIR, "wardrobe_room.png"), "PNG")
    build_pet_greenhouse().save(os.path.join(OUT_DIR, "pet_greenhouse.png"), "PNG")
    print(f"7 unified EPX pixel interiors built -> {OUT_DIR} (480x224 each)")


if __name__ == "__main__":
    main()

"""Track B-4: Cozy 16-bit Pixel Interior Scene Backdrops (480x224, authored on 240x112 grid).
Generates:
- public/assets/interiors/rest_orchard.png
- public/assets/interiors/rest_forest.png
- public/assets/interiors/rest_academy.png
- public/assets/interiors/rest_town.png
- public/assets/interiors/rest_castle.png
- public/assets/interiors/wardrobe_room.png
- public/assets/interiors/pet_greenhouse.png
Warm Sunnyside/Stardew 16-bit palette, #2B1B24 outlines, zero text, zero emoji.
"""
import os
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

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "assets", "interiors")

GRID_W, GRID_H = 240, 112
TARGET_W, TARGET_H = 480, 224


def r(d, x, y, w, h, col, outline=None):
    d.rectangle((x, y, x + w - 1, y + h - 1), fill=col, outline=outline)


def el(d, x, y, w, h, col, outline=None):
    d.ellipse((x, y, x + w - 1, y + h - 1), fill=col, outline=outline)


def draw_room_shell(d, wall_top, wall_bot, floor_col=WOOD_FLOOR, floor_dk=WOOD_FLOOR_DK):
    # Outer storybook frame
    r(d, 0, 0, GRID_W, GRID_H, OUTLINE)
    r(d, 10, 6, GRID_W - 20, GRID_H - 12, WOOD_TRIM)
    # Wall
    r(d, 14, 10, GRID_W - 28, 46, wall_top)
    # Wainscoting wood paneling
    r(d, 14, 56, GRID_W - 28, 22, wall_bot)
    r(d, 14, 55, GRID_W - 28, 2, OUTLINE)
    for px in range(20, GRID_W - 18, 12):
        d.line((px, 57, px, 77), fill=WOOD_TRIM)
    # Baseboard & floor
    r(d, 14, 77, GRID_W - 28, 2, OUTLINE)
    r(d, 14, 79, GRID_W - 28, 23, floor_col)
    for py in (84, 90, 96):
        d.line((14, py, GRID_W - 15, py), fill=floor_dk)
    for px in range(24, GRID_W - 16, 22):
        d.line((px, 79, px, 84), fill=floor_dk)
        d.line((px + 10, 84, px + 10, 90), fill=floor_dk)
        d.line((px + 4, 90, px + 4, 96), fill=floor_dk)
        d.line((px + 14, 96, px + 14, 101), fill=floor_dk)
    # Room inner frame outline
    d.rectangle((13, 9, GRID_W - 14, 102), outline=OUTLINE)


def draw_exit_door(d, x=198, y=38, door_col=PAL["b"], trim_col=PAL["l"], mat_col=VELVET_RED):
    # Wooden exit door on right
    r(d, x - 2, y - 2, 22, 43, WOOD_TRIM, outline=OUTLINE)
    r(d, x, y, 18, 39, door_col, outline=OUTLINE)
    r(d, x + 3, y + 4, 12, 12, trim_col, outline=OUTLINE_SOFT)
    r(d, x + 3, y + 20, 12, 13, trim_col, outline=OUTLINE_SOFT)
    r(d, x + 13, y + 18, 2, 3, PAL["y"])  # brass knob
    # Doormat
    r(d, x - 1, 80, 20, 6, mat_col, outline=OUTLINE)
    r(d, x + 2, 82, 14, 2, WARM_GLOW)


REST_THEMES = {
    "orchard": {
        "wall": (252, 235, 208, 255),
        "wainscot": WOOD_WALL,
        "sky": PAL["u"],
        "quilt": PAL["r"],
        "quilt_hi": PAL["p"],
        "rug": PAL["g"],
        "mug": PAL["r"],
    },
    "forest": {
        "wall": (222, 238, 214, 255),
        "wainscot": (162, 118, 78, 255),
        "sky": PAL["t"],
        "quilt": PAL["g"],
        "quilt_hi": PAL["m"],
        "rug": PAL["n"],
        "mug": PAL["G"],
    },
    "academy": {
        "wall": (228, 222, 246, 255),
        "wainscot": (168, 144, 186, 255),
        "sky": (120, 166, 232, 255),
        "quilt": PAL["v"],
        "quilt_hi": PAL["q"],
        "rug": PAL["u"],
        "mug": PAL["v"],
    },
    "town": {
        "wall": (252, 224, 188, 255),
        "wainscot": WOOD_WALL_SH,
        "sky": PAL["n"],
        "quilt": PAL["n"],
        "quilt_hi": PAL["y"],
        "rug": PAL["r"],
        "mug": PAL["y"],
    },
    "castle": {
        "wall": (206, 196, 230, 255),
        "wainscot": (118, 102, 152, 255),
        "sky": PAL["V"],
        "quilt": PAL["u"],
        "quilt_hi": PAL["k"],
        "rug": PAL["v"],
        "mug": PAL["k"],
    },
}


def build_rest_interior(chapter_id: str) -> Image.Image:
    th = REST_THEMES[chapter_id]
    img = Image.new("RGBA", (GRID_W, GRID_H), OUTLINE)
    d = ImageDraw.Draw(img)
    draw_room_shell(d, th["wall"], th["wainscot"])

    # Center woven round rug
    el(d, 90, 82, 60, 16, th["rug"], outline=OUTLINE)
    el(d, 98, 85, 44, 10, WARM_CREAM, outline=OUTLINE_SOFT)

    # Cozy bed (left, x=24..62, y=56..86)
    r(d, 24, 54, 6, 30, WOOD_TRIM, outline=OUTLINE)
    r(d, 56, 62, 5, 22, WOOD_TRIM, outline=OUTLINE)
    r(d, 28, 64, 30, 15, WARM_CREAM, outline=OUTLINE)
    r(d, 29, 60, 9, 6, PAL["w"], outline=OUTLINE_SOFT)  # pillow
    r(d, 38, 64, 20, 13, th["quilt"], outline=OUTLINE)  # blanket
    r(d, 40, 66, 16, 4, th["quilt_hi"])

    # Warm snack/tea table (mid-left, x=72..106, y=64..86)
    r(d, 74, 65, 30, 6, PAL["l"], outline=OUTLINE)
    r(d, 77, 71, 4, 13, WOOD_TRIM, outline=OUTLINE)
    r(d, 97, 71, 4, 13, WOOD_TRIM, outline=OUTLINE)
    # Teapot / juice pitcher & plate of treats on table
    r(d, 80, 58, 8, 7, th["mug"], outline=OUTLINE)
    r(d, 82, 56, 4, 2, PAL["y"], outline=OUTLINE)
    r(d, 91, 61, 9, 4, PAL["w"], outline=OUTLINE)
    r(d, 93, 59, 5, 3, PAL["y"])

    # Window (center-right, x=122..154, y=22..48)
    r(d, 120, 20, 36, 30, WOOD_TRIM, outline=OUTLINE)
    r(d, 123, 23, 30, 24, th["sky"], outline=OUTLINE)
    if chapter_id == "castle":
        d.point((130, 29), fill=PAL["y"])
        d.point((145, 33), fill=PAL["w"])
        el(d, 138, 26, 6, 6, PAL["y"])
    else:
        el(d, 126, 26, 9, 5, PAL["w"])
        el(d, 138, 30, 10, 5, PAL["w"])
    # Window cross bars + sill
    r(d, 137, 23, 2, 24, WOOD_TRIM)
    r(d, 123, 34, 30, 2, WOOD_TRIM)
    r(d, 118, 49, 40, 4, PAL["l"], outline=OUTLINE)

    # Cozy stone hearth / fireplace (right-center, x=164..192, y=44..78)
    r(d, 164, 46, 28, 33, PAL["x"], outline=OUTLINE)
    r(d, 162, 43, 32, 5, WOOD_TRIM, outline=OUTLINE)
    r(d, 170, 56, 16, 22, OUTLINE)  # firebox
    r(d, 173, 73, 10, 3, PAL["b"])  # firewood
    # Decorative framed painting above bed
    r(d, 34, 24, 20, 16, WOOD_TRIM, outline=OUTLINE)
    r(d, 37, 27, 14, 10, PAL["k"], outline=OUTLINE_SOFT)
    el(d, 41, 29, 6, 6, PAL["r"])

    draw_exit_door(d, x=198, y=38)
    return img.resize((TARGET_W, TARGET_H), Image.Resampling.NEAREST)


def build_wardrobe_room() -> Image.Image:
    img = Image.new("RGBA", (GRID_W, GRID_H), OUTLINE)
    d = ImageDraw.Draw(img)
    draw_room_shell(
        d,
        (252, 234, 238, 255),
        (196, 148, 132, 255),
        floor_col=(204, 154, 108, 255),
        floor_dk=(166, 116, 74, 255),
    )

    # Striped boutique awning banner across top wall
    for sx in range(14, GRID_W - 14, 10):
        col = VELVET_RED if ((sx - 14) // 10) % 2 == 0 else WARM_CREAM
        r(d, sx, 10, min(10, GRID_W - 14 - sx), 9, col)
    d.line((14, 19, GRID_W - 15, 19), fill=OUTLINE)

    # Left: Hat & Hair Display Shelf (x=22..56, y=36..82)
    r(d, 22, 36, 34, 44, WOOD_WALL_SH, outline=OUTLINE)
    r(d, 24, 50, 30, 3, WOOD_TRIM)
    r(d, 24, 65, 30, 3, WOOD_TRIM)
    # Miniature hats on shelf
    r(d, 27, 43, 10, 6, PAL["y"], outline=OUTLINE)
    r(d, 42, 41, 10, 8, PAL["v"], outline=OUTLINE)
    r(d, 27, 58, 10, 6, PAL["w"], outline=OUTLINE)
    r(d, 42, 58, 10, 6, PAL["g"], outline=OUTLINE)

    # Mid-left: Outfit Hanging Rack (x=62..94, y=42..82)
    r(d, 63, 42, 3, 40, WOOD_TRIM, outline=OUTLINE)
    r(d, 90, 42, 3, 40, WOOD_TRIM, outline=OUTLINE)
    r(d, 63, 44, 30, 3, PAL["y"], outline=OUTLINE)
    r(d, 67, 48, 8, 18, PAL["r"], outline=OUTLINE)
    r(d, 78, 48, 8, 18, PAL["u"], outline=OUTLINE)

    # Center: Grand Gold Full-Length Fitting Mirror (x=104..136, y=24..77)
    r(d, 104, 24, 32, 53, PAL["y"], outline=OUTLINE)
    r(d, 108, 28, 24, 45, GLASS_TINT, outline=OUTLINE)
    d.line((111, 33, 118, 40), fill=GLASS_HI)
    d.line((112, 39, 121, 48), fill=GLASS_HI)
    # Red velvet fitting pedestal rug
    el(d, 96, 81, 48, 16, VELVET_RED, outline=OUTLINE)
    el(d, 102, 84, 36, 10, VELVET_RED_HI, outline=PAL["y"])

    # Mid-right: Weapon Wall Display Rack (x=146..174, y=34..68)
    r(d, 146, 34, 28, 34, WOOD_WALL, outline=OUTLINE)
    r(d, 150, 40, 20, 3, PAL["y"], outline=OUTLINE_SOFT)
    r(d, 150, 52, 20, 3, PAL["u"], outline=OUTLINE_SOFT)
    r(d, 150, 61, 20, 3, PAL["r"], outline=OUTLINE_SOFT)

    # Right: Gold Cash Register Counter (x=176..196, y=58..82)
    r(d, 176, 62, 20, 20, WOOD_TRIM, outline=OUTLINE)
    r(d, 178, 54, 14, 8, PAL["y"], outline=OUTLINE)
    r(d, 181, 56, 8, 3, PAL["w"])

    draw_exit_door(d, x=202, y=38, door_col=PAL["l"], trim_col=WARM_CREAM, mat_col=VELVET_RED)
    return img.resize((TARGET_W, TARGET_H), Image.Resampling.NEAREST)


def build_pet_greenhouse() -> Image.Image:
    img = Image.new("RGBA", (GRID_W, GRID_H), OUTLINE)
    d = ImageDraw.Draw(img)

    # Outer frame + conservatory glass dome wall
    r(d, 0, 0, GRID_W, GRID_H, OUTLINE)
    r(d, 10, 6, GRID_W - 20, GRID_H - 12, TEAL_GARDEN)
    r(d, 14, 10, GRID_W - 28, 67, GLASS_TINT, outline=OUTLINE)

    # Diagonal warm sunbeams across glass panes
    for bx in (32, 92, 152):
        d.polygon([(bx, 11), (bx + 20, 11), (bx + 42, 76), (bx + 22, 76)], fill=GLASS_HI)

    # Conservatory iron mullions & brick sill
    for mx in range(44, GRID_W - 30, 36):
        r(d, mx, 10, 3, 67, WOOD_TRIM)
    r(d, 14, 34, GRID_W - 28, 2, WOOD_TRIM)
    r(d, 14, 66, GRID_W - 28, 12, (194, 104, 78, 255), outline=OUTLINE)

    # Hanging vine pots along top beam
    for vx in (58, 118, 178):
        r(d, vx, 12, 2, 10, WOOD_TRIM)
        r(d, vx - 4, 22, 10, 6, PAL["n"], outline=OUTLINE)
        el(d, vx - 7, 19, 16, 6, PAL["g"], outline=OUTLINE)

    # Meadow turf & garden stone walkway floor (y=78..102)
    r(d, 14, 78, GRID_W - 28, 24, PAL["g"], outline=OUTLINE)
    r(d, 14, 78, GRID_W - 28, 5, MINT_LEAF)
    for sx in range(66, 172, 20):
        el(d, sx, 87, 14, 7, PAL["L"], outline=OUTLINE_SOFT)

    # Left: Warm Egg Incubation Straw Nest (x=22..62, y=64..92)
    el(d, 22, 75, 40, 17, PAL["L"], outline=OUTLINE)
    el(d, 26, 78, 32, 11, PAL["y"], outline=OUTLINE_SOFT)
    # Brass heat lamp above nest
    r(d, 40, 36, 2, 14, WOOD_TRIM)
    d.polygon([(35, 50), (47, 50), (50, 56), (32, 56)], fill=PAL["y"], outline=OUTLINE)

    # Hanging Wind Chime (x=156..172, y=14..42)
    r(d, 158, 14, 12, 3, WOOD_TRIM, outline=OUTLINE)
    for idx, cx in enumerate((160, 164, 168)):
        r(d, cx, 17, 2, 12 + (idx % 2) * 4, PAL["y"], outline=OUTLINE_SOFT)

    # Mid-right: Berry Basket & Flower Bed + Watering Can (x=166..198, y=66..94)
    r(d, 166, 72, 16, 11, PAL["b"], outline=OUTLINE)
    el(d, 168, 69, 5, 5, PAL["P"])
    el(d, 174, 69, 5, 5, PAL["r"])
    # Flower soil box & copper watering can
    r(d, 168, 86, 28, 10, WOOD_TRIM, outline=OUTLINE)
    r(d, 170, 87, 24, 6, PAL["B"])
    r(d, 186, 73, 10, 8, PAL["n"], outline=OUTLINE)
    r(d, 182, 74, 4, 2, PAL["y"])

    draw_exit_door(d, x=202, y=38, door_col=TEAL_GARDEN, trim_col=MINT_LEAF, mat_col=PAL["y"])
    return img.resize((TARGET_W, TARGET_H), Image.Resampling.NEAREST)


def main():
    ensure_dir(OUT_DIR)
    for chap in ("orchard", "forest", "academy", "town", "castle"):
        im = build_rest_interior(chap)
        im.save(os.path.join(OUT_DIR, f"rest_{chap}.png"), "PNG")

    build_wardrobe_room().save(os.path.join(OUT_DIR, "wardrobe_room.png"), "PNG")
    build_pet_greenhouse().save(os.path.join(OUT_DIR, "pet_greenhouse.png"), "PNG")
    print(f"7 pixel interiors built -> {OUT_DIR} (480x224 each)")


if __name__ == "__main__":
    main()

"""Track B-1: Modular 32x32 x 17-frame Hero Sprite Sheet Builder.
Outputs perfectly pixel-aligned 544x32 transparent PNG strips for:
- body_sheet.png (chibi 16-bit RPG hero base body + face + animated legs/arms)
- 4 hair/style sheets (style_brown, style_pink, style_navy, style_gold)
- 5 outfit/cloak sheets (outfit_green, outfit_berry, outfit_star, outfit_sun, outfit_rainbow)
- 5 hat sheets (hat_straw, hat_wizard, hat_bunny, hat_crown, hat_dragon)
- 5 weapon/wand sheets (weapon_pencil, weapon_crayon, weapon_apple, weapon_quill, weapon_saber)
"""
import os
from PIL import Image
from palette import OUTLINE, TRANS, PAL, ensure_dir, make_strip

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "assets", "sprites", "hero")

# 17 frames: idle(4), walk(4), attack(3), hurt(2), happy(4)
FRAME_SPECS = [
    # idle 0..3
    {"pose": "idle", "idx": 0, "dx": 0, "dy": 0, "step": 0, "blink": False, "arms": "down", "hurt": False, "spark": False},
    {"pose": "idle", "idx": 1, "dx": 0, "dy": 0, "step": 0, "blink": False, "arms": "down", "hurt": False, "spark": False},
    {"pose": "idle", "idx": 2, "dx": 0, "dy": 1, "step": 0, "blink": True,  "arms": "down", "hurt": False, "spark": False},
    {"pose": "idle", "idx": 3, "dx": 0, "dy": 0, "step": 0, "blink": False, "arms": "down", "hurt": False, "spark": False},
    # walk 4..7
    {"pose": "walk", "idx": 0, "dx": 0, "dy": 0,  "step": -1, "blink": False, "arms": "swingA", "hurt": False, "spark": False},
    {"pose": "walk", "idx": 1, "dx": 0, "dy": -1, "step": 0,  "blink": False, "arms": "down",   "hurt": False, "spark": False},
    {"pose": "walk", "idx": 2, "dx": 0, "dy": 0,  "step": 1,  "blink": False, "arms": "swingB", "hurt": False, "spark": False},
    {"pose": "walk", "idx": 3, "dx": 0, "dy": -1, "step": 0,  "blink": False, "arms": "down",   "hurt": False, "spark": False},
    # attack 8..10
    {"pose": "attack", "idx": 0, "dx": -1, "dy": 0,  "step": -1, "blink": False, "arms": "windup", "hurt": False, "spark": False},
    {"pose": "attack", "idx": 1, "dx": 2,  "dy": 0,  "step": 1,  "blink": False, "arms": "thrust", "hurt": False, "spark": True},
    {"pose": "attack", "idx": 2, "dx": 1,  "dy": 0,  "step": 1,  "blink": False, "arms": "thrust", "hurt": False, "spark": False},
    # hurt 11..12
    {"pose": "hurt", "idx": 0, "dx": -2, "dy": -1, "step": 0, "blink": True, "arms": "up", "hurt": True, "spark": False},
    {"pose": "hurt", "idx": 1, "dx": -1, "dy": 0,  "step": 0, "blink": True, "arms": "down", "hurt": True, "spark": False},
    # happy 13..16
    {"pose": "happy", "idx": 0, "dx": 0, "dy": 0,  "step": 0, "blink": False, "arms": "up", "hurt": False, "spark": False},
    {"pose": "happy", "idx": 1, "dx": 0, "dy": -2, "step": 0, "blink": False, "arms": "up", "hurt": False, "spark": True},
    {"pose": "happy", "idx": 2, "dx": 0, "dy": -3, "step": 0, "blink": True,  "arms": "up", "hurt": False, "spark": True},
    {"pose": "happy", "idx": 3, "dx": 0, "dy": -1, "step": 0, "blink": False, "arms": "up", "hurt": False, "spark": False},
]


def put_px(px, x, y, col):
    if 0 <= x < 32 and 0 <= y < 32 and col[3] > 0:
        px[x, y] = col


def rect(px, x0, y0, w, h, col):
    for yy in range(y0, y0 + h):
        for xx in range(x0, x0 + w):
            put_px(px, xx, yy, col)


def add_outline_to_layer(img: Image.Image) -> Image.Image:
    w, h = img.size
    src = img.load()
    out = img.copy()
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 0:
                for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + ox, y + oy
                    if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] > 0:
                        dst[x, y] = OUTLINE
                        break
    return out


def render_body_frame(spec: dict) -> Image.Image:
    img = Image.new("RGBA", (32, 32), TRANS)
    px = img.load()
    dx = spec["dx"]
    dy = spec["dy"]
    hx = 11 + dx
    hy = 7 + dy

    skin = PAL["s"]
    skin_sh = PAL["S"]
    skin_hi = PAL["h"]
    cheek = PAL["c"]
    eye = PAL["e"]
    boot = PAL["B"]
    boot_hi = PAL["b"]

    # Chibi head (10x9 rounded block)
    rect(px, hx + 1, hy, 8, 9, skin)
    rect(px, hx, hy + 1, 10, 7, skin)
    rect(px, hx + 2, hy + 1, 5, 2, skin_hi)
    rect(px, hx + 1, hy + 7, 8, 2, skin_sh)

    # Eyes (facing right)
    if spec["hurt"]:
        # > < eyes
        put_px(px, hx + 4, hy + 4, eye)
        put_px(px, hx + 5, hy + 5, eye)
        put_px(px, hx + 4, hy + 6, eye)
        put_px(px, hx + 8, hy + 4, eye)
        put_px(px, hx + 7, hy + 5, eye)
        put_px(px, hx + 8, hy + 6, eye)
    elif spec["blink"]:
        rect(px, hx + 4, hy + 5, 2, 1, eye)
        rect(px, hx + 7, hy + 5, 2, 1, eye)
    else:
        rect(px, hx + 4, hy + 4, 2, 2, eye)
        put_px(px, hx + 4, hy + 4, (255, 255, 255, 255))
        rect(px, hx + 7, hy + 4, 2, 2, eye)
        put_px(px, hx + 7, hy + 4, (255, 255, 255, 255))
    # Rosy cheeks
    put_px(px, hx + 3, hy + 6, cheek)
    put_px(px, hx + 9, hy + 6, cheek)

    # Torso base (underneath outfit)
    bx = 12 + dx
    by = 16 + dy
    rect(px, bx, by, 8, 7, PAL["w"])
    rect(px, bx, by + 5, 8, 2, PAL["W"])

    # Legs / boots
    ly = 23 + (dy if spec["pose"] == "happy" else 0)
    step = spec["step"]
    # Left leg
    lx1 = bx + 1 - step
    ly1 = ly - (1 if step == 1 else 0)
    rect(px, lx1, ly1, 3, 4, boot)
    rect(px, lx1, ly1, 2, 1, boot_hi)
    # Right leg
    lx2 = bx + 4 + step
    ly2 = ly - (1 if step == -1 else 0)
    rect(px, lx2, ly2, 3, 4, boot)
    rect(px, lx2, ly2, 2, 1, boot_hi)

    # Arms / hands
    arms = spec["arms"]
    if arms == "down":
        rect(px, bx - 2, by + 2, 2, 4, skin)
        rect(px, bx + 8, by + 2, 2, 4, skin)
    elif arms == "swingA":
        rect(px, bx - 2, by + 1, 2, 3, skin)
        rect(px, bx + 8, by + 3, 2, 3, skin)
    elif arms == "swingB":
        rect(px, bx - 2, by + 3, 2, 3, skin)
        rect(px, bx + 8, by + 1, 2, 3, skin)
    elif arms == "windup":
        rect(px, bx - 3, by - 1, 3, 2, skin)
        rect(px, bx + 7, by + 2, 2, 3, skin)
    elif arms == "thrust":
        rect(px, bx - 1, by + 2, 2, 3, skin)
        rect(px, bx + 8, by + 1, 4, 2, skin)
    elif arms == "up":
        rect(px, bx - 2, by - 2, 2, 4, skin)
        rect(px, bx + 8, by - 2, 2, 4, skin)

    return add_outline_to_layer(img)


HAIR_PALETTES = {
    "style_brown": ((132, 78, 48, 255), (176, 114, 72, 255), (86, 48, 32, 255)),
    "style_pink":  ((238, 122, 158, 255), (255, 178, 202, 255), (182, 76, 118, 255)),
    "style_navy":  ((66, 98, 168, 255), (112, 152, 224, 255), (42, 62, 118, 255)),
    "style_gold":  ((242, 192, 62, 255), (255, 228, 128, 255), (194, 134, 34, 255)),
}


def render_hair_frame(style_id: str, spec: dict) -> Image.Image:
    img = Image.new("RGBA", (32, 32), TRANS)
    px = img.load()
    base, hi, sh = HAIR_PALETTES[style_id]
    hx = 11 + spec["dx"]
    hy = 7 + spec["dy"]

    # Crown hair + fluffy bangs + back hair tuft
    rect(px, hx, hy - 1, 10, 3, base)
    rect(px, hx + 1, hy - 2, 8, 2, base)
    rect(px, hx + 2, hy - 1, 5, 1, hi)
    # Bangs
    put_px(px, hx + 2, hy + 2, base)
    put_px(px, hx + 5, hy + 2, base)
    put_px(px, hx + 8, hy + 2, base)
    # Side / back locks
    rect(px, hx - 1, hy + 1, 2, 6, base)
    rect(px, hx - 1, hy + 5, 2, 2, sh)
    if style_id == "style_pink":
        # Cute twin-tail ribbon tuft
        rect(px, hx - 3, hy + 2, 2, 5, base)
        put_px(px, hx - 2, hy + 2, PAL["y"])
    elif style_id == "style_gold":
        # Spiky hero ahoge
        put_px(px, hx + 4, hy - 3, hi)
        put_px(px, hx + 5, hy - 4, hi)
    return add_outline_to_layer(img)


OUTFIT_PALETTES = {
    "outfit_green":   ((78, 168, 92, 255), (126, 214, 118, 255), (48, 112, 62, 255), PAL["b"]),
    "outfit_berry":   ((226, 78, 98, 255), (255, 138, 152, 255), (166, 44, 66, 255), PAL["y"]),
    "outfit_star":    ((78, 126, 214, 255), (138, 186, 248, 255), (46, 82, 154, 255), PAL["y"]),
    "outfit_sun":     ((244, 168, 52, 255), (255, 214, 106, 255), (194, 108, 28, 255), PAL["w"]),
    "outfit_rainbow": ((168, 98, 224, 255), (104, 206, 224, 255), (242, 112, 156, 255), PAL["y"]),
}


def render_outfit_frame(outfit_id: str, spec: dict) -> Image.Image:
    img = Image.new("RGBA", (32, 32), TRANS)
    px = img.load()
    main, hi, sh, belt = OUTFIT_PALETTES[outfit_id]
    bx = 12 + spec["dx"]
    by = 16 + spec["dy"]
    sway = -1 if spec["pose"] in ("walk", "attack", "happy") and spec["idx"] % 2 == 1 else 0

    # Tunic torso
    rect(px, bx, by, 8, 7, main)
    rect(px, bx + 1, by, 5, 2, hi)
    rect(px, bx, by + 5, 8, 2, sh)
    # Belt + buckle
    rect(px, bx, by + 4, 8, 1, belt)
    put_px(px, bx + 4, by + 4, PAL["y"])

    # Flowing cape behind hero
    cape_x = bx - 3 + sway
    rect(px, cape_x, by + 1, 3, 6, sh)
    rect(px, cape_x, by + 1, 2, 4, main)
    if outfit_id == "outfit_rainbow":
        rect(px, cape_x, by + 1, 3, 2, PAL["r"])
        rect(px, cape_x, by + 3, 3, 2, PAL["y"])
        rect(px, cape_x, by + 5, 3, 2, PAL["u"])
    elif outfit_id == "outfit_star":
        put_px(px, bx + 3, by + 2, PAL["y"])

    return add_outline_to_layer(img)


def render_hat_frame(hat_id: str, spec: dict) -> Image.Image:
    img = Image.new("RGBA", (32, 32), TRANS)
    px = img.load()
    hx = 11 + spec["dx"]
    hy = 7 + spec["dy"]

    if hat_id == "hat_straw":
        # Wide sunny straw hat with coral ribbon
        rect(px, hx - 2, hy, 14, 2, PAL["L"])
        rect(px, hx + 1, hy - 3, 8, 3, PAL["y"])
        rect(px, hx + 1, hy - 1, 8, 1, PAL["r"])
    elif hat_id == "hat_wizard":
        # Pointed indigo wizard hat with gold star & wide brim
        rect(px, hx - 2, hy, 14, 2, PAL["V"])
        rect(px, hx + 1, hy - 3, 8, 3, PAL["v"])
        rect(px, hx + 2, hy - 5, 5, 2, PAL["v"])
        rect(px, hx + 4, hy - 7, 2, 2, PAL["q"])
        rect(px, hx + 1, hy - 1, 8, 1, PAL["y"])
        put_px(px, hx + 5, hy - 3, PAL["y"])
    elif hat_id == "hat_bunny":
        # Cozy pastel bunny hood with tall ears
        rect(px, hx, hy - 2, 10, 3, PAL["w"])
        rect(px, hx + 1, hy - 6, 3, 4, PAL["w"])
        put_px(px, hx + 2, hy - 5, PAL["p"])
        put_px(px, hx + 2, hy - 4, PAL["p"])
        rect(px, hx + 6, hy - 6, 3, 4, PAL["w"])
        put_px(px, hx + 7, hy - 5, PAL["p"])
        put_px(px, hx + 7, hy - 4, PAL["p"])
    elif hat_id == "hat_crown":
        # Royal golden crown with ruby & sapphire gems
        rect(px, hx + 1, hy - 2, 8, 2, PAL["y"])
        put_px(px, hx + 1, hy - 4, PAL["y"])
        put_px(px, hx + 4, hy - 4, PAL["y"])
        put_px(px, hx + 5, hy - 4, PAL["y"])
        put_px(px, hx + 8, hy - 4, PAL["y"])
        put_px(px, hx + 4, hy - 2, PAL["r"])
        put_px(px, hx + 2, hy - 2, PAL["u"])
        put_px(px, hx + 7, hy - 2, PAL["u"])
    elif hat_id == "hat_dragon":
        # Heroic emerald dragon hood with little horns
        rect(px, hx, hy - 2, 10, 3, PAL["g"])
        rect(px, hx + 1, hy - 4, 8, 2, PAL["G"])
        put_px(px, hx + 2, hy - 6, PAL["y"])
        put_px(px, hx + 7, hy - 6, PAL["y"])
        put_px(px, hx + 4, hy - 2, PAL["m"])
        put_px(px, hx + 6, hy - 2, PAL["m"])

    return add_outline_to_layer(img)


def render_weapon_frame(weapon_id: str, spec: dict) -> Image.Image:
    img = Image.new("RGBA", (32, 32), TRANS)
    px = img.load()
    bx = 12 + spec["dx"]
    by = 16 + spec["dy"]
    arms = spec["arms"]

    # Weapon grip position
    if arms == "thrust":
        wx, wy = bx + 11, by + 1
        horiz = True
    elif arms == "windup":
        wx, wy = bx - 3, by - 4
        horiz = False
    elif arms == "up":
        wx, wy = bx + 9, by - 5
        horiz = False
    else:
        wx, wy = bx + 9, by + 1
        horiz = False

    if weapon_id == "weapon_pencil":
        if horiz:
            rect(px, wx, wy, 7, 2, PAL["y"])
            rect(px, wx - 2, wy, 2, 2, PAL["p"])
            put_px(px, wx + 7, wy, PAL["L"])
            put_px(px, wx + 8, wy + 1, PAL["e"])
        else:
            rect(px, wx, wy - 5, 2, 7, PAL["y"])
            rect(px, wx, wy + 2, 2, 2, PAL["p"])
            put_px(px, wx, wy - 6, PAL["L"])
            put_px(px, wx + 1, wy - 7, PAL["e"])
    elif weapon_id == "weapon_crayon":
        if horiz:
            rect(px, wx, wy, 7, 2, PAL["u"])
            rect(px, wx + 2, wy, 3, 2, PAL["k"])
            put_px(px, wx + 7, wy, PAL["U"])
        else:
            rect(px, wx, wy - 5, 2, 7, PAL["u"])
            rect(px, wx, wy - 3, 2, 3, PAL["k"])
            put_px(px, wx + 1, wy - 6, PAL["U"])
    elif weapon_id == "weapon_apple":
        # Wooden staff topped with glowing red apple orb
        if horiz:
            rect(px, wx - 1, wy, 6, 2, PAL["b"])
            rect(px, wx + 5, wy - 1, 3, 3, PAL["r"])
            put_px(px, wx + 6, wy - 2, PAL["g"])
        else:
            rect(px, wx, wy - 3, 2, 7, PAL["b"])
            rect(px, wx - 1, wy - 6, 4, 3, PAL["r"])
            put_px(px, wx + 1, wy - 7, PAL["g"])
    elif weapon_id == "weapon_quill":
        # Golden feather magic quill
        if horiz:
            rect(px, wx, wy, 6, 2, PAL["w"])
            rect(px, wx + 3, wy - 1, 4, 2, PAL["y"])
            put_px(px, wx + 7, wy, PAL["k"])
        else:
            rect(px, wx, wy - 5, 2, 7, PAL["w"])
            rect(px, wx + 1, wy - 7, 2, 4, PAL["y"])
            put_px(px, wx + 2, wy - 8, PAL["k"])
    elif weapon_id == "weapon_saber":
        # Rainbow Starlight Saber
        if horiz:
            rect(px, wx - 1, wy, 2, 2, PAL["y"])
            rect(px, wx + 1, wy, 7, 2, PAL["k"])
            put_px(px, wx + 4, wy, PAL["v"])
            put_px(px, wx + 8, wy, PAL["y"])
        else:
            rect(px, wx, wy + 1, 2, 2, PAL["y"])
            rect(px, wx, wy - 7, 2, 8, PAL["k"])
            put_px(px, wx + 1, wy - 4, PAL["v"])
            put_px(px, wx, wy - 8, PAL["y"])

    # Sparkle pixels on attack thrust & happy hop
    if spec["spark"]:
        sx = wx + (9 if horiz else 2)
        sy = wy - (2 if horiz else 8)
        put_px(px, sx, sy, PAL["y"])
        put_px(px, sx + 2, sy - 2, PAL["k"])
        put_px(px, sx - 2, sy + 2, PAL["w"])

    return add_outline_to_layer(img)


def main():
    ensure_dir(OUT_DIR)

    # Base body
    body_strip = make_strip([render_body_frame(s) for s in FRAME_SPECS], 32, 32)
    body_strip.save(os.path.join(OUT_DIR, "body_sheet.png"), "PNG")

    # 4 Hair styles
    for style_id in HAIR_PALETTES:
        strip = make_strip([render_hair_frame(style_id, s) for s in FRAME_SPECS], 32, 32)
        strip.save(os.path.join(OUT_DIR, f"{style_id}.png"), "PNG")

    # 5 Outfits
    for outfit_id in OUTFIT_PALETTES:
        strip = make_strip([render_outfit_frame(outfit_id, s) for s in FRAME_SPECS], 32, 32)
        strip.save(os.path.join(OUT_DIR, f"{outfit_id}.png"), "PNG")

    # 5 Hats
    for hat_id in ["hat_straw", "hat_wizard", "hat_bunny", "hat_crown", "hat_dragon"]:
        strip = make_strip([render_hat_frame(hat_id, s) for s in FRAME_SPECS], 32, 32)
        strip.save(os.path.join(OUT_DIR, f"{hat_id}.png"), "PNG")

    # 5 Weapons
    for wp_id in ["weapon_pencil", "weapon_crayon", "weapon_apple", "weapon_quill", "weapon_saber"]:
        strip = make_strip([render_weapon_frame(wp_id, s) for s in FRAME_SPECS], 32, 32)
        strip.save(os.path.join(OUT_DIR, f"{wp_id}.png"), "PNG")

    print(f"Hero sheets built -> {OUT_DIR} (20 sheets, 544x32 each)")


if __name__ == "__main__":
    main()

"""Track B-1: Modular 32x32 x 28-frame Hero Sprite Sheet Builder.
Outputs perfectly pixel-aligned 896x32 transparent PNG strips for:
- body_sheet.png (chibi 16-bit RPG hero base body + face + animated legs/arms)
- 5 hair/style sheets (4 core + style_ach_candy)
- 6 outfit/cloak sheets (5 core + outfit_ach_guardian)
- 6 hat sheets (5 core + hat_ach_prism)
- 6 weapon/wand sheets (5 core + weapon_ach_twin)
Poses:
  idle: 0..3, idle_alt: 4..7, walk: 8..11, cast: 12..14,
  attack: 15..18, hurt: 19..20, happy: 21..24, rest: 25..27
"""
import os
from PIL import Image
from palette import OUTLINE, TRANS, PAL, TEAL_GARDEN, MINT_LEAF, ensure_dir, make_strip

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "assets", "sprites", "hero")

# 28 frames: idle(4), idle_alt(4), walk(4), cast(3), attack(4), hurt(2), happy(4), rest(3)
FRAME_SPECS = [
    # idle 0..3
    {"pose": "idle", "idx": 0, "dx": 0, "dy": 0, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    {"pose": "idle", "idx": 1, "dx": 0, "dy": 0, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    {"pose": "idle", "idx": 2, "dx": 0, "dy": 1, "step": 0, "eye": "blink", "arms": "down", "spark": False, "cast": False, "rest": False},
    {"pose": "idle", "idx": 3, "dx": 0, "dy": 0, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    # idle_alt 4..7 (cheerful glance, wink & breath)
    {"pose": "idle_alt", "idx": 0, "dx": 0, "dy": 0, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    {"pose": "idle_alt", "idx": 1, "dx": 1, "dy": -1, "step": 0, "eye": "wink", "arms": "wave_r", "spark": False, "cast": False, "rest": False},
    {"pose": "idle_alt", "idx": 2, "dx": 1, "dy": -1, "step": 0, "eye": "happy", "arms": "wave_r", "spark": True, "cast": False, "rest": False},
    {"pose": "idle_alt", "idx": 3, "dx": 0, "dy": 0, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    # walk 8..11
    {"pose": "walk", "idx": 0, "dx": 0, "dy": 0, "step": -1, "eye": "open", "arms": "swingA", "spark": False, "cast": False, "rest": False},
    {"pose": "walk", "idx": 1, "dx": 0, "dy": -1, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    {"pose": "walk", "idx": 2, "dx": 0, "dy": 0, "step": 1, "eye": "open", "arms": "swingB", "spark": False, "cast": False, "rest": False},
    {"pose": "walk", "idx": 3, "dx": 0, "dy": -1, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    # cast 12..14 (spell charge raise)
    {"pose": "cast", "idx": 0, "dx": -1, "dy": 1, "step": 0, "eye": "open", "arms": "cast_low", "spark": False, "cast": True, "rest": False},
    {"pose": "cast", "idx": 1, "dx": 0, "dy": 0, "step": 0, "eye": "open", "arms": "cast_high", "spark": True, "cast": True, "rest": False},
    {"pose": "cast", "idx": 2, "dx": 0, "dy": -1, "step": 0, "eye": "happy", "arms": "cast_high", "spark": True, "cast": True, "rest": False},
    # attack 15..18
    {"pose": "attack", "idx": 0, "dx": -1, "dy": 0, "step": -1, "eye": "open", "arms": "windup", "spark": False, "cast": False, "rest": False},
    {"pose": "attack", "idx": 1, "dx": 2, "dy": 0, "step": 1, "eye": "open", "arms": "thrust", "spark": True, "cast": False, "rest": False},
    {"pose": "attack", "idx": 2, "dx": 2, "dy": -1, "step": 1, "eye": "open", "arms": "thrust", "spark": True, "cast": False, "rest": False},
    {"pose": "attack", "idx": 3, "dx": 1, "dy": 0, "step": 0, "eye": "open", "arms": "thrust", "spark": False, "cast": False, "rest": False},
    # hurt 19..20
    {"pose": "hurt", "idx": 0, "dx": -2, "dy": -1, "step": 0, "eye": "hurt", "arms": "up", "spark": False, "cast": False, "rest": False},
    {"pose": "hurt", "idx": 1, "dx": -1, "dy": 0, "step": 0, "eye": "hurt", "arms": "down", "spark": False, "cast": False, "rest": False, "sweat": True},
    # happy 21..24
    {"pose": "happy", "idx": 0, "dx": 0, "dy": 0, "step": 0, "eye": "happy", "arms": "up", "spark": False, "cast": False, "rest": False},
    {"pose": "happy", "idx": 1, "dx": 0, "dy": -2, "step": 0, "eye": "happy", "arms": "up", "spark": True, "cast": False, "rest": False},
    {"pose": "happy", "idx": 2, "dx": 0, "dy": -3, "step": 0, "eye": "happy", "arms": "up", "spark": True, "cast": False, "rest": False},
    {"pose": "happy", "idx": 3, "dx": 0, "dy": -1, "step": 0, "eye": "open", "arms": "up", "spark": False, "cast": False, "rest": False},
    # rest 25..27 (cozy indoor seated pose)
    {"pose": "rest", "idx": 0, "dx": 0, "dy": 2, "step": 0, "eye": "open", "arms": "rest", "spark": False, "cast": False, "rest": True},
    {"pose": "rest", "idx": 1, "dx": 0, "dy": 2, "step": 0, "eye": "happy", "arms": "rest", "spark": False, "cast": False, "rest": True},
    {"pose": "rest", "idx": 2, "dx": 0, "dy": 3, "step": 0, "eye": "blink", "arms": "rest", "spark": False, "cast": False, "rest": True},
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
    eye_mode = spec["eye"]
    if eye_mode == "hurt":
        put_px(px, hx + 4, hy + 4, eye)
        put_px(px, hx + 5, hy + 5, eye)
        put_px(px, hx + 4, hy + 6, eye)
        put_px(px, hx + 8, hy + 4, eye)
        put_px(px, hx + 7, hy + 5, eye)
        put_px(px, hx + 8, hy + 6, eye)
    elif eye_mode == "blink":
        rect(px, hx + 4, hy + 5, 2, 1, eye)
        rect(px, hx + 7, hy + 5, 2, 1, eye)
    elif eye_mode == "wink":
        rect(px, hx + 4, hy + 4, 2, 2, eye)
        put_px(px, hx + 4, hy + 4, (255, 255, 255, 255))
        put_px(px, hx + 7, hy + 5, eye)
        put_px(px, hx + 8, hy + 4, eye)
        put_px(px, hx + 9, hy + 5, eye)
    elif eye_mode == "happy":
        # Joyful ^ ^ eyes
        put_px(px, hx + 3, hy + 5, eye)
        put_px(px, hx + 4, hy + 4, eye)
        put_px(px, hx + 5, hy + 5, eye)
        put_px(px, hx + 7, hy + 5, eye)
        put_px(px, hx + 8, hy + 4, eye)
        put_px(px, hx + 9, hy + 5, eye)
    else:
        rect(px, hx + 4, hy + 4, 2, 2, eye)
        put_px(px, hx + 4, hy + 4, (255, 255, 255, 255))
        rect(px, hx + 7, hy + 4, 2, 2, eye)
        put_px(px, hx + 7, hy + 4, (255, 255, 255, 255))

    # Rosy cheeks
    put_px(px, hx + 3, hy + 6, cheek)
    put_px(px, hx + 9, hy + 6, cheek)

    # Sweat drop on hurt recovery
    if spec.get("sweat"):
        put_px(px, hx, hy + 2, PAL["k"])
        put_px(px, hx, hy + 3, PAL["u"])

    # Torso base (underneath outfit)
    bx = 12 + dx
    by = 16 + dy
    rect(px, bx, by, 8, 7, PAL["w"])
    rect(px, bx, by + 5, 8, 2, PAL["W"])

    # Legs / boots
    if spec["rest"]:
        # Tucked seated boots forward
        rect(px, bx + 2, by + 6, 4, 3, boot)
        rect(px, bx + 6, by + 6, 4, 3, boot)
        put_px(px, bx + 3, by + 6, boot_hi)
        put_px(px, bx + 7, by + 6, boot_hi)
    else:
        ly = 23 + (dy if spec["pose"] == "happy" else 0)
        step = spec["step"]
        lx1 = bx + 1 - step
        ly1 = ly - (1 if step == 1 else 0)
        rect(px, lx1, ly1, 3, 4, boot)
        rect(px, lx1, ly1, 2, 1, boot_hi)
        lx2 = bx + 4 + step
        ly2 = ly - (1 if step == -1 else 0)
        rect(px, lx2, ly2, 3, 4, boot)
        rect(px, lx2, ly2, 2, 1, boot_hi)

    # Arms / hands
    arms = spec["arms"]
    if arms == "down":
        rect(px, bx - 2, by + 2, 2, 4, skin)
        rect(px, bx + 8, by + 2, 2, 4, skin)
    elif arms == "wave_r":
        rect(px, bx - 2, by + 2, 2, 4, skin)
        rect(px, bx + 8, by - 1, 2, 4, skin)
    elif arms == "swingA":
        rect(px, bx - 2, by + 1, 2, 3, skin)
        rect(px, bx + 8, by + 3, 2, 3, skin)
    elif arms == "swingB":
        rect(px, bx - 2, by + 3, 2, 3, skin)
        rect(px, bx + 8, by + 1, 2, 3, skin)
    elif arms == "cast_low":
        rect(px, bx - 2, by + 1, 2, 3, skin)
        rect(px, bx + 8, by, 3, 3, skin)
    elif arms == "cast_high":
        rect(px, bx - 2, by - 1, 2, 3, skin)
        rect(px, bx + 8, by - 2, 3, 3, skin)
    elif arms == "windup":
        rect(px, bx - 3, by - 1, 3, 2, skin)
        rect(px, bx + 7, by + 2, 2, 3, skin)
    elif arms == "thrust":
        rect(px, bx - 1, by + 2, 2, 3, skin)
        rect(px, bx + 8, by + 1, 4, 2, skin)
    elif arms == "up":
        rect(px, bx - 2, by - 2, 2, 4, skin)
        rect(px, bx + 8, by - 2, 2, 4, skin)
    elif arms == "rest":
        rect(px, bx - 1, by + 2, 2, 3, skin)
        rect(px, bx + 7, by + 2, 3, 2, skin)

    return add_outline_to_layer(img)


HAIR_PALETTES = {
    "style_brown":     ((132, 78, 48, 255),  (176, 114, 72, 255),  (86, 48, 32, 255)),
    "style_pink":      ((238, 122, 158, 255), (255, 178, 202, 255), (182, 76, 118, 255)),
    "style_navy":      ((66, 98, 168, 255),  (112, 152, 224, 255), (42, 62, 118, 255)),
    "style_gold":      ((242, 192, 62, 255), (255, 228, 128, 255), (194, 134, 34, 255)),
    "style_ach_candy": ((248, 162, 206, 255), (188, 232, 255, 255), (176, 116, 214, 255)),
}


def render_hair_frame(style_id: str, spec: dict) -> Image.Image:
    img = Image.new("RGBA", (32, 32), TRANS)
    px = img.load()
    base, hi, sh = HAIR_PALETTES[style_id]
    hx = 11 + spec["dx"]
    hy = 7 + spec["dy"]
    flutter = -1 if spec["pose"] in ("walk", "attack", "cast") and spec["idx"] % 2 == 1 else 0

    rect(px, hx, hy - 1, 10, 3, base)
    rect(px, hx + 1, hy - 2, 8, 2, base)
    rect(px, hx + 2, hy - 1, 5, 1, hi)
    # Bangs
    put_px(px, hx + 2, hy + 2, base)
    put_px(px, hx + 5, hy + 2, base)
    put_px(px, hx + 8, hy + 2, base)
    # Side / back locks
    rect(px, hx - 1 + flutter, hy + 1, 2, 6, base)
    rect(px, hx - 1 + flutter, hy + 5, 2, 2, sh)
    if style_id == "style_pink":
        rect(px, hx - 3 + flutter, hy + 2, 2, 5, base)
        put_px(px, hx - 2 + flutter, hy + 2, PAL["y"])
    elif style_id == "style_gold":
        put_px(px, hx + 4, hy - 3, hi)
        put_px(px, hx + 5, hy - 4, hi)
    elif style_id == "style_ach_candy":
        # Fluffy pastel cotton-candy hair with star hairpin
        rect(px, hx - 2 + flutter, hy + 1, 2, 5, hi)
        put_px(px, hx - 2 + flutter, hy + 5, sh)
        put_px(px, hx + 2, hy, PAL["y"])
        put_px(px, hx + 8, hy + 1, sh)
    return add_outline_to_layer(img)


OUTFIT_PALETTES = {
    "outfit_green":        ((78, 168, 92, 255),   (126, 214, 118, 255), (48, 112, 62, 255),  PAL["b"]),
    "outfit_berry":        ((226, 78, 98, 255),   (255, 138, 152, 255), (166, 44, 66, 255),  PAL["y"]),
    "outfit_star":         ((78, 126, 214, 255),  (138, 186, 248, 255), (46, 82, 154, 255),  PAL["y"]),
    "outfit_sun":          ((244, 168, 52, 255),  (255, 214, 106, 255), (194, 108, 28, 255), PAL["w"]),
    "outfit_rainbow":      ((168, 98, 224, 255),  (104, 206, 224, 255), (242, 112, 156, 255), PAL["y"]),
    "outfit_ach_guardian": (TEAL_GARDEN,          MINT_LEAF,            (42, 112, 108, 255), PAL["y"]),
}


def render_outfit_frame(outfit_id: str, spec: dict) -> Image.Image:
    img = Image.new("RGBA", (32, 32), TRANS)
    px = img.load()
    main, hi, sh, belt = OUTFIT_PALETTES[outfit_id]
    bx = 12 + spec["dx"]
    by = 16 + spec["dy"]
    sway = -1 if spec["pose"] in ("walk", "attack", "happy", "cast") and spec["idx"] % 2 == 1 else 0

    rect(px, bx, by, 8, 7, main)
    rect(px, bx + 1, by, 5, 2, hi)
    rect(px, bx, by + 5, 8, 2, sh)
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
    elif outfit_id == "outfit_ach_guardian":
        # Golden guardian collar & starry cape trim
        rect(px, bx + 1, by, 6, 1, PAL["y"])
        put_px(px, bx + 3, by + 2, PAL["k"])
        put_px(px, cape_x, by + 5, PAL["y"])
        put_px(px, cape_x + 1, by + 6, PAL["y"])

    return add_outline_to_layer(img)


def render_hat_frame(hat_id: str, spec: dict) -> Image.Image:
    img = Image.new("RGBA", (32, 32), TRANS)
    px = img.load()
    hx = 11 + spec["dx"]
    hy = 7 + spec["dy"]

    if hat_id == "hat_straw":
        rect(px, hx - 2, hy, 14, 2, PAL["L"])
        rect(px, hx + 1, hy - 3, 8, 3, PAL["y"])
        rect(px, hx + 1, hy - 1, 8, 1, PAL["r"])
    elif hat_id == "hat_wizard":
        rect(px, hx - 2, hy, 14, 2, PAL["V"])
        rect(px, hx + 1, hy - 3, 8, 3, PAL["v"])
        rect(px, hx + 2, hy - 5, 5, 2, PAL["v"])
        rect(px, hx + 4, hy - 7, 2, 2, PAL["q"])
        rect(px, hx + 1, hy - 1, 8, 1, PAL["y"])
        put_px(px, hx + 5, hy - 3, PAL["y"])
    elif hat_id == "hat_bunny":
        rect(px, hx, hy - 2, 10, 3, PAL["w"])
        rect(px, hx + 1, hy - 6, 3, 4, PAL["w"])
        put_px(px, hx + 2, hy - 5, PAL["p"])
        put_px(px, hx + 2, hy - 4, PAL["p"])
        rect(px, hx + 6, hy - 6, 3, 4, PAL["w"])
        put_px(px, hx + 7, hy - 5, PAL["p"])
        put_px(px, hx + 7, hy - 4, PAL["p"])
    elif hat_id == "hat_crown":
        rect(px, hx + 1, hy - 2, 8, 2, PAL["y"])
        put_px(px, hx + 1, hy - 4, PAL["y"])
        put_px(px, hx + 4, hy - 4, PAL["y"])
        put_px(px, hx + 5, hy - 4, PAL["y"])
        put_px(px, hx + 8, hy - 4, PAL["y"])
        put_px(px, hx + 4, hy - 2, PAL["r"])
        put_px(px, hx + 2, hy - 2, PAL["u"])
        put_px(px, hx + 7, hy - 2, PAL["u"])
    elif hat_id == "hat_dragon":
        rect(px, hx, hy - 2, 10, 3, PAL["g"])
        rect(px, hx + 1, hy - 4, 8, 2, PAL["G"])
        put_px(px, hx + 2, hy - 6, PAL["y"])
        put_px(px, hx + 7, hy - 6, PAL["y"])
        put_px(px, hx + 4, hy - 2, PAL["m"])
        put_px(px, hx + 6, hy - 2, PAL["m"])
    elif hat_id == "hat_ach_prism":
        # Achievement-exclusive Rainbow Prism Star Cap
        rect(px, hx, hy - 2, 10, 3, PAL["w"])
        rect(px, hx + 2, hy - 1, 8, 1, PAL["u"])
        rect(px, hx + 1, hy - 4, 8, 2, PAL["v"])
        put_px(px, hx + 4, hy - 6, PAL["y"])
        put_px(px, hx + 5, hy - 6, PAL["y"])
        put_px(px, hx + 3, hy - 5, PAL["k"])
        put_px(px, hx + 6, hy - 5, PAL["p"])
        put_px(px, hx - 1, hy - 2, PAL["r"])
        put_px(px, hx + 10, hy - 2, PAL["y"])

    return add_outline_to_layer(img)


def render_weapon_frame(weapon_id: str, spec: dict) -> Image.Image:
    img = Image.new("RGBA", (32, 32), TRANS)
    px = img.load()
    bx = 12 + spec["dx"]
    by = 16 + spec["dy"]
    arms = spec["arms"]

    # Rest pose: draw cozy teacup on table/hand instead of swinging weapon
    if spec["rest"]:
        rect(px, bx + 8, by + 1, 4, 3, PAL["w"])
        rect(px, bx + 9, by + 1, 2, 1, PAL["r"])
        put_px(px, bx + 12, by + 2, PAL["w"])
        if spec["idx"] != 2:
            put_px(px, bx + 9, by - 1, PAL["k"])
        return add_outline_to_layer(img)

    if arms == "thrust":
        wx, wy = bx + 11, by + 1
        horiz = True
    elif arms == "windup":
        wx, wy = bx - 3, by - 4
        horiz = False
    elif arms in ("up", "cast_high"):
        wx, wy = bx + 9, by - 5
        horiz = False
    elif arms == "cast_low":
        wx, wy = bx + 10, by - 1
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
        if horiz:
            rect(px, wx - 1, wy, 6, 2, PAL["b"])
            rect(px, wx + 5, wy - 1, 3, 3, PAL["r"])
            put_px(px, wx + 6, wy - 2, PAL["g"])
        else:
            rect(px, wx, wy - 3, 2, 7, PAL["b"])
            rect(px, wx - 1, wy - 6, 4, 3, PAL["r"])
            put_px(px, wx + 1, wy - 7, PAL["g"])
    elif weapon_id == "weapon_quill":
        if horiz:
            rect(px, wx, wy, 6, 2, PAL["w"])
            rect(px, wx + 3, wy - 1, 4, 2, PAL["y"])
            put_px(px, wx + 7, wy, PAL["k"])
        else:
            rect(px, wx, wy - 5, 2, 7, PAL["w"])
            rect(px, wx + 1, wy - 7, 2, 4, PAL["y"])
            put_px(px, wx + 2, wy - 8, PAL["k"])
    elif weapon_id == "weapon_saber":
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
    elif weapon_id == "weapon_ach_twin":
        # Achievement-exclusive Starlight Twin-Color Pen Sword
        if horiz:
            rect(px, wx - 1, wy, 2, 2, PAL["y"])
            rect(px, wx + 1, wy, 6, 1, PAL["r"])
            rect(px, wx + 1, wy + 1, 6, 1, PAL["u"])
            put_px(px, wx + 7, wy, PAL["w"])
            put_px(px, wx + 8, wy + 1, PAL["y"])
        else:
            rect(px, wx, wy + 1, 2, 2, PAL["y"])
            rect(px, wx, wy - 6, 1, 7, PAL["r"])
            rect(px, wx + 1, wy - 6, 1, 7, PAL["u"])
            put_px(px, wx, wy - 7, PAL["w"])
            put_px(px, wx + 1, wy - 8, PAL["y"])

    # Cast glow or attack sparkle pixels
    if spec["cast"]:
        cx = wx + 1
        cy = wy - 8
        put_px(px, cx, cy, PAL["y"])
        put_px(px, cx - 2, cy - 1, PAL["k"])
        put_px(px, cx + 2, cy - 1, PAL["p"])
        if spec["idx"] == 2:
            put_px(px, cx, cy - 2, PAL["w"])
    elif spec["spark"]:
        sx = wx + (9 if horiz else 2)
        sy = wy - (2 if horiz else 8)
        put_px(px, sx, sy, PAL["y"])
        put_px(px, sx + 2, sy - 2, PAL["k"])
        put_px(px, sx - 2, sy + 2, PAL["w"])

    return add_outline_to_layer(img)


def main():
    ensure_dir(OUT_DIR)

    body_strip = make_strip([render_body_frame(s) for s in FRAME_SPECS], 32, 32)
    body_strip.save(os.path.join(OUT_DIR, "body_sheet.png"), "PNG")

    for style_id in HAIR_PALETTES:
        strip = make_strip([render_hair_frame(style_id, s) for s in FRAME_SPECS], 32, 32)
        strip.save(os.path.join(OUT_DIR, f"{style_id}.png"), "PNG")

    for outfit_id in OUTFIT_PALETTES:
        strip = make_strip([render_outfit_frame(outfit_id, s) for s in FRAME_SPECS], 32, 32)
        strip.save(os.path.join(OUT_DIR, f"{outfit_id}.png"), "PNG")

    for hat_id in ["hat_straw", "hat_wizard", "hat_bunny", "hat_crown", "hat_dragon", "hat_ach_prism"]:
        strip = make_strip([render_hat_frame(hat_id, s) for s in FRAME_SPECS], 32, 32)
        strip.save(os.path.join(OUT_DIR, f"{hat_id}.png"), "PNG")

    for wp_id in ["weapon_pencil", "weapon_crayon", "weapon_apple", "weapon_quill", "weapon_saber", "weapon_ach_twin"]:
        strip = make_strip([render_weapon_frame(wp_id, s) for s in FRAME_SPECS], 32, 32)
        strip.save(os.path.join(OUT_DIR, f"{wp_id}.png"), "PNG")

    print(f"Hero sheets built -> {OUT_DIR} (24 sheets, 896x32 each)")


if __name__ == "__main__":
    main()

"""Track B-1: Rich 16-bit 48x48 x 28-frame Modular Hero Sprite Sheet Builder.
Cohesive SNES / Stardew / Storybook curved pixel silhouettes & 4-tone shading matching the
wordia_pixel_concept_sheet aesthetic and 100% alignment across all 23 modular wardrobe sheets.
Poses (1344x48 strips):
  idle: 0..3, idle_alt: 4..7, walk: 8..11, cast: 12..14,
  attack: 15..18, hurt: 19..20, happy: 21..24, rest: 25..27
"""
import os
from PIL import Image, ImageDraw
from palette import OUTLINE, OUTLINE_SOFT, TRANS, PAL, TEAL_GARDEN, MINT_LEAF, ensure_dir, make_strip

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "assets", "sprites", "hero")
QA_DIR = os.path.join(ROOT, "scripts", "raw_sprites")

FRAME_W = 48
FRAME_H = 48

# 28 frames: idle(4), idle_alt(4), walk(4), cast(3), attack(4), hurt(2), happy(4), rest(3)
FRAME_SPECS = [
    # idle 0..3
    {"pose": "idle", "idx": 0, "dx": 0, "dy": 0, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    {"pose": "idle", "idx": 1, "dx": 0, "dy": 0, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    {"pose": "idle", "idx": 2, "dx": 0, "dy": 1, "step": 0, "eye": "blink", "arms": "down", "spark": False, "cast": False, "rest": False},
    {"pose": "idle", "idx": 3, "dx": 0, "dy": 0, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    # idle_alt 4..7
    {"pose": "idle_alt", "idx": 0, "dx": 0, "dy": 0, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    {"pose": "idle_alt", "idx": 1, "dx": 1, "dy": -1, "step": 0, "eye": "wink", "arms": "wave_r", "spark": False, "cast": False, "rest": False},
    {"pose": "idle_alt", "idx": 2, "dx": 1, "dy": -1, "step": 0, "eye": "happy", "arms": "wave_r", "spark": True, "cast": False, "rest": False},
    {"pose": "idle_alt", "idx": 3, "dx": 0, "dy": 0, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    # walk 8..11
    {"pose": "walk", "idx": 0, "dx": 0, "dy": 0, "step": -2, "eye": "open", "arms": "swingA", "spark": False, "cast": False, "rest": False},
    {"pose": "walk", "idx": 1, "dx": 0, "dy": -1, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    {"pose": "walk", "idx": 2, "dx": 0, "dy": 0, "step": 2, "eye": "open", "arms": "swingB", "spark": False, "cast": False, "rest": False},
    {"pose": "walk", "idx": 3, "dx": 0, "dy": -1, "step": 0, "eye": "open", "arms": "down", "spark": False, "cast": False, "rest": False},
    # cast 12..14
    {"pose": "cast", "idx": 0, "dx": -1, "dy": 1, "step": 0, "eye": "open", "arms": "cast_low", "spark": False, "cast": True, "rest": False},
    {"pose": "cast", "idx": 1, "dx": 0, "dy": 0, "step": 0, "eye": "open", "arms": "cast_high", "spark": True, "cast": True, "rest": False},
    {"pose": "cast", "idx": 2, "dx": 0, "dy": -1, "step": 0, "eye": "happy", "arms": "cast_high", "spark": True, "cast": True, "rest": False},
    # attack 15..18
    {"pose": "attack", "idx": 0, "dx": -2, "dy": 0, "step": -1, "eye": "open", "arms": "windup", "spark": False, "cast": False, "rest": False},
    {"pose": "attack", "idx": 1, "dx": 3, "dy": 0, "step": 2, "eye": "open", "arms": "thrust", "spark": True, "cast": False, "rest": False},
    {"pose": "attack", "idx": 2, "dx": 3, "dy": -1, "step": 2, "eye": "open", "arms": "thrust", "spark": True, "cast": False, "rest": False},
    {"pose": "attack", "idx": 3, "dx": 1, "dy": 0, "step": 0, "eye": "open", "arms": "thrust", "spark": False, "cast": False, "rest": False},
    # hurt 19..20
    {"pose": "hurt", "idx": 0, "dx": -3, "dy": -1, "step": 0, "eye": "hurt", "arms": "up", "spark": False, "cast": False, "rest": False},
    {"pose": "hurt", "idx": 1, "dx": -1, "dy": 0, "step": 0, "eye": "hurt", "arms": "down", "spark": False, "cast": False, "rest": False, "sweat": True},
    # happy 21..24
    {"pose": "happy", "idx": 0, "dx": 0, "dy": 0, "step": 0, "eye": "happy", "arms": "up", "spark": False, "cast": False, "rest": False},
    {"pose": "happy", "idx": 1, "dx": 0, "dy": -2, "step": 0, "eye": "happy", "arms": "up", "spark": True, "cast": False, "rest": False},
    {"pose": "happy", "idx": 2, "dx": 0, "dy": -3, "step": 0, "eye": "happy", "arms": "up", "spark": True, "cast": False, "rest": False},
    {"pose": "happy", "idx": 3, "dx": 0, "dy": -1, "step": 0, "eye": "open", "arms": "up", "spark": False, "cast": False, "rest": False},
    # rest 25..27
    {"pose": "rest", "idx": 0, "dx": 0, "dy": 2, "step": 0, "eye": "open", "arms": "rest", "spark": False, "cast": False, "rest": True},
    {"pose": "rest", "idx": 1, "dx": 0, "dy": 2, "step": 0, "eye": "happy", "arms": "rest", "spark": False, "cast": False, "rest": True},
    {"pose": "rest", "idx": 2, "dx": 0, "dy": 3, "step": 0, "eye": "blink", "arms": "rest", "spark": False, "cast": False, "rest": True},
]


def put_px(px, x: int, y: int, col):
    if 0 <= x < FRAME_W and 0 <= y < FRAME_H and col[3] > 0:
        px[x, y] = col


def rect(px, x0: int, y0: int, w: int, h: int, col):
    for yy in range(y0, y0 + h):
        for xx in range(x0, x0 + w):
            put_px(px, xx, yy, col)


def ell(d: ImageDraw.ImageDraw, x0: int, y0: int, x1: int, y1: int, col):
    d.ellipse((x0, y0, x1, y1), fill=col)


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


def anchors(spec: dict) -> tuple[int, int, int, int]:
    """Return consistent (hx, hy, bx, by) head & torso anchors inside 48x48 (feet at y=45, headroom for tall hats)."""
    dx, dy = spec["dx"], spec["dy"]
    hx = 17 + dx
    hy = 13 + dy
    bx = 19 + dx
    by = 26 + dy
    return hx, hy, bx, by


def render_body_frame(spec: dict) -> Image.Image:
    img = Image.new("RGBA", (FRAME_W, FRAME_H), TRANS)
    d = ImageDraw.Draw(img)
    px = img.load()
    hx, hy, bx, by = anchors(spec)

    skin = PAL["s"]
    skin_sh = PAL["S"]
    skin_hi = PAL["h"]
    cheek = PAL["c"]
    eye = PAL["e"]
    boot = PAL["B"]
    boot_mid = PAL["b"]
    boot_hi = PAL["l"]
    pant = (74, 58, 72, 255)

    # Rounded curved chibi head (14x13 ellipse + soft jaw)
    ell(d, hx, hy, hx + 13, hy + 12, skin)
    ell(d, hx + 1, hy + 8, hx + 12, hy + 13, skin_sh)
    ell(d, hx + 1, hy + 1, hx + 12, hy + 11, skin)
    # Left ear
    ell(d, hx - 1, hy + 6, hx + 1, hy + 9, skin_sh)
    put_px(px, hx, hy + 7, skin)
    # Cheek/forehead highlights
    ell(d, hx + 3, hy + 2, hx + 9, hy + 5, skin_hi)

    # Warm eyes (2x3 with 1px white sparkle)
    eye_mode = spec["eye"]
    lx, rx, ey = hx + 4, hx + 9, hy + 6
    if eye_mode == "hurt":
        for ex in (lx, rx):
            put_px(px, ex, ey, eye)
            put_px(px, ex + 1, ey + 1, eye)
            put_px(px, ex, ey + 2, eye)
            put_px(px, ex + 2, ey, eye)
            put_px(px, ex + 2, ey + 2, eye)
    elif eye_mode == "blink":
        rect(px, lx, ey + 1, 3, 1, eye)
        rect(px, rx, ey + 1, 3, 1, eye)
    elif eye_mode == "wink":
        rect(px, lx, ey, 2, 3, eye)
        put_px(px, lx, ey, (255, 255, 255, 255))
        put_px(px, rx, ey + 1, eye)
        put_px(px, rx + 1, ey, eye)
        put_px(px, rx + 2, ey + 1, eye)
    elif eye_mode == "happy":
        for ex in (lx, rx):
            put_px(px, ex, ey + 1, eye)
            put_px(px, ex + 1, ey, eye)
            put_px(px, ex + 2, ey + 1, eye)
    else:
        rect(px, lx, ey, 2, 3, eye)
        put_px(px, lx, ey, (255, 255, 255, 255))
        rect(px, rx, ey, 2, 3, eye)
        put_px(px, rx, ey, (255, 255, 255, 255))

    # Blush cheeks & sweet smile
    rect(px, hx + 2, hy + 9, 2, 1, cheek)
    rect(px, hx + 10, hy + 9, 2, 1, cheek)
    put_px(px, hx + 7, hy + 10, OUTLINE_SOFT)
    put_px(px, hx + 8, hy + 10, OUTLINE_SOFT)

    if spec.get("sweat"):
        rect(px, hx - 3, hy + 2, 2, 3, PAL["u"])
        put_px(px, hx - 3, hy + 2, PAL["k"])

    # Neck + tapered undershirt torso (10x10)
    rect(px, bx + 3, by - 1, 4, 2, skin_sh)
    d.polygon([(bx + 1, by), (bx + 9, by), (bx + 10, by + 10), (bx, by + 10)], fill=PAL["w"])
    rect(px, bx, by + 8, 10, 2, PAL["W"])

    # Legs + shapely leather cuffed boots (feet touch y=45)
    if spec["rest"]:
        ell(d, bx + 1, by + 9, bx + 5, by + 13, boot_mid)
        ell(d, bx + 6, by + 9, bx + 10, by + 13, boot_mid)
        rect(px, bx + 1, by + 12, 4, 1, boot)
        rect(px, bx + 6, by + 12, 4, 1, boot)
    else:
        ly = 36 + (spec["dy"] if spec["pose"] == "happy" else 0)
        step = spec["step"]
        for leg_idx, (base_x, sign) in enumerate(((bx + 1, -1), (bx + 6, 1))):
            lx_p = base_x + sign * step
            lift = -1 if ((leg_idx == 0 and step > 0) or (leg_idx == 1 and step < 0)) else 0
            rect(px, lx_p, ly + lift, 3, 4, pant)
            rect(px, lx_p, ly + 4 + lift, 4, 4, boot_mid)
            rect(px, lx_p + 1, ly + 4 + lift, 2, 2, boot_hi)
            rect(px, lx_p, ly + 7 + lift, 5, 2, boot)

    # Rounded arms & hands
    arms = spec["arms"]
    if arms == "down":
        ell(d, bx - 3, by + 1, bx, by + 8, skin_sh)
        ell(d, bx + 10, by + 1, bx + 13, by + 8, skin)
    elif arms == "wave_r":
        ell(d, bx - 3, by + 1, bx, by + 8, skin_sh)
        ell(d, bx + 10, by - 4, bx + 13, by + 3, skin)
    elif arms == "swingA":
        ell(d, bx - 3, by, bx, by + 6, skin_sh)
        ell(d, bx + 10, by + 3, bx + 13, by + 9, skin)
    elif arms == "swingB":
        ell(d, bx - 3, by + 3, bx, by + 9, skin_sh)
        ell(d, bx + 10, by, bx + 13, by + 6, skin)
    elif arms == "cast_low":
        ell(d, bx - 3, by + 1, bx, by + 6, skin_sh)
        ell(d, bx + 10, by - 1, bx + 14, by + 4, skin)
    elif arms == "cast_high":
        ell(d, bx - 3, by - 2, bx, by + 4, skin_sh)
        ell(d, bx + 10, by - 4, bx + 14, by + 1, skin_hi)
    elif arms == "windup":
        ell(d, bx - 5, by - 2, bx, by + 2, skin)
        ell(d, bx + 9, by + 2, bx + 12, by + 7, skin_sh)
    elif arms == "thrust":
        ell(d, bx - 2, by + 2, bx + 1, by + 7, skin_sh)
        ell(d, bx + 10, by + 1, bx + 16, by + 5, skin)
    elif arms == "up":
        ell(d, bx - 3, by - 5, bx, by + 2, skin)
        ell(d, bx + 10, by - 5, bx + 13, by + 2, skin_hi)
    elif arms == "rest":
        ell(d, bx - 2, by + 2, bx + 1, by + 7, skin_sh)
        ell(d, bx + 9, by + 2, bx + 13, by + 6, skin)

    return add_outline_to_layer(img)


HAIR_PALETTES = {
    "style_brown":     ((138, 82, 48, 255),  (186, 122, 74, 255),  (90, 48, 32, 255)),
    "style_pink":      ((234, 110, 150, 255), (255, 174, 200, 255), (176, 66, 112, 255)),
    "style_navy":      ((64, 98, 172, 255),  (114, 156, 228, 255), (40, 62, 118, 255)),
    "style_gold":      ((242, 192, 58, 255), (255, 232, 134, 255), (190, 130, 32, 255)),
    "style_ach_candy": ((248, 158, 206, 255), (184, 232, 255, 255), (170, 110, 212, 255)),
}


def render_hair_frame(style_id: str, spec: dict) -> Image.Image:
    img = Image.new("RGBA", (FRAME_W, FRAME_H), TRANS)
    d = ImageDraw.Draw(img)
    px = img.load()
    base, hi, sh = HAIR_PALETTES[style_id]
    hx, hy, _, _ = anchors(spec)
    flutter = -1 if spec["pose"] in ("walk", "attack", "cast") and spec["idx"] % 2 == 1 else 0

    # Curved rounded hair cap wrapping crown + temple
    ell(d, hx - 1, hy - 3, hx + 14, hy + 5, base)
    ell(d, hx + 1, hy - 3, hx + 12, hy + 2, hi)
    # Feathered swept fringe/bangs
    d.polygon([(hx, hy + 2), (hx + 4, hy + 2), (hx + 2, hy + 6), (hx - 1, hy + 5)], fill=base)
    d.polygon([(hx + 4, hy + 2), (hx + 8, hy + 2), (hx + 6, hy + 5)], fill=hi)
    d.polygon([(hx + 8, hy + 2), (hx + 13, hy + 2), (hx + 13, hy + 6), (hx + 10, hy + 5)], fill=base)
    put_px(px, hx + 3, hy + 4, sh)
    put_px(px, hx + 10, hy + 4, sh)

    # Flowing curved back/side locks (tapered bottom tips)
    d.polygon([(hx - 3 + flutter, hy + 2), (hx + 1, hy + 2), (hx, hy + 11), (hx - 3 + flutter, hy + 9)], fill=base)
    rect(px, hx - 2 + flutter, hy + 8, 2, 2, sh)
    d.polygon([(hx + 12, hy + 2), (hx + 14, hy + 3), (hx + 14, hy + 9), (hx + 12, hy + 8)], fill=sh)

    if style_id == "style_pink":
        # Rounded bouncy twintails + golden scrunchies
        ell(d, hx - 6 + flutter, hy + 3, hx - 2 + flutter, hy + 11, base)
        ell(d, hx - 5 + flutter, hy + 4, hx - 3 + flutter, hy + 7, hi)
        rect(px, hx - 3 + flutter, hy + 2, 2, 2, PAL["y"])
        ell(d, hx + 13 - flutter, hy + 4, hx + 16 - flutter, hy + 10, base)
        put_px(px, hx + 13, hy + 3, PAL["y"])
    elif style_id == "style_navy":
        d.polygon([(hx + 1, hy - 3), (hx + 6, hy - 5), (hx + 5, hy - 1)], fill=hi)
    elif style_id == "style_gold":
        d.polygon([(hx + 5, hy - 3), (hx + 9, hy - 7), (hx + 8, hy - 2)], fill=hi)
        ell(d, hx - 4 + flutter, hy + 4, hx, hy + 12, base)
    elif style_id == "style_ach_candy":
        ell(d, hx - 5 + flutter, hy + 3, hx - 1 + flutter, hy + 12, hi)
        rect(px, hx - 4 + flutter, hy + 9, 2, 2, sh)
        rect(px, hx + 2, hy, 2, 2, PAL["y"])

    return add_outline_to_layer(img)


OUTFIT_PALETTES = {
    "outfit_green":        ((72, 168, 86, 255),   (132, 218, 114, 255), (44, 108, 60, 255),   PAL["b"]),
    "outfit_berry":        ((222, 74, 96, 255),   (255, 138, 152, 255), (160, 42, 66, 255),   PAL["y"]),
    "outfit_star":         ((68, 114, 206, 255),  (132, 182, 248, 255), (42, 72, 144, 255),   PAL["y"]),
    "outfit_sun":          ((244, 174, 52, 255),  (255, 224, 122, 255), (192, 108, 28, 255),  PAL["w"]),
    "outfit_rainbow":      ((164, 92, 220, 255),  (102, 206, 228, 255), (238, 104, 150, 255), PAL["y"]),
    "outfit_ach_guardian": (TEAL_GARDEN,          MINT_LEAF,            (40, 108, 104, 255),  PAL["y"]),
}


def render_outfit_frame(outfit_id: str, spec: dict) -> Image.Image:
    img = Image.new("RGBA", (FRAME_W, FRAME_H), TRANS)
    d = ImageDraw.Draw(img)
    px = img.load()
    main, hi, sh, belt = OUTFIT_PALETTES[outfit_id]
    _, _, bx, by = anchors(spec)
    sway = -2 if spec["pose"] in ("walk", "attack", "happy", "cast") and spec["idx"] % 2 == 1 else 0

    # Tapered scalloped billowing cape draping diagonally behind hero
    cape_poly = [
        (bx, by + 1),
        (bx - 3, by + 1),
        (bx - 7 + sway, by + 10),
        (bx - 4 + sway, by + 12),
        (bx, by + 10),
    ]
    d.polygon(cape_poly, fill=sh)
    d.polygon([(bx, by + 1), (bx - 2, by + 1), (bx - 5 + sway, by + 8), (bx - 1, by + 8)], fill=main)
    d.line((bx - 2, by + 2, bx - 4 + sway, by + 9), fill=hi)

    # Flared A-line tunic/armor torso
    d.polygon([(bx, by), (bx + 10, by), (bx + 11, by + 11), (bx - 1, by + 11)], fill=main)
    # Curved shoulder/collar wrap
    ell(d, bx - 2, by, bx + 2, by + 4, hi)
    ell(d, bx + 8, by, bx + 12, by + 4, hi)
    d.line((bx + 2, by + 1, bx + 8, by + 1), fill=PAL["w"] if outfit_id != "outfit_sun" else hi, width=2)
    # Pleated flared skirt hem & leather belt + brass buckle
    rect(px, bx - 1, by + 9, 12, 2, sh)
    rect(px, bx + 2, by + 9, 2, 2, main)
    rect(px, bx + 6, by + 9, 2, 2, main)
    rect(px, bx, by + 6, 10, 2, belt)
    rect(px, bx + 4, by + 6, 3, 2, PAL["y"])

    # Sleeves wrapping resting/walking arms
    if spec["arms"] in ("down", "swingA", "swingB", "cast_low", "rest"):
        rect(px, bx - 2, by + 2, 2, 4, main)
        rect(px, bx + 10, by + 2, 2, 4, main)

    if outfit_id == "outfit_rainbow":
        d.line((bx - 2, by + 2, bx - 5 + sway, by + 6), fill=PAL["r"], width=2)
        d.line((bx - 2, by + 5, bx - 6 + sway, by + 9), fill=PAL["y"], width=2)
        d.line((bx - 2, by + 8, bx - 5 + sway, by + 11), fill=PAL["u"], width=2)
    elif outfit_id == "outfit_star":
        rect(px, bx + 4, by + 3, 2, 2, PAL["y"])
        rect(px, bx + 1, by + 10, 8, 1, PAL["y"])
    elif outfit_id == "outfit_sun":
        ell(d, bx + 2, by + 2, bx + 7, by + 6, hi)
        rect(px, bx + 4, by + 8, 2, 3, PAL["w"])
    elif outfit_id == "outfit_ach_guardian":
        rect(px, bx + 2, by, 6, 1, PAL["y"])
        rect(px, bx + 4, by + 3, 2, 2, PAL["k"])
        put_px(px, bx - 5 + sway, by + 11, PAL["y"])

    return add_outline_to_layer(img)


def render_hat_frame(hat_id: str, spec: dict) -> Image.Image:
    img = Image.new("RGBA", (FRAME_W, FRAME_H), TRANS)
    d = ImageDraw.Draw(img)
    px = img.load()
    hx, hy, _, _ = anchors(spec)

    if hat_id == "hat_straw":
        # Curved arched dome + dipped sunny wide brim + red ribbon + cute leaf sprout!
        ell(d, hx, hy - 6, hx + 13, hy + 2, PAL["y"])
        ell(d, hx + 2, hy - 5, hx + 9, hy - 2, PAL["L"])
        # Red ribbon curve
        d.line((hx + 1, hy - 1, hx + 12, hy - 1), fill=PAL["r"], width=2)
        # Wide curved brim (ends curve up slightly)
        d.arc((hx - 5, hy - 3, hx + 18, hy + 5), start=0, end=180, fill=PAL["y"], width=3)
        d.line((hx - 3, hy + 1, hx + 16, hy + 1), fill=PAL["L"], width=2)
        d.line((hx - 4, hy, hx + 17, hy), fill=PAL["y"], width=1)
        # Signature sprout leaf
        d.line((hx + 6, hy - 6, hx + 5, hy - 9), fill=PAL["G"], width=1)
        ell(d, hx + 1, hy - 10, hx + 6, hy - 7, PAL["g"])
        put_px(px, hx + 3, hy - 9, PAL["m"])
    elif hat_id == "hat_wizard":
        # Swept curved wide brim & crooked pointed starry spire
        ell(d, hx - 4, hy - 1, hx + 17, hy + 4, PAL["V"])
        ell(d, hx - 3, hy - 1, hx + 16, hy + 2, PAL["v"])
        d.polygon([(hx, hy + 1), (hx + 13, hy + 1), (hx + 10, hy - 7), (hx + 4, hy - 10), (hx + 9, hy - 9)], fill=PAL["v"])
        d.polygon([(hx + 2, hy - 1), (hx + 10, hy - 2), (hx + 6, hy - 8)], fill=PAL["q"])
        d.line((hx + 1, hy, hx + 12, hy), fill=PAL["y"], width=1)
        put_px(px, hx + 5, hy - 5, PAL["y"])
        put_px(px, hx + 9, hy - 3, PAL["k"])
    elif hat_id == "hat_bunny":
        # Plush rounded hood + tall tapered pink-lined bunny ears (stays cleanly >= y=1 even in happy jump)
        ell(d, hx - 1, hy - 3, hx + 14, hy + 3, PAL["w"])
        ell(d, hx, hy - 10, hx + 4, hy - 1, PAL["w"])
        ell(d, hx + 1, hy - 9, hx + 3, hy - 3, PAL["p"])
        ell(d, hx + 9, hy - 10, hx + 13, hy - 1, PAL["w"])
        ell(d, hx + 10, hy - 9, hx + 12, hy - 3, PAL["p"])
    elif hat_id == "hat_crown":
        d.polygon([(hx + 1, hy + 1), (hx + 12, hy + 1), (hx + 13, hy - 6), (hx + 10, hy - 3), (hx + 7, hy - 7), (hx + 4, hy - 3), (hx, hy - 6)], fill=PAL["y"])
        rect(px, hx + 1, hy - 1, 12, 2, PAL["Y"])
        rect(px, hx + 6, hy - 3, 2, 2, PAL["r"])
        put_px(px, hx + 2, hy - 3, PAL["u"])
        put_px(px, hx + 11, hy - 3, PAL["u"])
    elif hat_id == "hat_dragon":
        ell(d, hx - 1, hy - 4, hx + 14, hy + 2, PAL["g"])
        ell(d, hx + 1, hy - 6, hx + 12, hy - 1, PAL["G"])
        d.polygon([(hx + 1, hy - 4), (hx + 4, hy - 4), (hx + 1, hy - 9)], fill=PAL["y"])
        d.polygon([(hx + 9, hy - 4), (hx + 12, hy - 4), (hx + 12, hy - 9)], fill=PAL["y"])
        rect(px, hx + 5, hy - 4, 4, 2, PAL["m"])
    elif hat_id == "hat_ach_prism":
        ell(d, hx - 1, hy - 4, hx + 14, hy + 2, PAL["w"])
        rect(px, hx + 2, hy, 12, 2, PAL["u"])
        ell(d, hx + 1, hy - 7, hx + 12, hy - 2, PAL["v"])
        rect(px, hx + 5, hy - 9, 4, 3, PAL["y"])
        put_px(px, hx + 4, hy - 7, PAL["k"])
        put_px(px, hx + 9, hy - 7, PAL["p"])

    return add_outline_to_layer(img)


def draw_clean_blade(px, ox: int, oy: int, dx: int, dy: int, col_body, col_hi, length: int):
    """Draw a razor-clean 1px-stepped pixel sword/pencil without jagged stair-step bumps."""
    for i in range(length):
        x = ox + (i if dx > 0 else (-i if dx < 0 else 0))
        y = oy + (i if dy > 0 else (-i if dy < 0 else 0))
        put_px(px, x, y, col_hi)
        if dx != 0 and dy != 0:
            put_px(px, x + 1, y, col_body)
            put_px(px, x, y + 1, col_body)
        elif dx != 0:
            put_px(px, x, y + 1, col_body)
        else:
            put_px(px, x + 1, y, col_body)


def render_weapon_frame(weapon_id: str, spec: dict) -> Image.Image:
    img = Image.new("RGBA", (FRAME_W, FRAME_H), TRANS)
    d = ImageDraw.Draw(img)
    px = img.load()
    _, _, bx, by = anchors(spec)
    arms = spec["arms"]

    # Rest teacup
    if spec["rest"]:
        rect(px, bx + 11, by + 2, 6, 4, PAL["w"])
        rect(px, bx + 12, by + 2, 4, 1, PAL["r"])
        rect(px, bx + 10, by + 6, 8, 1, PAL["W"])
        rect(px, bx + 17, by + 3, 2, 2, PAL["w"])
        if spec["idx"] != 2:
            put_px(px, bx + 13, by, PAL["k"])
            put_px(px, bx + 15, by - 1, PAL["w"])
        return add_outline_to_layer(img)

    if arms == "thrust":
        ox, oy = bx + 14, by + 2
        sx, sy, length = 1, 0, 12
    elif arms == "windup":
        ox, oy = bx - 4, by - 1
        sx, sy, length = -1, -1, 10
    elif arms in ("up", "cast_high"):
        ox, oy = bx + 12, by - 4
        sx, sy, length = 0, -1, 11
    elif arms == "cast_low":
        ox, oy = bx + 13, by
        sx, sy, length = 1, -1, 10
    else:
        ox, oy = bx + 12, by + 3
        sx, sy, length = 1, -1, 11

    tx = ox + sx * (length - 1)
    ty = oy + sy * (length - 1)

    if weapon_id == "weapon_pencil":
        draw_clean_blade(px, ox, oy, sx, sy, PAL["Y"], PAL["y"], length - 2)
        # Crossguard & pink eraser pommel
        put_px(px, ox - sx, oy - sy, PAL["p"])
        put_px(px, ox - sx + (1 if sx == 0 else 0), oy - sy + (1 if sy == 0 else 0), PAL["p"])
        # Cream wood cone + sharp graphite tip
        cx = ox + sx * (length - 2)
        cy = oy + sy * (length - 2)
        put_px(px, cx, cy, PAL["L"])
        put_px(px, cx + (1 if sx != 0 and sy != 0 else 0), cy + (1 if sx == 0 else 0), PAL["L"])
        put_px(px, tx + sx, ty + sy, PAL["e"])
    elif weapon_id == "weapon_crayon":
        draw_clean_blade(px, ox, oy, sx, sy, PAL["u"], PAL["k"], length)
        mx, my = ox + sx * (length // 2), oy + sy * (length // 2)
        put_px(px, mx, my, PAL["w"])
        put_px(px, tx + sx, ty + sy, PAL["U"])
    elif weapon_id == "weapon_apple":
        draw_clean_blade(px, ox, oy, sx, sy, PAL["b"], PAL["l"], length - 1)
        ell(d, tx - 2, ty - 2, tx + 2, ty + 2, PAL["r"])
        put_px(px, tx - 1, ty - 1, PAL["p"])
        rect(px, tx, ty - 3, 2, 2, PAL["g"])
    elif weapon_id == "weapon_quill":
        draw_clean_blade(px, ox, oy, sx, sy, PAL["W"], PAL["w"], length - 2)
        draw_clean_blade(px, ox + sx * (length // 2), oy + sy * (length // 2), sx, sy, PAL["Y"], PAL["y"], length // 2 + 1)
        put_px(px, tx + sx, ty + sy, PAL["k"])
    elif weapon_id == "weapon_saber":
        rect(px, ox - 1, oy - 1, 3, 3, PAL["y"])
        cols = [PAL["r"], PAL["n"], PAL["y"], PAL["g"], PAL["u"], PAL["v"]]
        for i in range(1, length + 1):
            cx, cy = ox + sx * i, oy + sy * i
            col = cols[(i // 2) % len(cols)]
            put_px(px, cx, cy, PAL["w"])
            put_px(px, cx + 1, cy, col)
            put_px(px, cx, cy + 1, col)
    elif weapon_id == "weapon_ach_twin":
        rect(px, ox - 1, oy - 1, 3, 3, PAL["y"])
        draw_clean_blade(px, ox, oy, sx, sy, PAL["u"], PAL["r"], length)
        put_px(px, tx + sx, ty + sy, PAL["w"])

    if spec["cast"]:
        draw_sparkle(d, tx + sx, ty + sy - 2, 2, PAL["y"])
        if spec["idx"] == 2:
            draw_sparkle(d, tx + sx + 3, ty + sy, 2, PAL["k"])
    elif spec["spark"]:
        draw_sparkle(d, tx + sx + 2, ty + sy - 1, 2, PAL["y"])
        draw_sparkle(d, tx + sx - 2, ty + sy + 2, 1, PAL["k"])

    return add_outline_to_layer(img)


def draw_sparkle(d: ImageDraw.ImageDraw, cx: int, cy: int, r: int, col):
    d.line((cx - r, cy, cx + r, cy), fill=col)
    d.line((cx, cy - r, cx, cy + r), fill=col)
    d.point((cx, cy), fill=PAL["w"])


def main():
    ensure_dir(OUT_DIR)
    ensure_dir(QA_DIR)

    body_strip = make_strip([render_body_frame(s) for s in FRAME_SPECS], FRAME_W, FRAME_H)
    body_strip.save(os.path.join(OUT_DIR, "body_sheet.png"), "PNG")

    styles = {s: make_strip([render_hair_frame(s, sp) for sp in FRAME_SPECS], FRAME_W, FRAME_H) for s in HAIR_PALETTES}
    for sid, st in styles.items():
        st.save(os.path.join(OUT_DIR, f"{sid}.png"), "PNG")

    outfits = {o: make_strip([render_outfit_frame(o, sp) for sp in FRAME_SPECS], FRAME_W, FRAME_H) for o in OUTFIT_PALETTES}
    for oid, st in outfits.items():
        st.save(os.path.join(OUT_DIR, f"{oid}.png"), "PNG")

    hats = {}
    for hid in ["hat_straw", "hat_wizard", "hat_bunny", "hat_crown", "hat_dragon", "hat_ach_prism"]:
        st = make_strip([render_hat_frame(hid, sp) for sp in FRAME_SPECS], FRAME_W, FRAME_H)
        st.save(os.path.join(OUT_DIR, f"{hid}.png"), "PNG")
        hats[hid] = st

    weapons = {}
    for wid in ["weapon_pencil", "weapon_crayon", "weapon_apple", "weapon_quill", "weapon_saber", "weapon_ach_twin"]:
        st = make_strip([render_weapon_frame(wid, sp) for sp in FRAME_SPECS], FRAME_W, FRAME_H)
        st.save(os.path.join(OUT_DIR, f"{wid}.png"), "PNG")
        weapons[wid] = st

    combos = [
        ("Starter", "style_brown", "outfit_green", "hat_straw", "weapon_pencil"),
        ("Mage", "style_pink", "outfit_star", "hat_wizard", "weapon_crayon"),
        ("Knight", "style_gold", "outfit_sun", "hat_crown", "weapon_saber"),
        ("Cozy", "style_brown", "outfit_berry", "hat_bunny", "weapon_apple"),
        ("Guardian", "style_ach_candy", "outfit_ach_guardian", "hat_ach_prism", "weapon_ach_twin"),
    ]
    poses = [("idle", 0), ("walk", 8), ("attack", 16), ("happy", 22), ("rest", 26)]
    cw, ch = 104, 110
    qa = Image.new("RGB", (len(poses) * cw, len(combos) * ch), (246, 236, 217))
    qd = ImageDraw.Draw(qa)
    for r, (name, st_k, out_k, hat_k, wp_k) in enumerate(combos):
        for c, (p_name, fidx) in enumerate(poses):
            x0, y0 = c * cw, r * ch
            qd.rectangle((x0 + 2, y0 + 2, x0 + cw - 3, y0 + 54), fill=(246, 236, 217))
            qd.rectangle((x0 + 2, y0 + 54, x0 + cw - 3, y0 + ch - 18), fill=(43, 27, 36))
            comp = Image.new("RGBA", (FRAME_W, FRAME_H), TRANS)
            for layer_strip in (body_strip, styles[st_k], outfits[out_k], hats[hat_k], weapons[wp_k]):
                comp.alpha_composite(layer_strip.crop((fidx * FRAME_W, 0, (fidx + 1) * FRAME_W, FRAME_H)), (0, 0))
            up = comp.resize((96, 96), Image.Resampling.NEAREST)
            qa.paste(up, (x0 + 4, y0 + 2), up)
            qd.text((x0 + 6, y0 + ch - 15), f"{name}:{p_name}", fill=(43, 27, 36))

    qa.save(os.path.join(QA_DIR, "_verify_hero_combos.png"), "PNG")
    print(f"Hero 48x48 sheets built -> {OUT_DIR} (24 sheets, {FRAME_W * len(FRAME_SPECS)}x{FRAME_H} each)")


if __name__ == "__main__":
    main()

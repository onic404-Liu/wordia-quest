"""Track B-2: Pet (12f + 8f egg), Monster (14f), Boss (14f), NPC (6f), and Interactive Prop & Animated FX Sprite Sheets."""
import os
from PIL import Image, ImageDraw
from palette import OUTLINE, TRANS, PAL, ensure_dir, make_strip, auto_outline, flash_white

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPRITES_DIR = os.path.join(ROOT, "public", "assets", "sprites")


def px_rect(d, x, y, w, h, col):
    d.rectangle((x, y, x + w - 1, y + h - 1), fill=col)


def px_ell(d, x, y, w, h, col):
    d.ellipse((x, y, x + w - 1, y + h - 1), fill=col)


def draw_dizzy_eyes(d, lx, rx, y, col=PAL["e"]):
    # Small 3x3 X eyes
    for ex in (lx, rx):
        d.point((ex, y), fill=col)
        d.point((ex + 2, y), fill=col)
        d.point((ex + 1, y + 1), fill=col)
        d.point((ex, y + 2), fill=col)
        d.point((ex + 2, y + 2), fill=col)


def draw_happy_eyes(d, lx, rx, y, col=PAL["e"]):
    # Warm ^ ^ arched smile eyes
    for ex in (lx, rx):
        d.point((ex, y + 1), fill=col)
        d.point((ex + 1, y), fill=col)
        d.point((ex + 2, y + 1), fill=col)


# ---------------- PETS: EGG (24x24 x 8f) & STAGES (24x24 x 12f) ----------------
PET_COLORS = {
    "pip":   (PAL["r"], PAL["p"], PAL["R"], PAL["g"]),
    "hooty": (PAL["l"], PAL["L"], PAL["b"], PAL["y"]),
    "puff":  (PAL["v"], PAL["q"], PAL["V"], PAL["k"]),
    "ticky": (PAL["y"], PAL["w"], PAL["n"], PAL["u"]),
    "lumi":  (PAL["k"], PAL["w"], PAL["u"], PAL["y"]),
}


def draw_pet_egg(pet_id: str, frame_idx: int) -> Image.Image:
    # 0..3 wobble, 4..7 hatch (crack + warm light peek)
    base, hi, sh, acc = PET_COLORS[pet_id]
    img = Image.new("RGBA", (24, 24), TRANS)
    d = ImageDraw.Draw(img)
    if frame_idx < 4:
        tilt = [-1, 0, 1, 0][frame_idx]
        hop = [0, -1, 0, -1][frame_idx]
    else:
        tilt = [-1, 1, -1, 0][frame_idx - 4]
        hop = [-1, -2, -2, -3][frame_idx - 4]
    cx, cy = 7 + tilt, 6 + hop
    px_ell(d, cx, cy, 10, 13, base)
    px_ell(d, cx + 2, cy + 2, 4, 5, hi)
    d.point((cx + 3, cy + 7), fill=acc)
    d.point((cx + 4, cy + 8), fill=acc)
    d.point((cx + 7, cy + 5), fill=hi)
    d.point((cx + 6, cy + 9), fill=sh)

    if frame_idx >= 4:
        # Golden crack line & sparkle
        crack_col = PAL["y"] if frame_idx < 6 else PAL["w"]
        d.point((cx + 4, cy + 5), fill=crack_col)
        d.point((cx + 5, cy + 6), fill=crack_col)
        d.point((cx + 4, cy + 7), fill=crack_col)
        if frame_idx >= 5:
            d.point((cx + 6, cy + 7), fill=crack_col)
            d.point((cx + 7, cy + 6), fill=crack_col)
        if frame_idx >= 6:
            # Light burst at top
            px_rect(d, cx + 4, cy - 3, 2, 2, PAL["y"])
            d.point((cx + 1, cy - 1), fill=PAL["k"])
            d.point((cx + 8, cy - 1), fill=PAL["k"])

    return auto_outline(img)


def draw_pet_stage(pet_id: str, stage: int, frame_idx: int) -> Image.Image:
    # 0..3 idle, 4..7 cheer, 8..11 skill
    base, hi, sh, acc = PET_COLORS[pet_id]
    img = Image.new("RGBA", (24, 24), TRANS)
    d = ImageDraw.Draw(img)

    pose = "idle" if frame_idx < 4 else ("cheer" if frame_idx < 8 else "skill")
    sub = frame_idx % 4

    if pose == "idle":
        bob = [0, -1, -2, -1][sub]
        blink = sub == 2
        eye_mode = "blink" if blink else "open"
    elif pose == "cheer":
        bob = [0, -2, -3, -1][sub]
        eye_mode = "happy"
    else:  # skill
        bob = [-1, -2, -1, 0][sub]
        eye_mode = "happy" if sub in (1, 2) else "open"

    if pet_id == "pip":
        px_ell(d, 5, 7 + bob, 14, 12, base)
        px_ell(d, 7, 9 + bob, 5, 4, hi)
        px_rect(d, 11, 4 + bob, 2, 3, PAL["b"])
        leaf_dx = 1 if (pose == "skill" and sub % 2 == 1) else 0
        px_ell(d, 12 + leaf_dx, 3 + bob, 5, 3, acc)
        if stage >= 2:
            wing_dy = 1 if sub % 2 == 0 else -1
            if pose == "cheer":
                wing_dy -= 1
            px_ell(d, 2, 10 + bob + wing_dy, 4, 4, PAL["m"])
            px_ell(d, 18, 10 + bob + wing_dy, 4, 4, PAL["m"])
        if stage == 3:
            px_rect(d, 9, 2 + bob, 6, 2, PAL["y"])
            d.point((9, 1 + bob), fill=PAL["y"])
            d.point((12, 1 + bob), fill=PAL["y"])
            d.point((14, 1 + bob), fill=PAL["y"])
    elif pet_id == "hooty":
        px_ell(d, 6, 6 + bob, 12, 13, base)
        px_ell(d, 8, 11 + bob, 8, 7, hi)
        px_rect(d, 6, 4 + bob, 2, 3, sh)
        px_rect(d, 16, 4 + bob, 2, 3, sh)
        px_rect(d, 11, 11 + bob, 2, 2, acc)
        if stage >= 2 or pose == "skill":
            flap = -2 if (pose == "skill" and sub in (1, 2)) else (1 if sub % 2 == 0 else -1)
            px_ell(d, 2, 10 + bob + flap, 5, 6, sh)
            px_ell(d, 17, 10 + bob + flap, 5, 6, sh)
        if stage == 3:
            px_rect(d, 10, 2 + bob, 4, 2, PAL["y"])
            d.point((12, 1 + bob), fill=PAL["k"])
    elif pet_id == "puff":
        px_ell(d, 4, 8 + bob, 16, 10, base)
        px_ell(d, 6, 5 + bob, 12, 10, hi)
        px_rect(d, 6, 4 + bob, 2, 2, base)
        px_rect(d, 16, 4 + bob, 2, 2, base)
        if stage >= 2:
            px_rect(d, 10, 2 + bob, 4, 3, PAL["V"])
            d.point((12, 1 + bob), fill=PAL["y"])
        if stage == 3 or pose == "skill":
            orb_dy = [0, 1, 0, -1][sub]
            px_rect(d, 2, 7 + orb_dy, 2, 2, PAL["y"])
            px_rect(d, 20, 7 - orb_dy, 2, 2, PAL["k"])
    elif pet_id == "ticky":
        px_rect(d, 6, 7 + bob, 12, 11, base)
        px_rect(d, 7, 8 + bob, 10, 4, hi)
        px_rect(d, 11, 4 + bob, 2, 3, PAL["x"])
        key_w = 4 if (pose == "skill" and sub % 2 == 1) else 6
        px_rect(d, 12 - key_w // 2, 3 + bob, key_w, 2, PAL["u"])
        if stage >= 2:
            px_rect(d, 3, 10 + bob, 3, 5, acc)
            px_rect(d, 18, 10 + bob, 3, 5, acc)
        if stage == 3:
            px_rect(d, 8, 1 + bob, 8, 2, PAL["k"])
    else:  # lumi
        px_ell(d, 5, 8 + bob, 13, 11, base)
        px_ell(d, 7, 10 + bob, 9, 7, hi)
        px_rect(d, 6, 4 + bob, 3, 4, sh)
        px_rect(d, 15, 4 + bob, 3, 4, sh)
        if stage >= 2 or pose == "skill":
            flap = [0, -1, 0, 1][sub]
            px_ell(d, 1, 9 + bob + flap, 5, 6, PAL["q"])
            px_ell(d, 18, 9 + bob + flap, 5, 6, PAL["q"])
        if stage == 3:
            px_rect(d, 10, 2 + bob, 4, 2, PAL["y"])
            d.point((11, 1 + bob), fill=PAL["p"])
            d.point((12, 1 + bob), fill=PAL["k"])

    # Eyes + rosy cheeks
    ey = 11 + bob
    if eye_mode == "blink":
        px_rect(d, 8, ey + 1, 2, 1, PAL["e"])
        px_rect(d, 14, ey + 1, 2, 1, PAL["e"])
    elif eye_mode == "happy":
        draw_happy_eyes(d, 7, 14, ey, PAL["e"])
    else:
        px_rect(d, 8, ey, 2, 2, PAL["e"])
        d.point((8, ey), fill=PAL["w"])
        px_rect(d, 14, ey, 2, 2, PAL["e"])
        d.point((14, ey), fill=PAL["w"])
    d.point((7, ey + 2), fill=PAL["c"])
    d.point((16, ey + 2), fill=PAL["c"])

    # Cheer & skill floating pixel accents
    if pose == "cheer" and sub in (1, 2):
        d.point((4, 3 + (1 if sub == 2 else 0)), fill=PAL["r"])
        d.point((5, 2 + (1 if sub == 2 else 0)), fill=PAL["r"])
        d.point((19, 3), fill=PAL["y"])
    elif pose == "skill":
        spark = PAL["y"] if sub % 2 == 0 else PAL["k"]
        d.point((3, 5 + (sub % 2)), fill=spark)
        d.point((20, 5 + ((sub + 1) % 2)), fill=spark)
        if sub in (1, 2):
            d.point((12, 1), fill=PAL["w"])

    return auto_outline(img)


# ---------------- MONSTERS (32x32 x 14f) & BOSSES (48x48 x 14f) ----------------
# 0..3 idle, 4..5 windup, 6..7 attack, 8..9 hurt (8 flash, 9 dizzy), 10..13 purify
def draw_regular_monster(sprite_id: str, frame_idx: int) -> Image.Image:
    img = Image.new("RGBA", (32, 32), TRANS)
    d = ImageDraw.Draw(img)

    bob = [0, -1, 0, 1, 1, 2, -2, 0, -1, 1, -1, -2, -3, -4][frame_idx]
    lunge = [0, 0, 0, 0, 1, 2, -4, -2, 2, 1, 0, 0, 0, 0][frame_idx]
    is_windup = frame_idx in (4, 5)
    is_hurt_dizzy = frame_idx == 9
    is_purify = frame_idx >= 10

    if sprite_id == "slime":
        px_ell(d, 6 + lunge, 12 + bob, 20, 15, PAL["m"] if is_purify else PAL["g"])
        px_ell(d, 9 + lunge, 14 + bob, 7, 5, PAL["w"] if is_purify else PAL["m"])
        px_rect(d, 15 + lunge, 8 + bob, 2, 4, PAL["G"])
        px_ell(d, 16 + lunge, 7 + bob, 4, 3, PAL["m"])
        ey = 18 + bob
        if is_hurt_dizzy:
            draw_dizzy_eyes(d, 10 + lunge, 18 + lunge, ey)
        elif is_purify:
            draw_happy_eyes(d, 10 + lunge, 18 + lunge, ey)
        else:
            px_rect(d, 10 + lunge, ey, 3, 3, PAL["e"])
            px_rect(d, 18 + lunge, ey, 3, 3, PAL["e"])
            d.point((10 + lunge, ey), fill=PAL["w"])
            d.point((18 + lunge, ey), fill=PAL["w"])
    elif sprite_id == "mushroom":
        px_rect(d, 11 + lunge, 17 + bob, 10, 10, PAL["w"])
        px_ell(d, 5 + lunge, 7 + bob, 22, 13, PAL["p"] if is_purify else PAL["r"])
        px_ell(d, 8 + lunge, 9 + bob, 4, 4, PAL["w"])
        px_ell(d, 18 + lunge, 10 + bob, 4, 4, PAL["w"])
        px_ell(d, 13 + lunge, 8 + bob, 3, 3, PAL["y"])
        if is_hurt_dizzy:
            draw_dizzy_eyes(d, 11 + lunge, 17 + lunge, 20 + bob)
        elif is_purify:
            draw_happy_eyes(d, 11 + lunge, 17 + lunge, 20 + bob)
        else:
            px_rect(d, 12 + lunge, 20 + bob, 2, 3, PAL["e"])
            px_rect(d, 17 + lunge, 20 + bob, 2, 3, PAL["e"])
    elif sprite_id == "fox_imp":
        px_ell(d, 4 + lunge, 16 + bob, 7, 6, PAL["n"])
        px_ell(d, 9 + lunge, 10 + bob, 14, 16, PAL["n"])
        px_ell(d, 11 + lunge, 17 + bob, 10, 8, PAL["w"])
        px_rect(d, 9 + lunge, 6 + bob, 4, 5, PAL["N"])
        px_rect(d, 19 + lunge, 6 + bob, 4, 5, PAL["N"])
        if is_hurt_dizzy:
            draw_dizzy_eyes(d, 11 + lunge, 17 + lunge, 13 + bob)
        elif is_purify:
            draw_happy_eyes(d, 11 + lunge, 17 + lunge, 13 + bob)
        else:
            px_rect(d, 11 + lunge, 13 + bob, 3, 2, PAL["e"])
            px_rect(d, 17 + lunge, 13 + bob, 3, 2, PAL["e"])
    elif sprite_id == "eraser_bird":
        flap = [0, -2, 0, 2, 1, -2, -2, 1, 0, 1, -2, -3, -2, -3][frame_idx]
        px_ell(d, 3 + lunge, 12 + bob + flap, 7, 5, PAL["u"])
        px_ell(d, 22 + lunge, 12 + bob + flap, 7, 5, PAL["u"])
        px_rect(d, 8 + lunge, 10 + bob, 16, 12, PAL["p"])
        px_rect(d, 8 + lunge, 18 + bob, 16, 4, PAL["u"])
        if is_hurt_dizzy:
            draw_dizzy_eyes(d, 11 + lunge, 18 + lunge, 13 + bob)
        elif is_purify:
            draw_happy_eyes(d, 11 + lunge, 18 + lunge, 13 + bob)
        else:
            px_rect(d, 11 + lunge, 13 + bob, 2, 3, PAL["e"])
            px_rect(d, 18 + lunge, 13 + bob, 2, 3, PAL["e"])
        px_rect(d, 14 + lunge, 16 + bob, 3, 2, PAL["y"])
    elif sprite_id == "clock_bug":
        px_ell(d, 6 + lunge, 11 + bob, 20, 14, PAL["Y"])
        px_ell(d, 8 + lunge, 12 + bob, 16, 8, PAL["y"])
        px_rect(d, 10 + lunge, 8 + bob, 2, 4, PAL["u"])
        px_rect(d, 20 + lunge, 8 + bob, 2, 4, PAL["u"])
        px_rect(d, 8 + lunge, 24 + bob, 2, 3, PAL["B"])
        px_rect(d, 15 + lunge, 24 + bob, 2, 3, PAL["B"])
        px_rect(d, 22 + lunge, 24 + bob, 2, 3, PAL["B"])
        if is_hurt_dizzy:
            draw_dizzy_eyes(d, 10 + lunge, 17 + lunge, 15 + bob)
        elif is_purify:
            draw_happy_eyes(d, 10 + lunge, 17 + lunge, 15 + bob)
        else:
            px_rect(d, 10 + lunge, 15 + bob, 3, 3, PAL["e"])
            px_rect(d, 17 + lunge, 15 + bob, 3, 3, PAL["e"])
    else:  # shadow_beast
        flap = [0, -2, 0, 2, 1, -2, -2, 1, 0, 1, -2, -3, -2, -3][frame_idx]
        body_col = PAL["q"] if is_purify else PAL["v"]
        px_ell(d, 2 + lunge, 11 + bob + flap, 8, 6, PAL["V"])
        px_ell(d, 22 + lunge, 11 + bob + flap, 8, 6, PAL["V"])
        px_ell(d, 8 + lunge, 9 + bob, 16, 16, body_col)
        px_rect(d, 9 + lunge, 5 + bob, 3, 5, PAL["V"])
        px_rect(d, 20 + lunge, 5 + bob, 3, 5, PAL["V"])
        if is_hurt_dizzy:
            draw_dizzy_eyes(d, 11 + lunge, 18 + lunge, 14 + bob, PAL["y"])
        elif is_purify:
            draw_happy_eyes(d, 11 + lunge, 18 + lunge, 14 + bob, PAL["e"])
        else:
            px_rect(d, 11 + lunge, 14 + bob, 3, 3, PAL["y"])
            px_rect(d, 18 + lunge, 14 + bob, 3, 3, PAL["y"])

    if is_windup:
        d.point((6, 7), fill=PAL["y"])
        d.point((25, 7), fill=PAL["r"])
    elif is_purify:
        px_rect(d, 6, 4 + (frame_idx % 2), 2, 2, PAL["y"])
        px_rect(d, 24, 5 - (frame_idx % 2), 2, 2, PAL["k"])
        d.point((15, 2), fill=PAL["w"])

    out = auto_outline(img)
    if frame_idx == 8:
        out = flash_white(out)
    return out


def draw_boss_monster(sprite_id: str, frame_idx: int) -> Image.Image:
    # 48x48 x 14 frames: idle 0..3, windup 4..5, attack 6..7, hurt 8..9, purify 10..13
    img = Image.new("RGBA", (48, 48), TRANS)
    d = ImageDraw.Draw(img)
    bob = [0, -2, 0, 1, 2, 3, -3, 1, -1, 1, -1, -2, -3, -4][frame_idx]
    lunge = [0, 0, 0, 0, 2, 3, -5, -2, 3, 1, 0, 0, 0, 0][frame_idx]
    is_windup = frame_idx in (4, 5)
    is_hurt_dizzy = frame_idx == 9
    is_purify = frame_idx >= 10

    if sprite_id == "slime_king":
        px_ell(d, 7 + lunge, 16 + bob, 34, 26, PAL["m"] if is_purify else PAL["g"])
        px_ell(d, 12 + lunge, 20 + bob, 12, 8, PAL["w"] if is_purify else PAL["m"])
        px_rect(d, 16 + lunge, 10 + bob, 16, 6, PAL["y"])
        px_rect(d, 16 + lunge, 6 + bob, 3, 4, PAL["y"])
        px_rect(d, 23 + lunge, 5 + bob, 3, 5, PAL["y"])
        px_rect(d, 29 + lunge, 6 + bob, 3, 4, PAL["y"])
        px_rect(d, 22 + lunge, 12 + bob, 4, 3, PAL["k"] if is_purify else PAL["r"])
        if is_hurt_dizzy:
            draw_dizzy_eyes(d, 14 + lunge, 28 + lunge, 27 + bob)
        elif is_purify:
            draw_happy_eyes(d, 14 + lunge, 28 + lunge, 27 + bob)
            px_rect(d, 21 + lunge, 33 + bob, 6, 2, PAL["p"])
        else:
            px_rect(d, 14 + lunge, 26 + bob, 4, 5, PAL["e"])
            px_rect(d, 28 + lunge, 26 + bob, 4, 5, PAL["e"])
            px_rect(d, 14 + lunge, 26 + bob, 2, 2, PAL["w"])
            px_rect(d, 28 + lunge, 26 + bob, 2, 2, PAL["w"])
            px_rect(d, 20 + lunge, 34 + bob, 7, 3, PAL["R"])
    elif sprite_id == "bear_king":
        px_ell(d, 8 + lunge, 12 + bob, 32, 30, PAL["l"] if is_purify else PAL["b"])
        px_ell(d, 14 + lunge, 24 + bob, 20, 16, PAL["L"])
        px_ell(d, 8 + lunge, 8 + bob, 9, 9, PAL["b"])
        px_ell(d, 31 + lunge, 8 + bob, 9, 9, PAL["b"])
        px_rect(d, 17 + lunge, 7 + bob, 14, 4, PAL["g"])
        if is_hurt_dizzy:
            draw_dizzy_eyes(d, 15 + lunge, 29 + lunge, 20 + bob)
        elif is_purify:
            draw_happy_eyes(d, 15 + lunge, 29 + lunge, 20 + bob)
        else:
            px_rect(d, 15 + lunge, 19 + bob, 4, 4, PAL["e"])
            px_rect(d, 29 + lunge, 19 + bob, 4, 4, PAL["e"])
        px_ell(d, 21 + lunge, 25 + bob, 6, 4, PAL["B"])
    elif sprite_id == "chalk_boss":
        px_rect(d, 8 + lunge, 10 + bob, 32, 28, PAL["G"])
        d.rectangle((8 + lunge, 10 + bob, 39 + lunge, 37 + bob), outline=PAL["l"], width=3)
        px_rect(d, 13 + lunge, 38 + bob, 6, 6, PAL["w"])
        px_rect(d, 29 + lunge, 38 + bob, 6, 6, PAL["w"])
        if is_hurt_dizzy:
            draw_dizzy_eyes(d, 15 + lunge, 29 + lunge, 19 + bob, PAL["y"])
        elif is_purify:
            draw_happy_eyes(d, 15 + lunge, 29 + lunge, 19 + bob, PAL["y"])
            px_rect(d, 22 + lunge, 26 + bob, 4, 4, PAL["p"])
        else:
            px_rect(d, 15 + lunge, 18 + bob, 4, 5, PAL["y"])
            px_rect(d, 29 + lunge, 18 + bob, 4, 5, PAL["y"])
            px_rect(d, 19 + lunge, 27 + bob, 10, 3, PAL["w"])
        if is_windup:
            px_rect(d, 21 + lunge, 13 + bob, 6, 2, PAL["r"])
    elif sprite_id == "clock_guard":
        px_ell(d, 10 + lunge, 10 + bob, 28, 28, PAL["y"])
        px_ell(d, 14 + lunge, 14 + bob, 20, 20, PAL["w"])
        hand_flip = -1 if is_windup and frame_idx == 5 else 1
        px_rect(d, 23 + lunge, 16 + bob, 2, 8, PAL["V"])
        px_rect(d, 23 + lunge if hand_flip == 1 else 17 + lunge, 22 + bob, 7, 2, PAL["r"])
        px_rect(d, 14 + lunge, 36 + bob, 7, 8, PAL["B"])
        px_rect(d, 27 + lunge, 36 + bob, 7, 8, PAL["B"])
        if is_hurt_dizzy:
            draw_dizzy_eyes(d, 16 + lunge, 29 + lunge, 20 + bob)
        elif is_purify:
            draw_happy_eyes(d, 16 + lunge, 29 + lunge, 20 + bob)
        else:
            px_rect(d, 16 + lunge, 20 + bob, 3, 3, PAL["e"])
            px_rect(d, 29 + lunge, 20 + bob, 3, 3, PAL["e"])
    else:  # lord_mute
        cloak_col = PAL["u"] if is_purify else PAL["V"]
        hood_col = PAL["k"] if is_purify else PAL["v"]
        horn_col = PAL["y"] if is_purify else PAL["q"]
        px_ell(d, 10 + lunge, 14 + bob, 28, 28, cloak_col)
        px_ell(d, 14 + lunge, 10 + bob, 20, 16, hood_col)
        px_rect(d, 11 + lunge, 4 + bob, 4, 8, horn_col)
        px_rect(d, 33 + lunge, 4 + bob, 4, 8, horn_col)
        if is_hurt_dizzy:
            draw_dizzy_eyes(d, 17 + lunge, 27 + lunge, 17 + bob, PAL["y"])
        elif is_purify:
            draw_happy_eyes(d, 17 + lunge, 27 + lunge, 17 + bob, PAL["e"])
            d.point((16 + lunge, 20 + bob), fill=PAL["c"])
            d.point((31 + lunge, 20 + bob), fill=PAL["c"])
        else:
            px_rect(d, 17 + lunge, 17 + bob, 4, 3, PAL["y"])
            px_rect(d, 27 + lunge, 17 + bob, 4, 3, PAL["y"])
        px_rect(d, 22 + lunge, 26 + bob, 4, 4, PAL["y"] if is_purify else PAL["k"])

    if is_windup:
        px_rect(d, 6, 8, 3, 3, PAL["y"])
        px_rect(d, 39, 8, 3, 3, PAL["r"])
    elif is_purify:
        px_rect(d, 8, 4 + (frame_idx % 2), 3, 3, PAL["y"])
        px_rect(d, 37, 5 - (frame_idx % 2), 3, 3, PAL["k"])
        px_rect(d, 22, 2, 3, 3, PAL["w"])

    out = auto_outline(img)
    if frame_idx == 8:
        out = flash_white(out)
    return out


# ---------------- NPCS (32x32 x 6f: idle 0..3, talk 4..5) ----------------
def draw_npc(npc_id: str, frame_idx: int) -> Image.Image:
    img = Image.new("RGBA", (32, 32), TRANS)
    d = ImageDraw.Draw(img)
    is_talk = frame_idx >= 4
    bob = [0, 0, 1, 0, -1, 0][frame_idx]
    blink = frame_idx == 2
    wave = frame_idx in (1, 3, 4, 5)

    px_rect(d, 11, 7 + bob, 10, 9, PAL["s"])
    if not blink:
        px_rect(d, 14, 11 + bob, 2, 2, PAL["e"])
        px_rect(d, 18, 11 + bob, 2, 2, PAL["e"])
    else:
        px_rect(d, 14, 12 + bob, 2, 1, PAL["e"])
        px_rect(d, 18, 12 + bob, 2, 1, PAL["e"])

    if is_talk and frame_idx == 4:
        px_rect(d, 16, 14 + bob, 2, 1, PAL["R"])

    if npc_id == "granny_pip":
        px_ell(d, 10, 4 + bob, 11, 5, PAL["w"])
        px_rect(d, 11, 16 + bob, 10, 10, PAL["r"])
        px_rect(d, 13, 17 + bob, 6, 8, PAL["w"])
    elif npc_id == "ranger_leo":
        px_rect(d, 9, 5 + bob, 14, 3, PAL["G"])
        px_rect(d, 11, 3 + bob, 10, 3, PAL["g"])
        px_rect(d, 11, 16 + bob, 10, 10, PAL["G"])
    elif npc_id == "miss_lily":
        px_rect(d, 10, 5 + bob, 12, 4, PAL["v"])
        px_rect(d, 11, 16 + bob, 10, 10, PAL["u"])
        px_rect(d, 14, 16 + bob, 4, 8, PAL["w"])
    elif npc_id == "grandpa_clock":
        px_rect(d, 10, 4 + bob, 12, 4, PAL["x"])
        px_rect(d, 12, 14 + bob, 8, 3, PAL["w"])
        px_rect(d, 11, 16 + bob, 10, 10, PAL["b"])
    else:  # light_owl
        px_ell(d, 9, 5 + bob, 14, 14, PAL["y"])
        px_ell(d, 11, 14 + bob, 10, 11, PAL["w"])
        px_rect(d, 15, 11 + bob, 2, 2, PAL["n"])

    px_rect(d, 12, 26, 3, 3, PAL["B"])
    px_rect(d, 17, 26, 3, 3, PAL["B"])
    px_rect(d, 21, (14 if wave else 18) + bob, 3, 3, PAL["s"])
    if is_talk:
        d.point((24, 8 + bob), fill=PAL["y"])
    return auto_outline(img)


# ---------------- PROPS & ANIMATED BATTLE FX ----------------
def build_props():
    props_dir = os.path.join(SPRITES_DIR, "props")
    ensure_dir(props_dir)

    # Chest: 4 frames 24x24
    chest_frames = []
    for i in range(4):
        im = Image.new("RGBA", (24, 24), TRANS)
        d = ImageDraw.Draw(im)
        if i < 2:
            px_rect(d, 4, 9, 16, 11, PAL["b"])
            px_rect(d, 4, 8, 16, 4, PAL["l"])
            px_rect(d, 4, 13, 16, 2, PAL["y"])
            px_rect(d, 10, 12, 4, 4, PAL["y"])
            if i == 1:
                d.point((6, 6), fill=PAL["y"])
                d.point((18, 7), fill=PAL["k"])
        else:
            px_rect(d, 4, 12, 16, 8, PAL["b"])
            px_rect(d, 4, 5, 16, 5, PAL["l"])
            px_rect(d, 6, 10, 12, 3, PAL["y"])
            d.point((9, 3), fill=PAL["k"])
            d.point((15, 4), fill=PAL["y"])
        chest_frames.append(auto_outline(im))
    make_strip(chest_frames, 24, 24).save(os.path.join(props_dir, "chest.png"), "PNG")

    # Cozy Rest Cottage (56x56)
    cott = Image.new("RGBA", (56, 56), TRANS)
    d = ImageDraw.Draw(cott)
    px_rect(d, 38, 6, 7, 14, PAL["R"])
    px_rect(d, 8, 24, 40, 28, PAL["L"])
    d.polygon([(4, 25), (28, 9), (52, 25)], fill=PAL["r"])
    px_rect(d, 23, 35, 10, 17, PAL["b"])
    px_rect(d, 30, 43, 2, 2, PAL["y"])
    px_rect(d, 12, 32, 8, 8, PAL["y"])
    px_rect(d, 36, 32, 8, 8, PAL["y"])
    px_rect(d, 24, 22, 8, 6, PAL["g"])
    px_rect(d, 26, 24, 4, 2, PAL["r"])
    auto_outline(cott).save(os.path.join(props_dir, "rest_house.png"), "PNG")

    # Town Wardrobe & Shop Stall (48x48)
    stall = Image.new("RGBA", (48, 48), TRANS)
    d = ImageDraw.Draw(stall)
    px_rect(d, 7, 18, 4, 26, PAL["b"])
    px_rect(d, 37, 18, 4, 26, PAL["b"])
    px_rect(d, 5, 31, 38, 13, PAL["l"])
    for sx in range(4, 44, 5):
        col = PAL["r"] if ((sx - 4) // 5) % 2 == 0 else PAL["w"]
        px_rect(d, sx, 10, 5, 10, col)
    px_rect(d, 13, 25, 8, 5, PAL["v"])
    px_rect(d, 26, 25, 8, 6, PAL["u"])
    auto_outline(stall).save(os.path.join(props_dir, "shop_stall.png"), "PNG")

    # Boss Rune Gate (48x56 x 2 frames)
    gate_frames = []
    for i in range(2):
        g = Image.new("RGBA", (48, 56), TRANS)
        gd = ImageDraw.Draw(g)
        px_rect(gd, 6, 12, 8, 40, PAL["X"])
        px_rect(gd, 34, 12, 8, 40, PAL["X"])
        px_rect(gd, 4, 6, 40, 9, PAL["x"])
        swirl = PAL["v"] if i == 0 else PAL["k"]
        px_ell(gd, 15, 16, 18, 34, PAL["V"])
        px_ell(gd, 18, 20, 12, 26, swirl)
        px_rect(gd, 22, 7, 4, 4, PAL["y"])
        gate_frames.append(auto_outline(g))
    make_strip(gate_frames, 48, 56).save(os.path.join(props_dir, "boss_gate.png"), "PNG")
    build_fx_only()


def build_fx_only():
    props_dir = os.path.join(SPRITES_DIR, "props")
    ensure_dir(props_dir)
    # Legacy FX sheet: 6 cells of 32x32
    fx_frames = []
    for kind in range(6):
        fx = Image.new("RGBA", (32, 32), TRANS)
        fd = ImageDraw.Draw(fx)
        if kind == 0:
            fd.line((6, 26, 26, 6), fill=PAL["k"], width=4)
            fd.line((9, 25, 25, 9), fill=PAL["w"], width=2)
        elif kind == 1:
            px_ell(fd, 7, 8, 16, 16, PAL["n"])
            px_ell(fd, 11, 11, 10, 10, PAL["y"])
            px_ell(fd, 15, 13, 4, 4, PAL["w"])
        elif kind == 2:
            px_ell(fd, 5, 5, 22, 22, PAL["u"])
            px_ell(fd, 9, 9, 14, 14, PAL["k"])
        elif kind == 3:
            px_rect(fd, 13, 6, 6, 20, PAL["g"])
            px_rect(fd, 6, 13, 20, 6, PAL["g"])
            px_rect(fd, 14, 8, 4, 16, PAL["m"])
        elif kind == 4:
            for idx, col in enumerate([PAL["r"], PAL["n"], PAL["y"], PAL["g"], PAL["u"], PAL["v"]]):
                px_ell(fd, 4 + idx * 2, 6 + idx, 20 - idx * 2, 20 - idx * 2, col)
        else:
            px_ell(fd, 8, 9, 8, 8, PAL["r"])
            px_ell(fd, 16, 9, 8, 8, PAL["r"])
            fd.polygon([(8, 14), (24, 14), (16, 24)], fill=PAL["r"])
        fx_frames.append(auto_outline(fx))
    make_strip(fx_frames, 32, 32).save(os.path.join(props_dir, "fx_sheet.png"), "PNG")

    # Multi-frame Animated FX Sheet: 24 frames of 32x32
    # charge[0..2], slash[3..5], fireball[6..8], shield[9..11], heal[12..15], rainbow[16..19], purify[20..23]
    anim_frames = []
    # charge 0..2
    for f in range(3):
        im = Image.new("RGBA", (32, 32), TRANS)
        d = ImageDraw.Draw(im)
        r = 5 + f * 3
        d.ellipse((16 - r, 16 - r, 16 + r, 16 + r), outline=PAL["y"] if f % 2 == 0 else PAL["k"], width=2)
        px_rect(d, 15, 15, 3, 3, PAL["w"])
        anim_frames.append(auto_outline(im))
    # slash 3..5
    for f in range(3):
        im = Image.new("RGBA", (32, 32), TRANS)
        d = ImageDraw.Draw(im)
        shift = (f - 1) * 3
        d.line((5, 25 - shift, 26, 6 - shift), fill=PAL["k"], width=4 - (f // 2))
        d.line((8, 24 - shift, 25, 8 - shift), fill=PAL["w"], width=2)
        anim_frames.append(auto_outline(im))
    # fireball 6..8
    for f in range(3):
        im = Image.new("RGBA", (32, 32), TRANS)
        d = ImageDraw.Draw(im)
        px_ell(d, 6 + f, 8, 18, 16, PAL["r"] if f == 1 else PAL["n"])
        px_ell(d, 10 + f, 10, 11, 11, PAL["y"])
        px_ell(d, 14, 13, 5, 5, PAL["w"])
        anim_frames.append(auto_outline(im))
    # shield 9..11
    for f in range(3):
        im = Image.new("RGBA", (32, 32), TRANS)
        d = ImageDraw.Draw(im)
        rad = 10 + (f % 2)
        px_ell(d, 16 - rad, 16 - rad, rad * 2, rad * 2, PAL["u"])
        px_ell(d, 19 - rad, 19 - rad, (rad - 3) * 2, (rad - 3) * 2, PAL["k"])
        px_rect(d, 15, 11 + f, 2, 8, PAL["w"])
        anim_frames.append(auto_outline(im))
    # heal 12..15
    for f in range(4):
        im = Image.new("RGBA", (32, 32), TRANS)
        d = ImageDraw.Draw(im)
        lift = f * 2
        px_rect(d, 13, 8 - lift // 2, 6, 16, PAL["g"])
        px_rect(d, 8, 13 - lift // 2, 16, 6, PAL["g"])
        px_rect(d, 14, 10 - lift // 2, 4, 12, PAL["m"])
        px_rect(d, 5, 20 - lift, 3, 3, PAL["p"])
        px_rect(d, 24, 18 - lift, 3, 3, PAL["y"])
        anim_frames.append(auto_outline(im))
    # rainbow 16..19
    for f in range(4):
        im = Image.new("RGBA", (32, 32), TRANS)
        d = ImageDraw.Draw(im)
        cols = [PAL["r"], PAL["n"], PAL["y"], PAL["g"], PAL["u"], PAL["v"]]
        for idx in range(5):
            col = cols[(idx + f) % len(cols)]
            px_ell(d, 3 + idx * 2, 5 + idx, 22 - idx * 3, 22 - idx * 3, col)
        anim_frames.append(auto_outline(im))
    # purify 20..23
    for f in range(4):
        im = Image.new("RGBA", (32, 32), TRANS)
        d = ImageDraw.Draw(im)
        r = 5 + f * 3
        d.ellipse((16 - r, 16 - r, 16 + r, 16 + r), outline=PAL["y"], width=2)
        px_rect(d, 14, 4 + f, 4, 4, PAL["k"])
        px_rect(d, 6 + f, 20, 3, 3, PAL["p"])
        px_rect(d, 23 - f, 20, 3, 3, PAL["w"])
        anim_frames.append(auto_outline(im))
    make_strip(anim_frames, 32, 32).save(os.path.join(props_dir, "fx_anim_sheet.png"), "PNG")

    # Boss Signature FX Sheet: 15 frames of 32x32 (3f each for 5 bosses)
    # slime_king[0..2], bear_king[3..5], chalk_boss[6..8], clock_guard[9..11], lord_mute[12..14]
    boss_fx = []
    # slime_king: Picky Bubble Volley
    for f in range(3):
        im = Image.new("RGBA", (32, 32), TRANS)
        d = ImageDraw.Draw(im)
        px_ell(d, 5 + f, 10 - f, 12, 12, PAL["m"])
        px_ell(d, 8 + f, 12 - f, 4, 4, PAL["w"])
        px_ell(d, 17, 14 + f, 9, 9, PAL["y"])
        px_ell(d, 14 - f, 6, 7, 7, PAL["g"])
        boss_fx.append(auto_outline(im))
    # bear_king: Leaf Roar Shockwave
    for f in range(3):
        im = Image.new("RGBA", (32, 32), TRANS)
        d = ImageDraw.Draw(im)
        px_ell(d, 6, 12 + (f % 2), 18, 12, PAL["l"])
        px_ell(d, 4 + f * 2, 7, 7, 5, PAL["g"])
        px_ell(d, 19 - f * 2, 6, 7, 5, PAL["m"])
        px_rect(d, 10, 18, 12, 4, PAL["b"])
        boss_fx.append(auto_outline(im))
    # chalk_boss: Scrambled Chalk Rain
    for f in range(3):
        im = Image.new("RGBA", (32, 32), TRANS)
        d = ImageDraw.Draw(im)
        px_rect(d, 6, 7 + f * 2, 10, 4, PAL["w"])
        px_rect(d, 16, 13 - f * 2, 9, 4, PAL["y"])
        px_rect(d, 10 + f, 20, 4, 4, PAL["p"])
        px_rect(d, 20 - f, 6, 4, 4, PAL["k"])
        boss_fx.append(auto_outline(im))
    # clock_guard: Gear Time Wave
    for f in range(3):
        im = Image.new("RGBA", (32, 32), TRANS)
        d = ImageDraw.Draw(im)
        px_ell(d, 7, 7, 18, 18, PAL["y"])
        px_ell(d, 11, 11, 10, 10, PAL["b"])
        if f % 2 == 0:
            px_rect(d, 14, 3, 4, 26, PAL["Y"])
            px_rect(d, 3, 14, 26, 4, PAL["Y"])
        else:
            d.line((6, 6, 25, 25), fill=PAL["Y"], width=4)
            d.line((25, 6, 6, 25), fill=PAL["Y"], width=4)
        px_ell(d, 13, 13, 6, 6, PAL["w"])
        boss_fx.append(auto_outline(im))
    # lord_mute: Silence Crystal Storm
    for f in range(3):
        im = Image.new("RGBA", (32, 32), TRANS)
        d = ImageDraw.Draw(im)
        d.polygon([(16, 4 + f), (24, 15), (16, 27 - f), (8, 15)], fill=PAL["v"])
        d.polygon([(16, 8 + f), (20, 15), (16, 23 - f), (12, 15)], fill=PAL["q"])
        px_rect(d, 4, 10 + f, 3, 3, PAL["y"])
        px_rect(d, 25, 18 - f, 3, 3, PAL["k"])
        boss_fx.append(auto_outline(im))
    make_strip(boss_fx, 32, 32).save(os.path.join(props_dir, "boss_fx_sheet.png"), "PNG")


def main():
    pets_dir = os.path.join(SPRITES_DIR, "pets")
    mon_dir = os.path.join(SPRITES_DIR, "monsters")
    npc_dir = os.path.join(SPRITES_DIR, "npcs")
    ensure_dir(pets_dir)
    ensure_dir(mon_dir)
    ensure_dir(npc_dir)

    for pet_id in PET_COLORS:
        egg = make_strip([draw_pet_egg(pet_id, f) for f in range(8)], 24, 24)
        egg.save(os.path.join(pets_dir, f"{pet_id}_egg.png"), "PNG")
        for st in (1, 2, 3):
            strip = make_strip([draw_pet_stage(pet_id, st, f) for f in range(12)], 24, 24)
            strip.save(os.path.join(pets_dir, f"{pet_id}_s{st}.png"), "PNG")

    for mid in ["slime", "mushroom", "fox_imp", "eraser_bird", "clock_bug", "shadow_beast"]:
        strip = make_strip([draw_regular_monster(mid, f) for f in range(14)], 32, 32)
        strip.save(os.path.join(mon_dir, f"{mid}.png"), "PNG")

    for bid in ["slime_king", "bear_king", "chalk_boss", "clock_guard", "lord_mute"]:
        strip = make_strip([draw_boss_monster(bid, f) for f in range(14)], 48, 48)
        strip.save(os.path.join(mon_dir, f"{bid}.png"), "PNG")

    for nid in ["granny_pip", "ranger_leo", "miss_lily", "grandpa_clock", "light_owl"]:
        strip = make_strip([draw_npc(nid, f) for f in range(6)], 32, 32)
        strip.save(os.path.join(npc_dir, f"{nid}.png"), "PNG")

    build_props()
    print("Pets (12f), Eggs (8f), Monsters/Bosses (14f), NPCs (6f) & Animated FX built cleanly.")


if __name__ == "__main__":
    main()

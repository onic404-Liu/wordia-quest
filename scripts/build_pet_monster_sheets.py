"""Track B-2: Pet (3 stages + egg), Monster, Boss, NPC, and Interactive Prop Sprite Sheets."""
import os
import math
from PIL import Image, ImageDraw
from palette import OUTLINE, TRANS, PAL, ensure_dir, make_strip, auto_outline, flash_white, shift_img

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPRITES_DIR = os.path.join(ROOT, "public", "assets", "sprites")


def px_rect(d, x, y, w, h, col):
    d.rectangle((x, y, x + w - 1, y + h - 1), fill=col)


def px_ell(d, x, y, w, h, col):
    d.ellipse((x, y, x + w - 1, y + h - 1), fill=col)


# ---------------- PETS (24x24 x 4 frames = 96x24) ----------------
PET_COLORS = {
    "pip":   (PAL["r"], PAL["p"], PAL["R"], PAL["g"]),     # Apple spirit
    "hooty": (PAL["l"], PAL["L"], PAL["b"], PAL["y"]),     # Forest owl
    "puff":  (PAL["v"], PAL["q"], PAL["V"], PAL["k"]),     # Magic cloud puff
    "ticky": (PAL["y"], PAL["w"], PAL["n"], PAL["u"]),     # Clockwork sprite
    "lumi":  (PAL["k"], PAL["w"], PAL["u"], PAL["y"]),     # Starlight fox/dragon
}


def draw_pet_egg(pet_id: str, frame_idx: int) -> Image.Image:
    base, hi, sh, acc = PET_COLORS[pet_id]
    img = Image.new("RGBA", (24, 24), TRANS)
    d = ImageDraw.Draw(img)
    tilt = [-1, 0, 1, 0][frame_idx]
    hop = [0, -1, 0, -1][frame_idx]
    cx, cy = 7 + tilt, 6 + hop
    px_ell(d, cx, cy, 10, 13, base)
    px_ell(d, cx + 2, cy + 2, 4, 5, hi)
    # Cute spot band
    d.point((cx + 3, cy + 7), fill=acc)
    d.point((cx + 4, cy + 8), fill=acc)
    d.point((cx + 7, cy + 5), fill=hi)
    d.point((cx + 6, cy + 9), fill=sh)
    return auto_outline(img)


def draw_pet_stage(pet_id: str, stage: int, frame_idx: int) -> Image.Image:
    base, hi, sh, acc = PET_COLORS[pet_id]
    img = Image.new("RGBA", (24, 24), TRANS)
    d = ImageDraw.Draw(img)
    bob = [0, -1, -2, -1][frame_idx]
    blink = frame_idx == 2

    if pet_id == "pip":
        # Apple creature growing leaf -> twin wings -> golden crown
        px_ell(d, 5, 7 + bob, 14, 12, base)
        px_ell(d, 7, 9 + bob, 5, 4, hi)
        px_rect(d, 11, 4 + bob, 2, 3, PAL["b"])
        px_ell(d, 12, 3 + bob, 5, 3, acc)
        if stage >= 2:
            # Leafy wing buds
            wing_dy = 1 if frame_idx % 2 == 0 else -1
            px_ell(d, 2, 10 + bob + wing_dy, 4, 4, PAL["m"])
            px_ell(d, 18, 10 + bob + wing_dy, 4, 4, PAL["m"])
        if stage == 3:
            # Tiny golden apple crown
            px_rect(d, 9, 2 + bob, 6, 2, PAL["y"])
            d.point((9, 1 + bob), fill=PAL["y"])
            d.point((12, 1 + bob), fill=PAL["y"])
            d.point((14, 1 + bob), fill=PAL["y"])
    elif pet_id == "hooty":
        # Round owl growing ear tufts -> spread wings -> star crest
        px_ell(d, 6, 6 + bob, 12, 13, base)
        px_ell(d, 8, 11 + bob, 8, 7, hi)
        # Ear tufts
        px_rect(d, 6, 4 + bob, 2, 3, sh)
        px_rect(d, 16, 4 + bob, 2, 3, sh)
        # Beak
        px_rect(d, 11, 11 + bob, 2, 2, acc)
        if stage >= 2:
            flap = 1 if frame_idx % 2 == 0 else -1
            px_ell(d, 2, 10 + bob + flap, 5, 6, sh)
            px_ell(d, 17, 10 + bob + flap, 5, 6, sh)
        if stage == 3:
            px_rect(d, 10, 2 + bob, 4, 2, PAL["y"])
            d.point((12, 1 + bob), fill=PAL["k"])
    elif pet_id == "puff":
        # Magic cloud-cat growing wizard ribbon -> floating star orbs -> halo
        px_ell(d, 4, 8 + bob, 16, 10, base)
        px_ell(d, 6, 5 + bob, 12, 10, hi)
        px_rect(d, 6, 4 + bob, 2, 2, base)
        px_rect(d, 16, 4 + bob, 2, 2, base)
        if stage >= 2:
            px_rect(d, 10, 2 + bob, 4, 3, PAL["V"])
            d.point((12, 1 + bob), fill=PAL["y"])
        if stage == 3:
            orb_dy = [0, 1, 0, -1][frame_idx]
            px_rect(d, 2, 7 + orb_dy, 2, 2, PAL["y"])
            px_rect(d, 20, 7 - orb_dy, 2, 2, PAL["k"])
    elif pet_id == "ticky":
        # Golden clockwork chick/bot growing wind-up key -> mini gears -> wings
        px_rect(d, 6, 7 + bob, 12, 11, base)
        px_rect(d, 7, 8 + bob, 10, 4, hi)
        # Wind-up key on top
        px_rect(d, 11, 4 + bob, 2, 3, PAL["x"])
        px_rect(d, 9, 3 + bob, 6, 2, PAL["u"])
        if stage >= 2:
            px_rect(d, 3, 10 + bob, 3, 5, acc)
            px_rect(d, 18, 10 + bob, 3, 5, acc)
        if stage == 3:
            px_rect(d, 8, 1 + bob, 8, 2, PAL["k"])
    else:  # lumi
        # Starlight dragon-fox growing tail -> crystal wings -> rainbow crest
        px_ell(d, 5, 8 + bob, 13, 11, base)
        px_ell(d, 7, 10 + bob, 9, 7, hi)
        px_rect(d, 6, 4 + bob, 3, 4, sh)
        px_rect(d, 15, 4 + bob, 3, 4, sh)
        if stage >= 2:
            flap = [0, -1, 0, 1][frame_idx]
            px_ell(d, 1, 9 + bob + flap, 5, 6, PAL["q"])
            px_ell(d, 18, 9 + bob + flap, 5, 6, PAL["q"])
        if stage == 3:
            px_rect(d, 10, 2 + bob, 4, 2, PAL["y"])
            d.point((11, 1 + bob), fill=PAL["p"])
            d.point((12, 1 + bob), fill=PAL["k"])

    # Eyes + rosy cheeks
    ey = 11 + bob
    if blink:
        px_rect(d, 8, ey + 1, 2, 1, PAL["e"])
        px_rect(d, 14, ey + 1, 2, 1, PAL["e"])
    else:
        px_rect(d, 8, ey, 2, 2, PAL["e"])
        d.point((8, ey), fill=PAL["w"])
        px_rect(d, 14, ey, 2, 2, PAL["e"])
        d.point((14, ey), fill=PAL["w"])
    d.point((7, ey + 2), fill=PAL["c"])
    d.point((16, ey + 2), fill=PAL["c"])

    return auto_outline(img)


# ---------------- MONSTERS (32x32 x 8 frames) & BOSSES (48x48 x 8 frames) ----------------
def draw_regular_monster(sprite_id: str, frame_idx: int) -> Image.Image:
    # 0..3 idle, 4..5 attack, 6..7 hurt
    img = Image.new("RGBA", (32, 32), TRANS)
    d = ImageDraw.Draw(img)
    bob = [0, -1, 0, 1, -2, 0, -1, 0][frame_idx]
    lunge = [0, 0, 0, 0, 2, -3, 2, 1][frame_idx]

    if sprite_id == "slime":
        px_ell(d, 6 + lunge, 12 + bob, 20, 15, PAL["g"])
        px_ell(d, 9 + lunge, 14 + bob, 7, 5, PAL["m"])
        # Cute cheeky sprout on head
        px_rect(d, 15 + lunge, 8 + bob, 2, 4, PAL["G"])
        px_ell(d, 16 + lunge, 7 + bob, 4, 3, PAL["m"])
        ey = 18 + bob
        px_rect(d, 10 + lunge, ey, 3, 3, PAL["e"])
        px_rect(d, 18 + lunge, ey, 3, 3, PAL["e"])
        d.point((10 + lunge, ey), fill=PAL["w"])
        d.point((18 + lunge, ey), fill=PAL["w"])
    elif sprite_id == "mushroom":
        # Spotted bouncy mushroom imp
        px_rect(d, 11 + lunge, 17 + bob, 10, 10, PAL["w"])
        px_ell(d, 5 + lunge, 7 + bob, 22, 13, PAL["r"])
        px_ell(d, 8 + lunge, 9 + bob, 4, 4, PAL["w"])
        px_ell(d, 18 + lunge, 10 + bob, 4, 4, PAL["w"])
        px_ell(d, 13 + lunge, 8 + bob, 3, 3, PAL["y"])
        px_rect(d, 12 + lunge, 20 + bob, 2, 3, PAL["e"])
        px_rect(d, 17 + lunge, 20 + bob, 2, 3, PAL["e"])
    elif sprite_id == "fox_imp":
        # Mischievous forest fox-imp with leafy tail
        px_ell(d, 4 + lunge, 16 + bob, 7, 6, PAL["n"])
        px_ell(d, 9 + lunge, 10 + bob, 14, 16, PAL["n"])
        px_ell(d, 11 + lunge, 17 + bob, 10, 8, PAL["w"])
        px_rect(d, 9 + lunge, 6 + bob, 4, 5, PAL["N"])
        px_rect(d, 19 + lunge, 6 + bob, 4, 5, PAL["N"])
        px_rect(d, 11 + lunge, 13 + bob, 3, 2, PAL["e"])
        px_rect(d, 17 + lunge, 13 + bob, 3, 2, PAL["e"])
    elif sprite_id == "eraser_bird":
        # Pink-blue flying Eraser Bird
        flap = [0, -2, 0, 2, -2, 1, 0, 0][frame_idx]
        px_ell(d, 3 + lunge, 12 + bob + flap, 7, 5, PAL["u"])
        px_ell(d, 22 + lunge, 12 + bob + flap, 7, 5, PAL["u"])
        px_rect(d, 8 + lunge, 10 + bob, 16, 12, PAL["p"])
        px_rect(d, 8 + lunge, 18 + bob, 16, 4, PAL["u"])
        px_rect(d, 11 + lunge, 13 + bob, 2, 3, PAL["e"])
        px_rect(d, 18 + lunge, 13 + bob, 2, 3, PAL["e"])
        px_rect(d, 14 + lunge, 16 + bob, 3, 2, PAL["y"])
    elif sprite_id == "clock_bug":
        # Brass gear beetle
        px_ell(d, 6 + lunge, 11 + bob, 20, 14, PAL["Y"])
        px_ell(d, 8 + lunge, 12 + bob, 16, 8, PAL["y"])
        px_rect(d, 10 + lunge, 8 + bob, 2, 4, PAL["u"])
        px_rect(d, 20 + lunge, 8 + bob, 2, 4, PAL["u"])
        px_rect(d, 8 + lunge, 24 + bob, 2, 3, PAL["B"])
        px_rect(d, 15 + lunge, 24 + bob, 2, 3, PAL["B"])
        px_rect(d, 22 + lunge, 24 + bob, 2, 3, PAL["B"])
        px_rect(d, 10 + lunge, 15 + bob, 3, 3, PAL["e"])
        px_rect(d, 17 + lunge, 15 + bob, 3, 3, PAL["e"])
    else:  # shadow_beast
        # Cute star-violet Shadow Bat-Cat
        flap = [0, -2, 0, 2, -2, 1, 0, 0][frame_idx]
        px_ell(d, 2 + lunge, 11 + bob + flap, 8, 6, PAL["V"])
        px_ell(d, 22 + lunge, 11 + bob + flap, 8, 6, PAL["V"])
        px_ell(d, 8 + lunge, 9 + bob, 16, 16, PAL["v"])
        px_rect(d, 9 + lunge, 5 + bob, 3, 5, PAL["V"])
        px_rect(d, 20 + lunge, 5 + bob, 3, 5, PAL["V"])
        px_rect(d, 11 + lunge, 14 + bob, 3, 3, PAL["y"])
        px_rect(d, 18 + lunge, 14 + bob, 3, 3, PAL["y"])

    out = auto_outline(img)
    if frame_idx in (6, 7):
        out = flash_white(out)
    return out


def draw_boss_monster(sprite_id: str, frame_idx: int) -> Image.Image:
    # 48x48 x 8 frames
    img = Image.new("RGBA", (48, 48), TRANS)
    d = ImageDraw.Draw(img)
    bob = [0, -2, 0, 1, -3, 1, -1, 0][frame_idx]
    lunge = [0, 0, 0, 0, 3, -4, 3, 1][frame_idx]

    if sprite_id == "slime_king":
        px_ell(d, 7 + lunge, 16 + bob, 34, 26, PAL["g"])
        px_ell(d, 12 + lunge, 20 + bob, 12, 8, PAL["m"])
        # Golden King Crown
        px_rect(d, 16 + lunge, 10 + bob, 16, 6, PAL["y"])
        px_rect(d, 16 + lunge, 6 + bob, 3, 4, PAL["y"])
        px_rect(d, 23 + lunge, 5 + bob, 3, 5, PAL["y"])
        px_rect(d, 29 + lunge, 6 + bob, 3, 4, PAL["y"])
        px_rect(d, 22 + lunge, 12 + bob, 4, 3, PAL["r"])
        # Big expressive eyes
        px_rect(d, 14 + lunge, 26 + bob, 4, 5, PAL["e"])
        px_rect(d, 28 + lunge, 26 + bob, 4, 5, PAL["e"])
        px_rect(d, 14 + lunge, 26 + bob, 2, 2, PAL["w"])
        px_rect(d, 28 + lunge, 26 + bob, 2, 2, PAL["w"])
        px_rect(d, 20 + lunge, 34 + bob, 7, 3, PAL["R"])
    elif sprite_id == "bear_king":
        px_ell(d, 8 + lunge, 12 + bob, 32, 30, PAL["b"])
        px_ell(d, 14 + lunge, 24 + bob, 20, 16, PAL["L"])
        px_ell(d, 8 + lunge, 8 + bob, 9, 9, PAL["b"])
        px_ell(d, 31 + lunge, 8 + bob, 9, 9, PAL["b"])
        # Leaf crown
        px_rect(d, 17 + lunge, 7 + bob, 14, 4, PAL["g"])
        px_rect(d, 15 + lunge, 19 + bob, 4, 4, PAL["e"])
        px_rect(d, 29 + lunge, 19 + bob, 4, 4, PAL["e"])
        px_ell(d, 21 + lunge, 25 + bob, 6, 4, PAL["B"])
    elif sprite_id == "chalk_boss":
        # Giant Chalkboard Trickster with glowing letters & crown
        px_rect(d, 8 + lunge, 10 + bob, 32, 28, PAL["G"])
        d.rectangle((8 + lunge, 10 + bob, 39 + lunge, 37 + bob), outline=PAL["l"], width=3)
        px_rect(d, 13 + lunge, 38 + bob, 6, 6, PAL["w"])
        px_rect(d, 29 + lunge, 38 + bob, 6, 6, PAL["w"])
        px_rect(d, 15 + lunge, 18 + bob, 4, 5, PAL["y"])
        px_rect(d, 29 + lunge, 18 + bob, 4, 5, PAL["y"])
        px_rect(d, 19 + lunge, 27 + bob, 10, 3, PAL["w"])
    elif sprite_id == "clock_guard":
        # Brass Clockwork Knight
        px_ell(d, 10 + lunge, 10 + bob, 28, 28, PAL["y"])
        px_ell(d, 14 + lunge, 14 + bob, 20, 20, PAL["w"])
        px_rect(d, 23 + lunge, 16 + bob, 2, 8, PAL["V"])
        px_rect(d, 23 + lunge, 22 + bob, 7, 2, PAL["r"])
        px_rect(d, 14 + lunge, 36 + bob, 7, 8, PAL["B"])
        px_rect(d, 27 + lunge, 36 + bob, 7, 8, PAL["B"])
        px_rect(d, 16 + lunge, 20 + bob, 3, 3, PAL["e"])
        px_rect(d, 29 + lunge, 20 + bob, 3, 3, PAL["e"])
    else:  # lord_mute
        # Lord Mute: Dramatic purple-cloaked wizard with floating crystal horns
        px_ell(d, 10 + lunge, 14 + bob, 28, 28, PAL["V"])
        px_ell(d, 14 + lunge, 10 + bob, 20, 16, PAL["v"])
        px_rect(d, 11 + lunge, 4 + bob, 4, 8, PAL["q"])
        px_rect(d, 33 + lunge, 4 + bob, 4, 8, PAL["q"])
        # Glowing golden visor eyes
        px_rect(d, 17 + lunge, 17 + bob, 4, 3, PAL["y"])
        px_rect(d, 27 + lunge, 17 + bob, 4, 3, PAL["y"])
        # Magic cape gems
        px_rect(d, 22 + lunge, 26 + bob, 4, 4, PAL["k"])

    out = auto_outline(img)
    if frame_idx in (6, 7):
        out = flash_white(out)
    return out


# ---------------- NPCS (32x32 x 4 frames) ----------------
def draw_npc(npc_id: str, frame_idx: int) -> Image.Image:
    img = Image.new("RGBA", (32, 32), TRANS)
    d = ImageDraw.Draw(img)
    bob = [0, 0, 1, 0][frame_idx]
    blink = frame_idx == 2
    wave = frame_idx in (1, 3)

    # Head + body
    px_rect(d, 11, 7 + bob, 10, 9, PAL["s"])
    if not blink:
        px_rect(d, 14, 11 + bob, 2, 2, PAL["e"])
        px_rect(d, 18, 11 + bob, 2, 2, PAL["e"])
    else:
        px_rect(d, 14, 12 + bob, 2, 1, PAL["e"])
        px_rect(d, 18, 12 + bob, 2, 1, PAL["e"])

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
        px_rect(d, 12, 14 + bob, 8, 3, PAL["w"])  # beard
        px_rect(d, 11, 16 + bob, 10, 10, PAL["b"])
    else:  # light_owl
        px_ell(d, 9, 5 + bob, 14, 14, PAL["y"])
        px_ell(d, 11, 14 + bob, 10, 11, PAL["w"])
        px_rect(d, 15, 11 + bob, 2, 2, PAL["n"])

    # Boots & waving arm
    px_rect(d, 12, 26, 3, 3, PAL["B"])
    px_rect(d, 17, 26, 3, 3, PAL["B"])
    px_rect(d, 21, (14 if wave else 18) + bob, 3, 3, PAL["s"])
    return auto_outline(img)


# ---------------- PROPS & FX ----------------
def build_props():
    props_dir = os.path.join(SPRITES_DIR, "props")
    ensure_dir(props_dir)

    # Chest: 4 frames (0,1 closed shimmer; 2,3 open glow) 24x24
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

    # Cozy Rest Cottage (56x56) - single crisp architectural sprite for lane
    cott = Image.new("RGBA", (56, 56), TRANS)
    d = ImageDraw.Draw(cott)
    px_rect(d, 38, 6, 7, 14, PAL["R"])          # chimney
    px_rect(d, 8, 24, 40, 28, PAL["L"])          # cream-wood wall
    d.polygon([(4, 25), (28, 9), (52, 25)], fill=PAL["r"])
    px_rect(d, 23, 35, 10, 17, PAL["b"])         # door
    px_rect(d, 30, 43, 2, 2, PAL["y"])           # knob
    px_rect(d, 12, 32, 8, 8, PAL["y"])           # glowing window
    px_rect(d, 36, 32, 8, 8, PAL["y"])
    px_rect(d, 24, 22, 8, 6, PAL["g"])           # heart/leaf plaque
    px_rect(d, 26, 24, 4, 2, PAL["r"])
    auto_outline(cott).save(os.path.join(props_dir, "rest_house.png"), "PNG")

    # Town Wardrobe & Shop Stall (48x48)
    stall = Image.new("RGBA", (48, 48), TRANS)
    d = ImageDraw.Draw(stall)
    px_rect(d, 7, 18, 4, 26, PAL["b"])
    px_rect(d, 37, 18, 4, 26, PAL["b"])
    px_rect(d, 5, 31, 38, 13, PAL["l"])
    # Striped awning
    for sx in range(4, 44, 5):
        col = PAL["r"] if ((sx - 4) // 5) % 2 == 0 else PAL["w"]
        px_rect(d, sx, 10, 5, 10, col)
    # Displayed hat + shirt icon on counter
    px_rect(d, 13, 25, 8, 5, PAL["v"])
    px_rect(d, 26, 25, 8, 6, PAL["u"])
    auto_outline(stall).save(os.path.join(props_dir, "shop_stall.png"), "PNG")

    # Boss Rune Gate (48x56 x 2 frames glow)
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

    # FX sheet: 6 cells of 32x32 (slash, fireball, shield, heal, rainbow, heart)
    fx_frames = []
    for kind in range(6):
        fx = Image.new("RGBA", (32, 32), TRANS)
        fd = ImageDraw.Draw(fx)
        if kind == 0:  # slash
            fd.line((6, 26, 26, 6), fill=PAL["k"], width=4)
            fd.line((9, 25, 25, 9), fill=PAL["w"], width=2)
        elif kind == 1:  # fireball
            px_ell(fd, 7, 8, 16, 16, PAL["n"])
            px_ell(fd, 11, 11, 10, 10, PAL["y"])
            px_ell(fd, 15, 13, 4, 4, PAL["w"])
        elif kind == 2:  # shield
            px_ell(fd, 5, 5, 22, 22, PAL["u"])
            px_ell(fd, 9, 9, 14, 14, PAL["k"])
        elif kind == 3:  # heal
            px_rect(fd, 13, 6, 6, 20, PAL["g"])
            px_rect(fd, 6, 13, 20, 6, PAL["g"])
            px_rect(fd, 14, 8, 4, 16, PAL["m"])
        elif kind == 4:  # rainbow burst
            for idx, col in enumerate([PAL["r"], PAL["n"], PAL["y"], PAL["g"], PAL["u"], PAL["v"]]):
                px_ell(fd, 4 + idx * 2, 6 + idx, 20 - idx * 2, 20 - idx * 2, col)
        else:  # heart pop
            px_ell(fd, 8, 9, 8, 8, PAL["r"])
            px_ell(fd, 16, 9, 8, 8, PAL["r"])
            fd.polygon([(8, 14), (24, 14), (16, 24)], fill=PAL["r"])
        fx_frames.append(auto_outline(fx))
    make_strip(fx_frames, 32, 32).save(os.path.join(props_dir, "fx_sheet.png"), "PNG")


def main():
    pets_dir = os.path.join(SPRITES_DIR, "pets")
    mon_dir = os.path.join(SPRITES_DIR, "monsters")
    npc_dir = os.path.join(SPRITES_DIR, "npcs")
    ensure_dir(pets_dir)
    ensure_dir(mon_dir)
    ensure_dir(npc_dir)

    for pet_id in PET_COLORS:
        egg = make_strip([draw_pet_egg(pet_id, f) for f in range(4)], 24, 24)
        egg.save(os.path.join(pets_dir, f"{pet_id}_egg.png"), "PNG")
        for st in (1, 2, 3):
            strip = make_strip([draw_pet_stage(pet_id, st, f) for f in range(4)], 24, 24)
            strip.save(os.path.join(pets_dir, f"{pet_id}_s{st}.png"), "PNG")

    for mid in ["slime", "mushroom", "fox_imp", "eraser_bird", "clock_bug", "shadow_beast"]:
        strip = make_strip([draw_regular_monster(mid, f) for f in range(8)], 32, 32)
        strip.save(os.path.join(mon_dir, f"{mid}.png"), "PNG")

    for bid in ["slime_king", "bear_king", "chalk_boss", "clock_guard", "lord_mute"]:
        strip = make_strip([draw_boss_monster(bid, f) for f in range(8)], 48, 48)
        strip.save(os.path.join(mon_dir, f"{bid}.png"), "PNG")

    for nid in ["granny_pip", "ranger_leo", "miss_lily", "grandpa_clock", "light_owl"]:
        strip = make_strip([draw_npc(nid, f) for f in range(4)], 32, 32)
        strip.save(os.path.join(npc_dir, f"{nid}.png"), "PNG")

    build_props()
    print("Pets, Monsters, Bosses, NPCs & Props built cleanly.")


if __name__ == "__main__":
    main()

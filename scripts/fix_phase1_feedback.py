"""Phase 1 Playtest Polish & Asset Processor for Wordia Quest.
Fixes:
1. Smooth 8-frame Hero walk cycle + clean 4-frame overhead->forward sword swing (no weapon covering face).
2. Snugly seated, direction-matched 6 Hat layers (mirrored dragon/bunny caps with underside cavity stripped, wider prism/straw/wizard brims).
3. Genuine Open Treasure Chest frames (frames 2..3 of chest.png showing glittering gold & berries).
4. 32-bit Hi-Bit chibi Lord Mute (lord_mute.png 144x144x14) replacing legacy 16-bit purple circle.
5. Horizontally seamless 1024x448 Orchard Road panorama (orchard.png) for 1:1 world-locked scrolling without duplicate static cottages, while keeping orchard_title.png for TitleScreen.
"""
import json
import os
from collections import deque
import numpy as np
from PIL import Image, ImageEnhance, ImageOps

from process_hibit_phase1 import (
    crop_nonzero,
    extract_clean_sprite,
    make_squish_frame,
    remap_color_ramp,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, "public", "assets")
RAW = os.path.join(ROOT, "scripts", "raw_bg")
PARTS = os.path.join(RAW, "phase1_parts")


def make_horizontally_seamless(img_rgb: Image.Image, overlap: int = 128) -> Image.Image:
    """Turns an image of width (W + overlap) into an exact width-W horizontally tileable image
    using minimum-error dynamic programming seam carving + 8px cosine feathering."""
    arr = np.asarray(img_rgb, dtype=np.float32)
    h, full_w, _ = arr.shape
    out_w = full_w - overlap
    left_strip = arr[:, :overlap, :]
    right_strip = arr[:, out_w:full_w, :]

    # Squared RGB error between right wrap-around strip and left start strip
    err = np.sum((right_strip - left_strip) ** 2, axis=2)
    dp = err.copy()
    back = np.zeros((h, overlap), dtype=np.int32)

    for y in range(1, h):
        prev = dp[y - 1]
        for x in range(overlap):
            x0 = max(0, x - 2)
            x1 = min(overlap, x + 3)
            best_local = int(np.argmin(prev[x0:x1]))
            best_x = x0 + best_local
            dp[y, x] += prev[best_x]
            back[y, x] = best_x

    # Backtrack optimal seam path (clamp away from extreme 10px borders for smooth feather)
    seam = np.zeros(h, dtype=np.int32)
    seam[h - 1] = 10 + int(np.argmin(dp[h - 1, 10 : overlap - 10]))
    for y in range(h - 2, -1, -1):
        seam[y] = np.clip(back[y + 1, seam[y + 1]], 8, overlap - 9)

    result = arr[:, :out_w, :].copy()
    feather = 8.0
    xs = np.arange(overlap, dtype=np.float32)[None, :]
    # Weight of right_strip (1.0 to the left of seam -> smoothly 0.0 to the right of seam, so x=0 matches x=out_w!)
    dist = xs - seam[:, None]
    w_right = np.clip(0.5 - 0.5 * np.sin(np.clip(dist / feather, -1.0, 1.0) * (np.pi * 0.5)), 0.0, 1.0)[..., None]
    blended = right_strip * w_right + left_strip * (1.0 - w_right)
    result[:, :overlap, :] = blended
    return Image.fromarray(np.clip(result, 0, 255).astype(np.uint8), mode="RGB")


def build_seamless_orchard_bg():
    src = Image.open(os.path.join(RAW, "orchard_road_seamless.jpg")).convert("RGB")
    # 1376x768 -> 1152x516 -> crop y=42..490 (448px tall: preserves morning sky, distant hills & windmill + cobblestone road at y=356..428!)
    resized = src.resize((1152, 516), Image.Resampling.LANCZOS)
    resized = ImageEnhance.Sharpness(resized).enhance(1.15)
    cropped = resized.crop((0, 42, 1152, 490))  # 1152x448
    seamless = make_horizontally_seamless(cropped, overlap=128)  # exact 1024x448!
    out_path = os.path.join(PUB, "backgrounds", "orchard.png")
    seamless.save(out_path, "PNG")
    print(f"[BG] Saved horizontally seamless {out_path} ({seamless.size})")


def strip_hat_underside_cavity(hat_rgba: Image.Image, y_start_frac: float, lum_thresh: float, max_r: float = 255.0) -> Image.Image:
    arr = np.asarray(hat_rgba).copy()
    h, w, _ = arr.shape
    yy, _ = np.mgrid[0:h, 0:w]
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    cand = (arr[:, :, 3] > 0) & (yy > int(h * y_start_frac)) & (lum < lum_thresh) & (arr[:, :, 0] < max_r)
    cav = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(int(w * 0.14), int(w * 0.86)):
        for y in range(h - 1, int(h * y_start_frac), -1):
            if arr[y, x, 3] > 0:
                if cand[y, x]:
                    cav[y, x] = True
                    q.append((y, x))
                break
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not cav[ny, nx] and cand[ny, nx]:
                cav[ny, nx] = True
                q.append((ny, nx))
    arr[cav, 3] = 0
    cleaned, _ = crop_nonzero(Image.fromarray(arr, "RGBA"))
    return cleaned


def build_hero_walk_swing_and_hats():
    raw = np.asarray(Image.open(os.path.join(RAW, "hero_walk_poses.jpg")).convert("RGB"))
    H, W, _ = raw.shape
    cw, ch = W // 4, H // 2
    FRAME_S = 144
    FOOT_Y = 130
    SCALE = 90.0 / 343.0

    # Extract all 8 clean poses in 144x144 space
    # 0: Idle upright, 1: Walk knee-lift pass, 2: Walk stride reach, 3: Walk mid-stride
    # 4: Overhead windup, 5: Forward lunge slash, 6: Follow-through slash, 7: Happy jump
    base_poses = []
    head_centers = []
    for r in range(2):
        for c in range(4):
            sub = raw[r * ch + 8 : (r + 1) * ch - 8, c * cw + 8 : (c + 1) * cw - 8]
            clean = extract_clean_sprite(sub, preserve_glow=False)
            cropped, _ = crop_nonzero(clean)
            sw = round(cropped.width * SCALE)
            sh = round(cropped.height * SCALE)
            small = cropped.resize((sw, sh), Image.Resampling.LANCZOS)
            sa = np.asarray(small).copy()
            sa[:, :, 3] = np.where(sa[:, :, 3] > 110, 255, 0)
            small = Image.fromarray(sa, "RGBA")

            top_fg = sa[: int(sh * 0.42), :, 3] > 0
            _, hxs = np.where(top_fg)
            hcx_local = 0.5 * (hxs.min() + hxs.max())

            canvas = Image.new("RGBA", (FRAME_S, FRAME_S), (0, 0, 0, 0))
            ox = round(72 - hcx_local)
            oy = (FOOT_Y - 4 if (r == 1 and c == 3) else FOOT_Y) - sh
            canvas.paste(small, (ox, oy), small)
            base_poses.append(canvas)

            ca = np.asarray(canvas)
            ys, _ = np.where(ca[:, :, 3] > 0)
            head_centers.append((72.0, float(ys.min())))

    # Create Pose 8: Wide planted walk step (upper body of Pose 2 + wide planted legs of Pose 5 below belt y=104)
    p8 = Image.new("RGBA", (FRAME_S, FRAME_S), (0, 0, 0, 0))
    top_p2 = base_poses[2].crop((0, 0, FRAME_S, 105))
    bot_p5 = base_poses[5].crop((0, 105, FRAME_S, FRAME_S))
    p8.paste(top_p2, (0, 0), top_p2)
    p8.paste(bot_p5, (0, 105), bot_p5)
    base_poses.append(p8)
    head_centers.append(head_centers[2])

    # Create Pose 9: Push-off glide step (upper body of Pose 3 + mid-stride legs of Pose 6 below belt y=104)
    p9 = Image.new("RGBA", (FRAME_S, FRAME_S), (0, 0, 0, 0))
    top_p3 = base_poses[3].crop((0, 0, FRAME_S, 105))
    bot_p6 = base_poses[6].crop((0, 105, FRAME_S, FRAME_S))
    p9.paste(top_p3, (0, 0), top_p3)
    p9.paste(bot_p6, (0, 105), bot_p6)
    base_poses.append(p9)
    head_centers.append(head_centers[3])

    # Hand grip anchors (gx, gy) per base_pose index (0..9):
    # Note: Pose 4 (overhead windup) anchors weapon to raised arm (50, 63) pointing up-back (-34 deg) so face is 100% clear!
    # Poses 5 & 6 anchor weapon to extended front fist (100, 88) & (102, 85) slashing forward!
    HAND_ANCHORS = {
        0: (84.5, 95.0),
        1: (83.0, 93.5),
        2: (90.0, 93.0),
        3: (89.0, 92.5),
        4: (50.5, 63.5),
        5: (99.5, 88.5),
        6: (101.5, 85.5),
        7: (96.0, 64.0),
        8: (90.0, 93.0),
        9: (89.0, 92.5),
    }

    tunic_masks = []
    hair_masks = []
    yy, _ = np.mgrid[0:FRAME_S, 0:FRAME_S]
    for p_idx, p_canvas in enumerate(base_poses):
        arr = np.asarray(p_canvas, dtype=np.int16)
        fg = arr[:, :, 3] > 0
        tunic = fg & (arr[:, :, 1] > arr[:, :, 0] + 8) & (arr[:, :, 1] > arr[:, :, 2] + 10)
        tunic_masks.append(tunic)

        _, hty = head_centers[p_idx]
        head_limit_y = round(hty + 38)
        skin = (arr[:, :, 0] > 202) & (arr[:, :, 1] > 142) & (arr[:, :, 2] > 106)
        dark_line = (arr[:, :, 0] + arr[:, :, 1] + arr[:, :, 2]) < 135
        hair = fg & (yy <= head_limit_y) & ~skin & ~dark_line & ~tunic & (arr[:, :, 0] > arr[:, :, 2] + 18)
        hair_masks.append(hair)

    # 32-frame choreography:
    # (pose_idx, dy, weapon_angle_cw, hit_flash)
    FRAME_SPECS = [
        # idle (0..3)
        (0, 0, 26, False),
        (0, -1, 28, False),
        (0, -1, 27, False),
        (0, 0, 25, False),
        # idle_alt (4..7)
        (0, 0, 24, False),
        (7, -1, 14, False),
        (7, -2, 10, False),
        (0, 0, 24, False),
        # walk (8..15) — 8-frame genuine contact -> plant -> glide -> pass -> high-knee cycle!
        (1, -1, 20, False),  # 8: knee lift pass
        (2, 0, 34, False),   # 9: heel reach forward
        (8, 1, 38, False),   # 10: full weight plant (down)
        (9, 0, 30, False),   # 11: push-off glide
        (0, -1, 22, False),  # 12: upright pass-through
        (1, -2, 16, False),  # 13: high knee drive (up)
        (3, 0, 32, False),   # 14: stride reach
        (0, 0, 25, False),   # 15: contact settle
        # cast (16..18) — overhead arcane raise -> forward channel
        (4, 0, -24, False),
        (4, -2, -12, False),
        (6, -1, 48, False),
        # attack (19..22) — clean overhead windup (face clear!) -> lunge slash -> horizontal wave release!
        (4, -1, -36, False),
        (5, 0, 52, False),
        (6, 0, 86, False),
        (6, 0, 94, False),
        # hurt (23..24)
        (0, -1, -16, True),
        (1, 1, -8, False),
        # happy (25..28)
        (7, 0, 14, False),
        (7, -3, 8, False),
        (7, -4, 6, False),
        (0, 0, 22, False),
        # rest (29..31)
        (0, 1, 36, False),
        (0, 2, 37, False),
        (0, 1, 36, False),
    ]
    N_FRAMES = len(FRAME_SPECS)
    sheet_w = FRAME_S * N_FRAMES
    hero_dir = os.path.join(PUB, "sprites", "hero")
    os.makedirs(hero_dir, exist_ok=True)

    # 1. Save body_sheet.png
    body_sheet = Image.new("RGBA", (sheet_w, FRAME_S), (0, 0, 0, 0))
    for f_idx, (p_idx, dy, _, flash) in enumerate(FRAME_SPECS):
        fr = base_poses[p_idx].copy()
        if flash:
            fa = np.asarray(fr).copy()
            fg = fa[:, :, 3] > 0
            fa[fg, 0] = np.minimum(255, fa[fg, 0].astype(int) + 75)
            fa[fg, 1] = np.minimum(255, fa[fg, 1].astype(int) + 55)
            fa[fg, 2] = np.minimum(255, fa[fg, 2].astype(int) + 45)
            fr = Image.fromarray(fa, "RGBA")
        body_sheet.paste(fr, (f_idx * FRAME_S, dy), fr)
    body_sheet.save(os.path.join(hero_dir, "body_sheet.png"), "PNG")

    # 2. Save 5 Hair Style Layers
    STYLE_RAMPS = {
        "style_brown": None,
        "style_pink": [(105, 34, 62), (186, 72, 118), (238, 126, 170), (255, 198, 222)],
        "style_navy": [(24, 32, 74), (48, 72, 146), (86, 128, 218), (158, 202, 255)],
        "style_gold": [(132, 82, 24), (206, 148, 42), (246, 204, 78), (255, 244, 172)],
        "style_ach_candy": [(98, 52, 138), (182, 108, 226), (244, 152, 216), (172, 238, 255)],
    }
    for sid, stops in STYLE_RAMPS.items():
        sh_img = Image.new("RGBA", (sheet_w, FRAME_S), (0, 0, 0, 0))
        if stops is not None:
            is_rb = sid == "style_ach_candy"
            recolored = [remap_color_ramp(base_poses[i], hair_masks[i], stops, rainbow=is_rb) for i in range(len(base_poses))]
            for f_idx, (p_idx, dy, _, _) in enumerate(FRAME_SPECS):
                lyr = recolored[p_idx]
                sh_img.paste(lyr, (f_idx * FRAME_S, dy), lyr)
        sh_img.save(os.path.join(hero_dir, f"{sid}.png"), "PNG")

    # 3. Save 6 Outfit Layers
    OUTFIT_RAMPS = {
        "outfit_green": None,
        "outfit_berry": [(92, 24, 38), (168, 46, 68), (224, 82, 104), (255, 156, 172)],
        "outfit_star": [(28, 38, 96), (56, 88, 176), (96, 146, 238), (172, 216, 255)],
        "outfit_sun": [(118, 68, 22), (196, 132, 38), (244, 192, 68), (255, 238, 148)],
        "outfit_rainbow": [(236, 98, 132), (248, 196, 78), (104, 214, 142), (98, 178, 248), (188, 126, 242)],
        "outfit_ach_guardian": [(22, 72, 76), (42, 138, 132), (82, 204, 186), (182, 252, 232)],
    }
    for oid, stops in OUTFIT_RAMPS.items():
        sh_img = Image.new("RGBA", (sheet_w, FRAME_S), (0, 0, 0, 0))
        if stops is not None:
            is_rb = oid == "outfit_rainbow"
            recolored = [remap_color_ramp(base_poses[i], tunic_masks[i], stops, rainbow=is_rb) for i in range(len(base_poses))]
            for f_idx, (p_idx, dy, _, _) in enumerate(FRAME_SPECS):
                lyr = recolored[p_idx]
                sh_img.paste(lyr, (f_idx * FRAME_S, dy), lyr)
        sh_img.save(os.path.join(hero_dir, f"{oid}.png"), "PNG")

    # 4. Prepare & Fit all 6 Hats (snugly seated onto cranium, direction-aligned 3/4 right!)
    qm = np.asarray(Image.open(os.path.join(RAW, "chest_mute_hats.jpg")).convert("RGB"))
    qh, qw, _ = qm.shape
    hw, hh = qw // 2, qh // 2

    dragon_raw, _ = crop_nonzero(extract_clean_sprite(qm[hh + 8 : qh - 8, 8 : hw - 8], preserve_glow=False))
    bunny_raw, _ = crop_nonzero(extract_clean_sprite(qm[hh + 8 : qh - 8, hw + 8 : qw - 8], preserve_glow=False))

    # Strip dark hollow underside cavity AND mirror horizontally so front arch faces 3/4 RIGHT matching Hero!
    dragon_clean = ImageOps.mirror(strip_hat_underside_cavity(dragon_raw, 0.58, 92.0, max_r=85.0))
    bunny_clean = ImageOps.mirror(strip_hat_underside_cavity(bunny_raw, 0.72, 170.0))

    hats_src = {
        "hat_straw": crop_nonzero(Image.open(os.path.join(PARTS, "hat_straw.png")))[0],
        "hat_wizard": crop_nonzero(Image.open(os.path.join(PARTS, "hat_wizard.png")))[0],
        "hat_crown": crop_nonzero(Image.open(os.path.join(PARTS, "hat_crown.png")))[0],
        "hat_ach_prism": crop_nonzero(Image.open(os.path.join(PARTS, "hat_ach_prism.png")))[0],
        "hat_dragon": dragon_clean,
        "hat_bunny": bunny_clean,
    }

    # (target_w, offset_below_hair_top, dx, tilt_cw_deg)
    # Note: hair_top is y=40 on standing poses, brow is y=59 -> offset 23..25 seats brim right at y=63..65!
    HAT_FIT = {
        "hat_straw": (63, 24, 0, 6),
        "hat_wizard": (63, 25, 0, 5),
        "hat_bunny": (53, 23, -1, 0),
        "hat_crown": (39, 14, 0, 0),
        "hat_dragon": (52, 24, -1, 0),
        "hat_ach_prism": (57, 23, 0, -4),
    }

    for hid, src in hats_src.items():
        tw, depth_from_top, dx_hat, tilt = HAT_FIT[hid]
        s_rot = src
        if abs(tilt) > 0.1:
            s_rot = src.rotate(-tilt, resample=Image.Resampling.BICUBIC, expand=True)
            s_rot, _ = crop_nonzero(s_rot)
        th = max(1, round(s_rot.height * (tw / s_rot.width)))
        hs = s_rot.resize((tw, th), Image.Resampling.LANCZOS)
        hsa = np.asarray(hs).copy()
        thresh = 75 if hid == "hat_ach_prism" else 105
        hsa[:, :, 3] = np.where(hsa[:, :, 3] > thresh, 255, 0)
        hs = Image.fromarray(hsa, "RGBA")

        sh_img = Image.new("RGBA", (sheet_w, FRAME_S), (0, 0, 0, 0))
        for f_idx, (p_idx, dy, _, _) in enumerate(FRAME_SPECS):
            hcx, hty = head_centers[p_idx]
            px = round(f_idx * FRAME_S + hcx - tw * 0.5 + dx_hat)
            py = round(hty + dy + depth_from_top - th)
            sh_img.paste(hs, (px, py), hs)
        sh_img.save(os.path.join(hero_dir, f"{hid}.png"), "PNG")

    # 5. Save 6 Weapon Layers
    WEAPON_HEIGHT = {
        "weapon_pencil": 50,
        "weapon_crayon": 48,
        "weapon_apple": 52,
        "weapon_quill": 50,
        "weapon_saber": 52,
        "weapon_ach_twin": 48,
    }
    for wid, th in WEAPON_HEIGHT.items():
        w_src, _ = crop_nonzero(Image.open(os.path.join(PARTS, f"{wid}.png")))
        tw = max(1, round(w_src.width * (th / w_src.height)))
        w_scaled = w_src.resize((tw, th), Image.Resampling.LANCZOS)

        pad = 72
        piv = Image.new("RGBA", (pad * 2, pad * 2), (0, 0, 0, 0))
        piv.paste(w_scaled, (round(pad - tw * 0.5), round(pad - th * 0.80)), w_scaled)

        sh_img = Image.new("RGBA", (sheet_w, FRAME_S), (0, 0, 0, 0))
        for f_idx, (p_idx, dy, angle_cw, _) in enumerate(FRAME_SPECS):
            gx, gy = HAND_ANCHORS[p_idx]
            rot = piv.rotate(-angle_cw, resample=Image.Resampling.BICUBIC)
            frame_tmp = Image.new("RGBA", (FRAME_S, FRAME_S), (0, 0, 0, 0))
            frame_tmp.paste(rot, (round(gx - pad), round(gy + dy - pad)), rot)
            sh_img.paste(frame_tmp, (f_idx * FRAME_S, 0), frame_tmp)
        sh_img.save(os.path.join(hero_dir, f"{wid}.png"), "PNG")

    print(f"[HERO] Saved {N_FRAMES}-frame sheets (8-frame walk + clean sword swing + 6 fitted hats)")


def build_open_chest_and_lord_mute():
    qm = np.asarray(Image.open(os.path.join(RAW, "chest_mute_hats.jpg")).convert("RGB"))
    qh, qw, _ = qm.shape
    hw, hh = qw // 2, qh // 2

    # 1. Chest (96x96 x 4: 0..1 closed gleaming, 2..3 genuine OPEN chest brimming with coins & berries!)
    closed_crop, _ = crop_nonzero(Image.open(os.path.join(PARTS, "chest_closed.png")))
    open_crop, _ = crop_nonzero(extract_clean_sprite(qm[8 : hh - 8, 8 : hw - 8], preserve_glow=True))

    chest_sheet = Image.new("RGBA", (96 * 4, 96), (0, 0, 0, 0))
    chest_sheet.paste(make_squish_frame(closed_crop, 96, 96, 78, 88, 1.0, 1.0), (0, 0))
    chest_sheet.paste(make_squish_frame(closed_crop, 96, 96, 78, 88, 1.02, 0.99, 0, -1, 0, "gold"), (96, 0))
    chest_sheet.paste(make_squish_frame(open_crop, 96, 96, 84, 88, 1.0, 1.0), (192, 0))
    chest_sheet.paste(make_squish_frame(open_crop, 96, 96, 84, 88, 1.01, 1.01, 0, -1, 0, "gold"), (288, 0))

    prop_dir = os.path.join(PUB, "sprites", "props")
    chest_sheet.save(os.path.join(prop_dir, "chest.png"), "PNG")
    print("[CHEST] Saved 4-frame chest.png with genuine open treasure frames (2..3)")

    # 2. Lord Mute (144x144 x 14 Hi-Bit Boss sheet!)
    mute_crop, _ = crop_nonzero(extract_clean_sprite(qm[8 : hh - 8, hw + 8 : qw - 8], preserve_glow=False))
    MONSTER_ANIM = [
        (1.00, 1.00, 0, 0, 0, None),
        (1.02, 0.98, 0, -1, 0, None),
        (1.00, 1.00, 0, -3, 0, None),
        (0.98, 1.02, 0, -1, 0, None),
        (1.06, 0.93, 4, 0, -4, None),
        (1.09, 0.90, 6, 0, -6, None),
        (0.95, 1.06, -8, -5, 7, None),
        (1.02, 0.98, -4, -1, 3, None),
        (1.07, 0.93, 6, -2, -7, "white"),
        (0.97, 1.02, 4, 0, -4, None),
        (1.00, 1.02, 0, -3, 0, "gold"),
        (1.02, 0.99, 0, -6, 3, "gold"),
        (0.99, 1.02, 0, -9, -3, "gold"),
        (1.00, 1.00, 0, -12, 0, "gold"),
    ]
    fw, fh = 144, 144
    mute_sheet = Image.new("RGBA", (fw * 14, fh), (0, 0, 0, 0))
    for i, (sx, sy, dx, dy, tilt, fl) in enumerate(MONSTER_ANIM):
        fr = make_squish_frame(mute_crop, fw, fh, 126, 132, sx, sy, dx, dy, tilt, fl)
        mute_sheet.paste(fr, (i * fw, 0), fr)
    mon_dir = os.path.join(PUB, "sprites", "monsters")
    mute_sheet.save(os.path.join(mon_dir, "lord_mute.png"), "PNG")
    print("[BOSS] Saved 144x144x14 Hi-Bit lord_mute.png")


def update_manifest():
    m_path = os.path.join(PUB, "manifest.json")
    with open(m_path, "r", encoding="utf-8") as f:
        m = json.load(f)

    m["backgrounds"]["orchardTitle"] = "/assets/backgrounds/orchard_title.png"
    m["hero"]["poses"] = {
        "idle": [0, 1, 2, 3],
        "idle_alt": [4, 5, 6, 7],
        "walk": [8, 9, 10, 11, 12, 13, 14, 15],
        "cast": [16, 17, 18],
        "attack": [19, 20, 21, 22],
        "hurt": [23, 24],
        "happy": [25, 26, 27, 28],
        "rest": [29, 30, 31],
    }
    m["monsters"]["lord_mute"]["frameW"] = 144
    m["monsters"]["lord_mute"]["frameH"] = 144
    m["monsters"]["lord_mute"]["footY"] = 132
    m["monsters"]["lord_mute"]["hiBit"] = True

    with open(m_path, "w", encoding="utf-8") as f:
        json.dump(m, f, indent=2, ensure_ascii=False)
    print(f"[MANIFEST] Updated {m_path}")


if __name__ == "__main__":
    build_seamless_orchard_bg()
    build_hero_walk_swing_and_hats()
    build_open_chest_and_lord_mute()
    update_manifest()

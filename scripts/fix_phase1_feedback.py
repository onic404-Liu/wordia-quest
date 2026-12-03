"""Phase 1 Playtest Polish & Asset Processor v2 for Wordia Quest.
Includes:
1. True 8-frame left/right alternating Scissor-Walk cycle (hero_scissor_walk8.jpg) with near/far leg depth shading swap + clean 4-frame overhead->forward sword swing.
2. Snugly seated, direction-matched 6 Hat layers + 5 Hair styles + 6 Outfits + 6 Weapons.
3. Genuine OPEN EMPTY Treasure Chest frames (frames 2..3 of chest.png showing clean empty wooden interior after looting).
4. 32-bit Hi-Bit Wardrobe Boutique Interior (wardrobe_room.png, 960x448) WITHOUT a mirror, featuring a central spotlight rug for the enlarged Hero showcase.
5. 32-bit Hi-Bit chibi Lord Mute (lord_mute.png 144x144x14) & horizontally seamless Orchard Road panorama (orchard.png 1024x448).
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


def extract_border_flood_sprite(rgb_arr: np.ndarray) -> Image.Image:
    """Chroma-keys #FF00FF ONLY connected to the 4 outer borders, preserving any tiny interior highlights/hinges."""
    h, w, _ = rgb_arr.shape
    r = rgb_arr[:, :, 0].astype(np.float32)
    g = rgb_arr[:, :, 1].astype(np.float32)
    b = rgb_arr[:, :, 2].astype(np.float32)

    bg_cand = (r > 135) & (b > 130) & ((np.minimum(r, b) - g) > 42) & (g < 145)
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bg_cand[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y, x] and bg_cand[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0.0, 255.0).astype(np.float32)
    r_out, g_out, b_out = r.copy(), g.copy(), b.copy()

    # Replace any trapped interior #FF00FF pinholes (e.g. inside brass chest hinge) with warm dark umber wood!
    trapped_mag = (~visited) & (r > 180) & (b > 175) & (g < 90)
    r_out[trapped_mag] = 68.0
    g_out[trapped_mag] = 42.0
    b_out[trapped_mag] = 28.0

    # Despill 2px outer edge band
    edge_band = np.zeros((h, w), dtype=bool)
    cur = visited.copy()
    for _ in range(2):
        dil = cur.copy()
        dil[1:, :] |= cur[:-1, :]
        dil[:-1, :] |= cur[1:, :]
        dil[:, 1:] |= cur[:, :-1]
        dil[:, :-1] |= cur[:, 1:]
        edge_band |= (dil & ~visited)
        cur = dil

    mag_excess = np.maximum(0.0, (np.minimum(r, b) - g) / 246.0)
    unmix = edge_band & (mag_excess > 0.08)
    if np.any(unmix):
        m = np.clip(mag_excess[unmix], 0.0, 0.96)
        rem = np.maximum(1.0 - m, 0.12)
        r_out[unmix] = np.clip((r[unmix] - 254.0 * m) / rem, 0, 255)
        g_out[unmix] = np.clip((g[unmix] - 6.0 * m) / rem, 0, 255)
        b_out[unmix] = np.clip((b[unmix] - 252.0 * m) / rem, 0, 255)
        alpha[unmix] = np.where(255.0 * (1.0 - m) < 115.0, 0.0, 255.0)

    dark_edge = edge_band & (alpha > 0) & ((r_out + g_out + b_out) < 210)
    r_out[dark_edge] = np.minimum(r_out[dark_edge], g_out[dark_edge] + 28)
    b_out[dark_edge] = np.minimum(b_out[dark_edge], g_out[dark_edge] + 24)

    rgba = np.stack([r_out, g_out, b_out, alpha], axis=-1).astype(np.uint8)
    return Image.fromarray(rgba, mode="RGBA")


def make_horizontally_seamless(img_rgb: Image.Image, overlap: int = 128) -> Image.Image:
    arr = np.asarray(img_rgb, dtype=np.float32)
    h, full_w, _ = arr.shape
    out_w = full_w - overlap
    left_strip = arr[:, :overlap, :]
    right_strip = arr[:, out_w:full_w, :]

    err = np.sum((right_strip - left_strip) ** 2, axis=2)
    dp = err.copy()
    back = np.zeros((h, overlap), dtype=np.int32)

    for y in range(1, h):
        prev = dp[y - 1]
        for x in range(overlap):
            x0 = max(0, x - 2)
            x1 = min(overlap, x + 3)
            best_x = x0 + int(np.argmin(prev[x0:x1]))
            dp[y, x] += prev[best_x]
            back[y, x] = best_x

    seam = np.zeros(h, dtype=np.int32)
    seam[h - 1] = 10 + int(np.argmin(dp[h - 1, 10 : overlap - 10]))
    for y in range(h - 2, -1, -1):
        seam[y] = np.clip(back[y + 1, seam[y + 1]], 8, overlap - 9)

    result = arr[:, :out_w, :].copy()
    feather = 8.0
    xs = np.arange(overlap, dtype=np.float32)[None, :]
    dist = xs - seam[:, None]
    w_right = np.clip(0.5 - 0.5 * np.sin(np.clip(dist / feather, -1.0, 1.0) * (np.pi * 0.5)), 0.0, 1.0)[..., None]
    result[:, :overlap, :] = right_strip * w_right + left_strip * (1.0 - w_right)
    return Image.fromarray(np.clip(result, 0, 255).astype(np.uint8), mode="RGB")


def build_backgrounds_and_wardrobe():
    # 1. Seamless Orchard Road (1024x448)
    src = Image.open(os.path.join(RAW, "orchard_road_seamless.jpg")).convert("RGB")
    resized = src.resize((1152, 516), Image.Resampling.LANCZOS)
    resized = ImageEnhance.Sharpness(resized).enhance(1.15)
    cropped = resized.crop((0, 42, 1152, 490))
    seamless = make_horizontally_seamless(cropped, overlap=128)
    out_bg = os.path.join(PUB, "backgrounds", "orchard.png")
    seamless.save(out_bg, "PNG")
    print(f"[BG] Saved seamless {out_bg} ({seamless.size})")

    # 2. Hi-Bit Wardrobe Boutique Interior WITHOUT mirror (960x448)
    w_src = Image.open(os.path.join(RAW, "wardrobe_boutique_hibit.jpg")).convert("RGB")
    w_960 = w_src.resize((960, 536), Image.Resampling.LANCZOS)
    w_960 = ImageEnhance.Sharpness(w_960).enhance(1.18)
    w_crop = w_960.crop((0, 44, 960, 492))  # 960x448 keeping timber beams & full crimson rug!
    out_ward = os.path.join(PUB, "interiors", "wardrobe_room.png")
    w_crop.save(out_ward, "PNG")
    print(f"[INT] Saved mirror-free Hi-Bit {out_ward} ({w_crop.size})")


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


def apply_left_step_leg_depth_swap(pose_canvas: Image.Image) -> Image.Image:
    """For Left-Leg-Forward contact poses, shades the forward (far/left) leg 18% darker and the trailing
    (near/right) leg 12% brighter so left & right legs visually alternate cleanly in 2D scissor motion!"""
    arr = np.asarray(pose_canvas).copy()
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w]
    fg = arr[:, :, 3] > 0
    tunic = fg & (arr[:, :, 1] > arr[:, :, 0] + 8) & (arr[:, :, 1] > arr[:, :, 2] + 10)
    dark_outline = (arr[:, :, 0].astype(int) + arr[:, :, 1].astype(int) + arr[:, :, 2].astype(int)) < 125
    legs = fg & (yy >= 105) & (~tunic) & (~dark_outline)

    front_far_leg = legs & (xx >= 72)
    back_near_leg = legs & (xx < 72)

    for c in range(3):
        arr[front_far_leg, c] = np.clip(arr[front_far_leg, c].astype(np.float32) * 0.80, 0, 255).astype(np.uint8)
        arr[back_near_leg, c] = np.clip(arr[back_near_leg, c].astype(np.float32) * 1.14, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, mode="RGBA")


def build_hero_scissor_walk_and_gear():
    FRAME_S = 144
    FOOT_Y = 130
    SCALE = 90.0 / 343.0

    def extract_grid_sheet(jpg_path: str) -> list[tuple[Image.Image, tuple[float, float]]]:
        raw = np.asarray(Image.open(jpg_path).convert("RGB"))
        H, W, _ = raw.shape
        cw, ch = W // 4, H // 2
        out = []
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
                is_jump = jpg_path.endswith("hero_walk_poses.jpg") and r == 1 and c == 3
                oy = (FOOT_Y - 4 if is_jump else FOOT_Y) - sh
                canvas.paste(small, (ox, oy), small)

                ca = np.asarray(canvas)
                ys, _ = np.where(ca[:, :, 3] > 0)
                out.append((canvas, (72.0, float(ys.min()))))
        return out

    # Poses from original action sheet: 0=Idle, 4=Windup, 5=SlashLunge, 6=SlashExtend, 7=HappyJump
    act_list = extract_grid_sheet(os.path.join(RAW, "hero_walk_poses.jpg"))
    # 8 True Scissor-Walk frames: w0..w3 (Right-leg step cycle), w4..w7 (Left-leg crossover step cycle!)
    walk_list = extract_grid_sheet(os.path.join(RAW, "hero_scissor_walk8.jpg"))

    # Replace w5 (upright stance) with depth-swapped bent-knee Down-L (from w1) so momentum never stalls!
    walk_list[5] = (apply_left_step_leg_depth_swap(walk_list[1][0].copy()), walk_list[1][1])
    # Apply Far-leg / Near-leg depth shading swap on Left-Leg-Forward frames w3 (swing out) & w4 (contact L)!
    for idx in (3, 4):
        c_img, hc = walk_list[idx]
        walk_list[idx] = (apply_left_step_leg_depth_swap(c_img), hc)

    # Assemble unified base_poses pool:
    # 0: Idle
    # 1..8: Scissor Walk 0..7 (w0..w7)
    # 9: Overhead Windup
    # 10: Forward Slash Lunge
    # 11: Slash Follow-through
    # 12: Happy Cheer Jump
    pool = [
        act_list[0],
        walk_list[0],
        walk_list[1],
        walk_list[2],
        walk_list[3],
        walk_list[4],
        walk_list[5],
        walk_list[6],
        walk_list[7],
        act_list[4],
        act_list[5],
        act_list[6],
        act_list[7],
    ]
    base_poses = [p[0] for p in pool]
    head_centers = [p[1] for p in pool]

    # Measure front-most hand or natural weapon grip for each pose in pool:
    HAND_ANCHORS = {
        0:  (84.5, 95.0),   # Idle
        1:  (89.5, 89.0),   # Walk 0: Contact R
        2:  (83.5, 93.0),   # Walk 1: Down R
        3:  (83.0, 93.0),   # Walk 2: Pass R
        4:  (90.0, 90.0),   # Walk 3: High R->L
        5:  (84.5, 92.5),   # Walk 4: Contact L (weapon clear of face!)
        6:  (83.5, 93.0),   # Walk 5: Down L (bent knee stride)
        7:  (88.5, 89.5),   # Walk 6: High-knee Pass L!
        8:  (89.5, 90.5),   # Walk 7: High L->R
        9:  (50.5, 63.5),   # Overhead Windup
        10: (99.5, 88.5),   # Slash Lunge
        11: (101.5, 85.5),  # Slash Extend
        12: (96.0, 64.0),   # Happy Jump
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

    FRAME_SPECS = [
        # idle (0..3)
        (0, 0, 26, False),
        (0, -1, 28, False),
        (0, -1, 27, False),
        (0, 0, 25, False),
        # idle_alt (4..7)
        (0, 0, 24, False),
        (12, -1, 14, False),
        (12, -2, 10, False),
        (0, 0, 24, False),
        # walk (8..15) — 8 distinct sequential scissor-crossover frames (Right step 1..4 -> Left crossover step 5..8)!
        (1, 0, 36, False),   # 8: Contact R
        (2, 1, 28, False),   # 9: Down R
        (3, 0, 22, False),   # 10: Pass R (vertical leg)
        (4, -1, 32, False),  # 11: High R->L
        (5, 0, 28, False),   # 12: Contact L (left leg forward, near arm swings across!)
        (6, 1, 24, False),   # 13: Down L
        (7, -1, 28, False),  # 14: High-Knee Crossover Pass L!
        (8, -1, 34, False),  # 15: High L->R
        # cast (16..18)
        (9, 0, -24, False),
        (9, -2, -12, False),
        (11, -1, 48, False),
        # attack (19..22)
        (9, -1, -36, False),
        (10, 0, 52, False),
        (11, 0, 86, False),
        (11, 0, 94, False),
        # hurt (23..24)
        (0, -1, -16, True),
        (2, 1, -8, False),
        # happy (25..28)
        (12, 0, 14, False),
        (12, -3, 8, False),
        (12, -4, 6, False),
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

    # 1. Body sheet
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

    # 2. Hair styles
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
                sh_img.paste(recolored[p_idx], (f_idx * FRAME_S, dy), recolored[p_idx])
        sh_img.save(os.path.join(hero_dir, f"{sid}.png"), "PNG")

    # 3. Outfits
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
                sh_img.paste(recolored[p_idx], (f_idx * FRAME_S, dy), recolored[p_idx])
        sh_img.save(os.path.join(hero_dir, f"{oid}.png"), "PNG")

    # 4. Hats
    qm = np.asarray(Image.open(os.path.join(RAW, "chest_mute_hats.jpg")).convert("RGB"))
    qh, qw, _ = qm.shape
    hw, hh = qw // 2, qh // 2
    dragon_raw, _ = crop_nonzero(extract_clean_sprite(qm[hh + 8 : qh - 8, 8 : hw - 8], preserve_glow=False))
    bunny_raw, _ = crop_nonzero(extract_clean_sprite(qm[hh + 8 : qh - 8, hw + 8 : qw - 8], preserve_glow=False))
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

    # 5. Weapons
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

    print(f"[HERO] Saved {N_FRAMES}-frame true scissor-walk + gear sheets")


def build_empty_open_chest_and_lord_mute():
    # 1. Chest: frames 0..1 closed gleaming, frames 2..3 OPEN EMPTY wooden chest!
    closed_crop, _ = crop_nonzero(Image.open(os.path.join(PARTS, "chest_closed.png")))
    empty_raw = np.asarray(Image.open(os.path.join(RAW, "chest_open_empty.jpg")).convert("RGB"))
    open_empty_crop, _ = crop_nonzero(extract_border_flood_sprite(empty_raw))

    chest_sheet = Image.new("RGBA", (96 * 4, 96), (0, 0, 0, 0))
    chest_sheet.paste(make_squish_frame(closed_crop, 96, 96, 78, 88, 1.0, 1.0), (0, 0))
    chest_sheet.paste(make_squish_frame(closed_crop, 96, 96, 78, 88, 1.02, 0.99, 0, -1, 0, "gold"), (96, 0))
    # Static empty looted wooden chest (both frames 2 & 3 crisp empty open chest!)
    empty_fr = make_squish_frame(open_empty_crop, 96, 96, 84, 88, 1.0, 1.0)
    chest_sheet.paste(empty_fr, (192, 0))
    chest_sheet.paste(empty_fr, (288, 0))

    prop_dir = os.path.join(PUB, "sprites", "props")
    chest_sheet.save(os.path.join(prop_dir, "chest.png"), "PNG")
    print("[CHEST] Saved chest.png with clean EMPTY open chest in frames 2..3")

    # 2. Lord Mute (144x144 x 14)
    qm = np.asarray(Image.open(os.path.join(RAW, "chest_mute_hats.jpg")).convert("RGB"))
    qh, qw, _ = qm.shape
    hw, hh = qw // 2, qh // 2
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


def update_manifest():
    m_path = os.path.join(PUB, "manifest.json")
    with open(m_path, "r", encoding="utf-8") as f:
        m = json.load(f)

    m["backgrounds"]["orchardTitle"] = "/assets/backgrounds/orchard_title.png"
    m["hiBitInteriors"] = {**(m.get("hiBitInteriors") or {}), "rest_orchard": True, "wardrobe_room": True}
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
    print(f"[MANIFEST] Updated {m_path} (wardrobe_room Hi-Bit enabled)")


if __name__ == "__main__":
    build_backgrounds_and_wardrobe()
    build_hero_scissor_walk_and_gear()
    build_empty_open_chest_and_lord_mute()
    update_manifest()

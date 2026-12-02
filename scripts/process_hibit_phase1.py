"""Phase 1 32-bit Hi-Bit Asset Processor for Wordia Quest.
Processes externally generated Gemini Hi-Bit artwork into zero-fringe RGBA sprite
sheets, paper-doll anchored equipment layers,HSV-remapped hair/outfits, and
high-resolution 960x448 / 1024x448 chapter & interior backdrops.
"""
import os
import math
from collections import deque
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, "public", "assets")

SRC_HERO_GEAR = "/home/antigravity/Gemini_Generated_Image_o9np7wo9np7wo9np.png"
SRC_ORCHARD_CAST = "/home/antigravity/Gemini_Generated_Image_k6cvrxk6cvrxk6cv.png"
SRC_REST_ORCHARD = "/home/antigravity/Gemini_Generated_Image_thoqscthoqscthoq.png"
SRC_ORCHARD_BG = "/home/antigravity/Gemini_Generated_Image_tbg5fetbg5fetbg5.png"


def extract_clean_sprite(rgb_arr: np.ndarray, preserve_glow: bool = False) -> Image.Image:
    """Surgical #FF00FF chroma-key + border flood-fill + color unmixing despill.
    Eliminates JPEG magenta fringes while keeping closed #2B1B24 outlines & interior pinks intact.
    """
    h, w, _ = rgb_arr.shape
    r = rgb_arr[:, :, 0].astype(np.float32)
    g = rgb_arr[:, :, 1].astype(np.float32)
    b = rgb_arr[:, :, 2].astype(np.float32)

    # Pure background seeds (unmistakable neon magenta)
    hard_bg = (r > 212) & (b > 210) & (g < 58) & ((np.minimum(r, b) - g) > 155)

    # Soft magenta candidate mask (JPEG compression halo around #FF00FF)
    soft_mag_thresh = 72 if preserve_glow else 42
    soft_bg_cand = (r > 135) & (b > 130) & ((np.minimum(r, b) - g) > soft_mag_thresh) & (g < 145)

    # Flood-fill from all 4 borders AND all hard_bg seeds into soft_bg_cand
    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        for y in (0, h - 1):
            if hard_bg[y, x] or soft_bg_cand[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y, x] and (hard_bg[y, x] or soft_bg_cand[y, x]):
                visited[y, x] = True
                q.append((y, x))

    hy, hx = np.where(hard_bg & ~visited)
    for y, x in zip(hy.tolist(), hx.tolist()):
        visited[y, x] = True
        q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and soft_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0.0, 255.0).astype(np.float32)

    # Find 3-pixel boundary band adjacent to transparent background for smooth unmixing
    bg_mask = visited.copy()
    edge_band = np.zeros((h, w), dtype=bool)
    cur = bg_mask.copy()
    band_steps = 5 if preserve_glow else 2
    for _ in range(band_steps):
        dil = cur.copy()
        dil[1:, :] |= cur[:-1, :]
        dil[:-1, :] |= cur[1:, :]
        dil[:, 1:] |= cur[:, :-1]
        dil[:, :-1] |= cur[:, 1:]
        edge_band |= (dil & ~bg_mask)
        cur = dil

    # Unmix #FF00FF [254, 6, 252] spill on edge band pixels
    mag_excess = np.maximum(0.0, (np.minimum(r, b) - g) / 246.0)
    unmix_zone = edge_band & (mag_excess > 0.08)

    r_out = r.copy()
    g_out = g.copy()
    b_out = b.copy()

    if np.any(unmix_zone):
        m = np.clip(mag_excess[unmix_zone], 0.0, 0.96)
        rem = np.maximum(1.0 - m, 0.12)
        r_out[unmix_zone] = np.clip((r[unmix_zone] - 254.0 * m) / rem, 0, 255)
        g_out[unmix_zone] = np.clip((g[unmix_zone] - 6.0 * m) / rem, 0, 255)
        b_out[unmix_zone] = np.clip((b[unmix_zone] - 252.0 * m) / rem, 0, 255)
        new_a = 255.0 * (1.0 - m)
        if not preserve_glow:
            # Keep crisp pixel silhouette on non-glowing sprites
            new_a = np.where(new_a < 115.0, 0.0, 255.0)
        else:
            new_a = np.where(new_a < 28.0, 0.0, new_a)
        alpha[unmix_zone] = new_a

    # Extra clamp on dark outline boundary pixels so #2B1B24 never looks purple
    dark_edge = edge_band & (alpha > 0) & ((r_out + g_out + b_out) < 210)
    r_out[dark_edge] = np.minimum(r_out[dark_edge], g_out[dark_edge] + 28)
    b_out[dark_edge] = np.minimum(b_out[dark_edge], g_out[dark_edge] + 24)

    # Remove tiny isolated 1-2px dust islands outside main sprite
    fg_mask = alpha > 0
    visited_fg = np.zeros((h, w), dtype=bool)
    for sy in range(h):
        for sx in range(w):
            if fg_mask[sy, sx] and not visited_fg[sy, sx]:
                comp = []
                dq = deque([(sy, sx)])
                visited_fg[sy, sx] = True
                while dq:
                    cy, cx = dq.popleft()
                    comp.append((cy, cx))
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and fg_mask[ny, nx] and not visited_fg[ny, nx]:
                            visited_fg[ny, nx] = True
                            dq.append((ny, nx))
                if len(comp) < 8:
                    for cy, cx in comp:
                        alpha[cy, cx] = 0.0

    rgba = np.stack([r_out, g_out, b_out, alpha], axis=-1).astype(np.uint8)
    return Image.fromarray(rgba, mode="RGBA")


def crop_nonzero(img: Image.Image) -> tuple[Image.Image, tuple[int, int, int, int]]:
    bbox = img.getbbox()
    if not bbox:
        return img, (0, 0, img.width, img.height)
    return img.crop(bbox), bbox


def remap_color_ramp(rgba_img: Image.Image, mask: np.ndarray, stops: list[tuple[int, int, int]], rainbow: bool = False) -> Image.Image:
    """Creates a transparent layer containing ONLY the masked region remapped to a rich 32-bit 4-stop color ramp."""
    arr = np.asarray(rgba_img, dtype=np.float32)
    h, w, _ = arr.shape
    out = np.zeros((h, w, 4), dtype=np.uint8)
    if not np.any(mask):
        return Image.fromarray(out, mode="RGBA")

    lum = (0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]) / 255.0
    vals = lum[mask]
    lo, hi = np.percentile(vals, 5), np.percentile(vals, 96)
    norm = np.clip((lum - lo) / max(hi - lo, 0.12), 0.0, 1.0)

    if rainbow:
        yy, xx = np.mgrid[0:h, 0:w]
        phase = ((xx * 0.045 + yy * 0.035) % 1.0) * len(stops)
        palette = np.array(stops, dtype=np.float32)
        idx0 = np.floor(phase).astype(int) % len(stops)
        idx1 = (idx0 + 1) % len(stops)
        frac = (phase - np.floor(phase))[..., None]
        base_col = palette[idx0] * (1.0 - frac) + palette[idx1] * frac
        shade = (0.55 + 0.68 * norm)[..., None]
        rgb = np.clip(base_col * shade, 0, 255)
    else:
        # Interpolate across 4 stops: deep shadow -> mid dark -> mid bright -> highlight
        s_arr = np.array(stops, dtype=np.float32)
        pos = norm * (len(stops) - 1)
        i0 = np.clip(np.floor(pos).astype(int), 0, len(stops) - 2)
        f = (pos - i0)[..., None]
        rgb = np.clip(s_arr[i0] * (1.0 - f) + s_arr[i0 + 1] * f, 0, 255)

    out[mask, 0:3] = rgb[mask].astype(np.uint8)
    out[mask, 3] = arr[mask, 3].astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def build_backgrounds_and_interiors():
    # 1. Orchard Panorama: 1024x576 -> exact 1024x448 1:1 pixel crop (y=100..548 keeps full windmill & cobblestone path)
    bg_raw = Image.open(SRC_ORCHARD_BG).convert("RGB")
    bg_crop = bg_raw.crop((0, 100, 1024, 548))  # 1024x448 native 1:1 pixels!
    out_bg = os.path.join(PUB, "backgrounds", "orchard.png")
    bg_crop.save(out_bg, "PNG")
    print(f"[BG] Saved {out_bg} ({bg_crop.size})")

    # 2. Rest Orchard Interior: 1024x576 -> 960x540 -> crop y=32..480 -> exact 960x448!
    int_raw = Image.open(SRC_REST_ORCHARD).convert("RGB")
    int_960 = int_raw.resize((960, 540), Image.Resampling.LANCZOS)
    int_960 = ImageEnhance.Sharpness(int_960).enhance(1.22)
    int_crop = int_960.crop((0, 32, 960, 480))  # 960x448
    out_int = os.path.join(PUB, "interiors", "rest_orchard.png")
    int_crop.save(out_int, "PNG")
    print(f"[INT] Saved {out_int} ({int_crop.size})")


def build_hero_and_equipment():
    raw = np.asarray(Image.open(SRC_HERO_GEAR).convert("RGB"))
    cw, ch = 256, 256

    # Extract 4 Hero poses (Row 0, Cols 0..3)
    hero_poses_256 = [extract_clean_sprite(raw[0:ch, c * cw : (c + 1) * cw], preserve_glow=False) for c in range(4)]

    # Extract 6 Hats
    hat_Order = [
        ("hat_straw", 1, 0, False),
        ("hat_wizard", 1, 1, False),
        ("hat_bunny", 1, 2, False),
        ("hat_crown", 1, 3, False),
        ("hat_dragon", 2, 0, False),
        ("hat_ach_prism", 2, 1, True),
    ]
    hats_clean = {}
    for hid, r, c, glow in hat_Order:
        sp = extract_clean_sprite(raw[r * ch : (r + 1) * ch, c * cw : (c + 1) * cw], preserve_glow=glow)
        cropped, _ = crop_nonzero(sp)
        hats_clean[hid] = cropped

    # Extract 6 Weapons
    weapon_Order = [
        ("weapon_pencil", 2, 2, True),
        ("weapon_crayon", 2, 3, True),
        ("weapon_apple", 3, 0, False),
        ("weapon_quill", 3, 1, False),
        ("weapon_saber", 3, 2, True),
        ("weapon_ach_twin", 3, 3, True),
    ]
    weapons_clean = {}
    for wid, r, c, glow in weapon_Order:
        sp = extract_clean_sprite(raw[r * ch : (r + 1) * ch, c * cw : (c + 1) * cw], preserve_glow=glow)
        cropped, _ = crop_nonzero(sp)
        weapons_clean[wid] = cropped

    # Scale factor from 256x256 cell -> 144x144 frame:
    # Centering Hero at x=72 (exact 144/2 midpoint) keeps flipX 100% symmetric AND gives full room up to x=144 for horizontal sword slashes!
    FRAME_S = 144
    HERO_SCALE = 0.435
    FOOT_TARGET_Y = 130

    # Measured anchors in 256-space for each of the 4 base poses:
    # (head_cx, head_top_y, hand_x, hand_y)
    POSE_ANCHORS_256 = [
        (128.0, 35.0, 166.0, 177.0),  # 0: Idle
        (132.0, 34.0, 184.0, 163.0),  # 1: Walk
        (140.0, 38.0, 209.0, 135.0),  # 2: Attack/Cast
        (124.0, 34.0, 192.0, 96.0),   # 3: Happy
    ]

    scaled_poses = []
    anchors_128 = []
    tunic_masks = []
    hair_masks = []

    for p_idx, p_img in enumerate(hero_poses_256):
        sw = round(256 * HERO_SCALE)
        sh = round(256 * HERO_SCALE)
        p_small = p_img.resize((sw, sh), Image.Resampling.LANCZOS)
        # Crisp alpha threshold so scaled pixel edges stay sharp
        pa = np.asarray(p_small).copy()
        pa[:, :, 3] = np.where(pa[:, :, 3] > 110, 255, 0)
        p_small = Image.fromarray(pa, mode="RGBA")

        # Place centered at x = FRAME_S // 2 (72) for symmetric flipX, feet at FOOT_TARGET_Y (130)
        ox = (FRAME_S // 2) - round(128 * HERO_SCALE)
        oy = FOOT_TARGET_Y - round(241 * HERO_SCALE)
        canvas = Image.new("RGBA", (FRAME_S, FRAME_S), (0, 0, 0, 0))
        canvas.paste(p_small, (ox, oy), p_small)
        scaled_poses.append(canvas)

        hcx, hty, gx, gy = POSE_ANCHORS_256[p_idx]
        anchors_128.append((
            ox + hcx * HERO_SCALE,
            oy + hty * HERO_SCALE,
            ox + gx * HERO_SCALE,
            oy + gy * HERO_SCALE,
        ))

        arr = np.asarray(canvas, dtype=np.int16)
        fg = arr[:, :, 3] > 0
        yy, xx = np.mgrid[0:FRAME_S, 0:FRAME_S]
        # Green tunic + cape segmentation
        tunic = fg & (arr[:, :, 1] > arr[:, :, 0] + 8) & (arr[:, :, 1] > arr[:, :, 2] + 10)
        tunic_masks.append(tunic)

        # Chestnut hair segmentation (upper head area, warm brown, excluding pale face skin & dark outlines)
        head_limit_y = oy + round(131 * HERO_SCALE)
        skin = (arr[:, :, 0] > 202) & (arr[:, :, 1] > 142) & (arr[:, :, 2] > 106)
        dark_line = (arr[:, :, 0] + arr[:, :, 1] + arr[:, :, 2]) < 135
        hair = fg & (yy <= head_limit_y) & ~skin & ~dark_line & ~tunic & (arr[:, :, 0] > arr[:, :, 2] + 18)
        hair_masks.append(hair)

    # 28-frame choreography matching manifest.hero.poses:
    # (base_pose_idx, dy_offset, weapon_angle_deg_clockwise, hit_flash)
    FRAME_SPECS = [
        # idle (0..3)
        (0, 0, 26, False),
        (0, -1, 28, False),
        (0, -1, 27, False),
        (0, 0, 25, False),
        # idle_alt (4..7)
        (0, 0, 22, False),
        (3, -1, 16, False),
        (3, -2, 14, False),
        (0, 0, 22, False),
        # walk (8..11)
        (1, -1, 30, False),
        (0, 0, 24, False),
        (1, -2, 34, False),
        (0, -1, 22, False),
        # cast (12..14)
        (0, -1, -8, False),
        (2, -2, 8, False),
        (2, -3, 14, False),
        # attack (15..18)
        (0, 0, -28, False),
        (2, -1, 45, False),
        (2, 0, 76, False),
        (2, 0, 88, False),
        # hurt (19..20)
        (0, -1, -18, True),
        (0, 1, -12, False),
        # happy (21..24)
        (3, 0, 15, False),
        (3, -3, 10, False),
        (3, -4, 8, False),
        (3, -1, 12, False),
        # rest (25..27)
        (0, 1, 35, False),
        (0, 2, 36, False),
        (0, 1, 35, False),
    ]
    N_FRAMES = len(FRAME_SPECS)
    sheet_w = FRAME_S * N_FRAMES

    # 1. Save body_sheet.png
    body_sheet = Image.new("RGBA", (sheet_w, FRAME_S), (0, 0, 0, 0))
    for f_idx, (p_idx, dy, _, flash) in enumerate(FRAME_SPECS):
        frame_img = scaled_poses[p_idx].copy()
        if flash:
            fa = np.asarray(frame_img).copy()
            fg = fa[:, :, 3] > 0
            fa[fg, 0] = np.minimum(255, fa[fg, 0].astype(int) + 75)
            fa[fg, 1] = np.minimum(255, fa[fg, 1].astype(int) + 55)
            fa[fg, 2] = np.minimum(255, fa[fg, 2].astype(int) + 45)
            frame_img = Image.fromarray(fa, mode="RGBA")
        body_sheet.paste(frame_img, (f_idx * FRAME_S, dy), frame_img)

    hero_dir = os.path.join(PUB, "sprites", "hero")
    os.makedirs(hero_dir, exist_ok=True)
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
            recolored_by_pose = [
                remap_color_ramp(scaled_poses[i], hair_masks[i], stops, rainbow=is_rb) for i in range(4)
            ]
            for f_idx, (p_idx, dy, _, _) in enumerate(FRAME_SPECS):
                layer = recolored_by_pose[p_idx]
                sh_img.paste(layer, (f_idx * FRAME_S, dy), layer)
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
            recolored_by_pose = [
                remap_color_ramp(scaled_poses[i], tunic_masks[i], stops, rainbow=is_rb) for i in range(4)
            ]
            for f_idx, (p_idx, dy, _, _) in enumerate(FRAME_SPECS):
                layer = recolored_by_pose[p_idx]
                sh_img.paste(layer, (f_idx * FRAME_S, dy), layer)
        sh_img.save(os.path.join(hero_dir, f"{oid}.png"), "PNG")

    # 4. Save 6 Hat Layers (anchored to head crown; hoods sit as cute crests/caps so face stays visible!)
    HAT_FIT = {
        "hat_straw": (58, 16, 0),
        "hat_wizard": (58, 17, 0),
        "hat_bunny": (52, 15, -1),
        "hat_crown": (38, 11, 0),
        "hat_dragon": (46, 15, -1),
        "hat_ach_prism": (48, 14, 2),
    }
    for hid, h_src in hats_clean.items():
        tw, sit_depth, dx_hat = HAT_FIT[hid]
        # For deep empty-face hoods (bunny & dragon), trim the lower dark hollow cavity so the Hero's cute face shines through!
        src_use = h_src
        if hid in ("hat_bunny", "hat_dragon"):
            src_use = h_src.crop((0, 0, h_src.width, round(h_src.height * 0.56)))
        th = max(1, round(src_use.height * (tw / src_use.width)))
        h_scaled = src_use.resize((tw, th), Image.Resampling.LANCZOS)
        ha = np.asarray(h_scaled).copy()
        if hid != "hat_ach_prism":
            ha[:, :, 3] = np.where(ha[:, :, 3] > 105, 255, 0)
        h_scaled = Image.fromarray(ha, mode="RGBA")

        sh_img = Image.new("RGBA", (sheet_w, FRAME_S), (0, 0, 0, 0))
        for f_idx, (p_idx, dy, _, _) in enumerate(FRAME_SPECS):
            hcx, hty, _, _ = anchors_128[p_idx]
            px = round(f_idx * FRAME_S + hcx - tw * 0.5 + dx_hat)
            py = round(hty + dy - th + sit_depth)
            sh_img.paste(h_scaled, (px, py), h_scaled)
        sh_img.save(os.path.join(hero_dir, f"{hid}.png"), "PNG")

    # 5. Save 6 Weapon Layers (pivoted around handle grip in right hand!)
    WEAPON_HEIGHT = {
        "weapon_pencil": 52,
        "weapon_crayon": 50,
        "weapon_apple": 54,
        "weapon_quill": 52,
        "weapon_saber": 54,
        "weapon_ach_twin": 50,
    }
    for wid, w_src in weapons_clean.items():
        th = WEAPON_HEIGHT[wid]
        tw = max(1, round(w_src.width * (th / w_src.height)))
        w_scaled = w_src.resize((tw, th), Image.Resampling.LANCZOS)

        pad = 72
        piv_canvas = Image.new("RGBA", (pad * 2, pad * 2), (0, 0, 0, 0))
        grip_x = tw * 0.5
        grip_y = th * 0.80
        piv_canvas.paste(w_scaled, (round(pad - grip_x), round(pad - grip_y)), w_scaled)

        sh_img = Image.new("RGBA", (sheet_w, FRAME_S), (0, 0, 0, 0))
        for f_idx, (p_idx, dy, angle_cw, _) in enumerate(FRAME_SPECS):
            _, _, gx, gy = anchors_128[p_idx]
            rot = piv_canvas.rotate(-angle_cw, resample=Image.Resampling.BICUBIC)
            frame_tmp = Image.new("RGBA", (FRAME_S, FRAME_S), (0, 0, 0, 0))
            frame_tmp.paste(rot, (round(gx - pad), round(gy + dy - pad)), rot)
            sh_img.paste(frame_tmp, (f_idx * FRAME_S, 0), frame_tmp)
        sh_img.save(os.path.join(hero_dir, f"{wid}.png"), "PNG")

    print(f"[HERO] Built {FRAME_S}x{FRAME_S}x{N_FRAMES} body + 5 styles + 6 outfits + 6 hats + 6 weapons")


def make_squish_frame(
    base_crop: Image.Image,
    frame_w: int,
    frame_h: int,
    target_size: int,
    foot_y: int,
    sx: float = 1.0,
    sy: float = 1.0,
    dx: int = 0,
    dy: int = 0,
    tilt_deg: float = 0.0,
    flash_mode: str | None = None,
) -> Image.Image:
    """Renders a grounded physics micro-animation frame (jelly squash/stretch, lunge, flash, purify)."""
    scale = min(target_size / base_crop.width, target_size / base_crop.height)
    bw = max(1, round(base_crop.width * scale * sx))
    bh = max(1, round(base_crop.height * scale * sy))
    sp = base_crop.resize((bw, bh), Image.Resampling.LANCZOS)
    if abs(tilt_deg) > 0.1:
        sp = sp.rotate(tilt_deg, resample=Image.Resampling.BICUBIC, expand=True)

    arr = np.asarray(sp).copy()
    fg = arr[:, :, 3] > 28
    if flash_mode == "white":
        arr[fg, 0] = 255
        arr[fg, 1] = 246
        arr[fg, 2] = 224
    elif flash_mode == "gold":
        arr[fg, 0] = np.minimum(255, arr[fg, 0].astype(int) + 55)
        arr[fg, 1] = np.minimum(255, arr[fg, 1].astype(int) + 48)
        arr[fg, 2] = np.minimum(255, arr[fg, 2].astype(int) + 15)
    sp = Image.fromarray(arr, mode="RGBA")

    canvas = Image.new("RGBA", (frame_w, frame_h), (0, 0, 0, 0))
    px = round(frame_w * 0.5 - sp.width * 0.5 + dx)
    py = round(foot_y - sp.height + dy)
    canvas.paste(sp, (px, py), sp)
    return canvas


def build_orchard_cast_and_props():
    raw = np.asarray(Image.open(SRC_ORCHARD_CAST).convert("RGB"))
    H, W, _ = raw.shape
    cols, rows = 4, 3
    cw = W // cols

    def get_cell(r_idx: int, c_idx: int, glow: bool = False) -> Image.Image:
        y0 = round(r_idx * H / rows)
        y1 = round((r_idx + 1) * H / rows)
        x0 = c_idx * cw
        x1 = (c_idx + 1) * cw
        sp = extract_clean_sprite(raw[y0:y1, x0:x1], preserve_glow=glow)
        cropped, _ = crop_nonzero(sp)
        return cropped

    # 1. Monsters (14 frames: idle 0..3, windup 4..5, attack 6..7, hurt 8..9, purify 10..13)
    MONSTER_CFG = [
        ("slime", 0, 0, 96, 96, 74, 86, False),
        ("mushroom", 0, 1, 96, 96, 78, 86, False),
        ("slime_king", 0, 2, 144, 144, 122, 132, False),
    ]
    MONSTER_ANIM = [
        # idle (0..3): lush jelly breathing
        (1.00, 1.00, 0, 0, 0, None),
        (1.04, 0.96, 0, 0, 0, None),
        (1.00, 1.00, 0, -1, 0, None),
        (0.97, 1.03, 0, -2, 0, None),
        # windup (4..5): crouch anticipation
        (1.08, 0.90, 3, 0, -4, None),
        (1.11, 0.87, 5, 0, -6, None),
        # attack (6..7): spring lunge forward (left)
        (0.94, 1.07, -8, -6, 8, None),
        (1.03, 0.97, -4, -1, 4, None),
        # hurt (8..9): white hit flash + recoil
        (1.08, 0.92, 6, -2, -8, "white"),
        (0.96, 1.02, 4, 0, -5, None),
        # purify (10..13): golden float celebration
        (1.00, 1.02, 0, -3, 0, "gold"),
        (1.02, 0.99, 0, -6, 3, "gold"),
        (0.99, 1.02, 0, -9, -3, "gold"),
        (1.00, 1.00, 0, -12, 0, "gold"),
    ]
    mon_dir = os.path.join(PUB, "sprites", "monsters")
    os.makedirs(mon_dir, exist_ok=True)
    for mid, r, c, fw, fh, tsize, foot_y, glow in MONSTER_CFG:
        crop = get_cell(r, c, glow=glow)
        sheet = Image.new("RGBA", (fw * 14, fh), (0, 0, 0, 0))
        for i, (sx, sy, dx, dy, tilt, fl) in enumerate(MONSTER_ANIM):
            fr = make_squish_frame(crop, fw, fh, tsize, foot_y, sx, sy, dx, dy, tilt, fl)
            sheet.paste(fr, (i * fw, 0), fr)
        sheet.save(os.path.join(mon_dir, f"{mid}.png"), "PNG")
        print(f"[MONSTER] Saved {mid}.png ({sheet.size})")

    # 2. NPC Granny Pip (6 frames: idle 0..3, talk 4..5)
    npc_crop = get_cell(0, 3, glow=False)
    npc_fw, npc_fh = 96, 96
    npc_sheet = Image.new("RGBA", (npc_fw * 6, npc_fh), (0, 0, 0, 0))
    NPC_ANIM = [
        (1.00, 1.00, 0, 0, 0),
        (1.01, 0.99, 0, 0, 0),
        (1.00, 1.00, 0, -1, 0),
        (0.99, 1.01, 0, 0, 0),
        (1.02, 0.98, 0, -2, 2),
        (0.99, 1.02, 0, 0, -2),
    ]
    for i, (sx, sy, dx, dy, tilt) in enumerate(NPC_ANIM):
        fr = make_squish_frame(npc_crop, npc_fw, npc_fh, 82, 88, sx, sy, dx, dy, tilt)
        npc_sheet.paste(fr, (i * npc_fw, 0), fr)
    npc_dir = os.path.join(PUB, "sprites", "npcs")
    os.makedirs(npc_dir, exist_ok=True)
    npc_sheet.save(os.path.join(npc_dir, "granny_pip.png"), "PNG")
    print(f"[NPC] Saved granny_pip.png ({npc_sheet.size})")

    # 3. Pet Pip (egg: 8 frames, s1/s2/s3: 12 frames)
    pet_dir = os.path.join(PUB, "sprites", "pets")
    os.makedirs(pet_dir, exist_ok=True)
    egg_crop = get_cell(1, 0, glow=True)
    p_fw, p_fh = 96, 96
    egg_sheet = Image.new("RGBA", (p_fw * 8, p_fh), (0, 0, 0, 0))
    EGG_ANIM = [
        (1.00, 1.00, 0, 0, 0, None),
        (1.03, 0.97, -2, 0, 5, None),
        (1.00, 1.00, 0, 0, 0, None),
        (1.03, 0.97, 2, 0, -5, None),
        (1.06, 0.94, -3, -2, 9, "gold"),
        (0.95, 1.06, 3, -5, -9, "gold"),
        (1.08, 0.93, 0, -1, 0, "white"),
        (1.00, 1.04, 0, -6, 0, "gold"),
    ]
    for i, (sx, sy, dx, dy, tilt, fl) in enumerate(EGG_ANIM):
        fr = make_squish_frame(egg_crop, p_fw, p_fh, 68, 86, sx, sy, dx, dy, tilt, fl)
        egg_sheet.paste(fr, (i * p_fw, 0), fr)
    egg_sheet.save(os.path.join(pet_dir, "pip_egg.png"), "PNG")

    PET_ANIM = [
        # idle (0..3)
        (1.00, 1.00, 0, 0, 0, None),
        (1.03, 0.97, 0, -2, 0, None),
        (1.00, 1.01, 0, -4, 0, None),
        (0.98, 1.02, 0, -1, 0, None),
        # cheer (4..7)
        (1.05, 0.95, 0, 0, -5, None),
        (0.96, 1.05, 0, -7, 5, "gold"),
        (1.00, 1.02, 0, -9, 0, None),
        (1.03, 0.98, 0, -2, -3, None),
        # skill (8..11)
        (1.06, 0.94, -2, 0, -6, "gold"),
        (0.95, 1.06, 4, -8, 8, "gold"),
        (1.02, 1.02, 6, -10, 4, "white"),
        (1.00, 1.00, 2, -4, 0, "gold"),
    ]
    for st_idx, (st_key, tsize) in enumerate([("s1", 66), ("s2", 78), ("s3", 86)], start=1):
        scrop = get_cell(1, st_idx, glow=(st_idx >= 2))
        psheet = Image.new("RGBA", (p_fw * 12, p_fh), (0, 0, 0, 0))
        for i, (sx, sy, dx, dy, tilt, fl) in enumerate(PET_ANIM):
            fr = make_squish_frame(scrop, p_fw, p_fh, tsize, 86, sx, sy, dx, dy, tilt, fl)
            psheet.paste(fr, (i * p_fw, 0), fr)
        psheet.save(os.path.join(pet_dir, f"pip_{st_key}.png"), "PNG")
    print("[PET] Saved pip_egg, pip_s1, pip_s2, pip_s3 (96x96 Hi-Bit sheets)")

    # 4. Village Roadside Props (Row 2, Cols 0..3)
    prop_dir = os.path.join(PUB, "sprites", "props")
    os.makedirs(prop_dir, exist_ok=True)

    # rest_house: 168x168 (strip faint baked smoke puff above chimney since engine animates live smoke!)
    house_raw = extract_clean_sprite(raw[round(2 * H / rows) : H, 0:cw], preserve_glow=True)
    ha = np.asarray(house_raw).copy()
    # Keep only fully opaque architectural pixels (removes faint semi-transparent smoke above chimney)
    ha[:, :, 3] = np.where(ha[:, :, 3] > 225, 255, 0)
    house_crop, _ = crop_nonzero(Image.fromarray(ha, "RGBA"))
    house_img = make_squish_frame(house_crop, 168, 168, 158, 162)
    house_img.save(os.path.join(prop_dir, "rest_house.png"), "PNG")

    # shop_stall: 152x152
    stall_crop = get_cell(2, 1, glow=False)
    stall_img = make_squish_frame(stall_crop, 152, 152, 142, 146)
    stall_img.save(os.path.join(prop_dir, "shop_stall.png"), "PNG")

    # chest: 96x96 x 4 frames (0..1 closed gleaming, 2..3 opened warm golden aura)
    chest_crop = get_cell(2, 2, glow=True)
    chest_sheet = Image.new("RGBA", (96 * 4, 96), (0, 0, 0, 0))
    chest_sheet.paste(make_squish_frame(chest_crop, 96, 96, 78, 88, 1.0, 1.0), (0, 0))
    chest_sheet.paste(make_squish_frame(chest_crop, 96, 96, 78, 88, 1.02, 0.99, 0, -1, 0, "gold"), (96, 0))
    opened1 = make_squish_frame(chest_crop, 96, 96, 78, 88, 1.04, 0.94, 0, 0, 0, "gold")
    oa = np.asarray(opened1).copy()
    oa[:, :, 3] = (oa[:, :, 3].astype(np.float32) * 0.78).astype(np.uint8)
    chest_sheet.paste(Image.fromarray(oa, "RGBA"), (192, 0))
    chest_sheet.paste(Image.fromarray(oa, "RGBA"), (288, 0))
    chest_sheet.save(os.path.join(prop_dir, "chest.png"), "PNG")

    # boss_gate: 160x168 x 2 frames
    gate_crop = get_cell(2, 3, glow=True)
    gate_sheet = Image.new("RGBA", (160 * 2, 168), (0, 0, 0, 0))
    gate_sheet.paste(make_squish_frame(gate_crop, 160, 168, 154, 162, 1.0, 1.0), (0, 0))
    gate_sheet.paste(make_squish_frame(gate_crop, 160, 168, 154, 162, 1.01, 1.01, 0, 0, 0, "gold"), (160, 0))
    gate_sheet.save(os.path.join(prop_dir, "boss_gate.png"), "PNG")
    print("[PROPS] Saved rest_house, shop_stall, chest, boss_gate")


def build_qa_contact_sheet(out_path: str):
    """Renders a composite scene preview onto orchard.png to visually verify zero fringes & alignment."""
    bg = Image.open(os.path.join(PUB, "backgrounds", "orchard.png")).convert("RGBA")
    preview = bg.crop((0, 0, 960, 448)).copy()

    def blit(sheet_rel: str, fw: int, fh: int, fr: int, x: int, y: int):
        im = Image.open(os.path.join(PUB, sheet_rel)).convert("RGBA")
        cell = im.crop((fr * fw, 0, (fr + 1) * fw, fh))
        preview.paste(cell, (x, y), cell)

    # Top row on sky: inspect all 6 Hero outfits + hats + hairstyles + weapons!
    combos = [
        (["body_sheet", "style_brown", "outfit_green", "hat_straw", "weapon_pencil"], 0, 20),
        (["body_sheet", "style_gold", "outfit_star", "hat_wizard", "weapon_saber"], 17, 160),
        (["body_sheet", "style_pink", "outfit_berry", "hat_bunny", "weapon_crayon"], 8, 305),
        (["body_sheet", "style_navy", "outfit_sun", "hat_crown", "weapon_quill"], 22, 445),
        (["body_sheet", "style_ach_candy", "outfit_rainbow", "hat_dragon", "weapon_apple"], 0, 585),
        (["body_sheet", "style_gold", "outfit_ach_guardian", "hat_ach_prism", "weapon_ach_twin"], 16, 725),
    ]
    for layers, fr, x in combos:
        for lyr in layers:
            blit(f"sprites/hero/{lyr}.png", 144, 144, fr, x, 8)

    # Bottom road row: props, NPC, Pip stages, Monsters & Boss Gate
    blit("sprites/props/rest_house.png", 168, 168, 0, 10, 244)
    blit("sprites/npcs/granny_pip.png", 96, 96, 0, 178, 320)
    blit("sprites/props/shop_stall.png", 152, 152, 0, 268, 260)
    blit("sprites/props/chest.png", 96, 96, 0, 418, 322)
    blit("sprites/pets/pip_s1.png", 96, 96, 0, 502, 320)
    blit("sprites/pets/pip_s3.png", 96, 96, 0, 575, 314)
    blit("sprites/monsters/mushroom.png", 96, 96, 0, 662, 322)
    blit("sprites/props/boss_gate.png", 160, 168, 0, 790, 246)
    blit("sprites/monsters/slime_king.png", 144, 144, 0, 742, 280)

    preview.save(out_path, "PNG")
    print(f"[QA] Saved composite preview -> {out_path}")


def update_manifest():
    import json
    m_path = os.path.join(PUB, "manifest.json")
    with open(m_path, "r", encoding="utf-8") as f:
        m = json.load(f)

    m["hiBitChapters"] = {**(m.get("hiBitChapters") or {}), "orchard": True}
    m["hiBitInteriors"] = {**(m.get("hiBitInteriors") or {}), "rest_orchard": True}

    m["hero"]["frameW"] = 144
    m["hero"]["frameH"] = 144
    m["hero"]["footY"] = 130
    m["hero"]["hiBit"] = True

    m["pets"]["pip"]["frameW"] = 96
    m["pets"]["pip"]["frameH"] = 96
    m["pets"]["pip"]["footY"] = 86
    m["pets"]["pip"]["hiBit"] = True

    for mid, fw, fh, fy in [
        ("slime", 96, 96, 86),
        ("mushroom", 96, 96, 86),
        ("slime_king", 144, 144, 132),
    ]:
        m["monsters"][mid]["frameW"] = fw
        m["monsters"][mid]["frameH"] = fh
        m["monsters"][mid]["footY"] = fy
        m["monsters"][mid]["hiBit"] = True

    m["npcs"]["granny_pip"]["frameW"] = 96
    m["npcs"]["granny_pip"]["frameH"] = 96
    m["npcs"]["granny_pip"]["footY"] = 88
    m["npcs"]["granny_pip"]["hiBit"] = True

    for pid, fw, fh, fy in [
        ("rest_house", 168, 168, 162),
        ("shop_stall", 152, 152, 146),
        ("chest", 96, 96, 88),
        ("boss_gate", 160, 168, 162),
    ]:
        m["props"][pid]["frameW"] = fw
        m["props"][pid]["frameH"] = fh
        m["props"][pid]["footY"] = fy
        m["props"][pid]["hiBit"] = True

    with open(m_path, "w", encoding="utf-8") as f:
        json.dump(m, f, indent=2, ensure_ascii=False)
    print(f"[MANIFEST] Updated {m_path}")


STATE_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "hibit_state.json")
PIPELINE_VER = "v1.1-144hero"


def file_sha256(path: str) -> str:
    import hashlib
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return f"{PIPELINE_VER}:{h.hexdigest()[:16]}"


def run_idempotent(force: bool = False):
    import json
    state = {}
    if os.path.exists(STATE_PATH) and not force:
        try:
            with open(STATE_PATH, "r", encoding="utf-8") as f:
                state = json.load(f)
        except Exception:
            state = {}

    bg_sig = f"{file_sha256(SRC_ORCHARD_BG)}|{file_sha256(SRC_REST_ORCHARD)}"
    if state.get("phase1_bg_int") != bg_sig:
        build_backgrounds_and_interiors()
        state["phase1_bg_int"] = bg_sig
    else:
        print("[SKIP] phase1_bg_int already processed (idempotent match)")

    hero_sig = file_sha256(SRC_HERO_GEAR)
    if state.get("phase1_hero_gear") != hero_sig:
        build_hero_and_equipment()
        state["phase1_hero_gear"] = hero_sig
    else:
        print("[SKIP] phase1_hero_gear already processed (idempotent match)")

    cast_sig = file_sha256(SRC_ORCHARD_CAST)
    if state.get("phase1_orchard_cast") != cast_sig:
        build_orchard_cast_and_props()
        state["phase1_orchard_cast"] = cast_sig
    else:
        print("[SKIP] phase1_orchard_cast already processed (idempotent match)")

    update_manifest()
    with open(STATE_PATH, "w", encoding="utf-8") as f:
        json.dump(state, f, indent=2, ensure_ascii=False)


if __name__ == "__main__":
    import sys
    run_idempotent(force="--force" in sys.argv)
    qa_path = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/da5e6d8c-d4ac-496f-98b2-f3f2e90a19ff/scratch/qa_phase1_composite.png"
    os.makedirs(os.path.dirname(qa_path), exist_ok=True)
    build_qa_contact_sheet(qa_path)

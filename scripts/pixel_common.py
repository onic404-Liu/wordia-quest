"""Shared 16-bit Pixel Art Unification Primitives (CCGS Art Bible Compliant).
- BOX area downsampling (no aliased point-sample confetti)
- 3x3 majority/mode despeckle filter (eliminates single-pixel AI salt-and-pepper noise)
- Vectorized Eric's Pixel Expansion (EPX / Scale2x) for crisp 1:1 PPU without 2x2 mixels
- Continuous 1px #2B1B24 warm-umber silhouette outlining for all foreground actors/props
- Atmospheric Figure-Ground Separation (lifts deep background blacks away from #2B1B24)
"""
import numpy as np
from PIL import Image

OUTLINE_RGBA = (43, 27, 36, 255)  # #2B1B24 warm dark umber
TRANS_RGBA = (0, 0, 0, 0)

# Curated 56-color warm 16-bit master sprite palette harmonized across all 5 chapters
MASTER_SPRITE_PALETTE_HEX = [
    # Outlines & deep shadows
    "#2B1B24", "#442B2D", "#5E3A38", "#32303D", "#1E1929",
    # Skins & warm peaches
    "#FFF0E0", "#FFE0C4", "#F0BA98", "#D99372", "#B86E56", "#FF949A",
    # Creams, whites & parchment
    "#FFFFFF", "#FFF8EB", "#E8D9C5", "#C7B299", "#9A887A",
    # Greys & metals / stones
    "#E0E6F0", "#B6C8CE", "#8899A6", "#5E6B7A", "#4A526E",
    # Woods & browns
    "#E8B87E", "#C28454", "#8E5638", "#623826",
    # Reds & corals & berries
    "#FFA2B2", "#FF6B78", "#EE5656", "#B82E3A", "#821E2D",
    # Golds & yellows & ambers
    "#FFF29C", "#FFD648", "#F5A838", "#E08222", "#B35618",
    # Greens (meadow, sprout, forest, emerald)
    "#C8F598", "#88D66C", "#52AD56", "#367A48", "#244A3D",
    # Cyans & ice blues & teals
    "#D8F6FF", "#9CE4FA", "#5CB2F2", "#3476C2", "#264B8A", "#4CD0C0",
    # Purples, lavenders & twilight indigos
    "#EAD9FF", "#C49EFF", "#9660DE", "#683AA6", "#42246E",
    # Magentas / ruby crystals
    "#FF8AC4", "#E04888", "#9E245C",
]


def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


MASTER_PAL_RGB = np.array([hex_to_rgb(c) for c in MASTER_SPRITE_PALETTE_HEX], dtype=np.float32)


def quantize_rgb_array(arr_rgb: np.ndarray, palette_hex: list[str]) -> np.ndarray:
    """Perceptual weighted Euclidean nearest-color palette quantization on (H, W, 3) uint8/float32."""
    pal_rgb = np.array([hex_to_rgb(h) for h in palette_hex], dtype=np.float32)
    h, w, _ = arr_rgb.shape
    flat = arr_rgb.astype(np.float32).reshape(-1, 3)
    weights = np.array([0.30, 0.59, 0.11], dtype=np.float32)
    diff = flat[:, None, :] - pal_rgb[None, :, :]
    dist = np.sum((diff ** 2) * weights[None, None, :], axis=2)
    idx = np.argmin(dist, axis=1)
    return pal_rgb[idx].astype(np.uint8).reshape(h, w, 3)


def despeckle_rgb(arr: np.ndarray, min_same: int = 2, passes: int = 1) -> np.ndarray:
    """Replace isolated 1-pixel confetti (fewer than min_same matching 8-neighbors) with
    the most frequent neighbor color. Crisp edges & lines (>= 2 matching neighbors) are untouched.
    """
    out = arr.astype(np.uint8).copy()
    offsets = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    for _ in range(passes):
        h, w, _ = out.shape
        packed = (
            (out[:, :, 0].astype(np.int32) << 16)
            | (out[:, :, 1].astype(np.int32) << 8)
            | out[:, :, 2].astype(np.int32)
        )
        padded = np.pad(packed, 1, mode="edge")
        nbrs = np.stack([padded[1 + dy : h + 1 + dy, 1 + dx : w + 1 + dx] for dy, dx in offsets], axis=0)  # (8, H, W)

        same_count = np.sum(nbrs == packed[None, :, :], axis=0)
        needs_fix = same_count < min_same
        if not np.any(needs_fix):
            break

        # Compute mode among 8 neighbors for every pixel using pairwise equality counts
        counts = np.sum(nbrs[:, None, :, :] == nbrs[None, :, :, :], axis=1)  # (8, H, W)
        best_idx = np.argmax(counts, axis=0)  # (H, W)
        yy, xx = np.ogrid[:h, :w]
        mode_packed = nbrs[best_idx, yy, xx]

        patched = np.where(needs_fix, mode_packed, packed)
        out[:, :, 0] = ((patched >> 16) & 0xFF).astype(np.uint8)
        out[:, :, 1] = ((patched >> 8) & 0xFF).astype(np.uint8)
        out[:, :, 2] = (patched & 0xFF).astype(np.uint8)
    return out


def despeckle_rgba(arr: np.ndarray, min_same: int = 2) -> np.ndarray:
    """Harmonize isolated 1px RGB confetti inside opaque sprite regions without eating alpha."""
    out = arr.copy()
    alpha = out[:, :, 3]
    opaque = alpha > 128
    if not np.any(opaque):
        return out
    # Fill transparent pixels with edge-safe sentinel -1 so they never win neighbor votes
    rgb = out[:, :, :3]
    packed = (
        (rgb[:, :, 0].astype(np.int32) << 16)
        | (rgb[:, :, 1].astype(np.int32) << 8)
        | rgb[:, :, 2].astype(np.int32)
    )
    packed = np.where(opaque, packed, -1)
    h, w = packed.shape
    padded = np.pad(packed, 1, mode="constant", constant_values=-1)
    offsets = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    nbrs = np.stack([padded[1 + dy : h + 1 + dy, 1 + dx : w + 1 + dx] for dy, dx in offsets], axis=0)

    same_count = np.sum(nbrs == packed[None, :, :], axis=0)
    # Count only valid opaque neighbors
    valid = nbrs >= 0
    same_nbr = (nbrs[:, None, :, :] == nbrs[None, :, :, :]) & valid[:, None, :, :]
    counts = np.sum(same_nbr, axis=1)  # (8, H, W)
    best_idx = np.argmax(counts, axis=0)
    yy, xx = np.ogrid[:h, :w]
    mode_packed = nbrs[best_idx, yy, xx]
    max_vote = counts[best_idx, yy, xx]

    needs_fix = opaque & (same_count < min_same) & (mode_packed >= 0) & (max_vote >= 3)
    if np.any(needs_fix):
        patched = np.where(needs_fix, mode_packed, packed)
        out[:, :, 0] = np.where(opaque, ((patched >> 16) & 0xFF).astype(np.uint8), out[:, :, 0])
        out[:, :, 1] = np.where(opaque, ((patched >> 8) & 0xFF).astype(np.uint8), out[:, :, 1])
        out[:, :, 2] = np.where(opaque, (patched & 0xFF).astype(np.uint8), out[:, :, 2])
    return out


def epx_scale2x_rgb(img: Image.Image) -> Image.Image:
    """Eric's Pixel Expansion (EPX / Scale2x): doubles resolution cleanly using ONLY
    existing palette colors, smoothing diagonal steps into true 1:1 crisp pixel curves!
    """
    arr = np.asarray(img.convert("RGB"), dtype=np.uint8)
    h, w, _ = arr.shape
    p = (
        (arr[:, :, 0].astype(np.int32) << 16)
        | (arr[:, :, 1].astype(np.int32) << 8)
        | arr[:, :, 2].astype(np.int32)
    )
    pad = np.pad(p, 1, mode="edge")
    a = pad[:-2, 1:-1]  # top
    d = pad[2:, 1:-1]   # bottom
    c = pad[1:-1, :-2]  # left
    b = pad[1:-1, 2:]   # right

    cond = (c != b) & (a != d)
    q1 = np.where(cond & (c == a), a, p)
    q2 = np.where(cond & (a == b), b, p)
    q3 = np.where(cond & (d == c), c, p)
    q4 = np.where(cond & (b == d), d, p)

    out_packed = np.empty((h * 2, w * 2), dtype=np.int32)
    out_packed[0::2, 0::2] = q1
    out_packed[0::2, 1::2] = q2
    out_packed[1::2, 0::2] = q3
    out_packed[1::2, 1::2] = q4

    out_rgb = np.stack(
        [
            ((out_packed >> 16) & 0xFF).astype(np.uint8),
            ((out_packed >> 8) & 0xFF).astype(np.uint8),
            (out_packed & 0xFF).astype(np.uint8),
        ],
        axis=2,
    )
    return Image.fromarray(out_rgb, mode="RGB")


def add_silhouette_outline(img: Image.Image, outline_rgba=OUTLINE_RGBA) -> Image.Image:
    """Add a clean 1px #2B1B24 contour around all 4-connected opaque foreground pixels,
    eliminating orphan single pixels and giving every sprite uniform storybook lineweight.
    """
    arr = np.asarray(img.convert("RGBA"), dtype=np.uint8).copy()
    op = arr[:, :, 3] > 0

    # Remove isolated orphan 1-pixel specks in transparent space first
    nbr_op = (
        np.pad(op, 1, mode="constant")[:-2, 1:-1].astype(int)
        + np.pad(op, 1, mode="constant")[2:, 1:-1].astype(int)
        + np.pad(op, 1, mode="constant")[1:-1, :-2].astype(int)
        + np.pad(op, 1, mode="constant")[1:-1, 2:].astype(int)
    )
    arr[op & (nbr_op == 0)] = TRANS_RGBA
    op = arr[:, :, 3] > 0

    # Expand 1px contour into adjacent transparent pixels (preserving 1px margin where possible)
    touch = (
        np.pad(op, 1, mode="constant")[:-2, 1:-1]
        | np.pad(op, 1, mode="constant")[2:, 1:-1]
        | np.pad(op, 1, mode="constant")[1:-1, :-2]
        | np.pad(op, 1, mode="constant")[1:-1, 2:]
    )
    outline_mask = (~op) & touch
    arr[outline_mask] = outline_rgba
    return Image.fromarray(arr, mode="RGBA")


def apply_atmospheric_separation(
    arr_rgb: np.ndarray,
    lift_rgb: tuple[int, int, int],
    shadow_thresh: float = 64.0,
    shadow_lift: float = 0.40,
    sat_scale: float = 0.90,
) -> np.ndarray:
    """Lift deep blacks toward chapter atmospheric midtone & soften saturation so #2B1B24-outlined
    foreground characters and UI overlays stand out cleanly against backgrounds/interiors.
    """
    f = arr_rgb.astype(np.float32)
    lum = 0.299 * f[:, :, 0] + 0.587 * f[:, :, 1] + 0.114 * f[:, :, 2]

    # Soften saturation gently around perceived luminance
    if sat_scale < 1.0:
        f = lum[:, :, None] + (f - lum[:, :, None]) * sat_scale

    # Lift near-black pixels smoothly away from #2B1B24 outline luminance
    lift_vec = np.array(lift_rgb, dtype=np.float32)[None, None, :]
    factor = np.clip((shadow_thresh - lum) / max(1.0, shadow_thresh), 0.0, 1.0) * shadow_lift
    f = f * (1.0 - factor[:, :, None]) + lift_vec * factor[:, :, None]
    return np.clip(f, 0, 255).astype(np.uint8)

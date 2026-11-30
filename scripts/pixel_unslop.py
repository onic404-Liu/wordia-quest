"""Track A: Pixel-Unslop & 16-bit Palette Quantizer for Chapter Backdrops.
Converts wide AI-generated panoramas (or generates cohesive procedural pixel
fallbacks) into crisp 640x224 pixel-grid-aligned PNGs with warm 16-bit palettes.
"""
import os
import sys
import math
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(ROOT, "scripts", "raw_bg")
OUT_DIR = os.path.join(ROOT, "public", "assets", "backgrounds")

TARGET_W = 640
TARGET_H = 224

CHAPTER_PALETTES = {
    "orchard": [
        "#2B1B24", "#4D312B", "#7A4B38", "#A86E4A", "#D49B6A", "#F2CFA0",
        "#FFF5DC", "#FCE8A6", "#FFD269", "#F59E42", "#D95B43", "#9E3436",
        "#5E9E52", "#88C464", "#B8E07A", "#3D6E48", "#8AD0EC", "#BCE6F7",
        "#E6F5FA", "#E07A7A", "#C4B4A2", "#9A887A", "#6B5B53", "#F0DEC4",
    ],
    "forest": [
        "#1F1D2B", "#32303D", "#4E4239", "#785842", "#A87C56", "#D4AA7D",
        "#244A3D", "#366E53", "#4E9666", "#78BA74", "#AEE084", "#D8F2A2",
        "#569EC4", "#84C8E0", "#BCE8F2", "#E8F9FA", "#E86452", "#F5A864",
        "#F7E29C", "#5E6B7A", "#8899A6", "#B6C8CE", "#F2E9DC", "#8E4B5A",
    ],
    "academy": [
        "#282238", "#433859", "#625282", "#8E7BB0", "#BFAEE0", "#E8DFF7",
        "#78A6E8", "#A2C8F7", "#CFE5FC", "#F5F2EB", "#E8D9C5", "#C7B299",
        "#9E8772", "#F29BB2", "#F7C868", "#70C29A", "#4A918E", "#5C6BC0",
        "#FFD88A", "#FF9E8A", "#93A8D6", "#D4C6BA", "#7A6A63", "#FFF8EC",
    ],
    "town": [
        "#2B1B24", "#542E2C", "#854534", "#BA6A42", "#E39B58", "#F7C97E",
        "#FFE8AD", "#FFAA6E", "#E87158", "#B3444A", "#6E5266", "#9E7A8C",
        "#D4AEAD", "#649E7A", "#92C48C", "#426E64", "#8FA8B8", "#C8D0D8",
        "#9E989E", "#6B6570", "#F5E2C8", "#D1B392", "#47789E", "#FFF5DC",
    ],
    "castle": [
        "#181426", "#27213C", "#3D3259", "#5C4B80", "#846EB0", "#B59DE0",
        "#E0D4FA", "#FFF0B8", "#F5C663", "#C47CE0", "#8844A8", "#50296E",
        "#4A526E", "#6B7494", "#98A2C2", "#C4CCE0", "#58A6A6", "#8CE0D4",
        "#E86E84", "#A83E58", "#344D5C", "#242B42", "#756E8A", "#F7E9FA",
    ],
}


def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def unslop_image(src_path: str, palette_hex: list[str]) -> Image.Image:
    """Downsample to 320x112 true pixel grid using crisp box-median/center sampling,
    quantize strictly to curated 16-bit palette, and integer-upscale 2x to 640x224
    so every architectural pixel is 2x2 razor-sharp without mixels or blur.
    """
    raw = Image.open(src_path).convert("RGB")
    grid_w, grid_h = 320, 112

    # Crop center to exact 320:112 aspect ratio (~2.857) or gentle 16:9 top+road framing
    rw, rh = raw.size
    target_ratio = grid_w / grid_h
    cur_ratio = rw / rh
    if cur_ratio < target_ratio:
        # Take lower-middle band so sky+buildings+road stay balanced
        crop_h = int(rw / target_ratio)
        top = max(0, int((rh - crop_h) * 0.58))
        raw = raw.crop((0, top, rw, top + crop_h))
    else:
        crop_w = int(rh * target_ratio)
        left = (rw - crop_w) // 2
        raw = raw.crop((left, 0, left + crop_w, rh))

    # Block-center sampling onto 320x112 to preserve hard pixel edges
    arr = np.asarray(raw, dtype=np.float32)
    bh, bw, _ = arr.shape
    ys = np.linspace(0, bh - 1, grid_h).astype(int)
    xs = np.linspace(0, bw - 1, grid_w).astype(int)
    sampled = arr[np.ix_(ys, xs)]  # (112, 320, 3)

    # Slight contrast boost for crisp 16-bit vibrancy
    mean = sampled.mean(axis=(0, 1), keepdims=True)
    sampled = np.clip((sampled - mean) * 1.10 + mean, 0, 255)

    # Nearest-color quantization to curated warm 16-bit palette
    pal_rgb = np.array([hex_to_rgb(h) for h in palette_hex], dtype=np.float32)
    flat = sampled.reshape(-1, 3)
    # Weighted perceptual Euclidean distance
    weights = np.array([0.30, 0.59, 0.11], dtype=np.float32)
    diff = flat[:, None, :] - pal_rgb[None, :, :]
    dist = np.sum((diff ** 2) * weights[None, None, :], axis=2)
    idx = np.argmin(dist, axis=1)
    quant = pal_rgb[idx].astype(np.uint8).reshape(grid_h, grid_w, 3)

    small = Image.fromarray(quant, mode="RGB")
    # Integer 2x nearest-neighbor upscale -> 640x224
    return small.resize((TARGET_W, TARGET_H), Image.Resampling.NEAREST)


def build_procedural_fallback(chapter_id: str) -> Image.Image:
    """Rich handcrafted 320x112 pixel panorama fallback upscaled 2x to 640x224."""
    w, h = 320, 112
    img = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(img)
    p = [hex_to_rgb(c) for c in CHAPTER_PALETTES[chapter_id]]

    # Sky bands
    sky_cols = {
        "orchard": [p[18], p[17], p[16], p[7]],
        "forest": [p[14], p[13], p[12], p[11]],
        "academy": [p[7], p[8], p[5], p[23]],
        "town": [p[10], p[8], p[7], p[6]],
        "castle": [p[0], p[1], p[2], p[3]],
    }[chapter_id]
    for y in range(78):
        band = min(3, y // 20)
        d.line((0, y, w, y), fill=sky_cols[band])

    # Distant hills
    for x in range(w):
        hy = 58 + int(8 * math.sin(x * 0.03) + 4 * math.cos(x * 0.07))
        d.line((x, hy, x, 86), fill=p[12] if chapter_id != "castle" else p[2])

    # Clouds or stars
    if chapter_id == "castle":
        d.ellipse((248, 12, 266, 30), fill=p[7])
        d.ellipse((254, 10, 270, 26), fill=p[0])
        for sx, sy in [(24, 14), (66, 22), (112, 10), (168, 20), (210, 14), (294, 24)]:
            d.point((sx, sy), fill=p[7])
    else:
        for cx, cy in [(34, 16), (132, 22), (242, 14)]:
            d.ellipse((cx, cy, cx + 28, cy + 12), fill=p[23])
            d.ellipse((cx + 8, cy - 5, cx + 24, cy + 9), fill=p[23])

    # Road at bottom 22% (y=86..112)
    d.rectangle((0, 82, w, 86), fill=p[13])
    d.rectangle((0, 87, w, h), fill=p[4] if chapter_id != "castle" else p[13])
    d.line((0, 87, w, 87), fill=p[1])
    for x in range(8, w, 18):
        d.rectangle((x, 93, x + 8, 97), outline=p[2], fill=p[5] if chapter_id != "castle" else p[14])

    return img.resize((TARGET_W, TARGET_H), Image.Resampling.NEAREST)


def main():
    os.makedirs(RAW_DIR, exist_ok=True)
    os.makedirs(OUT_DIR, exist_ok=True)
    for chap, pal in CHAPTER_PALETTES.items():
        raw_png = os.path.join(RAW_DIR, f"raw_{chap}.png")
        raw_jpg = os.path.join(RAW_DIR, f"raw_{chap}.jpg")
        raw_path = raw_png if os.path.exists(raw_png) else (raw_jpg if os.path.exists(raw_jpg) else None)
        out_path = os.path.join(OUT_DIR, f"{chap}.png")
        if raw_path:
            img = unslop_image(raw_path, pal)
            mode = f"unslop-ai ({os.path.basename(raw_path)})"
        else:
            img = build_procedural_fallback(chap)
            mode = "procedural-fallback"
        img.save(out_path, "PNG")
        print(f"[{chap}] {mode} -> {out_path} ({img.size[0]}x{img.size[1]})")


if __name__ == "__main__":
    main()

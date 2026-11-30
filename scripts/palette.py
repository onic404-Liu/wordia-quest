"""Master 16-bit cozy storybook pixel-art palette and Pillow drawing helpers.
Inspired by Stardew Valley & Yoshi's Island: warm umber outlines, hue-shifted shading.
"""
from PIL import Image, ImageDraw
import os

OUTLINE = (43, 27, 36, 255)        # #2B1B24 warm dark umber
OUTLINE_SOFT = (68, 43, 45, 255)   # #442B2D warm mid-brown
TRANS = (0, 0, 0, 0)

PAL = {
    '.': TRANS,
    ' ': TRANS,
    'O': OUTLINE,
    'o': OUTLINE_SOFT,
    # Skin tones
    's': (255, 224, 196, 255),     # skin base
    'S': (240, 186, 152, 255),     # skin shadow
    'h': (255, 240, 224, 255),     # skin highlight
    'c': (255, 148, 154, 255),     # rosy cheek
    # Hair & warm browns
    'b': (142, 86, 56, 255),       # brown hair/wood
    'B': (98, 56, 38, 255),        # dark brown
    'l': (194, 132, 84, 255),      # light wood / tan
    'L': (232, 184, 126, 255),     # cream tan / straw
    # Whites & creams
    'w': (255, 248, 235, 255),     # warm cream white
    'W': (228, 214, 196, 255),     # cream shadow
    'x': (178, 168, 168, 255),     # stone grey
    'X': (120, 112, 122, 255),     # dark stone
    # Reds & corals
    'r': (238, 86, 86, 255),       # bright coral red
    'R': (184, 46, 58, 255),       # deep red
    'p': (255, 162, 178, 255),     # pastel pink
    'P': (224, 98, 138, 255),      # deep pink
    # Oranges & golds
    'y': (255, 214, 72, 255),      # sunny gold
    'Y': (224, 154, 34, 255),      # deep gold / amber
    'n': (255, 146, 62, 255),      # warm orange
    'N': (204, 96, 36, 255),       # burnt orange
    # Greens
    'g': (112, 206, 108, 255),     # meadow green
    'G': (64, 148, 76, 255),       # forest green
    'd': (44, 104, 58, 255),       # deep pine
    'm': (168, 234, 132, 255),     # lime leaf highlight
    # Blues & cyans
    'u': (92, 178, 242, 255),      # sky blue
    'U': (52, 118, 194, 255),      # cobalt blue
    'k': (176, 228, 255, 255),     # ice highlight
    't': (76, 208, 192, 255),      # teal
    # Purples
    'v': (166, 112, 232, 255),     # magic purple
    'V': (108, 62, 168, 255),      # deep indigo
    'q': (218, 176, 255, 255),     # lavender highlight
    # Eyes
    'e': (46, 34, 48, 255),        # eye dark
}

# Extended cozy interior & FX color constants (16-bit warm storybook palette)
WOOD_WALL = (212, 168, 120, 255)
WOOD_WALL_SH = (174, 126, 82, 255)
WOOD_FLOOR = (188, 134, 86, 255)
WOOD_FLOOR_DK = (146, 98, 58, 255)
WOOD_TRIM = (104, 62, 42, 255)
WARM_CREAM = (255, 245, 224, 255)
WARM_GLOW = (255, 226, 128, 255)
VELVET_RED = (204, 66, 78, 255)
VELVET_RED_HI = (242, 114, 122, 255)
GLASS_TINT = (196, 236, 250, 255)
GLASS_HI = (236, 250, 255, 255)
TEAL_GARDEN = (72, 178, 152, 255)
MINT_LEAF = (148, 224, 146, 255)


def ensure_dir(path: str):
    os.makedirs(path, exist_ok=True)


def draw_ascii(grid: list[str], extra_pal: dict | None = None, width: int | None = None, height: int | None = None) -> Image.Image:
    h = height or len(grid)
    w = width or (max((len(r) for r in grid), default=0))
    pal = dict(PAL)
    if extra_pal:
        pal.update(extra_pal)
    img = Image.new("RGBA", (w, h), TRANS)
    px = img.load()
    for y, row in enumerate(grid):
        if y >= h:
            break
        for x, ch in enumerate(row):
            if x >= w:
                break
            col = pal.get(ch, TRANS)
            if col[3] > 0:
                px[x, y] = col
    return img


def auto_outline(img: Image.Image, outline_col=OUTLINE) -> Image.Image:
    """Add 1px warm outline around opaque pixels where alpha == 0."""
    w, h = img.size
    src = img.load()
    out = img.copy()
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] > 0:
                        dst[x, y] = outline_col
                        break
    return out


def make_strip(frames: list[Image.Image], frame_w: int, frame_h: int) -> Image.Image:
    strip = Image.new("RGBA", (frame_w * len(frames), frame_h), TRANS)
    for i, fr in enumerate(frames):
        if fr.size != (frame_w, frame_h):
            fr = fr.crop((0, 0, frame_w, frame_h))
        strip.alpha_composite(fr, (i * frame_w, 0))
    return strip


def place_centered(base_w: int, base_h: int, sub: Image.Image, dx=0, dy=0) -> Image.Image:
    canvas = Image.new("RGBA", (base_w, base_h), TRANS)
    ox = (base_w - sub.width) // 2 + dx
    oy = (base_h - sub.height) // 2 + dy
    canvas.alpha_composite(sub, (ox, oy))
    return canvas


def shift_img(img: Image.Image, dx=0, dy=0) -> Image.Image:
    out = Image.new("RGBA", img.size, TRANS)
    out.alpha_composite(img, (dx, dy))
    return out


def flash_white(img: Image.Image, tint=(255, 240, 210, 255)) -> Image.Image:
    w, h = img.size
    out = Image.new("RGBA", (w, h), TRANS)
    src = img.load()
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] > 0:
                dst[x, y] = tint if src[x, y] != OUTLINE else OUTLINE
    return out

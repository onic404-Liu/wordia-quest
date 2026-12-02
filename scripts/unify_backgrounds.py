"""Phase 2 Track A: Crisp 1:1 Native 640x224 Background Restorer & Verifier.
Restores and preserves the crisp native 640x224 chapter panoramas from scripts/raw_bg_bak/
without destructive downsampling or EPX smearing.
"""
import os
import shutil
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BAK_DIR = os.path.join(ROOT, "scripts", "raw_bg_bak")
OUT_DIR = os.path.join(ROOT, "public", "assets", "backgrounds")

CHAPTER_IDS = ("orchard", "forest", "academy", "town", "castle")


def process_chapter_bg(chapter_id: str):
    os.makedirs(BAK_DIR, exist_ok=True)
    os.makedirs(OUT_DIR, exist_ok=True)
    bak_path = os.path.join(BAK_DIR, f"{chapter_id}.png")
    out_path = os.path.join(OUT_DIR, f"{chapter_id}.png")

    if not os.path.exists(bak_path):
        shutil.copy2(out_path, bak_path)
    else:
        shutil.copy2(bak_path, out_path)

    with Image.open(out_path) as img:
        assert img.size == (640, 224), f"[{chapter_id}] unexpected size {img.size}, expected (640, 224)"
        print(f"[{chapter_id}] restored crisp native background -> {out_path} ({img.size[0]}x{img.size[1]})")


def main():
    for cid in CHAPTER_IDS:
        process_chapter_bg(cid)


if __name__ == "__main__":
    main()

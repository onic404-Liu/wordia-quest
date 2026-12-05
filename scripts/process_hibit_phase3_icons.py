"""Phase 3 Hi-Bit Icon Atlas Upgrader for Wordia Quest.

Upgrades 16x16 word_icons.png (100 words) and ui_icons.png (52 icons) per-cell
using pixel-art-preserving 4x EPX (two passes of AdvMAME2x) into crisp 64x64
Hi-Bit cells with zero cross-cell color bleeding, updating manifest.json
coordinates/sizes and recording SHA-256 signatures in scripts/hibit_state.json.
"""
import argparse
import hashlib
import json
import os

import numpy as np
from PIL import Image

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SCRIPT_DIR)
PUB = os.path.join(ROOT, "public", "assets")
MANIFEST_PATH = os.path.join(PUB, "manifest.json")
STATE_PATH = os.path.join(SCRIPT_DIR, "hibit_state.json")


def epx2x(cell_rgba: np.ndarray) -> np.ndarray:
    """AdvMAME2x (EPX) pixel-art-preserving 2x scale on an RGBA numpy array."""
    h, w, c = cell_rgba.shape
    out = np.zeros((h * 2, w * 2, c), dtype=np.uint8)
    pad = np.pad(cell_rgba, ((1, 1), (1, 1), (0, 0)), mode="constant", constant_values=0)

    p = pad[1 : h + 1, 1 : w + 1]
    a = pad[0:h, 1 : w + 1]
    b = pad[1 : h + 1, 2 : w + 2]
    cc = pad[1 : h + 1, 0:w]
    d = pad[2 : h + 2, 1 : w + 1]

    eq_ca = np.all(cc == a, axis=-1)
    eq_ab = np.all(a == b, axis=-1)
    eq_bd = np.all(b == d, axis=-1)
    eq_dc = np.all(d == cc, axis=-1)
    diff_cd = np.any(cc != d, axis=-1)
    diff_ab = np.any(a != b, axis=-1)

    p1 = np.where((eq_ca & diff_cd & diff_ab)[..., None], a, p)
    p2 = np.where((eq_ab & diff_cd & diff_ab)[..., None], b, p)
    p3 = np.where((eq_dc & diff_cd & diff_ab)[..., None], cc, p)
    p4 = np.where((eq_bd & diff_cd & diff_ab)[..., None], d, p)

    out[0::2, 0::2] = p1
    out[0::2, 1::2] = p2
    out[1::2, 0::2] = p3
    out[1::2, 1::2] = p4
    return out


def upgrade_atlas(atlas_meta: dict, cells_key: str, state: dict, state_key: str, force: bool) -> bool:
    rel_src = atlas_meta.get("src", "")
    img_path = os.path.join(ROOT, "public", rel_src.lstrip("/"))
    if not os.path.exists(img_path):
        print(f"[SKIP] Missing atlas: {img_path}")
        return False

    cells = atlas_meta.get(cells_key, {})
    already_hi = all(v.get("w", 16) >= 64 for v in cells.values()) if cells else False
    if not force and already_hi and atlas_meta.get("hiBit"):
        print(f"[CACHE] {rel_src} already upgraded to 64x64 Hi-Bit")
        return False

    src_img = Image.open(img_path).convert("RGBA")
    arr = np.asarray(src_img)
    scale = 4
    out_img = Image.new("RGBA", (src_img.width * scale, src_img.height * scale), (0, 0, 0, 0))

    for key, cell in cells.items():
        x, y, w, h = cell["x"], cell["y"], cell["w"], cell["h"]
        if w >= 64:
            sub = Image.fromarray(arr[y : y + h, x : x + w], "RGBA")
            out_img.paste(sub, (x, y), sub)
            continue
        sub_arr = arr[y : y + h, x : x + w]
        up = epx2x(epx2x(sub_arr))
        up_img = Image.fromarray(up, "RGBA")
        nx, ny = x * scale, y * scale
        out_img.paste(up_img, (nx, ny), up_img)
        cell["x"] = nx
        cell["y"] = ny
        cell["w"] = w * scale
        cell["h"] = h * scale

    out_img.save(img_path, "PNG")
    atlas_meta["hiBit"] = True

    h = hashlib.sha256()
    with open(img_path, "rb") as f:
        h.update(f.read())
    state[state_key] = f"v3.0-epx64:{h.hexdigest()[:16]}"
    print(f"[ATLAS] Upgraded {rel_src} -> {out_img.size} ({len(cells)} icons at 64x64)")
    return True


def main() -> None:
    parser = argparse.ArgumentParser(description="Upgrade UI & Word Icon Atlases to 64x64 Hi-Bit.")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        manifest = json.load(f)
    state = {}
    if os.path.exists(STATE_PATH):
        with open(STATE_PATH, "r", encoding="utf-8") as f:
            state = json.load(f)

    changed = False
    changed |= upgrade_atlas(manifest["uiAtlas"], "icons", state, "phase3_ui_atlas", args.force)
    changed |= upgrade_atlas(manifest["wordAtlas"], "words", state, "phase3_word_atlas", args.force)

    if changed:
        with open(MANIFEST_PATH, "w", encoding="utf-8", newline="\n") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=2)
            f.write("\n")
        with open(STATE_PATH, "w", encoding="utf-8", newline="\n") as f:
            json.dump(state, f, ensure_ascii=False, indent=2)
            f.write("\n")
    print("[DONE] Icon atlas check finished")


if __name__ == "__main__":
    main()

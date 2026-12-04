"""Phase 2 32-bit Hi-Bit Asset Processor for Wordia Quest.

Processes Chapter 2-5 outdoor panoramas (C1), remaining interior scenes (C2),
and optional 2x2 character/monster/boss/NPC/pet sprite sheets (C3) stored under
`scripts/raw_bg/` using relative paths and SHA-256 idempotency in `scripts/hibit_state.json`.

Usage:
    python scripts/process_hibit_phase2.py
    python scripts/process_hibit_phase2.py --input-dir scripts/raw_bg --force
"""
import argparse
import hashlib
import json
import os
import sys

import numpy as np
from PIL import Image, ImageEnhance

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SCRIPT_DIR)
PUB = os.path.join(ROOT, "public", "assets")
MANIFEST_PATH = os.path.join(PUB, "manifest.json")
STATE_PATH = os.path.join(SCRIPT_DIR, "hibit_state.json")

if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from process_hibit_phase1 import (  # noqa: E402
    crop_nonzero,
    extract_clean_sprite,
    make_squish_frame,
)

MONSTER_ANIM = [
    (1.00, 1.00, 0, 0, 0, None),
    (1.04, 0.96, 0, 0, 0, None),
    (1.00, 1.00, 0, -1, 0, None),
    (0.97, 1.03, 0, -2, 0, None),
    (1.08, 0.90, 3, 0, -4, None),
    (1.11, 0.87, 5, 0, -6, None),
    (0.94, 1.07, -8, -6, 8, None),
    (1.03, 0.97, -4, -1, 4, None),
    (1.08, 0.92, 6, -2, -8, "white"),
    (0.96, 1.02, 4, 0, -5, None),
    (1.00, 1.02, 0, -3, 0, "gold"),
    (1.02, 0.99, 0, -6, 3, "gold"),
    (0.99, 1.02, 0, -9, -3, "gold"),
    (1.00, 1.00, 0, -12, 0, "gold"),
]

NPC_ANIM = [
    (1.00, 1.00, 0, 0, 0),
    (1.01, 0.99, 0, 0, 0),
    (1.00, 1.00, 0, -1, 0),
    (0.99, 1.01, 0, 0, 0),
    (1.02, 0.98, 0, -2, 2),
    (0.99, 1.02, 0, 0, -2),
]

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

PET_ANIM = [
    (1.00, 1.00, 0, 0, 0, None),
    (1.03, 0.97, 0, -2, 0, None),
    (1.00, 1.01, 0, -4, 0, None),
    (0.98, 1.02, 0, -1, 0, None),
    (1.05, 0.95, 0, 0, -5, None),
    (0.96, 1.05, 0, -7, 5, "gold"),
    (1.00, 1.02, 0, -9, 0, None),
    (1.03, 0.98, 0, -2, -3, None),
    (1.06, 0.94, -2, 0, -6, "gold"),
    (0.95, 1.06, 4, -8, 8, "gold"),
    (1.02, 1.02, 6, -10, 4, "white"),
    (1.00, 1.00, 2, -4, 0, "gold"),
]


def file_hash(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return f"v2.0-hibit:{h.hexdigest()[:16]}"


def load_json(path: str) -> dict:
    if not os.path.exists(path):
        return {}
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def save_json(path: str, data: dict) -> None:
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")


def process_backgrounds(input_dir: str, manifest: dict, state: dict, force: bool) -> None:
    chapters = ["forest", "academy", "town", "castle"]
    hi_chapters = manifest.setdefault("hiBitChapters", {})
    out_dir = os.path.join(PUB, "backgrounds")
    os.makedirs(out_dir, exist_ok=True)

    for cid in chapters:
        src = os.path.join(input_dir, f"bg_{cid}.png")
        if not os.path.exists(src):
            print(f"[SKIP] C1 panorama not found: {src}")
            continue
        sig = file_hash(src)
        state_key = f"phase2_bg_{cid}"
        if not force and state.get(state_key) == sig and hi_chapters.get(cid):
            print(f"[CACHE] bg_{cid}.png already processed")
            continue

        raw = Image.open(src).convert("RGB")
        target_w = 1024
        scaled_h = max(448, round(raw.height * (target_w / raw.width)))
        resized = raw.resize((target_w, scaled_h), Image.Resampling.LANCZOS)
        resized = ImageEnhance.Sharpness(resized).enhance(1.15)
        # Keep bottom walkable road aligned with orchard.png (leaves ~20px margin if taller)
        y1 = max(448, scaled_h - 20 if scaled_h >= 468 else scaled_h)
        y0 = max(0, y1 - 448)
        cropped = resized.crop((0, y0, 1024, y0 + 448))
        out_path = os.path.join(out_dir, f"{cid}.png")
        cropped.save(out_path, "PNG")
        hi_chapters[cid] = True
        state[state_key] = sig
        print(f"[BG] Saved {out_path} ({cropped.size})")


def process_interiors(input_dir: str, manifest: dict, state: dict, force: bool) -> None:
    interiors = ["rest_forest", "rest_academy", "rest_town", "rest_castle", "pet_greenhouse"]
    hi_interiors = manifest.setdefault("hiBitInteriors", {})
    out_dir = os.path.join(PUB, "interiors")
    os.makedirs(out_dir, exist_ok=True)

    for iid in interiors:
        src = os.path.join(input_dir, f"int_{iid}.png")
        if not os.path.exists(src):
            print(f"[SKIP] C2 interior not found: {src}")
            continue
        sig = file_hash(src)
        state_key = f"phase2_int_{iid}"
        if not force and state.get(state_key) == sig and hi_interiors.get(iid):
            print(f"[CACHE] int_{iid}.png already processed")
            continue

        raw = Image.open(src).convert("RGB")
        resized = raw.resize((960, 540), Image.Resampling.LANCZOS)
        resized = ImageEnhance.Sharpness(resized).enhance(1.18)
        cropped = resized.crop((0, 32, 960, 480))
        out_path = os.path.join(out_dir, f"{iid}.png")
        cropped.save(out_path, "PNG")
        hi_interiors[iid] = True
        state[state_key] = sig
        print(f"[INT] Saved {out_path} ({cropped.size})")


def slice_2x2(path: str, glow_cells: tuple[bool, ...] = (False, False, False, False)) -> list[Image.Image]:
    raw = np.asarray(Image.open(path).convert("RGB"))
    h, w, _ = raw.shape
    my, mx = h // 2, w // 2
    boxes = [
        (0, my, 0, mx),
        (0, my, mx, w),
        (my, h, 0, mx),
        (my, h, mx, w),
    ]
    out = []
    for idx, (y0, y1, x0, x1) in enumerate(boxes):
        sp = extract_clean_sprite(raw[y0:y1, x0:x1], preserve_glow=glow_cells[idx])
        cropped, _ = crop_nonzero(sp)
        out.append(cropped)
    return out


def build_monster_sheet(crop: Image.Image, out_path: str, fw: int, fh: int, tsize: int, foot_y: int) -> None:
    sheet = Image.new("RGBA", (fw * 14, fh), (0, 0, 0, 0))
    for i, (sx, sy, dx, dy, tilt, fl) in enumerate(MONSTER_ANIM):
        fr = make_squish_frame(crop, fw, fh, tsize, foot_y, sx, sy, dx, dy, tilt, fl)
        sheet.paste(fr, (i * fw, 0), fr)
    sheet.save(out_path, "PNG")


def build_npc_sheet(crop: Image.Image, out_path: str, fw: int = 96, fh: int = 96) -> None:
    sheet = Image.new("RGBA", (fw * 6, fh), (0, 0, 0, 0))
    for i, (sx, sy, dx, dy, tilt) in enumerate(NPC_ANIM):
        fr = make_squish_frame(crop, fw, fh, 82, 88, sx, sy, dx, dy, tilt)
        sheet.paste(fr, (i * fw, 0), fr)
    sheet.save(out_path, "PNG")


def process_optional_c3_sheets(input_dir: str, manifest: dict, state: dict, force: bool) -> None:
    mon_dir = os.path.join(PUB, "sprites", "monsters")
    npc_dir = os.path.join(PUB, "sprites", "npcs")
    pet_dir = os.path.join(PUB, "sprites", "pets")

    # 1. Monsters (2x2 -> fox_imp, eraser_bird, clock_bug, shadow_beast)
    m_src = os.path.join(input_dir, "sheet_monsters.png")
    if os.path.exists(m_src):
        sig = file_hash(m_src)
        if force or state.get("phase2_sheet_monsters") != sig:
            cells = slice_2x2(m_src, (False, False, False, True))
            for idx, mid in enumerate(["fox_imp", "eraser_bird", "clock_bug", "shadow_beast"]):
                out_path = os.path.join(mon_dir, f"{mid}.png")
                build_monster_sheet(cells[idx], out_path, 96, 96, 76, 86)
                entry = manifest["monsters"][mid]
                entry["frameW"] = 96
                entry["frameH"] = 96
                entry["footY"] = 86
                entry["hiBit"] = True
                print(f"[MONSTER] Saved {out_path}")
            state["phase2_sheet_monsters"] = sig
    else:
        print(f"[SKIP] C3 sheet not found yet: {m_src}")

    # 2. Bosses + Light Owl (2x2 -> bear_king, chalk_boss, clock_guard, light_owl)
    b_src = os.path.join(input_dir, "sheet_bosses_owl.png")
    if os.path.exists(b_src):
        sig = file_hash(b_src)
        if force or state.get("phase2_sheet_bosses_owl") != sig:
            cells = slice_2x2(b_src, (False, False, False, False))
            for idx, bid in enumerate(["bear_king", "chalk_boss", "clock_guard"]):
                out_path = os.path.join(mon_dir, f"{bid}.png")
                build_monster_sheet(cells[idx], out_path, 144, 144, 122, 132)
                entry = manifest["monsters"][bid]
                entry["frameW"] = 144
                entry["frameH"] = 144
                entry["footY"] = 132
                entry["hiBit"] = True
                print(f"[BOSS] Saved {out_path}")
            owl_path = os.path.join(npc_dir, "light_owl.png")
            build_npc_sheet(cells[3], owl_path)
            owl = manifest["npcs"]["light_owl"]
            owl["frameW"] = 96
            owl["frameH"] = 96
            owl["footY"] = 88
            owl["hiBit"] = True
            print(f"[NPC] Saved {owl_path}")
            state["phase2_sheet_bosses_owl"] = sig
    else:
        print(f"[SKIP] C3 sheet not found yet: {b_src}")

    # 3. NPCs (2x2 -> ranger_leo, miss_lily, grandpa_clock)
    n_src = os.path.join(input_dir, "sheet_npcs.png")
    if os.path.exists(n_src):
        sig = file_hash(n_src)
        if force or state.get("phase2_sheet_npcs") != sig:
            cells = slice_2x2(n_src, (False, False, False, False))
            for idx, nid in enumerate(["ranger_leo", "miss_lily", "grandpa_clock"]):
                out_path = os.path.join(npc_dir, f"{nid}.png")
                build_npc_sheet(cells[idx], out_path)
                entry = manifest["npcs"][nid]
                entry["frameW"] = 96
                entry["frameH"] = 96
                entry["footY"] = 88
                entry["hiBit"] = True
                print(f"[NPC] Saved {out_path}")
            state["phase2_sheet_npcs"] = sig
    else:
        print(f"[SKIP] C3 sheet not found yet: {n_src}")

    # 4. Pets (2x2 per pet -> egg, s1, s2, s3)
    for pid in ["hooty", "puff", "ticky", "lumi"]:
        p_src = os.path.join(input_dir, f"sheet_pet_{pid}.png")
        if not os.path.exists(p_src):
            print(f"[SKIP] C3 sheet not found yet: {p_src}")
            continue
        sig = file_hash(p_src)
        skey = f"phase2_sheet_pet_{pid}"
        if not force and state.get(skey) == sig:
            continue
        cells = slice_2x2(p_src, (True, False, True, True))
        fw, fh = 96, 96
        egg_sheet = Image.new("RGBA", (fw * 8, fh), (0, 0, 0, 0))
        for i, (sx, sy, dx, dy, tilt, fl) in enumerate(EGG_ANIM):
            fr = make_squish_frame(cells[0], fw, fh, 68, 86, sx, sy, dx, dy, tilt, fl)
            egg_sheet.paste(fr, (i * fw, 0), fr)
        egg_sheet.save(os.path.join(pet_dir, f"{pid}_egg.png"), "PNG")
        for st_idx, (st_key, tsize) in enumerate([("s1", 66), ("s2", 78), ("s3", 86)], start=1):
            psheet = Image.new("RGBA", (fw * 12, fh), (0, 0, 0, 0))
            for i, (sx, sy, dx, dy, tilt, fl) in enumerate(PET_ANIM):
                fr = make_squish_frame(cells[st_idx], fw, fh, tsize, 86, sx, sy, dx, dy, tilt, fl)
                psheet.paste(fr, (i * fw, 0), fr)
            psheet.save(os.path.join(pet_dir, f"{pid}_{st_key}.png"), "PNG")
        entry = manifest["pets"][pid]
        entry["frameW"] = 96
        entry["frameH"] = 96
        entry["footY"] = 86
        entry["hiBit"] = True
        state[skey] = sig
        print(f"[PET] Saved {pid}_{{egg,s1,s2,s3}}.png")


def main() -> None:
    parser = argparse.ArgumentParser(description="Process Wordia Quest Phase 2 Hi-Bit assets.")
    parser.add_argument("--input-dir", default=os.path.join(SCRIPT_DIR, "raw_bg"))
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    manifest = load_json(MANIFEST_PATH)
    state = load_json(STATE_PATH)

    process_backgrounds(args.input_dir, manifest, state, args.force)
    process_interiors(args.input_dir, manifest, state, args.force)
    process_optional_c3_sheets(args.input_dir, manifest, state, args.force)

    save_json(MANIFEST_PATH, manifest)
    save_json(STATE_PATH, state)
    print("[DONE] Updated manifest.json and hibit_state.json")


if __name__ == "__main__":
    main()

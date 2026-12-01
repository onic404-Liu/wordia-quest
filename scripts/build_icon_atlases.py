"""Track B-3: Handcrafted 16x16 UI Icon Atlas (36 icons) & 100 Word Illustration Atlas + manifest.json."""
import os
import json
from PIL import Image, ImageDraw
from palette import OUTLINE, TRANS, PAL, ensure_dir, auto_outline

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS_DIR = os.path.join(ROOT, "public", "assets")
SPRITES_DIR = os.path.join(ASSETS_DIR, "sprites")


def new16():
    im = Image.new("RGBA", (16, 16), TRANS)
    return im, ImageDraw.Draw(im)


def r(d, x, y, w, h, col):
    d.rectangle((x, y, x + w - 1, y + h - 1), fill=col)


def el(d, x, y, w, h, col):
    d.ellipse((x, y, x + w - 1, y + h - 1), fill=col)


def dot(d, x, y, col):
    d.point((x, y), fill=col)


def finish(im, outline=True):
    return auto_outline(im) if outline else im


# ---------------- 36 UI ICONS (16x16) ----------------
def build_ui_icons() -> tuple[Image.Image, dict]:
    icons = {}

    def reg(name, fn, do_outline=True):
        im, d = new16()
        fn(d)
        icons[name] = finish(im, do_outline)

    # heart / heartEmpty
    def _heart(col, hi):
        def f(d):
            el(d, 2, 3, 6, 6, col); el(d, 8, 3, 6, 6, col)
            d.polygon([(2, 7), (13, 7), (7, 13)], fill=col)
            d.polygon([(3, 7), (14, 7), (8, 13)], fill=col)
            r(d, 4, 4, 2, 2, hi)
        return f
    reg("heart", _heart(PAL["r"], PAL["p"]))
    reg("heartEmpty", _heart(PAL["x"], PAL["W"]))

    # coin
    reg("coin", lambda d: (el(d, 3, 2, 10, 12, PAL["y"]), el(d, 5, 4, 6, 8, PAL["Y"]), r(d, 7, 5, 2, 6, PAL["w"])))
    # berry
    reg("berry", lambda d: (el(d, 3, 4, 10, 10, PAL["P"]), el(d, 5, 6, 3, 3, PAL["p"]), r(d, 6, 2, 4, 2, PAL["g"]), dot(d, 5, 9, PAL["y"]), dot(d, 10, 10, PAL["y"])))
    # star / starEmpty
    def _star(col, hi):
        def f(d):
            d.polygon([(8, 2), (10, 6), (14, 6), (11, 9), (12, 14), (8, 11), (4, 14), (5, 9), (2, 6), (6, 6)], fill=col)
            r(d, 7, 5, 2, 3, hi)
        return f
    reg("star", _star(PAL["y"], PAL["w"]))
    reg("starEmpty", _star(PAL["x"], PAL["W"]))

    # sword
    reg("sword", lambda d: (d.line((4, 11, 12, 3), fill=PAL["k"], width=2), d.line((3, 9, 7, 13), fill=PAL["y"], width=2), r(d, 2, 12, 2, 2, PAL["b"])))
    # fireball
    reg("fireball", lambda d: (el(d, 3, 4, 10, 10, PAL["n"]), el(d, 5, 6, 6, 6, PAL["y"]), r(d, 7, 8, 2, 2, PAL["w"]), r(d, 6, 2, 3, 3, PAL["r"])))
    # shield
    reg("shield", lambda d: (d.polygon([(3, 3), (13, 3), (13, 9), (8, 14), (3, 9)], fill=PAL["u"]), d.polygon([(5, 5), (11, 5), (11, 9), (8, 12), (5, 9)], fill=PAL["k"]), r(d, 7, 5, 2, 6, PAL["y"])))
    # potion / heal
    reg("potion", lambda d: (r(d, 6, 2, 4, 3, PAL["l"]), el(d, 3, 5, 10, 9, PAL["g"]), r(d, 6, 8, 4, 4, PAL["m"]), r(d, 7, 7, 2, 6, PAL["w"]), r(d, 5, 9, 6, 2, PAL["w"])))
    # rainbow
    reg("rainbow", lambda d: (r(d, 2, 4, 12, 2, PAL["r"]), r(d, 2, 6, 12, 2, PAL["y"]), r(d, 2, 8, 12, 2, PAL["g"]), r(d, 2, 10, 12, 2, PAL["u"]), r(d, 2, 12, 12, 2, PAL["v"])))
    # sparkle
    reg("sparkle", lambda d: (r(d, 7, 2, 2, 12, PAL["y"]), r(d, 2, 7, 12, 2, PAL["y"]), r(d, 6, 6, 4, 4, PAL["w"])))
    # speaker
    reg("speaker", lambda d: (r(d, 2, 6, 4, 4, PAL["u"]), d.polygon([(5, 6), (9, 3), (9, 13), (5, 10)], fill=PAL["k"]), r(d, 11, 6, 1, 4, PAL["y"]), r(d, 13, 4, 1, 8, PAL["y"])))
    # turtle (slow speech)
    reg("turtle", lambda d: (el(d, 3, 5, 9, 7, PAL["G"]), el(d, 4, 6, 6, 4, PAL["g"]), r(d, 11, 7, 3, 3, PAL["m"]), r(d, 4, 11, 2, 3, PAL["m"]), r(d, 9, 11, 2, 3, PAL["m"])))
    # music / musicOff
    reg("music", lambda d: (r(d, 6, 3, 7, 2, PAL["v"]), r(d, 6, 3, 2, 8, PAL["v"]), r(d, 11, 3, 2, 8, PAL["v"]), el(d, 3, 9, 4, 4, PAL["q"]), el(d, 9, 9, 4, 4, PAL["q"])))
    reg("musicOff", lambda d: (r(d, 6, 3, 7, 2, PAL["x"]), r(d, 6, 3, 2, 8, PAL["x"]), el(d, 3, 9, 4, 4, PAL["x"]), d.line((3, 3, 13, 13), fill=PAL["r"], width=2)))
    # sfx / sfxOff
    reg("sfx", lambda d: (r(d, 2, 6, 3, 4, PAL["n"]), d.polygon([(5, 6), (9, 3), (9, 13), (5, 10)], fill=PAL["y"]), r(d, 11, 5, 2, 6, PAL["y"])))
    reg("sfxOff", lambda d: (r(d, 2, 6, 3, 4, PAL["x"]), d.polygon([(5, 6), (9, 3), (9, 13), (5, 10)], fill=PAL["X"]), d.line((3, 3, 13, 13), fill=PAL["r"], width=2)))
    # map
    reg("map", lambda d: (r(d, 2, 3, 12, 10, PAL["L"]), r(d, 6, 3, 4, 10, PAL["w"]), r(d, 4, 6, 3, 3, PAL["g"]), r(d, 10, 8, 2, 2, PAL["r"])))
    # wardrobe
    reg("wardrobe", lambda d: (d.polygon([(3, 5), (6, 3), (10, 3), (13, 5), (12, 8), (10, 8), (10, 13), (6, 13), (6, 8), (4, 8)], fill=PAL["r"]), r(d, 7, 4, 2, 3, PAL["y"])))
    # egg
    reg("egg", lambda d: (el(d, 4, 2, 8, 12, PAL["w"]), r(d, 6, 5, 2, 2, PAL["p"]), r(d, 9, 9, 2, 2, PAL["g"])))
    # book
    reg("book", lambda d: (r(d, 3, 2, 10, 12, PAL["u"]), r(d, 3, 2, 3, 12, PAL["U"]), r(d, 6, 4, 6, 8, PAL["w"]), r(d, 7, 6, 4, 2, PAL["y"])))
    # chest / chestOpen
    reg("chest", lambda d: (r(d, 2, 5, 12, 9, PAL["b"]), r(d, 2, 7, 12, 2, PAL["y"]), r(d, 7, 7, 2, 3, PAL["w"])))
    reg("chestOpen", lambda d: (r(d, 2, 8, 12, 6, PAL["b"]), r(d, 2, 3, 12, 4, PAL["l"]), r(d, 4, 7, 8, 2, PAL["y"])))
    # crown
    reg("crown", lambda d: (r(d, 2, 8, 12, 5, PAL["y"]), r(d, 2, 4, 2, 4, PAL["y"]), r(d, 7, 3, 2, 5, PAL["y"]), r(d, 12, 4, 2, 4, PAL["y"]), r(d, 7, 9, 2, 2, PAL["r"])))
    # arrowLeft / arrowRight
    reg("arrowLeft", lambda d: d.polygon([(3, 8), (9, 3), (9, 6), (13, 6), (13, 10), (9, 10), (9, 13)], fill=PAL["y"]))
    reg("arrowRight", lambda d: d.polygon([(13, 8), (7, 3), (7, 6), (3, 6), (3, 10), (7, 10), (7, 13)], fill=PAL["y"]))
    # play / pause
    reg("play", lambda d: d.polygon([(4, 3), (13, 8), (4, 13)], fill=PAL["g"]))
    reg("pause", lambda d: (r(d, 4, 3, 3, 10, PAL["y"]), r(d, 9, 3, 3, 10, PAL["y"])))
    # check / cross
    reg("check", lambda d: (d.line((3, 8, 6, 12), fill=PAL["g"], width=3), d.line((6, 12, 13, 4), fill=PAL["g"], width=3)))
    reg("cross", lambda d: (d.line((3, 3, 12, 12), fill=PAL["r"], width=3), d.line((12, 3, 3, 12), fill=PAL["r"], width=3)))
    # hint
    reg("hint", lambda d: (el(d, 4, 2, 8, 8, PAL["y"]), r(d, 6, 10, 4, 3, PAL["x"]), r(d, 7, 4, 2, 3, PAL["w"])))
    # trophy
    reg("trophy", lambda d: (r(d, 4, 3, 8, 6, PAL["y"]), r(d, 2, 4, 2, 3, PAL["Y"]), r(d, 12, 4, 2, 3, PAL["Y"]), r(d, 7, 9, 2, 3, PAL["y"]), r(d, 5, 12, 6, 2, PAL["b"])))
    # lock
    reg("lock", lambda d: (r(d, 5, 3, 6, 5, PAL["x"]), r(d, 6, 5, 4, 3, TRANS), r(d, 4, 7, 8, 7, PAL["y"]), r(d, 7, 9, 2, 3, PAL["B"])))
    # bolt
    reg("bolt", lambda d: d.polygon([(9, 2), (4, 8), (8, 8), (6, 14), (12, 7), (8, 7)], fill=PAL["y"]))
    # home
    reg("home", lambda d: (d.polygon([(2, 8), (8, 2), (14, 8)], fill=PAL["r"]), r(d, 4, 8, 8, 6, PAL["L"]), r(d, 7, 10, 2, 4, PAL["b"])))

    # ---------------- 14 ACHIEVEMENT TROPHY ICONS + SWITCH USER + GAMEPAD (16x16) ----------------
    def _trophy_base(cup_col, hi_col, accent_fn=None):
        def f(d):
            r(d, 4, 3, 8, 6, cup_col)
            r(d, 5, 4, 3, 3, hi_col)
            r(d, 2, 4, 2, 3, PAL["Y"])
            r(d, 12, 4, 2, 3, PAL["Y"])
            r(d, 7, 9, 2, 3, cup_col)
            r(d, 5, 12, 6, 2, PAL["b"])
            if accent_fn:
                accent_fn(d)
        return f

    reg("trophy_sprout", _trophy_base(PAL["n"], PAL["y"], lambda d: (r(d, 7, 2, 2, 2, PAL["g"]), dot(d, 9, 1, PAL["m"]))))
    reg("trophy_book", _trophy_base(PAL["x"], PAL["w"], lambda d: r(d, 6, 5, 4, 3, PAL["u"])))
    reg("trophy_owl", _trophy_base(PAL["y"], PAL["w"], lambda d: (dot(d, 6, 5, PAL["e"]), dot(d, 9, 5, PAL["e"]))))
    reg("trophy_rainbow", _trophy_base(PAL["y"], PAL["w"], lambda d: (r(d, 5, 4, 6, 1, PAL["r"]), r(d, 5, 5, 6, 1, PAL["g"]), r(d, 5, 6, 6, 1, PAL["u"]))))
    reg("trophy_eraser", _trophy_base(PAL["p"], PAL["w"], lambda d: r(d, 6, 5, 4, 3, PAL["u"])))
    reg("trophy_bolt", _trophy_base(PAL["y"], PAL["w"], lambda d: d.polygon([(8, 3), (6, 6), (9, 6), (7, 8)], fill=PAL["r"])))
    reg("trophy_flame", _trophy_base(PAL["r"], PAL["n"], lambda d: r(d, 7, 4, 2, 3, PAL["y"])))
    reg("trophy_starburst", _trophy_base(PAL["v"], PAL["q"], lambda d: (dot(d, 7, 5, PAL["y"]), dot(d, 8, 6, PAL["k"]))))
    reg("trophy_leaf", _trophy_base(PAL["g"], PAL["m"], lambda d: r(d, 6, 4, 4, 3, PAL["m"])))
    reg("trophy_heart", _trophy_base(PAL["y"], PAL["w"], lambda d: r(d, 6, 5, 4, 3, PAL["r"])))
    reg("trophy_egg5", _trophy_base(PAL["k"], PAL["w"], lambda d: (dot(d, 5, 5, PAL["y"]), dot(d, 8, 4, PAL["r"]), dot(d, 10, 5, PAL["g"]))))
    reg("trophy_ribbon", _trophy_base(PAL["p"], PAL["w"], lambda d: r(d, 5, 5, 6, 2, PAL["P"])))
    reg("trophy_game", _trophy_base(PAL["u"], PAL["k"], lambda d: (dot(d, 6, 6, PAL["y"]), dot(d, 9, 6, PAL["r"]))))
    reg("trophy_crown", _trophy_base(PAL["y"], PAL["w"], lambda d: (dot(d, 5, 2, PAL["y"]), dot(d, 8, 2, PAL["r"]), dot(d, 10, 2, PAL["y"]))))

    reg("switchUser", lambda d: (el(d, 3, 3, 5, 5, PAL["s"]), r(d, 2, 8, 7, 5, PAL["u"]), el(d, 8, 5, 5, 5, PAL["s"]), r(d, 8, 10, 6, 4, PAL["r"])))
    reg("gamepad", lambda d: (r(d, 2, 5, 12, 7, PAL["v"]), r(d, 4, 7, 3, 1, PAL["w"]), r(d, 5, 6, 1, 3, PAL["w"]), dot(d, 10, 7, PAL["y"]), dot(d, 11, 9, PAL["r"])))

    cols = 12
    names = list(icons.keys())
    rows = (len(names) + cols - 1) // cols
    atlas = Image.new("RGBA", (cols * 16, rows * 16), TRANS)
    coords = {}
    for idx, name in enumerate(names):
        cx, cy = (idx % cols) * 16, (idx // cols) * 16
        atlas.alpha_composite(icons[name], (cx, cy))
        coords[name] = {"x": cx, "y": cy, "w": 16, "h": 16}
    atlas.save(os.path.join(SPRITES_DIR, "ui_icons.png"), "PNG")
    return atlas, coords


# ---------------- 100 WORD ILLUSTRATIONS (16x16) ----------------
def draw_number_badge(d, label: str, col):
    """Draw bold legible pixel numeral/text centered on a bright wooden token."""
    el(d, 2, 2, 12, 12, PAL["L"])
    el(d, 3, 3, 10, 10, PAL["w"])
    digits = {
        "1": ["010", "110", "010", "010", "111"],
        "3": ["111", "001", "111", "001", "111"],
        "5": ["111", "100", "111", "001", "111"],
        "0": ["111", "101", "101", "101", "111"],
    }
    if label in digits:
        gx, gy = 6, 5
        for ry, row in enumerate(digits[label]):
            for rx, ch in enumerate(row):
                if ch == "1":
                    dot(d, gx + rx, gy + ry, col)
    else:  # "10"
        for ox, key in ((4, "1"), (8, "0")):
            for ry, row in enumerate(digits[key]):
                for rx, ch in enumerate(row):
                    if ch == "1":
                        dot(d, ox + rx, 5 + ry, col)


def build_word_icons() -> dict:
    word_imgs = {}

    def wreg(wid, fn):
        im, d = new16()
        fn(d)
        word_imgs[wid] = finish(im, True)

    # ---- CH.1 ORCHARD (20) ----
    wreg("apple", lambda d: (el(d, 3, 4, 10, 10, PAL["r"]), el(d, 5, 6, 3, 3, PAL["p"]), r(d, 7, 2, 2, 3, PAL["b"]), r(d, 9, 2, 3, 2, PAL["g"])))
    wreg("banana", lambda d: (d.arc((3, 3, 13, 13), 20, 160, fill=PAL["y"], width=4), r(d, 4, 9, 7, 3, PAL["y"]), r(d, 10, 5, 3, 5, PAL["y"]), dot(d, 12, 4, PAL["b"])))
    wreg("orange", lambda d: (el(d, 3, 4, 10, 10, PAL["n"]), el(d, 5, 6, 3, 3, PAL["y"]), r(d, 7, 2, 2, 2, PAL["g"])))
    wreg("grape", lambda d: (r(d, 7, 2, 2, 2, PAL["g"]), el(d, 4, 4, 4, 4, PAL["v"]), el(d, 8, 4, 4, 4, PAL["v"]), el(d, 3, 7, 4, 4, PAL["v"]), el(d, 6, 7, 4, 4, PAL["q"]), el(d, 9, 7, 4, 4, PAL["v"]), el(d, 6, 10, 4, 4, PAL["V"])))
    wreg("peach", lambda d: (el(d, 3, 4, 10, 10, PAL["p"]), el(d, 6, 5, 6, 7, PAL["n"]), r(d, 7, 2, 3, 2, PAL["g"])))
    wreg("mango", lambda d: (el(d, 4, 3, 8, 11, PAL["y"]), el(d, 6, 6, 5, 7, PAL["n"]), r(d, 8, 2, 3, 2, PAL["g"])))
    wreg("melon", lambda d: (el(d, 2, 3, 12, 11, PAL["g"]), r(d, 5, 4, 2, 9, PAL["d"]), r(d, 9, 4, 2, 9, PAL["d"])))
    wreg("bread", lambda d: (el(d, 2, 3, 12, 6, PAL["n"]), r(d, 3, 7, 10, 6, PAL["L"]), r(d, 5, 9, 6, 3, PAL["w"])))
    wreg("milk", lambda d: (r(d, 5, 2, 6, 2, PAL["u"]), r(d, 4, 4, 8, 10, PAL["w"]), r(d, 4, 8, 8, 3, PAL["k"])))
    wreg("cake", lambda d: (r(d, 3, 7, 10, 7, PAL["L"]), r(d, 3, 6, 10, 3, PAL["w"]), r(d, 7, 3, 2, 3, PAL["r"]), dot(d, 7, 2, PAL["y"])))
    wreg("egg", lambda d: (el(d, 4, 2, 8, 12, PAL["w"]), el(d, 5, 4, 4, 5, PAL["L"])))
    wreg("pizza", lambda d: (d.polygon([(3, 4), (13, 4), (8, 14)], fill=PAL["y"]), r(d, 3, 3, 10, 2, PAL["n"]), dot(d, 7, 6, PAL["r"]), dot(d, 9, 8, PAL["r"]), dot(d, 8, 10, PAL["r"])))
    wreg("red", lambda d: (el(d, 3, 3, 10, 10, PAL["r"]), r(d, 5, 5, 3, 3, PAL["p"])))
    wreg("blue", lambda d: (el(d, 3, 3, 10, 10, PAL["u"]), r(d, 5, 5, 3, 3, PAL["k"])))
    wreg("yellow", lambda d: (el(d, 3, 3, 10, 10, PAL["y"]), r(d, 5, 5, 3, 3, PAL["w"])))
    wreg("green", lambda d: (el(d, 3, 3, 10, 10, PAL["g"]), r(d, 5, 5, 3, 3, PAL["m"])))
    wreg("one", lambda d: draw_number_badge(d, "1", PAL["r"]))
    wreg("three", lambda d: draw_number_badge(d, "3", PAL["u"]))
    wreg("five", lambda d: draw_number_badge(d, "5", PAL["g"]))
    wreg("ten", lambda d: draw_number_badge(d, "10", PAL["v"]))

    # ---- CH.2 FOREST (20) ----
    wreg("cat", lambda d: (r(d, 4, 3, 2, 3, PAL["n"]), r(d, 10, 3, 2, 3, PAL["n"]), el(d, 3, 5, 10, 8, PAL["n"]), r(d, 5, 8, 2, 2, PAL["e"]), r(d, 9, 8, 2, 2, PAL["e"]), dot(d, 8, 10, PAL["p"])))
    wreg("dog", lambda d: (r(d, 2, 5, 3, 6, PAL["B"]), r(d, 11, 5, 3, 6, PAL["B"]), el(d, 4, 4, 8, 9, PAL["l"]), r(d, 6, 7, 2, 2, PAL["e"]), r(d, 9, 7, 2, 2, PAL["e"]), r(d, 7, 10, 2, 2, PAL["e"])))
    wreg("bird", lambda d: (el(d, 3, 5, 9, 7, PAL["u"]), el(d, 5, 7, 5, 4, PAL["k"]), r(d, 12, 7, 2, 2, PAL["y"]), dot(d, 9, 7, PAL["e"])))
    wreg("fish", lambda d: (el(d, 4, 5, 9, 6, PAL["n"]), d.polygon([(2, 5), (5, 8), (2, 11)], fill=PAL["y"]), dot(d, 10, 7, PAL["e"])))
    wreg("duck", lambda d: (el(d, 3, 6, 9, 7, PAL["y"]), el(d, 7, 3, 5, 5, PAL["y"]), r(d, 12, 5, 2, 2, PAL["n"]), dot(d, 10, 4, PAL["e"])))
    wreg("frog", lambda d: (el(d, 3, 5, 10, 8, PAL["g"]), el(d, 4, 3, 3, 3, PAL["m"]), el(d, 9, 3, 3, 3, PAL["m"]), dot(d, 5, 4, PAL["e"]), dot(d, 10, 4, PAL["e"]), r(d, 5, 9, 6, 3, PAL["m"])))
    wreg("bear", lambda d: (el(d, 3, 3, 3, 3, PAL["b"]), el(d, 10, 3, 3, 3, PAL["b"]), el(d, 3, 4, 10, 9, PAL["b"]), el(d, 5, 8, 6, 4, PAL["L"]), dot(d, 6, 7, PAL["e"]), dot(d, 10, 7, PAL["e"])))
    wreg("lion", lambda d: (el(d, 2, 3, 12, 11, PAL["n"]), el(d, 4, 5, 8, 7, PAL["y"]), dot(d, 6, 7, PAL["e"]), dot(d, 9, 7, PAL["e"]), r(d, 7, 9, 2, 2, PAL["B"])))
    wreg("rabbit", lambda d: (r(d, 5, 2, 2, 5, PAL["w"]), r(d, 9, 2, 2, 5, PAL["w"]), el(d, 4, 6, 8, 7, PAL["w"]), dot(d, 6, 8, PAL["e"]), dot(d, 9, 8, PAL["e"]), dot(d, 7, 10, PAL["p"])))
    wreg("elephant", lambda d: (el(d, 2, 4, 4, 7, PAL["k"]), el(d, 10, 4, 4, 7, PAL["k"]), el(d, 4, 4, 8, 8, PAL["x"]), r(d, 7, 9, 2, 5, PAL["x"]), dot(d, 6, 7, PAL["e"]), dot(d, 9, 7, PAL["e"])))
    wreg("monkey", lambda d: (el(d, 2, 6, 3, 3, PAL["b"]), el(d, 11, 6, 3, 3, PAL["b"]), el(d, 4, 4, 8, 9, PAL["b"]), el(d, 5, 6, 6, 6, PAL["L"]), dot(d, 6, 7, PAL["e"]), dot(d, 9, 7, PAL["e"])))
    wreg("panda", lambda d: (el(d, 3, 3, 3, 3, PAL["e"]), el(d, 10, 3, 3, 3, PAL["e"]), el(d, 3, 4, 10, 9, PAL["w"]), r(d, 5, 6, 2, 3, PAL["e"]), r(d, 9, 6, 2, 3, PAL["e"])))
    wreg("sun", lambda d: (el(d, 4, 4, 8, 8, PAL["y"]), r(d, 7, 1, 2, 2, PAL["n"]), r(d, 7, 13, 2, 2, PAL["n"]), r(d, 1, 7, 2, 2, PAL["n"]), r(d, 13, 7, 2, 2, PAL["n"])))
    wreg("rain", lambda d: (el(d, 3, 3, 10, 6, PAL["k"]), r(d, 4, 10, 2, 3, PAL["u"]), r(d, 8, 11, 2, 3, PAL["u"]), r(d, 11, 10, 2, 3, PAL["u"])))
    wreg("cloud", lambda d: (el(d, 2, 6, 6, 6, PAL["w"]), el(d, 5, 4, 7, 7, PAL["w"]), el(d, 8, 6, 6, 6, PAL["k"])))
    wreg("wind", lambda d: (r(d, 2, 5, 10, 2, PAL["k"]), r(d, 4, 8, 10, 2, PAL["u"]), r(d, 3, 11, 7, 2, PAL["k"]), dot(d, 12, 4, PAL["k"])))
    wreg("snow", lambda d: (r(d, 7, 2, 2, 12, PAL["k"]), r(d, 2, 7, 12, 2, PAL["k"]), d.line((4, 4, 11, 11), fill=PAL["w"], width=1), d.line((11, 4, 4, 11), fill=PAL["w"], width=1)))
    wreg("tree", lambda d: (r(d, 7, 9, 2, 5, PAL["b"]), el(d, 3, 2, 10, 8, PAL["g"]), el(d, 5, 3, 4, 4, PAL["m"])))
    wreg("flower", lambda d: (r(d, 7, 8, 2, 6, PAL["g"]), el(d, 5, 2, 6, 3, PAL["p"]), el(d, 3, 4, 3, 5, PAL["p"]), el(d, 10, 4, 3, 5, PAL["p"]), el(d, 6, 4, 4, 4, PAL["y"])))
    wreg("river", lambda d: (r(d, 2, 4, 12, 8, PAL["g"]), d.line((4, 13, 11, 3), fill=PAL["u"], width=4), d.line((5, 13, 11, 4), fill=PAL["k"], width=2)))

    # ---- CH.3 ACADEMY (20) ----
    wreg("book", lambda d: (r(d, 3, 3, 10, 11, PAL["r"]), r(d, 3, 3, 3, 11, PAL["R"]), r(d, 6, 5, 6, 7, PAL["w"])))
    wreg("pen", lambda d: (d.line((3, 12, 12, 3), fill=PAL["u"], width=3), dot(d, 3, 12, PAL["k"]), dot(d, 12, 3, PAL["y"])))
    wreg("pencil", lambda d: (d.line((4, 11, 11, 4), fill=PAL["y"], width=3), r(d, 11, 2, 3, 3, PAL["p"]), dot(d, 3, 12, PAL["e"])))
    wreg("ruler", lambda d: (r(d, 2, 5, 12, 5, PAL["y"]), dot(d, 4, 6, PAL["b"]), dot(d, 7, 6, PAL["b"]), dot(d, 10, 6, PAL["b"])))
    wreg("eraser", lambda d: (r(d, 3, 5, 6, 6, PAL["p"]), r(d, 9, 5, 4, 6, PAL["u"])))
    wreg("bag", lambda d: (r(d, 6, 2, 4, 2, PAL["b"]), r(d, 3, 4, 10, 10, PAL["r"]), r(d, 5, 8, 6, 4, PAL["y"])))
    wreg("desk", lambda d: (r(d, 2, 5, 12, 3, PAL["l"]), r(d, 3, 8, 2, 6, PAL["b"]), r(d, 11, 8, 2, 6, PAL["b"])))
    wreg("chair", lambda d: (r(d, 4, 3, 2, 11, PAL["b"]), r(d, 4, 8, 8, 2, PAL["l"]), r(d, 10, 10, 2, 4, PAL["b"])))
    wreg("run", lambda d: (el(d, 8, 2, 4, 4, PAL["s"]), d.line((9, 6, 7, 10), fill=PAL["u"], width=3), d.line((7, 10, 3, 13), fill=PAL["B"], width=2), d.line((7, 10, 12, 12), fill=PAL["B"], width=2)))
    wreg("jump", lambda d: (el(d, 6, 2, 4, 4, PAL["s"]), r(d, 6, 6, 4, 5, PAL["r"]), d.line((4, 6, 12, 6), fill=PAL["s"], width=2), r(d, 4, 13, 8, 1, PAL["y"])))
    wreg("swim", lambda d: (r(d, 2, 10, 12, 4, PAL["u"]), r(d, 3, 9, 10, 2, PAL["k"]), el(d, 5, 5, 4, 4, PAL["s"]), r(d, 9, 7, 4, 2, PAL["s"])))
    wreg("read", lambda d: (r(d, 2, 5, 6, 8, PAL["w"]), r(d, 8, 5, 6, 8, PAL["W"]), r(d, 3, 7, 4, 1, PAL["u"]), r(d, 9, 7, 4, 1, PAL["u"])))
    wreg("write", lambda d: (r(d, 3, 3, 8, 10, PAL["w"]), d.line((7, 11, 13, 5), fill=PAL["n"], width=2)))
    wreg("sing", lambda d: (r(d, 6, 3, 6, 2, PAL["v"]), r(d, 6, 3, 2, 8, PAL["v"]), el(d, 4, 9, 4, 4, PAL["p"]), el(d, 9, 8, 4, 4, PAL["y"])))
    wreg("dance", lambda d: (el(d, 6, 2, 4, 4, PAL["s"]), d.polygon([(4, 11), (12, 11), (8, 6)], fill=PAL["P"]), dot(d, 3, 5, PAL["y"]), dot(d, 13, 5, PAL["y"])))
    wreg("sleep", lambda d: (r(d, 2, 8, 12, 5, PAL["u"]), r(d, 3, 6, 4, 3, PAL["w"]), r(d, 9, 3, 4, 2, PAL["y"]), r(d, 11, 5, 3, 2, PAL["y"])))
    wreg("hand", lambda d: (r(d, 4, 3, 2, 5, PAL["s"]), r(d, 7, 2, 2, 6, PAL["s"]), r(d, 10, 3, 2, 5, PAL["s"]), r(d, 4, 7, 8, 6, PAL["s"])))
    wreg("foot", lambda d: (r(d, 5, 3, 4, 7, PAL["s"]), r(d, 4, 9, 8, 4, PAL["r"])))
    wreg("eye", lambda d: (el(d, 2, 5, 12, 6, PAL["w"]), el(d, 6, 5, 4, 5, PAL["u"]), r(d, 7, 7, 2, 2, PAL["e"])))
    wreg("ear", lambda d: (el(d, 4, 3, 7, 10, PAL["s"]), el(d, 6, 5, 4, 5, PAL["S"])))

    # ---- CH.4 TOWN (20) ----
    wreg("mom", lambda d: (el(d, 4, 4, 8, 8, PAL["s"]), r(d, 3, 3, 10, 4, PAL["P"]), dot(d, 6, 8, PAL["e"]), dot(d, 9, 8, PAL["e"])))
    wreg("dad", lambda d: (el(d, 4, 4, 8, 8, PAL["s"]), r(d, 4, 3, 8, 3, PAL["b"]), r(d, 6, 10, 4, 1, PAL["b"]), dot(d, 6, 8, PAL["e"]), dot(d, 9, 8, PAL["e"])))
    wreg("sister", lambda d: (el(d, 4, 5, 8, 7, PAL["s"]), r(d, 4, 3, 8, 3, PAL["n"]), r(d, 10, 3, 3, 2, PAL["r"]), dot(d, 6, 8, PAL["e"]), dot(d, 9, 8, PAL["e"])))
    wreg("brother", lambda d: (el(d, 4, 5, 8, 7, PAL["s"]), r(d, 4, 3, 8, 3, PAL["u"]), r(d, 10, 4, 4, 1, PAL["u"]), dot(d, 6, 8, PAL["e"]), dot(d, 9, 8, PAL["e"])))
    wreg("grandma", lambda d: (el(d, 4, 5, 8, 7, PAL["s"]), r(d, 4, 2, 8, 4, PAL["w"]), r(d, 5, 7, 2, 2, PAL["u"]), r(d, 9, 7, 2, 2, PAL["u"])))
    wreg("doctor", lambda d: (r(d, 4, 5, 8, 9, PAL["w"]), r(d, 7, 2, 2, 3, PAL["r"]), r(d, 6, 3, 4, 1, PAL["r"]), r(d, 7, 8, 2, 4, PAL["r"]), r(d, 6, 9, 4, 2, PAL["r"])))
    wreg("teacher", lambda d: (r(d, 2, 3, 12, 9, PAL["G"]), r(d, 4, 5, 3, 1, PAL["w"]), r(d, 4, 7, 6, 1, PAL["w"]), r(d, 2, 12, 12, 2, PAL["l"])))
    wreg("cook", lambda d: (el(d, 3, 2, 10, 6, PAL["w"]), r(d, 4, 7, 8, 3, PAL["w"]), el(d, 5, 10, 6, 4, PAL["s"])))
    wreg("home", lambda d: (d.polygon([(2, 8), (8, 2), (14, 8)], fill=PAL["r"]), r(d, 4, 8, 8, 6, PAL["L"]), r(d, 7, 10, 2, 4, PAL["b"])))
    wreg("school", lambda d: (r(d, 6, 2, 4, 3, PAL["y"]), r(d, 2, 5, 12, 9, PAL["n"]), r(d, 4, 7, 3, 3, PAL["k"]), r(d, 9, 7, 3, 3, PAL["k"]), r(d, 7, 11, 2, 3, PAL["b"])))
    wreg("park", lambda d: (r(d, 2, 10, 12, 4, PAL["g"]), r(d, 4, 4, 2, 6, PAL["b"]), el(d, 2, 2, 6, 5, PAL["m"]), r(d, 9, 8, 4, 2, PAL["l"])))
    wreg("shop", lambda d: (r(d, 2, 4, 12, 3, PAL["r"]), r(d, 5, 4, 2, 3, PAL["w"]), r(d, 9, 4, 2, 3, PAL["w"]), r(d, 3, 7, 10, 7, PAL["L"])))
    wreg("zoo", lambda d: (r(d, 2, 3, 12, 2, PAL["b"]), r(d, 3, 5, 2, 9, PAL["b"]), r(d, 7, 5, 2, 9, PAL["b"]), r(d, 11, 5, 2, 9, PAL["b"])))
    wreg("library", lambda d: (r(d, 3, 3, 3, 10, PAL["r"]), r(d, 6, 4, 3, 9, PAL["u"]), r(d, 9, 3, 4, 10, PAL["g"]), r(d, 2, 12, 12, 2, PAL["b"])))
    wreg("bus", lambda d: (r(d, 2, 4, 12, 7, PAL["y"]), r(d, 4, 5, 3, 3, PAL["k"]), r(d, 9, 5, 3, 3, PAL["k"]), el(d, 3, 10, 3, 3, PAL["e"]), el(d, 10, 10, 3, 3, PAL["e"])))
    wreg("bike", lambda d: (el(d, 2, 8, 4, 4, PAL["e"]), el(d, 10, 8, 4, 4, PAL["e"]), d.line((4, 10, 8, 6), fill=PAL["r"], width=2), d.line((8, 6, 12, 10), fill=PAL["r"], width=2)))
    wreg("train", lambda d: (r(d, 2, 5, 11, 6, PAL["u"]), r(d, 10, 3, 2, 2, PAL["x"]), r(d, 4, 6, 3, 3, PAL["y"]), el(d, 3, 11, 3, 3, PAL["e"]), el(d, 9, 11, 3, 3, PAL["e"])))
    wreg("clock", lambda d: (el(d, 2, 2, 12, 12, PAL["y"]), el(d, 4, 4, 8, 8, PAL["w"]), r(d, 7, 5, 2, 4, PAL["e"]), r(d, 7, 7, 4, 2, PAL["r"])))
    wreg("morning", lambda d: (r(d, 2, 9, 12, 5, PAL["g"]), el(d, 4, 4, 8, 6, PAL["y"]), r(d, 7, 2, 2, 2, PAL["n"])))
    wreg("night", lambda d: (r(d, 2, 2, 12, 12, PAL["V"]), el(d, 4, 4, 6, 6, PAL["y"]), el(d, 6, 3, 5, 5, PAL["V"]), dot(d, 11, 5, PAL["w"]), dot(d, 10, 10, PAL["w"])))

    # ---- CH.5 CASTLE (20) ----
    wreg("king", lambda d: (r(d, 3, 8, 10, 5, PAL["y"]), r(d, 3, 4, 2, 4, PAL["y"]), r(d, 7, 3, 2, 5, PAL["y"]), r(d, 11, 4, 2, 4, PAL["y"]), r(d, 7, 10, 2, 2, PAL["r"])))
    wreg("queen", lambda d: (r(d, 4, 9, 8, 4, PAL["q"]), r(d, 4, 5, 2, 4, PAL["y"]), r(d, 7, 4, 2, 5, PAL["y"]), r(d, 10, 5, 2, 4, PAL["y"]), r(d, 7, 10, 2, 2, PAL["P"])))
    wreg("knight", lambda d: (r(d, 4, 4, 8, 9, PAL["x"]), r(d, 6, 2, 4, 2, PAL["r"]), r(d, 5, 7, 6, 2, PAL["e"])))
    wreg("dragon", lambda d: (el(d, 4, 5, 9, 8, PAL["g"]), r(d, 3, 3, 3, 3, PAL["y"]), r(d, 9, 3, 3, 3, PAL["y"]), r(d, 12, 8, 2, 2, PAL["n"]), dot(d, 9, 7, PAL["e"])))
    wreg("castle", lambda d: (r(d, 3, 6, 10, 8, PAL["x"]), r(d, 3, 3, 2, 3, PAL["x"]), r(d, 7, 3, 2, 3, PAL["x"]), r(d, 11, 3, 2, 3, PAL["x"]), r(d, 6, 10, 4, 4, PAL["b"])))
    wreg("crown", lambda d: (r(d, 3, 8, 10, 5, PAL["y"]), r(d, 3, 5, 2, 3, PAL["y"]), r(d, 7, 4, 2, 4, PAL["y"]), r(d, 11, 5, 2, 3, PAL["y"]), dot(d, 8, 10, PAL["u"])))
    wreg("sword", lambda d: (d.line((4, 11, 12, 3), fill=PAL["k"], width=2), d.line((3, 9, 7, 13), fill=PAL["y"], width=2)))
    wreg("shield", lambda d: (d.polygon([(3, 3), (13, 3), (13, 9), (8, 14), (3, 9)], fill=PAL["v"]), r(d, 7, 5, 2, 6, PAL["y"])))
    wreg("magic", lambda d: (d.line((3, 12, 10, 5), fill=PAL["b"], width=2), r(d, 9, 2, 4, 4, PAL["y"]), dot(d, 13, 2, PAL["k"])))
    wreg("star", lambda d: d.polygon([(8, 2), (10, 6), (14, 6), (11, 9), (12, 14), (8, 11), (4, 14), (5, 9), (2, 6), (6, 6)], fill=PAL["y"]))
    wreg("moon", lambda d: (el(d, 3, 3, 10, 10, PAL["y"]), el(d, 6, 2, 8, 8, PAL["V"])))
    wreg("key", lambda d: (el(d, 3, 5, 5, 5, PAL["y"]), r(d, 7, 7, 6, 2, PAL["y"]), r(d, 11, 9, 2, 2, PAL["y"])))
    wreg("gift", lambda d: (r(d, 3, 5, 10, 9, PAL["r"]), r(d, 7, 5, 2, 9, PAL["y"]), r(d, 3, 8, 10, 2, PAL["y"]), r(d, 5, 3, 6, 2, PAL["y"])))
    wreg("music", lambda d: (r(d, 5, 3, 7, 2, PAL["u"]), r(d, 5, 3, 2, 8, PAL["u"]), r(d, 10, 3, 2, 8, PAL["u"]), el(d, 3, 9, 4, 4, PAL["k"]), el(d, 8, 9, 4, 4, PAL["k"])))
    wreg("happy", lambda d: (el(d, 2, 2, 12, 12, PAL["y"]), r(d, 5, 6, 2, 2, PAL["e"]), r(d, 9, 6, 2, 2, PAL["e"]), r(d, 5, 10, 6, 2, PAL["r"])))
    wreg("brave", lambda d: (d.polygon([(3, 3), (13, 3), (13, 9), (8, 14), (3, 9)], fill=PAL["r"]), r(d, 7, 5, 2, 6, PAL["y"])))
    wreg("smart", lambda d: (el(d, 4, 2, 8, 8, PAL["y"]), r(d, 6, 10, 4, 3, PAL["x"]), r(d, 7, 4, 2, 3, PAL["w"])))
    wreg("kind", lambda d: (el(d, 2, 3, 6, 6, PAL["P"]), el(d, 8, 3, 6, 6, PAL["P"]), d.polygon([(3, 7), (13, 7), (8, 13)], fill=PAL["P"])))
    wreg("friend", lambda d: (el(d, 2, 5, 6, 6, PAL["s"]), el(d, 8, 5, 6, 6, PAL["s"]), r(d, 3, 4, 4, 2, PAL["u"]), r(d, 9, 4, 4, 2, PAL["r"])))
    wreg("dream", lambda d: (el(d, 3, 4, 10, 7, PAL["q"]), el(d, 4, 11, 3, 2, PAL["q"]), r(d, 7, 6, 2, 2, PAL["y"])))

    cols = 10
    wids = list(word_imgs.keys())
    rows = (len(wids) + cols - 1) // cols
    atlas = Image.new("RGBA", (cols * 16, rows * 16), TRANS)
    coords = {}
    for idx, wid in enumerate(wids):
        cx, cy = (idx % cols) * 16, (idx // cols) * 16
        atlas.alpha_composite(word_imgs[wid], (cx, cy))
        coords[wid] = {"x": cx, "y": cy, "w": 16, "h": 16}
    atlas.save(os.path.join(SPRITES_DIR, "word_icons.png"), "PNG")
    return coords


def build_manifest(ui_coords: dict, word_coords: dict):
    manifest = {
        "backgrounds": {
            c: f"/assets/backgrounds/{c}.png"
            for c in ["orchard", "forest", "academy", "town", "castle"]
        },
        "interiors": {
            "rest_orchard": "/assets/interiors/rest_orchard.png",
            "rest_forest": "/assets/interiors/rest_forest.png",
            "rest_academy": "/assets/interiors/rest_academy.png",
            "rest_town": "/assets/interiors/rest_town.png",
            "rest_castle": "/assets/interiors/rest_castle.png",
            "wardrobe_room": "/assets/interiors/wardrobe_room.png",
            "pet_greenhouse": "/assets/interiors/pet_greenhouse.png",
        },
        "hero": {
            "frameW": 48,
            "frameH": 48,
            "poses": {
                "idle": [0, 1, 2, 3],
                "idle_alt": [4, 5, 6, 7],
                "walk": [8, 9, 10, 11],
                "cast": [12, 13, 14],
                "attack": [15, 16, 17, 18],
                "hurt": [19, 20],
                "happy": [21, 22, 23, 24],
                "rest": [25, 26, 27],
            },
            "body": "/assets/sprites/hero/body_sheet.png",
            "layers": {
                k: f"/assets/sprites/hero/{k}.png"
                for k in [
                    "style_brown", "style_pink", "style_navy", "style_gold", "style_ach_candy",
                    "outfit_green", "outfit_berry", "outfit_star", "outfit_sun", "outfit_rainbow", "outfit_ach_guardian",
                    "hat_straw", "hat_wizard", "hat_bunny", "hat_crown", "hat_dragon", "hat_ach_prism",
                    "weapon_pencil", "weapon_crayon", "weapon_apple", "weapon_quill", "weapon_saber", "weapon_ach_twin",
                ]
            },
        },
        "pets": {
            pid: {
                "egg": f"/assets/sprites/pets/{pid}_egg.png",
                "s1": f"/assets/sprites/pets/{pid}_s1.png",
                "s2": f"/assets/sprites/pets/{pid}_s2.png",
                "s3": f"/assets/sprites/pets/{pid}_s3.png",
                "frameW": 32,
                "frameH": 32,
                "frames": 12,
                "eggFrames": 8,
                "poses": {
                    "idle": [0, 1, 2, 3],
                    "cheer": [4, 5, 6, 7],
                    "skill": [8, 9, 10, 11],
                },
                "eggPoses": {
                    "wobble": [0, 1, 2, 3],
                    "hatch": [4, 5, 6, 7],
                },
            }
            for pid in ["pip", "hooty", "puff", "ticky", "lumi"]
        },
        "monsters": {
            mid: {
                "sheet": f"/assets/sprites/monsters/{mid}.png",
                "frameW": 64 if mid in ("slime_king", "bear_king", "chalk_boss", "clock_guard", "lord_mute") else 48,
                "frameH": 64 if mid in ("slime_king", "bear_king", "chalk_boss", "clock_guard", "lord_mute") else 48,
                "poses": {
                    "idle": [0, 1, 2, 3],
                    "windup": [4, 5],
                    "attack": [6, 7],
                    "hurt": [8, 9],
                    "purify": [10, 11, 12, 13],
                },
            }
            for mid in [
                "slime", "mushroom", "fox_imp", "eraser_bird", "clock_bug", "shadow_beast",
                "slime_king", "bear_king", "chalk_boss", "clock_guard", "lord_mute",
            ]
        },
        "npcs": {
            nid: {
                "sheet": f"/assets/sprites/npcs/{nid}.png",
                "frameW": 48,
                "frameH": 48,
                "frames": 6,
                "poses": {"idle": [0, 1, 2, 3], "talk": [4, 5]},
            }
            for nid in ["granny_pip", "ranger_leo", "miss_lily", "grandpa_clock", "light_owl"]
        },
        "props": {
            "chest": {"sheet": "/assets/sprites/props/chest.png", "frameW": 32, "frameH": 32, "frames": 4},
            "rest_signpost": {"sheet": "/assets/sprites/props/rest_signpost.png", "frameW": 40, "frameH": 48, "frames": 4},
            "wardrobe_rack": {"sheet": "/assets/sprites/props/wardrobe_rack.png", "frameW": 48, "frameH": 48, "frames": 4},
            "rest_house": {"sheet": "/assets/sprites/props/rest_house.png", "frameW": 40, "frameH": 48, "frames": 1},
            "shop_stall": {"sheet": "/assets/sprites/props/shop_stall.png", "frameW": 48, "frameH": 48, "frames": 1},
            "boss_gate": {"sheet": "/assets/sprites/props/boss_gate.png", "frameW": 64, "frameH": 72, "frames": 2},
            "fx": {"sheet": "/assets/sprites/props/fx_sheet.png", "frameW": 32, "frameH": 32, "frames": 6},
            "fxAnim": {
                "sheet": "/assets/sprites/props/fx_anim_sheet.png",
                "frameW": 32,
                "frameH": 32,
                "frames": 24,
                "poses": {
                    "charge": [0, 1, 2],
                    "slash": [3, 4, 5],
                    "fireball": [6, 7, 8],
                    "shield": [9, 10, 11],
                    "heal": [12, 13, 14, 15],
                    "rainbow": [16, 17, 18, 19],
                    "purify": [20, 21, 22, 23],
                },
            },
            "bossFx": {
                "sheet": "/assets/sprites/props/boss_fx_sheet.png",
                "frameW": 32,
                "frameH": 32,
                "frames": 15,
                "bosses": {
                    "slime_king": [0, 1, 2],
                    "bear_king": [3, 4, 5],
                    "chalk_boss": [6, 7, 8],
                    "clock_guard": [9, 10, 11],
                    "lord_mute": [12, 13, 14],
                },
            },
        },
        "uiAtlas": {"src": "/assets/sprites/ui_icons.png", "icons": ui_coords},
        "wordAtlas": {"src": "/assets/sprites/word_icons.png", "words": word_coords},
    }
    with open(os.path.join(ASSETS_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f"Atlases built: {len(ui_coords)} UI icons, {len(word_coords)} word icons -> manifest.json")


def main():
    ensure_dir(SPRITES_DIR)
    _, ui_coords = build_ui_icons()
    word_coords = build_word_icons()
    build_manifest(ui_coords, word_coords)


if __name__ == "__main__":
    main()

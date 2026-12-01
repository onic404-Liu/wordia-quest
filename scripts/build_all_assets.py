"""Master runner for Track A (pixel_unslop) and Track B (PNG sprite sheets, interiors & atlases)."""
import pixel_unslop
import build_hero_sheets
import pixel_unslop_sprites
import build_pet_monster_sheets
import build_interiors
import build_icon_atlases


def main():
    pixel_unslop.main()
    build_hero_sheets.main()
    pixel_unslop_sprites.main()
    build_pet_monster_sheets.build_fx_only()
    build_interiors.main()
    build_icon_atlases.main()
    print("=== All Wordia Quest 2.0 pixel assets built successfully ===")


if __name__ == "__main__":
    main()

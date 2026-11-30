"""Master runner for Track A (pixel_unslop) and Track B (PNG sprite sheets & atlases)."""
import pixel_unslop
import build_hero_sheets
import build_pet_monster_sheets
import build_icon_atlases


def main():
    pixel_unslop.main()
    build_hero_sheets.main()
    build_pet_monster_sheets.main()
    build_icon_atlases.main()
    print("=== All Wordia Quest pixel assets built successfully ===")


if __name__ == "__main__":
    main()

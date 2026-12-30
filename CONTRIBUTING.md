# Contributing to Endustry

Thank you for helping build **Endustry**! All contributions—new blocks, pixel-art sprites, units, balance tweaks, bug fixes, campaign maps, and localization—are welcome.

## How to Contribute (Pull Request Workflow)

1. **Check Issues**: Browse the [Issues](https://github.com/sonip362/Endustry/issues) tab for open tasks (`good first issue` / `help wanted`), or open a new issue to propose an idea first.
2. **Fork & Branch**:
   - Fork `sonip362/Endustry` to your GitHub account.
   - Create a new branch from `main` (e.g., `feature/cyllium-token` or `fix/endapult-range`).
3. **Make & Test Your Changes**:
   - Test your changes in Mindustry (v7/v8) with zero load errors before opening a PR.
   - Check `%APPDATA%\Mindustry\last_log.txt` for any missing textures, unknown HJSON fields, or script errors.
4. **Open a Pull Request**:
   - Open a PR targeting `sonip362/Endustry:main` and fill out the PR checklist.
   - All PRs are reviewed and verified before merging into `main`.

---

## Mod Structure & Naming Rules

- **Filenames**: Always **lowercase and hyphen-separated** (e.g., `endermite-factorizer.hjson`, `cyllium-synthesizer.hjson`).
- **Content Paths**:
  - Items: `content/items/<name>.hjson` *(do not include `type: item`)*
  - Liquids: `content/liquids/<name>.hjson`
  - Blocks: `content/blocks/<category>/<name>.hjson` (`defense`, `distribution`, `environment`, `liquid`, `power`, `production`, `storage`, `turrets`, `units`)
  - Units: `content/units/<name>.hjson` *(all Endustry chain units should be `type: flying` to navigate Enderia's floating islands)*
  - Planets & Sectors: `content/planets/<name>.hjson`, `content/sectors/<name>.hjson`, paired with `maps/<name>.msav`
  - Music: `music/<name>.ogg` (Ogg Vorbis, lowercase filenames)
  - UI Overrides: `sprites-override/ui/`
- **Tech Tree**: Always specify explicit `research: { parent: ..., requirements: [ ... ] }` on new blocks so Mindustry doesn't auto-multiply build costs by 20×–60×.
- **Localization**: Add display names and descriptions to `bundles/bundle.properties` using `block.endustry-<name>.name` / `item.endustry-<name>.name` / `unit.endustry-<name>.name`.

---

## Sprite & Art Guidelines

- **Color Palette**: Load our official LibreSprite/Aseprite palette at [`docs/endustry-palette.gpl`](docs/endustry-palette.gpl) so new sprites match Endustry's dark slate, soft turquoise-green, Endoflurin violet, and Amberite gold tones.
- **Tile Sizing (draw natively at target size — avoid 2× pixel-doubled exports)**:
  - `1×1` block = `32×32` px
  - `2×2` block = `64×64` px
  - `3×3` block = `96×96` px
  - Units = `48×48` or `64×64` px facing **UP** (north)
- **Environment Tiles (IMPORTANT)**:
  - Ores, floors, boulders, and terrain walls **must** be placed in `sprites/blocks/environment/` (not `sprites/`) so Mindustry packs them onto the environment atlas page.
- **Standard Sprites (organized subfolders)**:
  - `sprites/items/` — item and liquid icons
  - `sprites/units/` — unit bodies, cells, weapons, and previews
  - `sprites/blocks/<category>/` — `distribution`, `drills`, `environment`, `liquids`, `power`, `production`, `storage`, `turrets`, `units`, `walls`

---

## Packaging Rules

When bundling `Endustry.zip`, include only:
`mod.hjson`, `icon.png`, `bundles/`, `content/`, `maps/`, `music/`, `scripts/`, `sprites/`, and `sprites-override/`.
Do **not** bundle `docs/`, `.github/`, `tools/`, `website/`, `backups/`, `reference_sprites/`, `sprites/menu-bg.png`, or unused source images.

---

## Roadmap — Open for Contribution

Looking for something to build? Here's what's still open:
- **Resources & Crafting**: `Cyllium Token`, `Cyllium Synthesizer`, `Netrosphere`, `Neutronium`
- **Campaign (Enderia)**: Remaining 6 sectors (`Endoflurin Basin`, `Ender Slate Outcrop`, `Amberite Crags`, `Violet Estuary`, `Chorus Fault`, `Obsidian Citadel`)
- **Support Blocks**: Healing/mending block, force/overdrive projector, Tier 2 core

## Security

If you find a security vulnerability, please do not open a public issue. Follow the instructions in [SECURITY.md](SECURITY.md).

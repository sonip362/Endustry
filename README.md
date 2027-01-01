<p align="center">
  <img src="docs/social-preview.png" alt="Endustry Banner" width="760" />
</p>

<p align="center">
  <a href="https://github.com/sonip362/Endustry/releases/latest"><img src="https://img.shields.io/github/v/release/sonip362/Endustry?color=81cbb9&label=Release" alt="Latest Release" /></a>
  <a href="https://github.com/sonip362/Endustry/releases"><img src="https://img.shields.io/github/downloads/sonip362/Endustry/total?color=a66be3&label=Downloads" alt="Downloads" /></a>
  <a href="https://github.com/sonip362/Endustry/stargazers"><img src="https://img.shields.io/github/stars/sonip362/Endustry?color=ffd711&label=Stars" alt="GitHub Stars" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/sonip362/Endustry?color=4dbba4" alt="License" /></a>
</p>

<p align="center">
<img src="sprites-override/ui/logo.png" alt="Endustry Logo" width="520" />
</p>

# Endustry
Endustry brings Minecraft's End dimension into Mindustry with **Planet Enderia**, natural Endore, Cyllium, and Amberite ores, Endoflurin pools, **Endapult** island launchers, flying **Endermites**, custom turrets, reactors, and original-style background music.

![Endustry In-Game Preview](docs/preview.webp)

## Implemented Content

### Planet & Sectors
- **Enderia** (`enderia`) — Void-lit End planet with a rebalanced **Core: End** tech tree (explicit research costs across all blocks).
- **Pale Thresholds** (`pale-thresholds`, Sector 0) — Starter landing sector with fog of war enabled and a guided **first-time tutorial** (keeps the wave timer hidden/paused until you build 6 End Walls).
- **Cyllium Ridge** (`cyllium-ridge`, Sector 1) — Attack sector featuring Ender Slate ridges, Cyllium deposits, an enemy base to destroy, and a guided tutorial for **Cyllium Shards** and the **Cyllivine Generator**.

### Core, Storage & Units
- **Core: End** (`core-end`) — `3×3` starter command core with pulsing void glow.
- **Amber Vault** (`amber-vault`) — `2×2` armored Amberite storage vault.
- **Endreospore** (`endreospore`) — Flying starter core builder/miner unit with turquoise mining beam, auto/manual dual blasters, and health-cell indicator.
- **Endermite Factorizer** (`endermite-factorizer`) — `3×3` aerial unit fabricator (`power` + `endoflurin`); builds **35% faster** on **Ender Slate**.
- **Endermite** (`endermite`) — Flying ranged skirmisher armed with twin flank blasters.

### Resources & Environment
- **Endore** (`endore` / `ore-endore`), **End Shard** (`end-shard`)
- **Cyllium Ore** (`cyllium-ore` / `ore-cyllium-ore`), **Cyllium Shard** (`cyllium-shard`)
- **Amberite** (`amberite` / `ore-amberite`) — Hard golden-amber ore mined exclusively by Ambryonic Drill.
- **Endoflurin** (`endoflurin` / `shallow-endoflurin`, `deep-endoflurin`) — Violet End fluid used as coolant and booster.
- **Gases**: `Air` (`air`, drawn by the Air Extractor) and `Pressure` (`pressure`, compressed by the Atmospheric Compressor to drive Cyllium Ducts).
- **Terrain Sets**: `End Stone` (`end-stone`, `end-stone-wall`, `end-boulder`) and `Ender Slate` (`ender-slate`, `ender-slate-wall`, `ender-boulder`).

### Production & Power
- **Endothermic Drill** (`endothermic-drill`) — `2×2` rotary drill boosted by Endoflurin. On bare **Ender Slate**, slowly extracts **Endore** with a rare **8%** chance of **Cyllium Ore**.
- **Ambryonic Drill** (`ambryonic-drill`) — `2×2` high-torque drill requiring `500/s` power and Endoflurin to mine Amberite.
- **Endofluric Pump** (`endofluric-pump`) — `2×2` power-free rotary fluid pump.
- **Endervine Generator** (`endervine-generator`) — `2×2` Endore generator (`2×` output with Endoflurin).
- **Cyllivine Generator** (`cyllivine-generator`) — `3×3` Cyllium Ore reactor (`1,260/s`) with soft yellow→orange→red side heat bars and Endoflurin cooling.
- **Endryogenic Synthesiser** (`endryogenic-synthesiser`) — Refines Endore into End Shards.
- **Cyllium Foundry** (`cyllium-foundry`) — `3×3` crafter refining Cyllium Ore into Cyllium Shards.
- **Air Extractor** (`air-extractor`) — `1×1` intake that pulls ambient **Air** gas into liquid ducts.
- **Atmospheric Compressor** (`atmospheric-compressor`) — `2×2` powered compressor (right side accepts `Air`, left side outputs `Pressure` gas for **Cyllium Ducts**).
- **End Node** (`end-node`), **Large Amber Power Node** (`amber-power-node-large`), **Amber Battery** (`amber-battery`).

### Logistics
- **Enduct Suite**: `Enduct` (`enduct-conveyor`, starter duct), `Router`, `Distributor`, `Junction`, `Bridge`, `Unloader`, `Sorter`, `Inverted Sorter`, `Overflow Gate`, `Underflow Gate`.
- **Pressurized Logistics**: `Cyllium Duct` (`cyllium-duct`, fast duct whose speed scales with **Pressure** gas and bursts if overpressurized) and `Pressure Coupler` (`pressure-coupler`, bridges normal `Enduct` lines to pressurized `Cyllium Ducts` while keeping pressure isolated; auto-orients its sprite to the neighboring ducts).
- **Endapult** (`endapult`) — Compact `2×2` early-game island-to-island `MassDriver` with Salvo-style bending side rails and barrel recoil animation for launching and catching items.
- **Endospheric Suite**: `Tube`, `Router`, `Container` (`2×2`), `Tank` (`3×3`), `Junction`, `Bridge`.

### Defense
- **Endospectrum** (`endospectrum`) — `2×2` Salvo-style burst turret (`Endore`, `End Shard`, `Cyllium Ore`).
- **Cytrophillion Turret** (`cytrophillion-turret`) — `3×3` heavy cannon (`Cyllium Ore`, `Cyllium Shard`, `Amberite`) with Endoflurin, charge/cooldown, and heat indicators.
- **Walls**: `End Wall` (`1×1` & `2×2`) and `Amber Wall` (`1×1` & `2×2` — insulated, absorbs lasers, deflects bullets with burning effect).

### Home Screen & Audio
- Updated **Endustry** mod icon (`icon.png`), custom voxel logo, and deep starry End void menu background.
- Custom background music for the title screen, campaign planet select, & map editor (`endustry-menu.ogg`) and **Enderia** campaign ambient/dark rotation (`enderia-pale.ogg`, `enderia-endoflurin.ogg`, `enderia-industrial.ogg`).
  > *Disclosure: Background music tracks were AI-generated using Google Flow Music / Lyria.*

## Installation
1. Download `Endustry.zip` from [Releases](https://github.com/sonip362/Endustry/releases).
2. Place it in your Mindustry `mods/` directory (`%APPDATA%\Mindustry\mods\`), or import it via **Mods → Import Mod** in-game.

## Credits
- **[Sh1penfire](https://github.com/Sh1penfire)** — Created the **Cyllivine Generator** sprite and helped guide development (Mindustry modder & spriter).
- **[Meleych (Melushka)](https://github.com/Meleych)** — Created the redesigned **Core: End** sprite.

## Contributing & Security
- See [CONTRIBUTING.md](CONTRIBUTING.md) and our LibreSprite palette at [docs/endustry-palette.gpl](docs/endustry-palette.gpl).
- To report a security issue, see [SECURITY.md](SECURITY.md).

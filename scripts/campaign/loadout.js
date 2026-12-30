// Registers Core: End launch loadout to prevent Copper/Lead fallback
var helpers = require("lib/helpers");
var getBlock = helpers.getBlock;

function setupEnderiaLoadout() {
    var enderia = Vars.content.planet("endustry-enderia");
    var coreEnd = getBlock("core-end");
    if (enderia == null || coreEnd == null) return;

    enderia.defaultCore = coreEnd;
    try {
        var Schematic = Packages.mindustry.game.Schematic;
        var Stile = Schematic.Stile;
        var StringMap = Packages.arc.struct.StringMap;
        var tiles = new Seq();
        tiles.add(new Stile(coreEnd, 1, 1, null, 0));
        var tags = new StringMap();
        tags.put("name", "core-end");
        var coreSchem = new Schematic(tiles, tags, 3, 3);

        if (enderia.generator != null) {
            enderia.generator.defaultLoadout = coreSchem;
        }

        // Exact v8 fix from LaunchLoadoutDialog.java L151 & L162-163:
        // If universe.getLoadout(coreEnd) is null, Mindustry falls back to Blocks.coreShard (1000 Copper, 800 Lead).
        if (Vars.schematics != null) {
            var loadoutsMap = Vars.schematics.getLoadouts();
            var list = loadoutsMap.get(coreEnd);
            if (list == null) {
                list = new Seq();
                loadoutsMap.put(coreEnd, list);
            }
            if (list.isEmpty()) {
                list.add(coreSchem);
            }
        }

        if (Vars.universe != null) {
            Vars.universe.updateLoadout(coreEnd, coreSchem);
            var ItemSeq = Packages.mindustry.type.ItemSeq;
            Vars.universe.updateLaunchResources(new ItemSeq());
        }
        Log.info("[Endustry] Registered Core: End loadout in schematics & universe (no Copper/Lead fallback).");
    } catch (err) {
        Log.err("[Endustry] Failed to set Enderia loadout: " + err);
    }
}


exports.setupEnderiaLoadout = setupEnderiaLoadout;

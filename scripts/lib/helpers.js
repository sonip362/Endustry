// Shared Endustry helpers
function getBlock(name) {
    return Vars.content.block("endustry-" + name) || Vars.content.block(name);
}


function applyCustomIcons() {
    var iconBlocks = ["endofluric-pump", "endospectrum", "cyllium-foundry", "ambryonic-drill", "cytrophillion-turret", "endapult", "endermite-factorizer", "endermite-refactorizer", "atmospheric-compressor", "pressure-coupler", "enduct-junction"];
    for (var i = 0; i < iconBlocks.length; i++) {
        var b = getBlock(iconBlocks[i]);
        var full = Core.atlas.find("endustry-" + iconBlocks[i] + "-full");
        if (b != null && full != null && full.found()) {
            b.uiIcon = full;
            b.fullIcon = full;
        }
    }
}


function getPlayerCore() {
    if (Vars.player == null || Vars.player.team() == null) return null;
    return Vars.player.team().core();
}


function findPlayerBlock(blockName) {
    if (Vars.player == null || Vars.player.team() == null) return null;
    var found = null;
    var team = Vars.player.team();
    var target = "endustry-" + blockName;
    Groups.build.each(cons(function (b) {
        if (found == null && b != null && b.team == team && b.block != null && ("" + b.block.name) === target) {
            found = b;
        }
    }));
    return found;
}

function hasPlayerBlock(blockName) {
    return findPlayerBlock(blockName) != null;
}


function getCoreItem(itemName) {
    var core = getPlayerCore();
    var item = Vars.content.item("endustry-" + itemName);
    if (core == null || core.items == null || item == null) return 0;
    return core.items.get(item);
}



exports.getBlock = getBlock;
exports.applyCustomIcons = applyCustomIcons;
exports.getPlayerCore = getPlayerCore;
exports.findPlayerBlock = findPlayerBlock;
exports.hasPlayerBlock = hasPlayerBlock;
exports.getCoreItem = getCoreItem;

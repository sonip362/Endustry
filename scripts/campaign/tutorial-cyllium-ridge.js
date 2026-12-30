var helpers = require("lib/helpers");
var getPlayerCore = helpers.getPlayerCore;
var findPlayerBlock = helpers.findPlayerBlock;
var hasPlayerBlock = helpers.hasPlayerBlock;
var getCoreItem = helpers.getCoreItem;

// ==============================================================================
// Cyllium Ridge First-Time Tutorial Overlay (Cyllium Shards & Cyllivine Generator)
// ==============================================================================
var _crActive = false;
var _crStep = 0;
var _crTargetX = 0;
var _crTargetY = 0;
var _crHasTarget = false;
var _crFinishTimer = 0;
var _crCheckTimer = 0;
var _crHudTable = null;
var _crHudLabel = null;

function isCylliumRidgeCampaign() {
    if (Vars.state == null || !Vars.state.isCampaign()) return false;
    var sec = Vars.state.getSector();
    if (sec == null || sec.planet == null) return false;
    if (("" + sec.planet.name) !== "endustry-enderia") return false;
    if (sec.preset != null && ("" + sec.preset.name) === "endustry-cyllium-ridge") return true;
    return sec.id == 1;
}

function ensureCrHud() {
    if (Vars.ui == null || Vars.ui.hudGroup == null) return;
    if (_crHudTable != null && _crHudTable.parent != null) return;

    var Table = Packages.arc.scene.ui.layout.Table;
    var Label = Packages.arc.scene.ui.Label;
    var Styles = Packages.mindustry.ui.Styles;
    var Align = Packages.arc.util.Align;

    _crHudTable = new Table();
    _crHudTable.setFillParent(true);
    _crHudTable.top();
    _crHudTable.touchable = Packages.arc.scene.event.Touchable.disabled;

    var box = new Table(Styles.black6);
    box.margin(10, 22, 10, 22);
    _crHudLabel = new Label("");
    _crHudLabel.setAlignment(Align.center);
    _crHudLabel.setStyle(Styles.outlineLabel);
    box.add(_crHudLabel).center();

    _crHudTable.add(box).padTop(90);
    _crHudTable.visible = false;
    Vars.ui.hudGroup.addChild(_crHudTable);
}

function findNearestCylliumTile(cx, cy) {
    if (Vars.world == null) return null;
    var coreTile = Vars.world.tileWorld(cx, cy);
    if (coreTile == null) return null;
    var best = null;
    var bestDist = 999999;
    var rad = 45;
    for (var dx = -rad; dx <= rad; dx++) {
        for (var dy = -rad; dy <= rad; dy++) {
            var t = Vars.world.tile(coreTile.x + dx, coreTile.y + dy);
            if (t != null && t.overlay() != null && ("" + t.overlay().name) === "endustry-ore-cyllium-ore") {
                var d = dx * dx + dy * dy;
                if (d < bestDist) {
                    bestDist = d;
                    best = t;
                }
            }
        }
    }
    return best;
}

function hasCyllivineCoolant() {
    if (Vars.player == null || Vars.player.team() == null) return false;
    var ok = false;
    var team = Vars.player.team();
    Groups.build.each(cons(function (b) {
        if (!ok && b != null && b.team == team && b.block != null && ("" + b.block.name) === "endustry-cyllivine-generator") {
            if (b.liquids != null && b.liquids.currentAmount() > 0.5) ok = true;
        }
    }));
    return ok;
}

function hasCyllivineFuel() {
    if (Vars.player == null || Vars.player.team() == null) return false;
    var ok = false;
    var team = Vars.player.team();
    var cyl = Vars.content.item("endustry-cyllium-ore");
    Groups.build.each(cons(function (b) {
        if (!ok && b != null && b.team == team && b.block != null && ("" + b.block.name) === "endustry-cyllivine-generator") {
            if ((b.items != null && cyl != null && b.items.get(cyl) > 0) || b.efficiency > 0.05) ok = true;
        }
    }));
    return ok;
}

function getCrTutorialText(step) {
    if (step === 0) {
        return "This ridge holds [#edb8a3]Cyllium Ore[] — stronger than Endore.\nMine a vein, or slowly extract some from bare Ender Slate with an [#81cbb9]Endothermic Drill[].";
    } else if (step === 1) {
        return "Research and build a [#81cbb9]Cyllium Foundry[]\nto refine [#edb8a3]Cyllium Ore[] into [#e5c2aa]Cyllium Shards[].";
    } else if (step === 2) {
        var cs = getCoreItem("cyllium-shard");
        return "Supply [#ffd711]power[], [#a66be3]Endoflurin[], and [#edb8a3]Cyllium Ore[] to your Foundry\nand craft [#e5c2aa]10 Cyllium Shards[]. (" + cs + "/10)";
    } else if (step === 3) {
        return "Now research and place a [#81cbb9]Cyllivine Generator[]\nfor massive End-reactor power ([#ffd711]1,260/s[]).";
    } else if (step === 4) {
        return "Pipe [#a66be3]Endoflurin[] coolant into the [#81cbb9]Cyllivine Generator[] FIRST!\nWithout coolant, side heat bars turn red and it [#d95f59]explodes[] in ~5s.";
    } else if (step === 5) {
        return "Coolant active! Now feed [#edb8a3]Cyllium Ore[] into your [#81cbb9]Cyllivine Generator[]\nto bring the reactor online.";
    } else if (step === 6) {
        return "Reactor online! Build [#81cbb9]Endermites[] and destroy the enemy core on [#edb8a3]Cyllium Ridge[].";
    }
    return "";
}

function updateCrHudText() {
    if (_crHudTable != null) {
        _crHudTable.visible = _crActive && Vars.state != null && Vars.state.isPlaying() && isCylliumRidgeCampaign() &&
            (Vars.ui.hudfrag == null || Vars.ui.hudfrag.shown) && getCrTutorialText(_crStep).length > 0;
    }
    if (_crHudLabel != null) {
        _crHudLabel.setText(getCrTutorialText(_crStep));
    }
}

Events.on(EventType.WorldLoadEvent, cons(function (e) {
    try {
        var isCR = isCylliumRidgeCampaign();
        var done = Core.settings.getBool("endustry-cr-tut-done", false);
        if (isCR && !done) {
            _crActive = true;
            _crStep = Core.settings.getInt("endustry-cr-tut-step", 0);
            _crFinishTimer = 0;
            _crHasTarget = false;
            ensureCrHud();
            updateCrHudText();
            Log.info("[Endustry] Started Cyllium Ridge tutorial at step " + _crStep);
        } else {
            _crActive = false;
        }
    } catch (err) {
        _crActive = false;
        Log.err("[Endustry] Cyllium Ridge tutorial init error: " + err);
    }
}));

Events.run(Packages.mindustry.game.EventType.Trigger.update, run(function () {
    if (!_crActive || Vars.state == null || !Vars.state.isPlaying() || !isCylliumRidgeCampaign()) {
        if (_crHudTable != null) _crHudTable.visible = false;
        return;
    }
    try {
        ensureCrHud();
        updateCrHudText();

        var dt = Math.min(Core.graphics.getDeltaTime(), 0.05);
        if (_crStep === 6) {
            _crFinishTimer += dt;
            if (_crFinishTimer >= 6.0) {
                _crActive = false;
                Core.settings.put("endustry-cr-tut-done", true);
            }
            return;
        }

        _crCheckTimer += dt;
        if (_crCheckTimer < 0.25) return;
        _crCheckTimer = 0;

        var core = getPlayerCore();
        if (_crStep === 0) {
            if (core != null) {
                var ct = findNearestCylliumTile(core.x, core.y);
                if (ct != null) {
                    _crTargetX = ct.worldx();
                    _crTargetY = ct.worldy();
                    _crHasTarget = true;
                }
            }
            if (getCoreItem("cyllium-ore") >= 15 || hasPlayerBlock("cyllium-foundry")) {
                _crStep = 1;
                _crHasTarget = false;
                Core.settings.put("endustry-cr-tut-step", _crStep);
            }
        } else if (_crStep === 1) {
            _crHasTarget = false;
            if (hasPlayerBlock("cyllium-foundry")) {
                _crStep = 2;
                Core.settings.put("endustry-cr-tut-step", _crStep);
            }
        } else if (_crStep === 2) {
            var fn = findPlayerBlock("cyllium-foundry");
            if (fn != null) {
                _crTargetX = fn.x;
                _crTargetY = fn.y;
                _crHasTarget = true;
            }
            if (getCoreItem("cyllium-shard") >= 10 || hasPlayerBlock("cyllivine-generator")) {
                _crStep = 3;
                _crHasTarget = false;
                Core.settings.put("endustry-cr-tut-step", _crStep);
            }
        } else if (_crStep === 3) {
            _crHasTarget = false;
            if (hasPlayerBlock("cyllivine-generator")) {
                _crStep = 4;
                Core.settings.put("endustry-cr-tut-step", _crStep);
            }
        } else if (_crStep === 4) {
            var cg = findPlayerBlock("cyllivine-generator");
            if (cg != null) {
                _crTargetX = cg.x;
                _crTargetY = cg.y;
                _crHasTarget = true;
            }
            if (hasCyllivineCoolant()) {
                _crStep = 5;
                Core.settings.put("endustry-cr-tut-step", _crStep);
            }
        } else if (_crStep === 5) {
            var cg2 = findPlayerBlock("cyllivine-generator");
            if (cg2 != null) {
                _crTargetX = cg2.x;
                _crTargetY = cg2.y;
                _crHasTarget = true;
            }
            if (hasCyllivineFuel()) {
                _crStep = 6;
                _crHasTarget = false;
                _crFinishTimer = 0;
                Core.settings.put("endustry-cr-tut-step", _crStep);
            }
        }
    } catch (err) {
        Log.err("[Endustry] Cyllium Ridge tutorial update error: " + err);
    }
}));

Events.run(Packages.mindustry.game.EventType.Trigger.draw, run(function () {
    if (!_crActive || Vars.state == null || !Vars.state.isPlaying() || !isCylliumRidgeCampaign()) return;
    if (!_crHasTarget) return;
    try {
        var pulse = 18 + Math.sin(Time.time * 0.08) * 3.0;
        Draw.z(Layer.fogOfWar + 1);
        Draw.color(0, 0, 0, 0.72);
        Lines.stroke(4.5);
        Lines.square(_crTargetX, _crTargetY, pulse, 45);
        Draw.color(Color.valueOf("edb8a3"), 0.98);
        Lines.stroke(2.0);
        Lines.square(_crTargetX, _crTargetY, pulse, 45);
        Draw.reset();
    } catch (err) {
        Log.err("[Endustry] Cyllium Ridge tutorial draw error: " + err);
    }
}));


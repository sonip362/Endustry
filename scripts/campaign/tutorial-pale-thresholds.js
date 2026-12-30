var helpers = require("lib/helpers");
var getBlock = helpers.getBlock;
var getPlayerCore = helpers.getPlayerCore;
var findPlayerBlock = helpers.findPlayerBlock;
var hasPlayerBlock = helpers.hasPlayerBlock;
var getCoreItem = helpers.getCoreItem;

// ==============================================================================
// Pale Thresholds First-Time Tutorial Overlay & Wave Timer Pause
// ==============================================================================
var _tutActive = false;
var _tutStep = 0;
var _tutEndoreStart = 0;
var _tutTargetX = 0;
var _tutTargetY = 0;
var _tutHasTarget = false;
var _tutFinishTimer = 0;
var _tutCheckTimer = 0;
var _tutWallCount = 0;
var _tutHudTable = null;
var _tutHudLabel = null;

function ensureTutorialHud() {
    if (Vars.ui == null || Vars.ui.hudGroup == null) return;
    if (_tutHudTable != null && _tutHudTable.parent != null) return;

    var Table = Packages.arc.scene.ui.layout.Table;
    var Label = Packages.arc.scene.ui.Label;
    var Styles = Packages.mindustry.ui.Styles;
    var Align = Packages.arc.util.Align;

    _tutHudTable = new Table();
    _tutHudTable.setFillParent(true);
    _tutHudTable.top();
    _tutHudTable.touchable = Packages.arc.scene.event.Touchable.disabled;

    var box = new Table(Styles.black6);
    box.margin(10, 22, 10, 22);
    _tutHudLabel = new Label("");
    _tutHudLabel.setAlignment(Align.center);
    _tutHudLabel.setStyle(Styles.outlineLabel);
    box.add(_tutHudLabel).center();

    _tutHudTable.add(box).padTop(90);
    _tutHudTable.visible = false;

    Vars.ui.hudGroup.addChild(_tutHudTable);
}

function isPaleThresholdsCampaign() {
    if (Vars.state == null || !Vars.state.isCampaign()) return false;
    var sec = Vars.state.getSector();
    if (sec == null || sec.planet == null) return false;
    if (("" + sec.planet.name) !== "endustry-enderia") return false;
    if (sec.preset != null && ("" + sec.preset.name) === "endustry-pale-thresholds") return true;
    return sec.id == 0;
}


function findNearestEndoreTile(cx, cy) {
    if (Vars.world == null) return null;
    var coreTile = Vars.world.tileWorld(cx, cy);
    if (coreTile == null) return null;
    var best = null;
    var bestDist = 999999;
    var rad = 28;
    for (var dx = -rad; dx <= rad; dx++) {
        for (var dy = -rad; dy <= rad; dy++) {
            if (Math.abs(dx) <= 2 && Math.abs(dy) <= 2) continue;
            var t = Vars.world.tile(coreTile.x + dx, coreTile.y + dy);
            if (t != null && t.overlay() != null && ("" + t.overlay().name) === "endustry-ore-endore" &&
                (t.block() == null || ("" + t.block().name) === "air")) {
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

function findNearestEndoflurinTile(cx, cy) {
    if (Vars.world == null) return null;
    var coreTile = Vars.world.tileWorld(cx, cy);
    if (coreTile == null) return null;
    var best = null;
    var bestDist = 999999;
    var rad = 40;
    for (var dx = -rad; dx <= rad; dx++) {
        for (var dy = -rad; dy <= rad; dy++) {
            var t = Vars.world.tile(coreTile.x + dx, coreTile.y + dy);
            if (t != null && t.floor() != null) {
                var fn = "" + t.floor().name;
                if (fn === "endustry-shallow-endoflurin" || fn === "endustry-deep-endoflurin") {
                    var d = dx * dx + dy * dy;
                    if (d < bestDist) {
                        bestDist = d;
                        best = t;
                    }
                }
            }
        }
    }
    return best;
}


function hasGeneratorWithEndore() {
    if (Vars.player == null || Vars.player.team() == null) return false;
    var ok = false;
    var team = Vars.player.team();
    var endoreItem = Vars.content.item("endustry-endore");
    Groups.build.each(cons(function (b) {
        if (!ok && b != null && b.team == team && b.block != null && ("" + b.block.name) === "endustry-endervine-generator") {
            if ((b.items != null && endoreItem != null && b.items.get(endoreItem) > 0) || b.efficiency > 0.01) {
                ok = true;
            }
        }
    }));
    return ok;
}

function hasGeneratorWithEndoflurin() {
    if (Vars.player == null || Vars.player.team() == null) return false;
    var ok = false;
    var team = Vars.player.team();
    Groups.build.each(cons(function (b) {
        if (!ok && b != null && b.team == team && b.block != null && ("" + b.block.name) === "endustry-endervine-generator") {
            if (b.liquids != null && b.liquids.currentAmount() > 0.1) {
                ok = true;
            }
        }
    }));
    return ok;
}

function countPlayerEndWalls() {
    if (Vars.player == null || Vars.player.team() == null || Vars.world == null) return 0;
    var cnt = 0;
    var team = Vars.player.team();
    // Static Wall blocks aren't always in Groups.build (since update=false), so scan world tiles directly.
    var w = Vars.world.width();
    var h = Vars.world.height();
    for (var x = 0; x < w; x++) {
        for (var y = 0; y < h; y++) {
            var t = Vars.world.tile(x, y);
            if (t != null && t.build != null && t.build.team == team && t.build.tile == t && t.block() != null) {
                var bn = "" + t.block().name;
                if (bn === "endustry-end-wall" || bn === "endustry-end-wall-large" ||
                    bn === "endustry-amber-wall" || bn === "endustry-amber-wall-large") {
                    cnt++;
                }
            }
        }
    }
    return cnt;
}


function setWaveBoxVisible(show) {
    try {
        if (Vars.ui == null || Vars.ui.hudGroup == null) return;
        var w = Vars.ui.hudGroup.find("waves");
        if (w != null) w.visible = show;
        var s = Vars.ui.hudGroup.find("status");
        if (s != null) s.visible = show;
    } catch (err) { }
}

function getTutorialText(step) {
    if (step === 0) {
        return "Start by mining some [#81cbb9]Endore[].\nOnly raw Endore veins can be mined by hand.";
    } else if (step === 1) {
        return "Open the Tech Tree and research the [#81cbb9]Endothermic Drill[].";
    } else if (step === 2) {
        var ec = getCoreItem("endore");
        return "Place an [#81cbb9]Endothermic Drill[] on Endore and move [#ffd711]60 Endore[]\nto Core: End with [#81cbb9]Enduct Conveyors[]. (" + ec + "/60)";
    } else if (step === 3) {
        return "Research and place an [#81cbb9]Endervine Generator[]\nto generate electricity.";
    } else if (step === 4) {
        return "Connect an [#81cbb9]Endore[] supply to your [#81cbb9]Endervine Generator[]\nso it can start producing power.";
    } else if (step === 5) {
        return "[#a66be3]Endoflurin[] is the main liquid of Enderia — it boosts machines.\nResearch [#81cbb9]Endofluric Pump[] & [#81cbb9]Endospheric Tube[] and place a pump on the pool.";
    } else if (step === 6) {
        return "Pipe [#a66be3]Endoflurin[] from the pump to your [#81cbb9]Endervine Generator[]\nusing [#81cbb9]Endospheric Tubes[] to boost power output.";
    } else if (step === 7) {
        return "Research and build an [#81cbb9]Endryogenic Synthesiser[].\nIt needs [#ffd711]power[] (link with [#81cbb9]End Node[]) and [#81cbb9]Endore[].";
    } else if (step === 8) {
        var sc = getCoreItem("end-shard");
        return "Supply [#81cbb9]Endore[] & [#ffd711]power[] to your Synthesiser\nand collect [#ffd711]200 End Shards[]. (" + sc + "/200)";
    } else if (step === 9) {
        return "Now research and build an [#81cbb9]Endospectrum[] turret\nto defend your base.";
    } else if (step === 10) {
        return "Build [#ffd711]6 End Walls[] around your defenses to unlock waves. (" + _tutWallCount + "/6)";
    } else if (step === 11) {
        return "Wave timer unlocked! Defend [#81cbb9]Core: End[] and survive [#a66be3]Pale Thresholds[].";
    }
    return "";
}

function updateTutorialHudText() {
    if (_tutHudTable != null) {
        _tutHudTable.visible = _tutActive && Vars.state != null && Vars.state.isPlaying() && isPaleThresholdsCampaign() &&
            (Vars.ui.hudfrag == null || Vars.ui.hudfrag.shown) && getTutorialText(_tutStep).length > 0;
    }
    if (_tutHudLabel != null) {
        _tutHudLabel.setText(getTutorialText(_tutStep));
    }
}

Events.on(EventType.WorldLoadEvent, cons(function (e) {
    try {
        var isPT = isPaleThresholdsCampaign();
        var done = Core.settings.getBool("endustry-tutorial-done", false);
        Log.info("[Endustry] Tutorial check: isPaleThresholds=" + isPT + ", done=" + done);
        if (isPT && !done) {
            _tutActive = true;
            _tutStep = Core.settings.getInt("endustry-tutorial-step", 0);
            _tutEndoreStart = getCoreItem("endore");
            _tutFinishTimer = 0;
            _tutHasTarget = false;
            ensureTutorialHud();
            updateTutorialHudText();
            // Keep waves=true (prevents false "Sector Captured"), pause & hide wave timer until step 11
            if (_tutStep <= 10 && Vars.state.rules != null) {
                Vars.state.rules.waves = true;
                Vars.state.wavetime = Vars.state.rules.waveSpacing;
                setWaveBoxVisible(false);
            } else {
                setWaveBoxVisible(true);
            }
            var core = getPlayerCore();
            if (core != null) {
                var ore = findNearestEndoreTile(core.x, core.y);
                if (ore != null) {
                    _tutTargetX = ore.worldx();
                    _tutTargetY = ore.worldy();
                    _tutHasTarget = true;
                }
            }
            Log.info("[Endustry] Started Pale Thresholds tutorial at step " + _tutStep);
        } else {
            _tutActive = false;
        }
    } catch (err) {
        _tutActive = false;
        Log.err("[Endustry] Tutorial init error: " + err);
    }
}));

Events.run(Packages.mindustry.game.EventType.Trigger.update, run(function () {
    if (!_tutActive || Vars.state == null || !Vars.state.isPlaying() || !isPaleThresholdsCampaign()) {
        if (_tutHudTable != null) _tutHudTable.visible = false;
        setWaveBoxVisible(true);
        return;
    }
    try {
        ensureTutorialHud();
        updateTutorialHudText();

        var dt = Math.min(Core.graphics.getDeltaTime(), 0.05);

        // Keep waves=true (prevents false "Sector Captured"), pause & hide wave timer until 6 walls are built
        if (_tutStep <= 10 && Vars.state.rules != null) {
            Vars.state.rules.waves = true;
            Vars.state.wavetime = Vars.state.rules.waveSpacing;
            setWaveBoxVisible(false);
        } else {
            setWaveBoxVisible(true);
        }

        if (_tutStep === 11) {
            _tutFinishTimer += dt;
            if (_tutFinishTimer >= 6.0) {
                _tutActive = false;
                Core.settings.put("endustry-tutorial-done", true);
            }
            return;
        }

        _tutCheckTimer += dt;
        if (_tutCheckTimer < 0.25) return;
        _tutCheckTimer = 0;

        var core = getPlayerCore();
        var endoreCount = getCoreItem("endore");
        var shardCount = getCoreItem("end-shard");
        var drillBlock = getBlock("endothermic-drill");
        var turretBlock = getBlock("endospectrum");

        if (_tutStep === 0) {
            if (core != null) {
                var ore = findNearestEndoreTile(core.x, core.y);
                if (ore != null) {
                    _tutTargetX = ore.worldx();
                    _tutTargetY = ore.worldy();
                    _tutHasTarget = true;
                }
            }
            if (endoreCount >= _tutEndoreStart + 20 || (drillBlock != null && drillBlock.unlocked())) {
                _tutStep = 1;
                Core.settings.put("endustry-tutorial-step", _tutStep);
            }
        } else if (_tutStep === 1) {
            _tutHasTarget = false;
            if (drillBlock != null && drillBlock.unlocked()) {
                _tutStep = 2;
                Core.settings.put("endustry-tutorial-step", _tutStep);
            }
        } else if (_tutStep === 2) {
            var hasDrill = hasPlayerBlock("endothermic-drill");
            if (!hasDrill && core != null) {
                var ore2 = findNearestEndoreTile(core.x, core.y);
                if (ore2 != null) {
                    _tutTargetX = ore2.worldx();
                    _tutTargetY = ore2.worldy();
                    _tutHasTarget = true;
                }
            } else if (core != null) {
                _tutTargetX = core.x;
                _tutTargetY = core.y;
                _tutHasTarget = true;
            }
            if (hasDrill && endoreCount >= 60) {
                _tutStep = 3;
                _tutHasTarget = false;
                Core.settings.put("endustry-tutorial-step", _tutStep);
            }
        } else if (_tutStep === 3) {
            _tutHasTarget = false;
            if (hasPlayerBlock("endervine-generator")) {
                _tutStep = 4;
                Core.settings.put("endustry-tutorial-step", _tutStep);
            }
        } else if (_tutStep === 4) {
            var gen = findPlayerBlock("endervine-generator");
            if (gen != null) {
                _tutTargetX = gen.x;
                _tutTargetY = gen.y;
                _tutHasTarget = true;
            }
            if (hasGeneratorWithEndore()) {
                _tutStep = 5;
                _tutHasTarget = false;
                Core.settings.put("endustry-tutorial-step", _tutStep);
            }
        } else if (_tutStep === 5) {
            if (core != null) {
                var pool = findNearestEndoflurinTile(core.x, core.y);
                if (pool != null) {
                    _tutTargetX = pool.worldx();
                    _tutTargetY = pool.worldy();
                    _tutHasTarget = true;
                }
            }
            if (hasPlayerBlock("endofluric-pump")) {
                _tutStep = 6;
                Core.settings.put("endustry-tutorial-step", _tutStep);
            }
        } else if (_tutStep === 6) {
            var gen2 = findPlayerBlock("endervine-generator");
            if (gen2 != null) {
                _tutTargetX = gen2.x;
                _tutTargetY = gen2.y;
                _tutHasTarget = true;
            }
            if (hasGeneratorWithEndoflurin()) {
                _tutStep = 7;
                _tutHasTarget = false;
                Core.settings.put("endustry-tutorial-step", _tutStep);
            }
        } else if (_tutStep === 7) {
            _tutHasTarget = false;
            if (hasPlayerBlock("endryogenic-synthesiser")) {
                _tutStep = 8;
                Core.settings.put("endustry-tutorial-step", _tutStep);
            }
        } else if (_tutStep === 8) {
            var synth = findPlayerBlock("endryogenic-synthesiser");
            if (synth != null) {
                _tutTargetX = synth.x;
                _tutTargetY = synth.y;
                _tutHasTarget = true;
            }
            if (shardCount >= 200) {
                _tutStep = 9;
                _tutHasTarget = false;
                Core.settings.put("endustry-tutorial-step", _tutStep);
            }
        } else if (_tutStep === 9) {
            _tutHasTarget = false;
            if (turretBlock != null && turretBlock.unlocked() && hasPlayerBlock("endospectrum")) {
                _tutStep = 10;
                Core.settings.put("endustry-tutorial-step", _tutStep);
            }
        } else if (_tutStep === 10) {
            if (core != null) {
                _tutTargetX = core.x;
                _tutTargetY = core.y;
                _tutHasTarget = true;
            }
            _tutWallCount = countPlayerEndWalls();
            if (_tutWallCount >= 6) {
                _tutStep = 11;
                _tutHasTarget = false;
                _tutFinishTimer = 0;
                if (Vars.state.rules != null) {
                    Vars.state.rules.waves = true;
                    Vars.state.wavetime = Vars.state.rules.waveSpacing;
                }
                setWaveBoxVisible(true);
                Core.settings.put("endustry-tutorial-step", _tutStep);
            }
        }
    } catch (err) {
        Log.err("[Endustry] Tutorial update error: " + err);
    }
}));

Events.run(Packages.mindustry.game.EventType.Trigger.draw, run(function () {
    if (!_tutActive || Vars.state == null || !Vars.state.isPlaying() || !isPaleThresholdsCampaign()) return;
    if (!_tutHasTarget) return;
    try {
        var pulse = 18 + Math.sin(Time.time * 0.08) * 3.0;
        Draw.z(Layer.fogOfWar + 1);
        Draw.color(0, 0, 0, 0.72);
        Lines.stroke(4.5);
        Lines.square(_tutTargetX, _tutTargetY, pulse, 45);
        Draw.color(Color.valueOf("ffd766"), 0.98);
        Lines.stroke(2.0);
        Lines.square(_tutTargetX, _tutTargetY, pulse, 45);
        Draw.reset();
    } catch (err) {
        Log.err("[Endustry] Tutorial draw error: " + err);
    }
}));


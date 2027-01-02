// Production blocks: Pump, Foundry, Endothermic Drill, Endermite Factorizer
var helpers = require("lib/helpers");
var getBlock = helpers.getBlock;

function setupEndofluricPump() {
    var pump = getBlock("endofluric-pump");
    if (pump == null) return;

    var PumpBuild = Packages.mindustry.world.blocks.production.Pump.PumpBuild;
    pump.buildType = prov(function () {
        return extend(PumpBuild, pump, {
            _rotAngle: 0,
            updateTile: function () {
                this.super$updateTile();
                if (this.efficiency > 0) {
                    this._rotAngle += Time.delta * 2.5 * this.efficiency;
                }
            },
            draw: function () {
                this.super$draw();
                var rot = Core.atlas.find("endustry-endofluric-pump-rotator");
                if (rot != null && rot.found()) {
                    Draw.z(Layer.blockOver);
                    Draw.rect(rot, this.x, this.y, this._rotAngle);
                    Draw.reset();
                }
            }
        });
    });
}


function setupCylliumFoundry() {
    var foundry = getBlock("cyllium-foundry");
    if (foundry == null) return;

    var CrafterBuild = Packages.mindustry.world.blocks.production.GenericCrafter.GenericCrafterBuild;
    foundry.buildType = prov(function () {
        return extend(CrafterBuild, foundry, {
            _rotAngle: 0,
            updateTile: function () {
                this.super$updateTile();
                if (this.efficiency > 0) {
                    this._rotAngle += Time.delta * 2.5 * this.efficiency;
                }
            },
            draw: function () {
                this.super$draw();
                var top = Core.atlas.find("endustry-cyllium-foundry-top");
                if (top != null && top.found()) {
                    Draw.z(Layer.blockOver);
                    Draw.rect(top, this.x, this.y);
                }
                var rot = Core.atlas.find("endustry-cyllium-foundry-rotator");
                if (rot != null && rot.found()) {
                    Draw.z(Layer.blockOver + 0.1);
                    Draw.rect(rot, this.x, this.y, this._rotAngle);
                }
                Draw.reset();
            }
        });
    });
}


function setupEndothermicDrill() {
    var drill = getBlock("endothermic-drill");
    if (drill == null) return;

    var DrillBuild = Packages.mindustry.world.blocks.production.Drill.DrillBuild;
    var endoreItem = Vars.content.item("endustry-endore");
    var cylliumItem = Vars.content.item("endustry-cyllium-ore");

    drill.buildType = prov(function () {
        return extend(DrillBuild, drill, {
            _bareSlateOnly: -1,
            _prevEndore: 0,
            _checkBareSlate: function () {
                if (this.tile == null) return false;
                var tx = this.tile.x;
                var ty = this.tile.y;
                var hasSlate = false;
                var hasOre = false;
                for (var dx = 0; dx <= 1; dx++) {
                    for (var dy = 0; dy <= 1; dy++) {
                        var t = Vars.world.tile(tx + dx, ty + dy);
                        if (t == null) continue;
                        if (t.overlay() != null && ("" + t.overlay().name) !== "air") {
                            hasOre = true;
                        }
                        if (t.floor() != null && ("" + t.floor().name) === "endustry-ender-slate") {
                            hasSlate = true;
                        }
                    }
                }
                return hasSlate && !hasOre;
            },
            updateTile: function () {
                if (this._bareSlateOnly < 0) {
                    this._bareSlateOnly = this._checkBareSlate() ? 1 : 0;
                    this._prevEndore = (this.items != null && endoreItem != null) ? this.items.get(endoreItem) : 0;
                }

                var isBareSlate = (this._bareSlateOnly === 1);
                var prevProg = this.progress;
                this.super$updateTile();

                if (isBareSlate) {
                    // Slow bare Ender Slate extraction to ~30% of normal drill speed (~3.3x slower)
                    var gain = this.progress - prevProg;
                    if (gain > 0) {
                        this.progress = prevProg + gain * 0.30;
                    }

                    // Rare 8% chance to pull out Cyllium Ore instead of Endore
                    if (this.items != null && endoreItem != null && cylliumItem != null) {
                        var curEndore = this.items.get(endoreItem);
                        if (curEndore > this._prevEndore) {
                            var added = curEndore - this._prevEndore;
                            for (var i = 0; i < added; i++) {
                                if (Math.random() < 0.08) {
                                    this.items.remove(endoreItem, 1);
                                    this.items.add(cylliumItem, 1);
                                    this.dump(cylliumItem);
                                }
                            }
                        }
                        this._prevEndore = this.items.get(endoreItem);
                        if (this.items.get(cylliumItem) > 0) {
                            this.dump(cylliumItem);
                        }
                    }
                }
            }
        });
    });
}

function setupEndermiteFactorizer() {
    var factory = getBlock("endermite-factorizer");
    if (factory == null) return;

    var outReg = Core.atlas.find("endustry-endermite-factorizer-out");
    if (outReg != null && outReg.found()) {
        factory.outRegion = outReg;
    }

    var UnitFactoryBuild = Packages.mindustry.world.blocks.units.UnitFactory.UnitFactoryBuild;
    factory.buildType = prov(function () {
        return extend(UnitFactoryBuild, factory, {
            _slateFrac: -1,
            _computeSlateFrac: function () {
                if (this.tile == null) return 0;
                var tx = this.tile.x;
                var ty = this.tile.y;
                var slate = 0;
                for (var dx = -1; dx <= 1; dx++) {
                    for (var dy = -1; dy <= 1; dy++) {
                        var t = Vars.world.tile(tx + dx, ty + dy);
                        if (t != null && t.floor() != null && ("" + t.floor().name) === "endustry-ender-slate") {
                            slate++;
                        }
                    }
                }
                return slate / 9.0;
            },
            updateTile: function () {
                if (this._slateFrac < 0) {
                    this._slateFrac = this._computeSlateFrac();
                }
                var prev = this.progress;
                this.super$updateTile();
                var delta = this.progress - prev;
                if (delta > 0 && this._slateFrac > 0) {
                    this.progress += delta * 0.35 * this._slateFrac;
                }
                // Play factory construction loop directly while actively building a unit
                if (delta > 0 && Vars.control != null && Vars.control.sound != null && factory.ambientSound != null) {
                    Vars.control.sound.loop(factory.ambientSound, this, Math.min(1.0, factory.ambientSoundVolume * this.efficiency));
                }
            },
            draw: function () {
                this.super$draw();
                var top = Core.atlas.find("endustry-endermite-factorizer-top");
                if (top != null && top.found()) {
                    Draw.z(Layer.blockOver);
                    Draw.rect(top, this.x, this.y);
                    Draw.reset();
                }
            }
        });
    });
}


function setupEndermiteRefactorizer() {
    var refab = getBlock("endermite-refactorizer");
    if (refab == null) return;

    var inReg = Core.atlas.find("endustry-endermite-refactorizer-in");
    var outReg = Core.atlas.find("endustry-endermite-refactorizer-out");
    var topReg = Core.atlas.find("endustry-endermite-refactorizer-top");
    if (inReg != null && inReg.found()) refab.inRegion = inReg;
    if (outReg != null && outReg.found()) refab.outRegion = outReg;
    if (topReg != null && topReg.found()) refab.topRegion = topReg;

    var ReconstructorBuild = Packages.mindustry.world.blocks.units.Reconstructor.ReconstructorBuild;
    refab.buildType = prov(function () {
        return extend(ReconstructorBuild, refab, {
            _slateFrac: -1,
            _computeSlateFrac: function () {
                if (this.tile == null) return 0;
                var tx = this.tile.x;
                var ty = this.tile.y;
                var slate = 0;
                for (var dx = -1; dx <= 1; dx++) {
                    for (var dy = -1; dy <= 1; dy++) {
                        var t = Vars.world.tile(tx + dx, ty + dy);
                        if (t != null && t.floor() != null && ("" + t.floor().name) === "endustry-ender-slate") {
                            slate++;
                        }
                    }
                }
                return slate / 9.0;
            },
            updateTile: function () {
                if (this._slateFrac < 0) {
                    this._slateFrac = this._computeSlateFrac();
                }
                var prev = this.progress;
                this.super$updateTile();
                var delta = this.progress - prev;
                if (delta > 0 && this._slateFrac > 0) {
                    this.progress += delta * 0.35 * this._slateFrac;
                }
                if (delta > 0 && Vars.control != null && Vars.control.sound != null && refab.ambientSound != null) {
                    Vars.control.sound.loop(refab.ambientSound, this, Math.min(1.0, refab.ambientSoundVolume * this.efficiency));
                }
            }
        });
    });
}


exports.setupEndofluricPump = setupEndofluricPump;
exports.setupCylliumFoundry = setupCylliumFoundry;
exports.setupEndothermicDrill = setupEndothermicDrill;
exports.setupEndermiteFactorizer = setupEndermiteFactorizer;
exports.setupEndermiteRefactorizer = setupEndermiteRefactorizer;

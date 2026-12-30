// ==============================================================================
// Endustry - Custom Block Logic & Enderia Fog Rules
// ==============================================================================

function getBlock(name) {
    return Vars.content.block("endustry-" + name) || Vars.content.block(name);
}

var vanillaAmbientMusic = null;
var vanillaDarkMusic = null;
var enderiaAmbientMusic = null;
var enderiaDarkMusic = null;
var customMenuMusic = null;

function loadModMusic(name) {
    try {
        var mod = Vars.mods.getMod("endustry");
        if (mod != null && mod.root != null) {
            var file = mod.root.child("music").child(name + ".ogg");
            if (file.exists()) {
                var Music = Packages.arc.audio.Music;
                var m = new Music(file);
                Log.info("[Endustry] Loaded music file: " + name + ".ogg");
                return m;
            }
        }
    } catch (err) {
        Log.err("[Endustry] Direct Music load failed for " + name + ": " + err);
    }
    try {
        return Vars.tree.loadMusic(name);
    } catch (err2) {
        Log.err("[Endustry] Fallback loadMusic failed for " + name + ": " + err2);
        return null;
    }
}

function isEnderiaSector() {
    if (Vars.state == null || !Vars.state.isCampaign()) return false;
    var sec = Vars.state.getSector();
    return sec != null && sec.planet != null && ("" + sec.planet.name) === "endustry-enderia";
}

function applyEnderiaMusicState(useEnderia) {
    if (Vars.control == null || Vars.control.sound == null) return;
    if (vanillaAmbientMusic == null) return;

    var snd = Vars.control.sound;
    var targetAmbient = useEnderia && enderiaAmbientMusic != null && enderiaAmbientMusic.size > 0
        ? enderiaAmbientMusic : vanillaAmbientMusic;
    var targetDark = useEnderia && enderiaDarkMusic != null && enderiaDarkMusic.size > 0
        ? enderiaDarkMusic : vanillaDarkMusic;

    snd.ambientMusic.clear();
    snd.ambientMusic.addAll(targetAmbient);
    snd.darkMusic.clear();
    snd.darkMusic.addAll(targetDark);
}

function setupEnderiaMusic() {
    if (Vars.control == null || Vars.control.sound == null) return;

    var Musics = Packages.mindustry.gen.Musics;
    var snd = Vars.control.sound;

    vanillaAmbientMusic = new Seq();
    vanillaAmbientMusic.addAll(snd.ambientMusic);
    vanillaDarkMusic = new Seq();
    vanillaDarkMusic.addAll(snd.darkMusic);

    var mMenu = loadModMusic("endustry-menu");
    var mPale = loadModMusic("enderia-pale");
    var mFlurin = loadModMusic("enderia-endoflurin");
    var mInd = loadModMusic("enderia-industrial");

    var origMenu = Musics.menu;
    var origLaunch = Musics.launch;
    var origEditor = Musics.editor;
    if (mMenu != null) {
        customMenuMusic = mMenu;
        customMenuMusic.setLooping(true);
        try {
            snd.stop();
            if (origMenu != null && origMenu.isPlaying()) origMenu.stop();
            if (origLaunch != null && origLaunch.isPlaying()) origLaunch.stop();
            if (origEditor != null && origEditor.isPlaying()) origEditor.stop();
        } catch (err) { }
    }

    enderiaAmbientMusic = new Seq();
    if (mPale != null) enderiaAmbientMusic.add(mPale);
    if (mFlurin != null) enderiaAmbientMusic.add(mFlurin);
    if (mInd != null) enderiaAmbientMusic.add(mInd);

    enderiaDarkMusic = new Seq();
    if (mFlurin != null) enderiaDarkMusic.add(mFlurin);
    if (mInd != null) enderiaDarkMusic.add(mInd);

    // Keep menu music exclusively under our control so entering the campaign planet menu
    // or map editor continues seamlessly from the exact playback position without restarting or fading.
    Events.run(Packages.mindustry.game.EventType.Trigger.update, run(function () {
        if (Vars.state == null || customMenuMusic == null) return;
        try {
            var vol = Core.settings.getInt("musicvol", 100) / 100.0;
            var inPlanetMenu = (Vars.ui != null && Vars.ui.planet != null && Vars.ui.planet.isShown());
            var inEditor = Vars.state.isEditor() || (Vars.ui != null && Vars.ui.editor != null && Vars.ui.editor.isShown());
            if (Vars.state.isMenu() || inPlanetMenu || inEditor) {
                if (origMenu != null && origMenu !== customMenuMusic && origMenu.isPlaying()) {
                    origMenu.stop();
                }
                if (origLaunch != null && origLaunch !== customMenuMusic && origLaunch.isPlaying()) {
                    origLaunch.stop();
                }
                if (origEditor != null && origEditor !== customMenuMusic && origEditor.isPlaying()) {
                    origEditor.stop();
                }
                if (vol <= 0.001) {
                    if (customMenuMusic.isPlaying()) customMenuMusic.pause();
                } else {
                    customMenuMusic.setVolume(vol);
                    if (!customMenuMusic.isPlaying()) {
                        customMenuMusic.setLooping(true);
                        customMenuMusic.play();
                    }
                }
            } else if (customMenuMusic.isPlaying()) {
                customMenuMusic.stop();
            }
        } catch (err) { }
    }));

    Log.info("[Endustry] Loaded custom menu and Enderia campaign music.");
}

// Keep map rules untouched except ensuring Fog of War and music match Enderia campaign sectors.
Events.on(EventType.WorldLoadEvent, cons(function (e) {
    try {
        var inEnderia = isEnderiaSector();
        if (inEnderia) {
            Vars.state.rules.fog = true;
            Vars.state.rules.staticFog = true;
        }
        applyEnderiaMusicState(inEnderia);
    } catch (err) {
        Log.err("[Endustry] Failed to apply Enderia world settings: " + err);
    }
}));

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

function setupEndervineGenerator() {
    var gen = getBlock("endervine-generator");
    if (gen == null) return;

    var GenBuild = Packages.mindustry.world.blocks.power.ConsumeGenerator.ConsumeGeneratorBuild;
    gen.buildType = prov(function () {
        return extend(GenBuild, gen, {
            getPowerProduction: function () {
                var base = this.super$getPowerProduction();
                return base * (1 + this.optionalEfficiency);
            }
        });
    });
}

function applyCustomIcons() {
    var iconBlocks = ["endofluric-pump", "endospectrum", "cyllium-foundry", "ambryonic-drill", "cytrophillion-turret", "endapult", "endermite-factorizer", "atmospheric-compressor", "pressure-coupler"];
    for (var i = 0; i < iconBlocks.length; i++) {
        var b = getBlock(iconBlocks[i]);
        var full = Core.atlas.find("endustry-" + iconBlocks[i] + "-full");
        if (b != null && full != null && full.found()) {
            b.uiIcon = full;
            b.fullIcon = full;
        }
    }
}

function setupCoreEnd() {
    var core = getBlock("core-end");
    if (core == null) return;

    var CoreBuild = Packages.mindustry.world.blocks.storage.CoreBlock.CoreBuild;
    core.buildType = prov(function () {
        return extend(CoreBuild, core, {
            draw: function () {
                this.super$draw();
                var glow = Core.atlas.find("endustry-core-end-glow");
                if (glow != null && glow.found()) {
                    Draw.blend(Blending.additive);
                    Draw.alpha(0.45 + 0.35 * Math.abs(Math.sin(Time.time * 0.05)));
                    Draw.rect(glow, this.x, this.y);
                    Draw.blend();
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

function setupCyllivineGenerator() {
    var reactor = getBlock("cyllivine-generator");
    if (reactor == null) return;

    var ReactorBuild = Packages.mindustry.world.blocks.power.NuclearReactor.NuclearReactorBuild;
    var cCool = Color.valueOf("e6d27a");
    var cMid = Color.valueOf("e39b5b");
    var cHot = Color.valueOf("d95f59");

    reactor.buildType = prov(function () {
        return extend(ReactorBuild, reactor, {
            draw: function () {
                this.super$draw();

                // Center octagon Endoflurin coolant level
                var liqMask = Core.atlas.find("endustry-cyllivine-generator-liquid");
                if (liqMask != null && liqMask.found() && this.liquids != null && this.liquids.currentAmount() > 0.01) {
                    var frac = Math.min(1, this.liquids.currentAmount() / reactor.liquidCapacity);
                    Draw.z(Layer.blockOver);
                    Draw.color(this.liquids.current().color, 0.25 + 0.65 * frac);
                    Draw.rect(liqMask, this.x, this.y);
                }

                // Side heat bars (soft yellow -> soft orange -> soft coral red)
                var lights = Core.atlas.find("endustry-cyllivine-generator-lights");
                if (lights != null && lights.found()) {
                    var h = Math.max(0, Math.min(1, this.heat));
                    if (h < 0.45) {
                        Tmp.c1.set(cCool).lerp(cMid, h / 0.45);
                    } else {
                        Tmp.c1.set(cMid).lerp(cHot, (h - 0.45) / 0.55);
                    }
                    Draw.z(Layer.blockOver);
                    Draw.color(Tmp.c1, 0.82);
                    Draw.rect(lights, this.x, this.y);
                }
                Draw.reset();
            }
        });
    });
}

function setupCytrophillionTurret() {
    var turret = getBlock("cytrophillion-turret");
    if (turret == null || turret.drawer == null) return;
    var base = Core.atlas.find("endustry-cytrophillion-turret-base");
    if (base != null && base.found()) {
        turret.drawer.base = base;
    }

    var ItemTurretBuild = Packages.mindustry.world.blocks.defense.turrets.ItemTurret.ItemTurretBuild;
    var cCool = Color.valueOf("ffe44d");
    var cCharge = Color.valueOf("d96214");
    var cFlurin = Color.valueOf("a66be3");
    var cHeat = Color.valueOf("ff4a1a");

    turret.buildType = prov(function () {
        return extend(ItemTurretBuild, turret, {
            draw: function () {
                this.super$draw();

                var rot = this.rotation - 90;
                var rec = (typeof this.curRecoil === "number" ? this.curRecoil : 0) * turret.recoil;
                var rx = this.x - Angles.trnsx(this.rotation, rec);
                var ry = this.y - Angles.trnsy(this.rotation, rec);

                // 1. Endoflurin coolant indicator (violet when Endoflurin is present)
                var flurinReg = Core.atlas.find("endustry-cytrophillion-turret-endoflurin");
                if (flurinReg != null && flurinReg.found() && this.liquids != null && this.liquids.currentAmount() > 0.01) {
                    var lFrac = Math.min(1, this.liquids.currentAmount() / turret.liquidCapacity);
                    Draw.z(Layer.turret + 0.05);
                    Draw.color(cFlurin, 0.35 + 0.65 * lFrac);
                    Draw.rect(flurinReg, rx, ry, rot);
                }

                // 2. Cooldown / charge bar (bright yellow when idle/cooldown, shifts to dark orange as it charges to shoot)
                var cdReg = Core.atlas.find("endustry-cytrophillion-turret-cooldown");
                if (cdReg != null && cdReg.found()) {
                    var chargeFrac = 0;
                    var shooting = (typeof this.isShooting === "function") ? this.isShooting() : !!this.isShooting;
                    if (shooting) {
                        chargeFrac = Math.max(0, Math.min(1, this.reloadCounter / turret.reload));
                    }
                    Tmp.c1.set(cCool).lerp(cCharge, chargeFrac);
                    Draw.z(Layer.turret + 0.06);
                    Draw.color(Tmp.c1, 0.95);
                    Draw.rect(cdReg, rx, ry, rot);
                }

                // 3. Heat glow on shot
                var heatReg = Core.atlas.find("endustry-cytrophillion-turret-heat");
                if (heatReg != null && heatReg.found() && this.heat > 0.01) {
                    Draw.z(Layer.turret + 0.07);
                    Draw.blend(Blending.additive);
                    Draw.color(cHeat, Math.min(1, this.heat));
                    Draw.rect(heatReg, rx, ry, rot);
                    Draw.blend();
                }

                Draw.reset();
            }
        });
    });
}

function setupEndapult() {
    var driver = getBlock("endapult");
    if (driver == null) return;

    var MassDriver = Packages.mindustry.world.blocks.distribution.MassDriver;
    var DriverBuild = MassDriver.MassDriverBuild;
    var DriverState = MassDriver.DriverState;

    driver.buildType = prov(function () {
        return extend(DriverBuild, driver, {
            _slide: 0.0,
            _pulse: 0.0,
            _prevItems: 0,
            updateTile: function () {
                this.super$updateTile();

                var dt = Math.min(Time.delta / 60.0, 0.05);

                // Trigger the exact same side-barrel slide pulse on BOTH launch (items drop) and catch (items jump)
                var curItems = this.items != null ? this.items.total() : 0;
                var delta = curItems - this._prevItems;
                if (Math.abs(delta) >= 2) {
                    this._pulse = 1.0;
                }
                this._prevItems = curItems;

                // Smoothly decay pulse over ~0.45s
                if (this._pulse > 0) {
                    this._pulse = Math.max(0, this._pulse - dt * 2.4);
                }

                // Target slide: normalized reloadCounter counts 1.0 -> 0.0 on MassDriverBuild
                var target = this._pulse;
                if (this.state == DriverState.shooting && this.reloadCounter > 0 && this.reloadCounter < 0.5) {
                    target = Math.max(target, 1.0 - (this.reloadCounter / 0.5));
                }

                var speed = target > this._slide ? 14.0 : 6.0;
                this._slide += (target - this._slide) * Math.min(1, dt * speed);
            },
            draw: function () {
                var base = Core.atlas.find("endustry-endapult-base");
                var mainReg = Core.atlas.find("endustry-endapult");
                var mainOut = Core.atlas.find("endustry-endapult-outline");
                var leftReg = Core.atlas.find("endustry-endapult-side-l");
                var leftOut = Core.atlas.find("endustry-endapult-side-l-outline");
                var rightReg = Core.atlas.find("endustry-endapult-side-r");
                var rightOut = Core.atlas.find("endustry-endapult-side-r-outline");

                var a = this._slide; // 0 = closed/normal, 1 = flared/recoiled
                var baseRot = this.rotation - 90;

                // Main barrel recoils slightly backward
                var barrelRecoil = -3.0 * a;
                var mx = this.x + Angles.trnsx(this.rotation, barrelRecoil);
                var my = this.y + Angles.trnsy(this.rotation, barrelRecoil);

                // Side wings flare outward (sideways + slightly back) and bend/rotate open (Salvo-style)
                var sideOut = 1.6 * a;
                var sideBack = -1.2 * a;
                var flareAngle = 14.0 * a;

                var lx = this.x + Angles.trnsx(this.rotation, sideBack) + Angles.trnsx(this.rotation + 90, sideOut);
                var ly = this.y + Angles.trnsy(this.rotation, sideBack) + Angles.trnsy(this.rotation + 90, sideOut);
                var lRot = baseRot + flareAngle;

                var rx = this.x + Angles.trnsx(this.rotation, sideBack) + Angles.trnsx(this.rotation - 90, sideOut);
                var ry = this.y + Angles.trnsy(this.rotation, sideBack) + Angles.trnsy(this.rotation - 90, sideOut);
                var rRot = baseRot - flareAngle;

                // 1. Stationary base
                Draw.z(Layer.block);
                if (base != null && base.found()) {
                    Draw.rect(base, this.x, this.y);
                }

                // 2. Drop shadow for rotating head
                Draw.z(Layer.turret - 0.5);
                Draw.color(0, 0, 0, 0.25);
                if (leftReg != null && leftReg.found()) Draw.rect(leftReg, lx - 2, ly - 2, lRot);
                if (rightReg != null && rightReg.found()) Draw.rect(rightReg, rx - 2, ry - 2, rRot);
                if (mainReg != null && mainReg.found()) Draw.rect(mainReg, mx - 2, my - 2, baseRot);
                Draw.color();

                // 3. Outlines under parts
                Draw.z(Layer.turret);
                if (leftOut != null && leftOut.found()) Draw.rect(leftOut, lx, ly, lRot);
                if (rightOut != null && rightOut.found()) Draw.rect(rightOut, rx, ry, rRot);
                if (mainOut != null && mainOut.found()) Draw.rect(mainOut, mx, my, baseRot);

                // 4. Side rails (bent open)
                Draw.z(Layer.turret + 0.01);
                if (leftReg != null && leftReg.found()) Draw.rect(leftReg, lx, ly, lRot);
                if (rightReg != null && rightReg.found()) Draw.rect(rightReg, rx, ry, rRot);

                // 5. Main center launcher barrel (recoiled back)
                Draw.z(Layer.turret + 0.02);
                if (mainReg != null && mainReg.found()) Draw.rect(mainReg, mx, my, baseRot);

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

function setupAmberWalls() {
    var WallBuild = Packages.mindustry.world.blocks.defense.Wall.WallBuild;
    var BasicBulletType = Packages.mindustry.entities.bullet.BasicBulletType;
    var StatusEffects = Packages.mindustry.content.StatusEffects;
    var Fx = Packages.mindustry.content.Fx;

    var burnBolt = new BasicBulletType(7.0, 18);
    burnBolt.width = 7;
    burnBolt.height = 11;
    burnBolt.lifetime = 35;
    burnBolt.frontColor = Color.valueOf("fff4b8");
    burnBolt.backColor = Color.valueOf("ffd711");
    burnBolt.trailColor = Color.valueOf("ffd711");
    burnBolt.trailWidth = 1.6;
    burnBolt.trailLength = 6;
    burnBolt.status = StatusEffects.burning;
    burnBolt.statusDuration = 240;
    burnBolt.hitEffect = Fx.fireHit;
    burnBolt.despawnEffect = Fx.fireHit;
    burnBolt.load();

    var names = ["amber-wall", "amber-wall-large"];
    for (var i = 0; i < names.length; i++) {
        (function (wall) {
            if (wall == null) return;
            wall.buildType = prov(function () {
                return extend(WallBuild, wall, {
                    collision: function (other) {
                        var wasEnemy = (other != null && other.team != this.team);
                        var res = this.super$collision(other);
                        if (wasEnemy && other != null && other.team == this.team) {
                            var ang = other.vel != null ? other.vel.angle() : this.angleTo(other);
                            burnBolt.create(this, this.team, other.x, other.y, ang, 1.0, 1.0);
                        }
                        return res;
                    }
                });
            });
        })(getBlock(names[i]));
    }
}

function setupEnderiaMenu() {
    if (Vars.ui == null || Vars.ui.menufrag == null) return;

    var MenuRenderer = Packages.mindustry.graphics.MenuRenderer;

    // Two-layer starry End void backdrop
    var stars = [];
    for (var si = 0; si < 160; si++) {
        var cPick = Math.random();
        var tint = cPick < 0.25 ? "a66be3" : (cPick < 0.45 ? "81cbb9" : "e8e4ff");
        stars.push({
            u: Math.random(),
            v: Math.random(),
            sz: 1.0 + Math.random() * 2.5,
            phase: Math.random() * Math.PI * 2,
            speed: 1.0 + Math.random() * 2.2,
            drift: 0.004 + Math.random() * 0.01,
            color: Color.valueOf(tint)
        });
    }

    var voidBg = Color.valueOf("110d1a");

    var customRenderer = extend(MenuRenderer, {
        render: function () {
            var sw = Core.graphics.getWidth();
            var sh = Core.graphics.getHeight();
            var dt = Math.min(Core.graphics.getDeltaTime(), 0.05);
            var t = Time.time * 0.02;

            Draw.reset();
            var oldProj = new Packages.arc.math.Mat(Draw.proj());
            Draw.proj().setOrtho(0, 0, sw, sh);

            // 1. Deep void space
            Draw.color(voidBg);
            Fill.rect(sw * 0.5, sh * 0.5, sw, sh);

            // 2. Twinkling drifting stars
            for (var s = 0; s < stars.length; s++) {
                var st = stars[s];
                st.u += st.drift * dt;
                if (st.u > 1.02) st.u = -0.02;
                var tw = 0.2 + 0.7 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
                Draw.color(st.color, tw);
                Fill.rect(st.u * sw, st.v * sh, st.sz, st.sz);
            }

            Draw.reset();
            Draw.proj(oldProj);
        }
    });

    var field = Vars.ui.menufrag.getClass().getDeclaredField("renderer");
    field.setAccessible(true);
    field.set(Vars.ui.menufrag, customRenderer);
    Log.info("[Endustry] Enabled starry void space menu background.");
}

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

Events.on(EventType.ClientLoadEvent, cons(function (e) {
    try {
        setupEndofluricPump();
        setupEndothermicDrill();
        setupEndervineGenerator();
        setupCoreEnd();
        setupCylliumFoundry();
        setupCyllivineGenerator();
        setupCytrophillionTurret();
        setupEndapult();
        setupEndermiteFactorizer();
        setupPressureLogistics();
        setupAmberWalls();
        applyCustomIcons();
        setupEnderiaLoadout();
        setupEnderiaMenu();
        setupEnderiaMusic();
    } catch (err) {
        Log.err("[Endustry] Failed to setup custom blocks: " + err);
    }
}));

Events.run(Packages.mindustry.game.EventType.Trigger.draw, run(function () {
    if (Vars.state == null || !Vars.state.isPlaying()) return;
    try {
        Groups.unit.each(cons(function (u) {
            if (u != null && !u.dead && u.type != null && ("" + u.type.name) === "endustry-endreospore" && u.mining()) {
                var mt = u.mineTile;
                if (mt != null) {
                    var ang = Angles.angle(u.x, u.y, mt.worldx(), mt.worldy());
                    var sx = u.x + Angles.trnsx(ang, u.type.mineBeamOffset);
                    var sy = u.y + Angles.trnsy(ang, u.type.mineBeamOffset);
                    Draw.z(Layer.buildBeam + 1);
                    Draw.color(Color.valueOf("4dbba4"), 1.0);
                    Lines.stroke(5.5 + Math.abs(Math.sin(Time.time * 0.12)) * 1.2);
                    Lines.line(sx, sy, mt.worldx(), mt.worldy());
                    Fill.circle(sx, sy, 4.5);
                    Fill.circle(mt.worldx(), mt.worldy(), 4.5);
                    Draw.color(Color.valueOf("81cbb9"), 1.0);
                    Lines.stroke(2.5);
                    Lines.line(sx, sy, mt.worldx(), mt.worldy());
                    Fill.circle(sx, sy, 2.5);
                    Fill.circle(mt.worldx(), mt.worldy(), 2.5);
                    Draw.reset();
                }
            }
        }));
    } catch (err) { }
}));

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

function getPlayerCore() {
    if (Vars.player == null || Vars.player.team() == null) return null;
    return Vars.player.team().core();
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

function getCoreItem(itemName) {
    var core = getPlayerCore();
    var item = Vars.content.item("endustry-" + itemName);
    if (core == null || core.items == null || item == null) return 0;
    return core.items.get(item);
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

// ==============================================================================
// Pressurized Duct Logistics (Enduct, Cyllium Duct, Atmospheric Compressor, Pressure Coupler)
// ==============================================================================
var _pressureMap = {};       // "tileX,tileY" -> numeric pressure (0..2+)
var _pressTimer = 0;
var _pressDirty = true;
var MAX_PRESSURE_HOPS = 40;
var PRESSURE_LEAK_PER_HOP = 0.02;
var OVERPRESSURE_LIMIT = 1.35;

function pKey(b) {
    return b.tile.x + "," + b.tile.y;
}

function getBlockPressure(b) {
    if (b == null || b.tile == null) return 0;
    var v = _pressureMap[pKey(b)];
    return v != null ? v : 0;
}

function isEnductBlockName(bn) {
    return bn === "endustry-enduct-conveyor";
}

function isCylliumDuctName(bn) {
    return bn === "endustry-cyllium-duct";
}

function isCouplerName(bn) {
    return bn === "endustry-pressure-coupler";
}

function isNormalLogisticsName(bn) {
    return bn === "endustry-enduct-router" || bn === "endustry-enduct-distributor" ||
        bn === "endustry-enduct-junction" || bn === "endustry-enduct-bridge" ||
        bn === "endustry-enduct-sorter" || bn === "endustry-enduct-inverted-sorter" ||
        bn === "endustry-enduct-overflow-gate" || bn === "endustry-enduct-underflow-gate";
}

function recomputePressureNetwork() {
    var next = {};
    if (Vars.state == null || !Vars.state.isPlaying() || Vars.world == null) {
        _pressureMap = next;
        return;
    }

    var compressors = [];
    var pressureItem = Vars.content.liquid("endustry-pressure");
    if (pressureItem == null) {
        _pressureMap = next;
        return;
    }

    Groups.build.each(cons(function (b) {
        if (b == null || b.block == null || b.liquids == null) return;
        var bn = "" + b.block.name;
        var pAmt = b.liquids.get(pressureItem);
        if (pAmt <= 0.05) return;

        if (bn === "endustry-atmospheric-compressor" && b.efficiency > 0.05) {
            compressors.push({ b: b, p: 1.0 * b.efficiency, isComp: true });
        } else if (bn === "endustry-endospheric-container" || bn === "endustry-endospheric-tank" ||
            bn.indexOf("endospheric-") === 0) {
            // Only tanks/containers/pipes that ACTUALLY contain Pressure gas can feed Cyllium Ducts
            var pFrac = Math.min(1.0, pAmt / Math.max(1.0, b.block.liquidCapacity));
            compressors.push({ b: b, p: 0.6 + 0.5 * pFrac, isComp: false });
        }
    }));

    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var ci = 0; ci < compressors.length; ci++) {
        var entry = compressors[ci];
        var comp = entry.b;
        var startP = entry.p;
        var visited = {};
        var queue = [];
        var cKey = pKey(comp);
        visited[cKey] = 0;
        next[cKey] = (next[cKey] || 0) + startP;
        queue.push({ b: comp, hop: 0, p: startP, isComp: entry.isComp });

        var head = 0;
        while (head < queue.length) {
            var cur = queue[head++];
            if (cur.hop >= MAX_PRESSURE_HOPS || cur.p <= PRESSURE_LEAK_PER_HOP) continue;

            var b = cur.b;
            var sz = b.block.size;
            var offset = Math.floor((sz - 1) / 2);
            var bx = b.tile.x - offset;
            var by = b.tile.y - offset;

            // Scan 4-way perimeter around this building's footprint
            for (var sx = 0; sx < sz; sx++) {
                for (var sy = 0; sy < sz; sy++) {
                    for (var di = 0; di < 4; di++) {
                        var nx = bx + sx + dirs[di][0];
                        var ny = by + sy + dirs[di][1];
                        if (nx >= bx && nx < bx + sz && ny >= by && ny < by + sz) continue;
                        var nt = Vars.world.tile(nx, ny);
                        if (nt == null || nt.build == null || nt.build.team != b.team) continue;
                        var nb = nt.build;
                        if (nb.block == null) continue;
                        var nbn = "" + nb.block.name;

                        // Normal Enduct, Pressure Coupler, and other compressors do not conduct pressure through
                        if (isEnductBlockName(nbn) || isCouplerName(nbn) || nbn === "endustry-atmospheric-compressor") continue;
                        // Walls & environment don't conduct pressure
                        if (nbn.indexOf("wall") >= 0) continue;

                        // An atmospheric compressor only pushes pressure out its LEFT output side (local -X)
                        if (cur.isComp) {
                            var dx = nb.x - b.x;
                            var dy = nb.y - b.y;
                            var r = b.rotation & 3;
                            var lx = (r === 0) ? dx : (r === 1) ? dy : (r === 2) ? -dx : -dy;
                            var ly = (r === 0) ? dy : (r === 1) ? -dx : (r === 2) ? -dy : dx;
                            if (!(-lx > Math.abs(ly))) continue;
                        }

                        // Liquid pipes/tanks only conduct BFS pressure if they ACTUALLY contain Pressure gas
                        if (nbn.indexOf("endospheric-") === 0) {
                            if (nb.liquids == null || nb.liquids.get(pressureItem) <= 0.05) continue;
                        }

                        var nk = pKey(nb);
                        if (visited[nk] !== undefined) continue;
                        var np = cur.p - PRESSURE_LEAK_PER_HOP;
                        if (np <= 0.01) continue;
                        visited[nk] = cur.hop + 1;
                        next[nk] = (next[nk] || 0) + np;
                        queue.push({ b: nb, hop: cur.hop + 1, p: np, isComp: false });
                    }
                }
            }
        }
    }

    _pressureMap = next;
    _pressDirty = false;
}

function setupPressureLogistics() {
    Events.on(EventType.BlockBuildEndEvent, cons(function (e) {
        _pressDirty = true;
    }));

    Events.run(Packages.mindustry.game.EventType.Trigger.update, run(function () {
        if (Vars.state == null || !Vars.state.isPlaying()) return;
        _pressTimer += Math.min(Core.graphics.getDeltaTime(), 0.05);
        if (_pressDirty || _pressTimer >= 0.25) {
            _pressTimer = 0;
            try {
                recomputePressureNetwork();
            } catch (err) {
                Log.err("[Endustry] Pressure network error: " + err);
            }
        }
    }));

    // 1. Atmospheric Compressor layered render:
    // base -> rotator -> top -> cap (+ air output shade on left output side)
    var comp = getBlock("atmospheric-compressor");
    if (comp != null) {
        var CrafterBuild = Packages.mindustry.world.blocks.production.GenericCrafter.GenericCrafterBuild;
        var airColor = Color.valueOf("c8b6ff");
        comp.buildType = prov(function () {
            return extend(CrafterBuild, comp, {
                _rotAngle: 0,
                acceptLiquid: function (source, liquid) {
                    if (source == null || liquid == null) return false;
                    // Only accept Air from the RIGHT input side (matches the sprite arrows pointing right -> left)
                    var dx = source.x - this.x;
                    var dy = source.y - this.y;
                    var r = this.rotation & 3;
                    var lx = (r === 0) ? dx : (r === 1) ? dy : (r === 2) ? -dx : -dy;
                    var ly = (r === 0) ? dy : (r === 1) ? -dx : (r === 2) ? -dy : dx;
                    if (!(lx > Math.abs(ly))) return false;
                    return this.super$acceptLiquid(source, liquid);
                },
                updateTile: function () {
                    this.super$updateTile();
                    if (this.efficiency > 0) {
                        this._rotAngle += Time.delta * 4.5 * this.efficiency;
                    }
                },
                draw: function () {
                    var rotDeg = this.rotation * 90;
                    var base = Core.atlas.find("endustry-atmospheric-compressor");
                    var shade = Core.atlas.find("endustry-atmospheric-compressor-air-shade");
                    var rot = Core.atlas.find("endustry-atmospheric-compressor-rotator");
                    var top = Core.atlas.find("endustry-atmospheric-compressor-top");
                    var cap = Core.atlas.find("endustry-atmospheric-compressor-cap");

                    // 1. Base
                    Draw.z(Layer.block);
                    if (base != null && base.found()) {
                        Draw.rect(base, this.x, this.y, rotDeg);
                    }

                    // Compressed air output tint shade on the left output port (only for actual Pressure gas)
                    var pLiq = Vars.content.liquid("endustry-pressure");
                    var pAmt = (pLiq != null && this.liquids != null) ? this.liquids.get(pLiq) : 0;
                    if (shade != null && shade.found() && pAmt > 0.1) {
                        var frac = Math.min(1.0, pAmt / Math.max(1.0, comp.liquidCapacity));
                        Draw.z(Layer.block + 0.01);
                        Draw.color(airColor, 0.25 + 0.65 * frac);
                        Draw.rect(shade, this.x, this.y, rotDeg);
                        Draw.color();
                    }

                    // 2. Rotator (spinning turbine)
                    if (rot != null && rot.found()) {
                        Draw.z(Layer.blockOver);
                        Draw.rect(rot, this.x, this.y, this._rotAngle);
                    }

                    // 3. Top (frosted window + side port housings)
                    if (top != null && top.found()) {
                        Draw.z(Layer.blockOver + 0.05);
                        Draw.rect(top, this.x, this.y, rotDeg);
                    }

                    // 4. Cap (center axle cap)
                    if (cap != null && cap.found()) {
                        Draw.z(Layer.blockOver + 0.1);
                        Draw.rect(cap, this.x, this.y, rotDeg);
                    }
                    Draw.reset();
                }
            });
        });
    }

    // 1b. Pressure Coupler: auto-selects variant based on neighboring Enduct / Cyllium Duct
    // pressure-coupler-1 (full-1.png): arrow right, Enduct (teal) LEFT -> Cyllium (peach) RIGHT
    // pressure-coupler-2 (full-2.png): arrow right, Cyllium (peach) LEFT -> Enduct (teal) RIGHT
    var coupler = getBlock("pressure-coupler");
    if (coupler != null) {
        var DuctRouterBuild = Packages.mindustry.world.blocks.distribution.DuctRouter.DuctRouterBuild;
        coupler.buildType = prov(function () {
            return extend(DuctRouterBuild, coupler, {
                draw: function () {
                    var rotDeg = this.rotation * 90;
                    var useTwo = false;
                    var front = this.nearby(this.rotation);
                    var back = this.nearby((this.rotation + 2) % 4);
                    var fName = (front != null && front.block != null) ? ("" + front.block.name) : "";
                    var bName = (back != null && back.block != null) ? ("" + back.block.name) : "";

                    if (isCylliumDuctName(fName) || isEnductBlockName(bName)) {
                        useTwo = false; // Enduct (back/left) -> Cyllium (front/right)
                    } else if (isEnductBlockName(fName) || isCylliumDuctName(bName)) {
                        useTwo = true;  // Cyllium (back/left) -> Enduct (front/right)
                    }

                    var texName = useTwo ? "endustry-pressure-coupler-2" : "endustry-pressure-coupler-1";
                    var tex = Core.atlas.find(texName);

                    Draw.z(Layer.block);
                    if (tex != null && tex.found()) {
                        Draw.rect(tex, this.x, this.y, rotDeg);
                    }
                    Draw.reset();
                }
            });
        });
    }

    // 2. Normal Enduct (starter Duct): blocks direct transfer from Cyllium Duct
    var enduct = getBlock("enduct-conveyor");
    if (enduct != null) {
        var DuctBuild = Packages.mindustry.world.blocks.distribution.Duct.DuctBuild;
        enduct.buildType = prov(function () {
            return extend(DuctBuild, enduct, {
                acceptItem: function (source, item) {
                    if (source != null && source.block != null && isCylliumDuctName("" + source.block.name)) {
                        return false;
                    }
                    return this.super$acceptItem(source, item);
                }
            });
        });
    }

    // 3. Cyllium Pressure Duct: speed scales with pressure, blocks direct Enduct transfer, blasts on overpressure
    var cylliumDuct = getBlock("cyllium-duct");
    if (cylliumDuct != null) {
        var DuctBuild2 = Packages.mindustry.world.blocks.distribution.Duct.DuctBuild;
        var Fx = Packages.mindustry.content.Fx;
        var cLow = Color.valueOf("776882");
        var cOk = Color.valueOf("a66be3");
        var cDanger = Color.valueOf("ff5a36");

        cylliumDuct.buildType = prov(function () {
            return extend(DuctBuild2, cylliumDuct, {
                _overTimer: 0,
                displayBars: function (table) {
                    this.super$displayBars(table);
                    var Bar = Packages.mindustry.ui.Bar;
                    var self = this;
                    table.add(new Bar(
                        prov(function () {
                            var p = getBlockPressure(self);
                            var pct = Math.round(p * 100);
                            if (p <= 0.01) return "Pressure: 0% (No Pressure)";
                            if (p > OVERPRESSURE_LIMIT) return "Pressure: " + pct + "% (HAZARD!)";
                            return "Pressure: " + pct + "%";
                        }),
                        prov(function () {
                            var p = getBlockPressure(self);
                            if (p <= 0.01) return cLow;
                            if (p > OVERPRESSURE_LIMIT) return cHazard;
                            return cOk;
                        }),
                        floatp(function () {
                            return Math.min(1.0, getBlockPressure(self) / 1.5);
                        })
                    )).growX();
                    table.row();
                },
                acceptItem: function (source, item) {
                    if (source != null && source.block != null && isEnductBlockName("" + source.block.name)) {
                        return false;
                    }
                    if (getBlockPressure(this) <= 0.01) {
                        return false;
                    }
                    return this.super$acceptItem(source, item);
                },
                updateTile: function () {
                    var p = getBlockPressure(this);
                    var dt = Math.min(Core.graphics.getDeltaTime(), 0.05);

                    // Overpressure warning & blast after 2.5s sustained
                    if (p > OVERPRESSURE_LIMIT) {
                        this._overTimer += dt;
                        if (this._overTimer >= 2.5) {
                            Fx.explosion.at(this.x, this.y);
                            this.kill();
                            return;
                        }
                    } else if (this._overTimer > 0) {
                        this._overTimer = Math.max(0, this._overTimer - dt * 1.5);
                    }

                    // Scale movement progress by available pressure (0 = halted, low = slow, optimal = fast)
                    var prevProg = this.progress;
                    this.super$updateTile();
                    if (this.current != null) {
                        var mult = 0;
                        if (p <= 0.01) {
                            mult = 0;
                        } else if (p <= 1.35) {
                            // Smooth, noticeable curve: low pressure crawls (0.15x), high pressure flies (2.0x)
                            mult = 0.15 + (p / 1.35) * 1.85;
                        } else {
                            // Overpressure overdrive right before bursting
                            mult = Math.min(2.6, 2.0 + (p - 1.35) * 0.8);
                        }
                        var delta = this.progress - prevProg;
                        if (delta > 0) {
                            this.progress = prevProg + delta * mult;
                        }
                    }
                }
            });
        });

        // Draw custom Cyllium Duct chevron indicator sprite tinted/glowing by pressure (avoids Duct.draw recursion)
        var cHazard = Color.valueOf("ffd711");
        Events.run(Packages.mindustry.game.EventType.Trigger.draw, run(function () {
            if (Vars.state == null || !Vars.state.isPlaying()) return;
            try {
                var indRegs = [
                    Core.atlas.find("endustry-cyllium-duct-indicator-0"),
                    Core.atlas.find("endustry-cyllium-duct-indicator-1"),
                    Core.atlas.find("endustry-cyllium-duct-indicator-2"),
                    Core.atlas.find("endustry-cyllium-duct-indicator-3"),
                    Core.atlas.find("endustry-cyllium-duct-indicator-4")
                ];
                Draw.z(Layer.blockOver + 0.04);
                var flash = 0.5 + 0.5 * Math.sin(Time.time * 0.45);
                Groups.build.each(cons(function (b) {
                    if (b == null || b.block == null || ("" + b.block.name) !== "endustry-cyllium-duct") return;
                    var bb = (typeof b.blendbits === "number" && b.blendbits >= 0 && b.blendbits <= 4) ? b.blendbits : 0;
                    var reg = indRegs[bb];
                    if (reg == null || !reg.found()) return;

                    var p = getBlockPressure(b);
                    var rot = b.rotation * 90;
                    var w = reg.width * Draw.scl * (typeof b.xscl === "number" ? b.xscl : 1);
                    var h = reg.height * Draw.scl * (typeof b.yscl === "number" ? b.yscl : 1);
                    if (p <= 0.01) {
                        // No pressure: dim / off
                        Draw.blend();
                        Draw.color(0.28, 0.28, 0.34, 0.55);
                        Draw.rect(reg, b.x, b.y, w, h, rot);
                    } else if (p > OVERPRESSURE_LIMIT) {
                        // Hazard overpressure: bright flashing yellow warning (may blast!)
                        Draw.blend(Blending.additive);
                        Draw.color(cHazard, 0.55 + 0.45 * flash);
                        Draw.rect(reg, b.x, b.y, w, h, rot);
                        Draw.blend();
                    } else {
                        // Low -> optimal pressure: more pressure = brighter violet-white glow
                        var pNorm = Math.min(1.0, p / 1.25);
                        Draw.blend(Blending.additive);
                        Tmp.c1.set(cOk).lerp(Color.white, pNorm * 0.45);
                        Draw.color(Tmp.c1, 0.22 + 0.78 * pNorm);
                        Draw.rect(reg, b.x, b.y, w, h, rot);
                        Draw.blend();
                    }
                }));
                Draw.reset();
            } catch (err) { }
        }));
    }

    // 4. Normal Enduct logistics blocks (Router/Distributor/Junction/Bridge/Sorter/Gates):
    // Properly extend each Java Building class so acceptItem overrides work in Rhino JS.
    // Allows normal<->normal OR pressurized<->pressurized, blocks mixing them directly.
    var distPkg = Packages.mindustry.world.blocks.distribution;
    var logisticSpecs = [
        ["enduct-router", distPkg.Router.RouterBuild],
        ["enduct-distributor", distPkg.Router.RouterBuild],
        ["enduct-junction", distPkg.Junction.JunctionBuild],
        ["enduct-bridge", distPkg.BufferedItemBridge.BufferedItemBridgeBuild],
        ["enduct-sorter", distPkg.Sorter.SorterBuild],
        ["enduct-inverted-sorter", distPkg.Sorter.SorterBuild],
        ["enduct-overflow-gate", distPkg.OverflowGate.OverflowGateBuild],
        ["enduct-underflow-gate", distPkg.OverflowGate.OverflowGateBuild]
    ];

    var isSourcePressurized = function (src) {
        if (src == null || src.block == null) return false;
        var sn = "" + src.block.name;
        if (isCylliumDuctName(sn)) return true;
        return getBlockPressure(src) > 0.01;
    };

    for (var li = 0; li < logisticSpecs.length; li++) {
        (function (blk, BuildCls) {
            if (blk == null || BuildCls == null) return;
            blk.buildType = prov(function () {
                return extend(BuildCls, blk, {
                    _pressMode: -1, // -1 unset, 0 normal, 1 pressurized
                    acceptItem: function (source, item) {
                        if (source != null && source.block != null && !isCouplerName("" + source.block.name)) {
                            var srcP = isSourcePressurized(source) ? 1 : 0;
                            if (this._pressMode === -1) {
                                this._pressMode = srcP;
                            } else if (this._pressMode !== srcP) {
                                return false;
                            }
                        }
                        return this.super$acceptItem(source, item);
                    }
                });
            });
        })(getBlock(logisticSpecs[li][0]), logisticSpecs[li][1]);
    }

    Log.info("[Endustry] Initialized Pressurized Duct Logistics system.");
}

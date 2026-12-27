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
    if (mMenu != null) {
        customMenuMusic = mMenu;
        customMenuMusic.setLooping(true);
        try {
            snd.stop();
            if (origMenu != null && origMenu.isPlaying()) origMenu.stop();
            if (origLaunch != null && origLaunch.isPlaying()) origLaunch.stop();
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
    // continues seamlessly from the exact playback position without restarting or fading.
    Events.run(Packages.mindustry.game.EventType.Trigger.update, run(function () {
        if (Vars.state == null || customMenuMusic == null) return;
        try {
            var vol = Core.settings.getInt("musicvol", 100) / 100.0;
            var inPlanetMenu = (Vars.ui != null && Vars.ui.planet != null && Vars.ui.planet.isShown());
            if (Vars.state.isMenu() || inPlanetMenu) {
                if (origMenu != null && origMenu !== customMenuMusic && origMenu.isPlaying()) {
                    origMenu.stop();
                }
                if (origLaunch != null && origLaunch !== customMenuMusic && origLaunch.isPlaying()) {
                    origLaunch.stop();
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
    var iconBlocks = ["endofluric-pump", "endospectrum", "cyllium-foundry", "ambryonic-drill", "cytrophillion-turret", "endapult", "endermite-factorizer"];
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

Events.on(EventType.ClientLoadEvent, cons(function (e) {
    try {
        setupEndofluricPump();
        setupEndervineGenerator();
        setupCoreEnd();
        setupCylliumFoundry();
        setupCyllivineGenerator();
        setupCytrophillionTurret();
        setupEndapult();
        setupEndermiteFactorizer();
        setupAmberWalls();
        applyCustomIcons();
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

Events.run(Packages.mindustry.game.EventType.Trigger.update, run(function () {
    if (Vars.state == null || !Vars.state.isPlaying()) return;
    try {
        Groups.unit.each(cons(function (u) {
            if (u == null || u.dead || u.type == null) return;
            if (("" + u.type.name) !== "endustry-endreospore") return;
            if (!u.isPlayer() || u.isShooting) return;

            var target = Units.closestTarget(u.team, u.x, u.y, 180, boolf(function (e) {
                return e != null && !e.dead;
            }), boolf(function (b) {
                return b != null && b.isValid();
            }));

            if (target != null && u.mounts != null) {
                var tx = target.x;
                var ty = target.y;
                u.aim(tx, ty);
                for (var m = 0; m < u.mounts.length; m++) {
                    u.mounts[m].shoot = true;
                }
            }
        }));
    } catch (err) { }
}));

// ==============================================================================
// Endustry - Custom Block Logic & Enderia Fog Rules
// ==============================================================================

function getBlock(name) {
    return Vars.content.block("endustry-" + name) || Vars.content.block(name);
}

var vanillaAmbientMusic = null;
var vanillaDarkMusic = null;
var vanillaBossMusic = null;
var enderiaAmbientMusic = null;
var enderiaDarkMusic = null;
var enderiaBossMusic = null;
var customMenuMusic = null;
var customBossMusic = null;
var _bossMusicActive = false;
var _bossFade = 0.0;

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
    var targetBoss = useEnderia && enderiaBossMusic != null && enderiaBossMusic.size > 0
        ? enderiaBossMusic : vanillaBossMusic;

    snd.ambientMusic.clear();
    snd.ambientMusic.addAll(targetAmbient);
    snd.darkMusic.clear();
    snd.darkMusic.addAll(targetDark);
    snd.bossMusic.clear();
    snd.bossMusic.addAll(targetBoss);
}

function setupEnderiaMusic() {
    if (Vars.control == null || Vars.control.sound == null) return;

    var Musics = Packages.mindustry.gen.Musics;
    var snd = Vars.control.sound;

    vanillaAmbientMusic = new Seq();
    vanillaAmbientMusic.addAll(snd.ambientMusic);
    vanillaDarkMusic = new Seq();
    vanillaDarkMusic.addAll(snd.darkMusic);
    vanillaBossMusic = new Seq();
    vanillaBossMusic.addAll(snd.bossMusic);

    var mMenu = loadModMusic("endustry-menu");
    var mPale = loadModMusic("enderia-pale");
    var mFlurin = loadModMusic("enderia-endoflurin");
    var mInd = loadModMusic("enderia-industrial");
    var mBoss = loadModMusic("enderia-boss");

    if (mMenu != null) {
        customMenuMusic = mMenu;
        customMenuMusic.setLooping(true);
        Musics.menu = mMenu;
        try {
            snd.stop();
        } catch (err) { }
    }

    enderiaAmbientMusic = new Seq();
    if (mPale != null) enderiaAmbientMusic.add(mPale);
    if (mFlurin != null) enderiaAmbientMusic.add(mFlurin);
    if (mInd != null) enderiaAmbientMusic.add(mInd);

    enderiaDarkMusic = new Seq();
    if (mFlurin != null) enderiaDarkMusic.add(mFlurin);
    if (mInd != null) enderiaDarkMusic.add(mInd);

    enderiaBossMusic = new Seq();
    if (mBoss != null) {
        customBossMusic = mBoss;
        customBossMusic.setLooping(true);
        enderiaBossMusic.add(mBoss);
    }

    // Explicitly drive menu music and Enderia boss/guardian music (respecting Music Volume).
    Events.run(Packages.mindustry.game.EventType.Trigger.update, run(function () {
        if (Vars.state == null) return;
        try {
            var vol = Core.settings.getInt("musicvol", 100) / 100.0;

            // 1. Title screen menu music
            if (customMenuMusic != null) {
                if (Vars.state.isMenu()) {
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
            }

            // 2. Enderia boss / guardian wave music
            if (customBossMusic != null) {
                var wantBoss = false;
                if (Vars.state.isPlaying() && isEnderiaSector()) {
                    var bossUnit = null;
                    try {
                        bossUnit = Vars.state.boss();
                    } catch (eBoss) { }
                    if (bossUnit != null && !bossUnit.dead) {
                        wantBoss = true;
                    } else {
                        var StatusEffects = Packages.mindustry.content.StatusEffects;
                        Groups.unit.each(cons(function (u) {
                            if (!wantBoss && u != null && !u.dead && u.team != Vars.player.team &&
                                ((typeof u.isBoss === "function" && u.isBoss()) || u.hasEffect(StatusEffects.boss))) {
                                wantBoss = true;
                            }
                        }));
                    }
                }

                var dt = Math.min(Core.graphics.getDeltaTime(), 0.05);
                var fadeStep = dt / 2.0; // 2-second fade in / fade out

                if (wantBoss) {
                    if (!_bossMusicActive) {
                        _bossMusicActive = true;
                        try {
                            Vars.control.sound.stop();
                        } catch (eStop) { }
                    }
                    // Ensure ambient/dark tracks never overlap the active boss theme
                    if (enderiaAmbientMusic != null) {
                        for (var ai = 0; ai < enderiaAmbientMusic.size; ai++) {
                            var am = enderiaAmbientMusic.get(ai);
                            if (am != null && am.isPlaying()) am.stop();
                        }
                    }
                    _bossFade = Math.min(1.0, _bossFade + fadeStep);
                    if (vol <= 0.001) {
                        if (customBossMusic.isPlaying()) customBossMusic.pause();
                    } else {
                        customBossMusic.setVolume(vol * _bossFade);
                        if (!customBossMusic.isPlaying()) {
                            customBossMusic.setLooping(true);
                            customBossMusic.play();
                        }
                    }
                } else if (_bossFade > 0.0 || _bossMusicActive || customBossMusic.isPlaying()) {
                    _bossFade = Math.max(0.0, _bossFade - fadeStep);
                    if (_bossFade <= 0.001 || vol <= 0.001) {
                        _bossFade = 0.0;
                        _bossMusicActive = false;
                        if (customBossMusic.isPlaying()) customBossMusic.stop();
                    } else {
                        customBossMusic.setVolume(vol * _bossFade);
                    }
                }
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
    var iconBlocks = ["endofluric-pump", "endospectrum", "cyllium-foundry", "ambryonic-drill", "cytrophillion-turret", "endapult"];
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
    var bg = Core.atlas.find("endustry-menu-bg");
    var rSpore = Core.atlas.find("endustry-endreospore");

    var flyers = [];
    for (var i = 0; i < 6; i++) {
        flyers.push({
            u: Math.random(),
            v: Math.random(),
            speed: 0.14 + Math.random() * 0.08,
            angle: 18 + Math.random() * 24,
            scale: 0.9 + Math.random() * 0.35
        });
    }

    var customRenderer = extend(MenuRenderer, {
        render: function () {
            var sw = Core.graphics.getWidth();
            var sh = Core.graphics.getHeight();

            Draw.reset();
            var oldProj = new Packages.arc.math.Mat(Draw.proj());
            Draw.proj().setOrtho(0, 0, sw, sh);

            Draw.color(Color.valueOf("14121d"));
            Fill.rect(sw * 0.5, sh * 0.5, sw, sh);
            Draw.color(Color.white);

            // Cover-fit screenshot to fill any screen aspect ratio
            if (bg != null && bg.found()) {
                var bw = bg.width;
                var bh = bg.height;
                var scale = Math.max(sw / bw, sh / bh);
                Draw.rect(bg, sw * 0.5, sh * 0.5, bw * scale, bh * scale);
            }

            // Fast Endreospore flyers with soft shadows
            if (rSpore != null && rSpore.found()) {
                var dt = Math.min(Core.graphics.getDeltaTime(), 0.05);
                var baseSize = Math.max(sw, sh) * 0.042;
                for (var j = 0; j < flyers.length; j++) {
                    var f = flyers[j];
                    var rad = f.angle * Math.PI / 180;
                    f.u += Math.cos(rad) * f.speed * dt;
                    f.v += Math.sin(rad) * f.speed * dt;
                    if (f.u > 1.12) f.u = -0.12;
                    if (f.v > 1.12) f.v = -0.12;

                    var fx = f.u * sw;
                    var fy = f.v * sh;
                    var sz = baseSize * f.scale;
                    Draw.color(0, 0, 0, 0.34);
                    Draw.rect(rSpore, fx - 12, fy - 14, sz, sz, f.angle - 90);
                    Draw.color(Color.white);
                    Draw.rect(rSpore, fx, fy, sz, sz, f.angle - 90);
                }
            }

            // Subtle dark overlay so menu text stays crisp
            Draw.color(0.06, 0.05, 0.10, 0.2);
            Fill.rect(sw * 0.5, sh * 0.5, sw, sh);
            Draw.reset();
            Draw.proj(oldProj);
        }
    });

    var field = Vars.ui.menufrag.getClass().getDeclaredField("renderer");
    field.setAccessible(true);
    field.set(Vars.ui.menufrag, customRenderer);
    Log.info("[Endustry] Enabled custom Enderia screenshot menu background.");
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

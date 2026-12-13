// ==============================================================================
// Endustry - Natural World Generation Helper (Endore & Endoflurin)
// ==============================================================================

var Simplex = Packages.arc.util.noise.Simplex;

function getBlock(name) {
    return Vars.content.block("endustry-" + name) || Vars.content.block(name);
}

function populateEndustryResources() {
    if (Vars.world == null || Vars.state == null || Vars.state.isEditor()) return;

    var oreEndore = getBlock("ore-endore");
    var oreCyllium = getBlock("ore-cyllium-ore");
    var oreAmberite = getBlock("ore-amberite");
    var shallowFlurin = getBlock("shallow-endoflurin");
    var deepFlurin = getBlock("deep-endoflurin");
    if (oreEndore == null || oreCyllium == null || oreAmberite == null || shallowFlurin == null || deepFlurin == null) return;

    var w = Vars.world.width();
    var h = Vars.world.height();
    var hasEndore = false;
    var hasCyllium = false;
    var hasAmberite = false;
    var hasFlurin = false;

    // Check if the map already contains Endustry resources
    for (var x = 0; x < w && (!hasEndore || !hasCyllium || !hasAmberite || !hasFlurin); x++) {
        for (var y = 0; y < h; y++) {
            var tile = Vars.world.tile(x, y);
            if (tile == null) continue;
            if (tile.overlay() == oreEndore) hasEndore = true;
            if (tile.overlay() == oreCyllium) hasCyllium = true;
            if (tile.overlay() == oreAmberite) hasAmberite = true;
            if (tile.floor() == shallowFlurin || tile.floor() == deepFlurin) hasFlurin = true;
            if (hasEndore && hasCyllium && hasAmberite && hasFlurin) break;
        }
    }

    if (hasEndore && hasCyllium && hasAmberite && hasFlurin) return;

    var seed = Math.floor(Math.random() * 1000000);
    for (var tx = 3; tx < w - 3; tx++) {
        for (var ty = 3; ty < h - 3; ty++) {
            var t = Vars.world.tile(tx, ty);
            if (t == null || t.solid() || t.build != null) continue;

            var floor = t.floor();
            if (floor == null) continue;

            // Scatter medium-sized natural Endoflurin pools on non-liquid floors
            if (!hasFlurin && !floor.isLiquid) {
                var nPool = Simplex.noise2d(seed + 17, 3, 0.45, 1.0 / 42.0, tx, ty);
                if (nPool > 0.68) {
                    t.setFloor(nPool > 0.74 ? deepFlurin : shallowFlurin);
                    continue;
                }
            }

            // Scatter natural Endore veins if the map doesn't already have them
            if (!hasEndore && !floor.isLiquid && t.overlay() == Blocks.air) {
                var nOre = Simplex.noise2d(seed + 53, 2, 0.5, 1.0 / 23.47, tx, ty);
                if (nOre > 0.81) {
                    t.setOverlay(oreEndore);
                    continue;
                }
            }

            // Scatter natural Cyllium Ore veins if the map doesn't already have them
            if (!hasCyllium && !floor.isLiquid && t.overlay() == Blocks.air) {
                var nCyl = Simplex.noise2d(seed + 97, 2, 0.5, 1.0 / 24.5, tx, ty);
                if (nCyl > 0.84) {
                    t.setOverlay(oreCyllium);
                    continue;
                }
            }

            // Scatter natural Amberite veins if the map doesn't already have them
            if (!hasAmberite && !floor.isLiquid && t.overlay() == Blocks.air) {
                var nAmb = Simplex.noise2d(seed + 131, 2, 0.5, 1.0 / 24.0, tx, ty);
                if (nAmb > 0.83) {
                    t.setOverlay(oreAmberite);
                }
            }
        }
    }

    Log.info("[Endustry] Populated natural Endore & Endoflurin deposits.");
}

Events.on(EventType.WorldLoadEvent, cons(function (e) {
    try {
        populateEndustryResources();
    } catch (err) {
        Log.err("[Endustry] Failed to populate natural resources: " + err);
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
    var iconBlocks = ["endofluric-pump", "endospectrum", "cyllium-foundry", "ambryonic-drill", "cytrophillion-turret"];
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

Events.on(EventType.ClientLoadEvent, cons(function (e) {
    try {
        setupEndofluricPump();
        setupEndervineGenerator();
        setupCoreEnd();
        setupCylliumFoundry();
        setupCyllivineGenerator();
        setupCytrophillionTurret();
        setupAmberWalls();
        applyCustomIcons();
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

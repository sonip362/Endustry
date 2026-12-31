var helpers = require("lib/helpers");
var getBlock = helpers.getBlock;

// ==============================================================================
// Pressurized Duct Logistics (Enduct, Cyllium Duct, Atmospheric Compressor, Pressure Coupler)
// ==============================================================================
var _pressureMap = {};       // "tileX,tileY" -> numeric pressure (0..2+)
var _flowModeMap = {};       // "tileX,tileY" -> 0 (normal) | 1 (pressurized) (JS map survives Rhino proxy boundary!)
var _pressTimer = 0;
var _pressDirty = true;
var MAX_PRESSURE_HOPS = 40;
var PRESSURE_LEAK_PER_HOP = 0.02;
var OVERPRESSURE_LIMIT = 1.35;

function pKey(b) {
    return b.tile.x + "," + b.tile.y;
}

function getStoredFlowMode(b) {
    if (b == null || b.tile == null) return -1;
    var v = _flowModeMap[pKey(b)];
    return (v === 0 || v === 1) ? v : -1;
}

function setStoredFlowMode(b, mode) {
    if (b == null || b.tile == null) return;
    if (mode === 0 || mode === 1) {
        _flowModeMap[pKey(b)] = mode;
    } else {
        delete _flowModeMap[pKey(b)];
    }
}

function getBlockPressure(b) {
    if (b == null || b.tile == null) return 0;
    var v = _pressureMap[pKey(b)];
    return v != null ? v : 0;
}

function isEnductBlockName(bn) {
    return bn === "endustry-enduct" || bn === "endustry-enduct-conveyor";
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

function migrateLegacyConveyors() {
    if (Vars.world == null || Vars.world.tiles == null) return;
    if (Vars.net != null && Vars.net.client()) return;
    var legacy = getBlock("enduct-conveyor");
    var nextDuct = getBlock("enduct");
    if (legacy == null || nextDuct == null) return;

    var w = Vars.world.width();
    var h = Vars.world.height();
    var converted = 0;
    for (var tx = 0; tx < w; tx++) {
        for (var ty = 0; ty < h; ty++) {
            var t = Vars.world.tile(tx, ty);
            if (t == null || t.build == null || t.block() !== legacy) continue;
            var team = t.build.team;
            var rot = t.build.rotation;
            var carried = (t.build.items != null && t.build.items.total() > 0) ? t.build.items.first() : null;
            t.setBlock(nextDuct, team, rot);
            if (carried != null && t.build != null && t.build.items != null) {
                t.build.items.add(carried, 1);
            }
            converted++;
        }
    }
    if (converted > 0) {
        _pressDirty = true;
        Log.info("[Endustry] Migrated " + converted + " legacy enduct-conveyor tiles to new Enduct.");
    }
}

function setupPressureLogistics() {
    // Force legacy Conveyor stub completely hidden from all build menus & editor
    var legacyBlk = getBlock("enduct-conveyor");
    if (legacyBlk != null) {
        legacyBlk.buildVisibility = Packages.mindustry.world.meta.BuildVisibility.hidden;
        legacyBlk.inEditor = false;
        legacyBlk.alwaysUnlocked = false;
    }

    Events.on(EventType.WorldLoadEvent, cons(function (e) {
        _flowModeMap = {};
        try {
            migrateLegacyConveyors();
        } catch (err) {
            Log.err("[Endustry] Legacy conveyor migration failed: " + err);
        }
    }));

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

    var getFlowMode = function (src) {
        if (src == null || src.block == null) return -1;
        var sn = "" + src.block.name;
        if (isCouplerName(sn)) return -1; // Pressure Coupler resets/converts flow mode
        if (isCylliumDuctName(sn)) return 1;
        if (isEnductBlockName(sn)) return 0;
        return getStoredFlowMode(src);
    };

    // 2. Normal Enduct (starter Duct): blocks direct transfer from Cyllium Duct
    // AND from any distribution block carrying pressurized items (must use a Pressure Coupler)
    var enduct = getBlock("enduct");
    if (enduct != null) {
        var DuctBuild = Packages.mindustry.world.blocks.distribution.Duct.DuctBuild;
        enduct.buildType = prov(function () {
            return extend(DuctBuild, enduct, {
                acceptItem: function (source, item) {
                    if (getFlowMode(source) === 1) {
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
                    if (getFlowMode(source) === 0) {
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

    // 4. Normal Enduct logistics blocks (Distributor/Bridge/Sorter/Gates):
    // Properly extend each Java Building class so acceptItem/handleItem/updateTile work in Rhino JS.
    // Stamps each held item's pressure origin (_pressMode: 0 normal, 1 pressurized, -1 neutral/empty),
    // preventing pressurized items from leaking into normal Enducts (or vice versa) through ANY chain
    // of distribution blocks unless a Pressure Coupler is placed between them.
    var distPkg = Packages.mindustry.world.blocks.distribution;
    var logisticSpecs = [
        ["enduct-distributor", distPkg.Router.RouterBuild],
        ["enduct-bridge", distPkg.BufferedItemBridge.BufferedItemBridgeBuild],
        ["enduct-sorter", distPkg.Sorter.SorterBuild],
        ["enduct-inverted-sorter", distPkg.Sorter.SorterBuild],
        ["enduct-overflow-gate", distPkg.OverflowGate.OverflowGateBuild],
        ["enduct-underflow-gate", distPkg.OverflowGate.OverflowGateBuild]
    ];

    for (var li = 0; li < logisticSpecs.length; li++) {
        (function (blk, BuildCls) {
            if (blk == null || BuildCls == null) return;
            blk.buildType = prov(function () {
                return extend(BuildCls, blk, {
                    acceptItem: function (source, item) {
                        var srcP = getFlowMode(source);
                        var curP = getStoredFlowMode(this);
                        var hasItems = (this.items != null && this.items.total() > 0);
                        if (srcP >= 0 && curP >= 0 && curP !== srcP && hasItems) {
                            return false;
                        }
                        // Temporarily expose incoming flow mode for instant pass-through blocks (Sorter/Gates)
                        var prev = curP;
                        if (srcP >= 0 && !hasItems) setStoredFlowMode(this, srcP);
                        var ok = this.super$acceptItem(source, item);
                        if (!ok && !hasItems) setStoredFlowMode(this, prev);
                        return ok;
                    },
                    handleItem: function (source, item) {
                        var srcP = getFlowMode(source);
                        if (srcP >= 0) setStoredFlowMode(this, srcP);
                        this.super$handleItem(source, item);
                    },
                    updateTile: function () {
                        this.super$updateTile();
                        if (this.items != null && this.items.total() === 0) {
                            setStoredFlowMode(this, -1);
                        }
                    }
                });
            });
        })(getBlock(logisticSpecs[li][0]), logisticSpecs[li][1]);
    }

    // 4a. Enduct Router: same smoked-glass translucent design as junction + strict pressure isolation
    // Uses Router.java's real target detection so items glide smoothly:
    // input edge -> center (pauses cleanly if backed up) -> exact output edge at Enduct speed (6 ticks).
    var rBlk = getBlock("enduct-router");
    if (rBlk != null) {
        try {
            rBlk.drawCached = false;
            rBlk.drawDynamic = true;
        } catch (err) { }
        var RouterBuild = distPkg.Router.RouterBuild;
        var edgeOffset = function (self, other) {
            if (other == null) return [0, 0];
            var dx = other.x - self.x;
            var dy = other.y - self.y;
            var half = Vars.tilesize * 0.5;
            if (Math.abs(dx) >= Math.abs(dy)) {
                return [(dx >= 0 ? 1 : -1) * half, 0];
            }
            return [0, (dy >= 0 ? 1 : -1) * half];
        };
        rBlk.buildType = prov(function () {
            return extend(RouterBuild, rBlk, {
                _rAnims: null,
                _ensureAnims: function () {
                    if (this._rAnims == null) this._rAnims = [];
                },
                acceptItem: function (source, item) {
                    var srcP = getFlowMode(source);
                    var curP = getStoredFlowMode(this);
                    var hasItems = (this.items != null && this.items.total() > 0);
                    if (srcP >= 0 && curP >= 0 && curP !== srcP && hasItems) {
                        return false;
                    }
                    return this.super$acceptItem(source, item);
                },
                handleItem: function (source, item) {
                    var srcP = getFlowMode(source);
                    if (srcP >= 0) setStoredFlowMode(this, srcP);
                    this._ensureAnims();
                    var off = edgeOffset(this, source);
                    this._rAnims.push({
                        item: item,
                        fromX: off[0],
                        fromY: off[1],
                        toX: 0,
                        toY: 0,
                        prog: 0.0,
                        exiting: false
                    });
                    if (this._rAnims.length > 6) this._rAnims.shift();
                    this.super$handleItem(source, item);
                },
                updateTile: function () {
                    var hadItem = (this.lastItem != null);
                    var nextTarget = null;
                    if (hadItem) {
                        try {
                            nextTarget = this.getTileTarget(this.lastItem, this.lastInput, false);
                        } catch (err) { }
                    }
                    this.super$updateTile();

                    var isEmpty = (this.items == null || this.items.total() === 0);
                    if (isEmpty) {
                        setStoredFlowMode(this, -1);
                    }

                    // If Router just forwarded its item out to nextTarget, stamp its exact exit edge
                    if (hadItem && this.lastItem == null && this._rAnims != null) {
                        var toOff = edgeOffset(this, nextTarget);
                        for (var a = 0; a < this._rAnims.length; a++) {
                            if (!this._rAnims[a].exiting) {
                                this._rAnims[a].toX = toOff[0];
                                this._rAnims[a].toY = toOff[1];
                                this._rAnims[a].exiting = true;
                                break;
                            }
                        }
                    }

                    // Advance every gliding visual item smoothly at Enduct speed (6 ticks across 1 tile)
                    if (this._rAnims != null && this._rAnims.length > 0) {
                        var step = Time.delta / 6.0;
                        for (var i = this._rAnims.length - 1; i >= 0; i--) {
                            var an = this._rAnims[i];
                            if (an.exiting) {
                                an.prog += step;
                                if (an.prog >= 1.0) {
                                    this._rAnims.splice(i, 1);
                                }
                            } else if (isEmpty) {
                                // Safety: if item disappeared without a recorded exit, let it finish cleanly
                                an.exiting = true;
                            } else if (an.prog < 0.5) {
                                // Glide into center and wait cleanly if all outputs are blocked
                                an.prog = Math.min(0.5, an.prog + step);
                            }
                        }
                    }
                },
                draw: function () {
                    var base = Core.atlas.find("endustry-enduct-router-base");
                    var top = Core.atlas.find("endustry-enduct-router-top");

                    Draw.z(Layer.blockUnder + 0.05);
                    if (base != null && base.found()) {
                        Draw.rect(base, this.x, this.y);
                    }

                    // Draw gliding item(s) underneath the translucent smoked-glass side windows
                    if (this._rAnims != null && this._rAnims.length > 0) {
                        Draw.z(Layer.blockUnder + 0.1);
                        for (var i = 0; i < this._rAnims.length; i++) {
                            var an = this._rAnims[i];
                            if (an.item == null) continue;
                            var ix, iy;
                            if (an.prog <= 0.5) {
                                var t1 = an.prog * 2.0;
                                ix = this.x + an.fromX * (1.0 - t1);
                                iy = this.y + an.fromY * (1.0 - t1);
                            } else {
                                var t2 = (an.prog - 0.5) * 2.0;
                                ix = this.x + an.toX * t2;
                                iy = this.y + an.toY * t2;
                            }
                            Draw.rect(an.item.fullIcon, ix, iy, Vars.itemSize, Vars.itemSize);
                        }
                    }

                    if (top != null && top.found()) {
                        Draw.z(Layer.blockUnder + 0.2);
                        Draw.rect(top, this.x, this.y);
                    }
                    Draw.reset();
                }
            });
        });
    }

    // 4b. Enduct Junction: layered translucent top + pressure isolation
    // IMPORTANT: Junction defaults to drawCached = true, drawDynamic = false in Mindustry v8,
    // which freezes draw() into the static chunk cache! Set drawCached = false, drawDynamic = true
    // and read the REAL DirectionalItemBuffer (buffers[dir][i], indexes[dir]) every frame.
    var jBlk = getBlock("enduct-junction");
    if (jBlk != null) {
        jBlk.drawCached = false;
        jBlk.drawDynamic = true;
        var JunctionBuild = distPkg.Junction.JunctionBuild;
        var BufferItemCls = Packages.mindustry.gen.BufferItem;
        var jDirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
        jBlk.buildType = prov(function () {
            return extend(JunctionBuild, jBlk, {
                acceptItem: function (source, item) {
                    if (source != null && source.block != null && !isCouplerName("" + source.block.name)) {
                        var rel = source.relativeTo(this.tile);
                        if (rel >= 0) {
                            var dest = this.nearby(rel);
                            if (dest != null && dest.block != null && !isCouplerName("" + dest.block.name)) {
                                var sm = getFlowMode(source);
                                var dm = getFlowMode(dest);
                                var dName = "" + dest.block.name;
                                if (dm === -1) {
                                    if (isCylliumDuctName(dName)) dm = 1;
                                    else if (isEnductBlockName(dName)) dm = 0;
                                }
                                // Block direct normal <-> pressurized transfer on the SAME crossing lane,
                                // while allowing perpendicular Enduct and Cyllium Duct lanes to cross freely!
                                if (sm >= 0 && dm >= 0 && sm !== dm) {
                                    return false;
                                }
                            }
                        }
                    }
                    return this.super$acceptItem(source, item);
                },
                draw: function () {
                    var base = Core.atlas.find("endustry-enduct-junction-base");
                    var top = Core.atlas.find("endustry-enduct-junction-top");

                    Draw.z(Layer.blockUnder + 0.05);
                    if (base != null && base.found()) {
                        Draw.rect(base, this.x, this.y);
                    }

                    // Draw real buffered items sliding along their exact direction (0..3)
                    // Items overlap freely when crossing or backed up, and stop smoothly at the exit
                    var buf = this.buffer;
                    if (buf != null && buf.buffers != null && buf.indexes != null) {
                        var tScale = (this.timeScale > 0) ? this.timeScale : 1.0;
                        var dur = Math.max(1.0, jBlk.speed / tScale);
                        var half = Vars.tilesize * 0.5;
                        var now = Time.time;

                        Draw.z(Layer.blockUnder + 0.1);
                        for (var d = 0; d < 4; d++) {
                            var count = buf.indexes[d];
                            if (count <= 0) continue;
                            if (count > jBlk.capacity) count = jBlk.capacity;
                            var dx = jDirs[d][0];
                            var dy = jDirs[d][1];
                            var arr = buf.buffers[d];

                            // Draw back-to-front so newer items sit underneath older front items
                            for (var i = count - 1; i >= 0; i--) {
                                var packed = arr[i];
                                var item = Vars.content.item(BufferItemCls.item(packed));
                                if (item == null) continue;
                                var elapsed = now - BufferItemCls.time(packed);
                                if (elapsed < 0) elapsed = 0;
                                var prog = Math.min(1.0, elapsed / dur);
                                var off = -half + prog * Vars.tilesize;
                                Draw.rect(item.fullIcon, this.x + dx * off, this.y + dy * off, Vars.itemSize, Vars.itemSize);
                            }
                        }
                    }

                    if (top != null && top.found()) {
                        Draw.z(Layer.blockUnder + 0.2);
                        Draw.rect(top, this.x, this.y);
                    }
                    Draw.reset();
                }
            });
        });
    }

    Log.info("[Endustry] Initialized Pressurized Duct Logistics system.");
}

exports.setupPressureLogistics = setupPressureLogistics;

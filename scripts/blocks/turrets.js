// Turrets: Cytrophillion Turret
var helpers = require("lib/helpers");
var getBlock = helpers.getBlock;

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


exports.setupCytrophillionTurret = setupCytrophillionTurret;

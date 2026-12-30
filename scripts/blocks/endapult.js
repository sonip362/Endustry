// Endapult: early-game MassDriver with bending rails & recoil
var helpers = require("lib/helpers");
var getBlock = helpers.getBlock;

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


exports.setupEndapult = setupEndapult;

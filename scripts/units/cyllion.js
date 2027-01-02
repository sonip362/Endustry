// ==============================================================================
// Cyllion - One-Time Player-Controlled Detachable Nose Missile
// Trigger: Press [G] or click the HUD [Launch Missile] button when commanding or
// controlling armed Cyllion(s), then Right-Click a target in range to launch.
// ==============================================================================
var _spentMissiles = {};
var _spentStatus = null;
var _cyllionMissileBullet = null;
var _targetingMode = false;
var _statusMsg = "";
var _statusTimer = 0;
var _hudTable = null;
var _hudBtn = null;
var _hudCountLabel = null;
var _promptTable = null;
var _promptLabel = null;

var MISSILE_FORWARD_OFFSET = 3.5; // matches cyllion-missile.png center (0, +3.5)
var MISSILE_RANGE = 260;          // 32.5 tiles
var MISSILE_SPEED = 4.8;
var MISSILE_BLAST_RADIUS = 56;    // 7 tiles (matches reticle preview)

function ensureMissileBullet() {
    if (_cyllionMissileBullet != null) return _cyllionMissileBullet;
    var MissileBulletType = Packages.mindustry.entities.bullet.BasicBulletType;
    var Fx = Packages.mindustry.content.Fx;
    var StatusEffects = Packages.mindustry.content.StatusEffects;

    var b = new MissileBulletType(MISSILE_SPEED, 450);
    b.sprite = "endustry-cyllion-missile";
    b.width = 12;
    b.height = 12;
    b.shrinkX = 0;
    b.shrinkY = 0;
    b.lifetime = Math.ceil(MISSILE_RANGE / MISSILE_SPEED) + 12;
    b.drag = 0.0;
    b.homingPower = 0.05;
    b.homingRange = 80;
    b.splashDamage = 950;
    b.splashDamageRadius = MISSILE_BLAST_RADIUS;
    b.scaledSplashDamage = false;
    b.buildingDamageMultiplier = 1.6;
    b.status = StatusEffects.burning;
    b.statusDuration = 300;
    b.frontColor = Color.white;
    b.backColor = Color.valueOf("edb8a3");
    b.trailColor = Color.valueOf("e5c2aa");
    b.trailWidth = 2.6;
    b.trailLength = 12;
    b.trailEffect = Fx.missileTrail;
    b.trailInterval = 1.5;
    b.hitEffect = Fx.massiveExplosion;
    b.despawnEffect = Fx.massiveExplosion;
    b.hitShake = 8;
    b.hitSound = Sounds.explosion;
    b.load();
    _cyllionMissileBullet = b;
    return b;
}

function ensureSpentStatus() {
    if (_spentStatus != null) return _spentStatus;
    try {
        _spentStatus = Vars.content.statusEffect("endustry-missile-spent");
    } catch (err) { }
    return _spentStatus;
}

function isArmedCyllion(u) {
    if (u == null || u.dead || u.type == null) return false;
    if (("" + u.type.name) !== "endustry-cyllion") return false;
    if (_spentMissiles[u.id]) return false;
    var st = ensureSpentStatus();
    if (st != null && u.hasEffect(st)) return false;
    return true;
}

// Collect all armed Cyllions currently controlled OR selected in Command Mode
function getControlledArmedCyllions() {
    var list = [];
    if (Vars.player == null) return list;

    // 1. Directly controlled unit (Ctrl+Click)
    var pu = Vars.player.unit();
    if (isArmedCyllion(pu)) {
        list.push(pu);
    }

    // 2. Command Mode selected units
    try {
        var inp = Vars.control.input;
        if (inp != null && inp.selectedUnits != null && inp.selectedUnits.size > 0) {
            for (var i = 0; i < inp.selectedUnits.size; i++) {
                var su = inp.selectedUnits.get(i);
                if (isArmedCyllion(su) && su !== pu) {
                    list.push(su);
                }
            }
        }
    } catch (err) { }

    return list;
}

function launchFromUnit(u, tx, ty) {
    if (!isArmedCyllion(u) || _cyllionMissileBullet == null) return false;
    _spentMissiles[u.id] = true;
    var st = ensureSpentStatus();
    if (st != null) {
        u.apply(st, 1e9);
    }

    var mx = u.x + Angles.trnsx(u.rotation, MISSILE_FORWARD_OFFSET);
    var my = u.y + Angles.trnsy(u.rotation, MISSILE_FORWARD_OFFSET);
    var ang = Angles.angle(mx, my, tx, ty);
    var dist = Mathf.dst(mx, my, tx, ty);
    var baseLife = Math.max(10.0, _cyllionMissileBullet.lifetime);
    var lifeScale = Math.max(0.18, Math.min(1.05, (dist / MISSILE_SPEED) / baseLife));

    _cyllionMissileBullet.create(u, u.team, mx, my, ang, 1.0, lifeScale);
    Packages.mindustry.content.Fx.shootSmallSmoke.at(mx, my, ang);
    try { Sounds.missile.at(mx, my); } catch (err) { }
    return true;
}

function setStatus(msg, seconds) {
    _statusMsg = msg;
    _statusTimer = seconds;
}

function ensureMissileHud() {
    if (Vars.ui == null || Vars.ui.hudGroup == null) return;
    if (_hudTable != null && _hudTable.parent != null) return;

    var Table = Packages.arc.scene.ui.layout.Table;
    var Label = Packages.arc.scene.ui.Label;
    var TextButton = Packages.arc.scene.ui.TextButton;
    var Align = Packages.arc.util.Align;
    var Styles = Packages.mindustry.ui.Styles;
    var Tex = Packages.mindustry.gen.Tex;
    var Pal = Packages.mindustry.graphics.Pal;

    // 1. Docked flush right above the bottom-right build/block panel (desktop & mobile)
    _hudTable = new Table();
    _hudTable.setFillParent(true);
    _hudTable.touchable = Packages.arc.scene.event.Touchable.childrenOnly;
    _hudTable.align(Align.bottomRight);
    _hudTable.marginRight(4).marginBottom(Vars.mobile ? 262 : 254);

    var inner = new Table(Tex.pane);
    inner.margin(6);
    var mReg = Core.atlas.find("endustry-cyllion-missile");
    if (mReg != null && mReg.found()) {
        inner.image(mReg).size(22, 17).padRight(6);
    }

    _hudBtn = new TextButton(Vars.mobile ? "Launch" : "Launch [G]", Styles.defaultt);
    _hudBtn.clicked(run(function () {
        var armed = getControlledArmedCyllions();
        if (armed.length > 0) {
            _targetingMode = !_targetingMode;
            if (_targetingMode) {
                setStatus("", 0);
            }
        }
    }));
    inner.add(_hudBtn).height(34).padRight(6);

    _hudCountLabel = new Label("x0");
    _hudCountLabel.setColor(Color.valueOf("edb8a3"));
    inner.add(_hudCountLabel).minWidth(24);

    _hudTable.add(inner);
    _hudTable.visible = false;
    Vars.ui.hudGroup.addChild(_hudTable);

    // 2. Top-center prompt banner shown while choosing a missile target
    _promptTable = new Table();
    _promptTable.setFillParent(true);
    _promptTable.touchable = Packages.arc.scene.event.Touchable.disabled;
    _promptTable.align(Align.top);
    _promptTable.marginTop(78);

    var pBox = new Table(Tex.pane);
    pBox.margin(8);
    _promptLabel = new Label("");
    _promptLabel.setColor(Pal.accent);
    pBox.add(_promptLabel);
    _promptTable.add(pBox);
    _promptTable.visible = false;
    Vars.ui.hudGroup.addChild(_promptTable);
}

Events.on(EventType.WorldLoadEvent, cons(function (e) {
    _spentMissiles = {};
    _targetingMode = false;
    _statusMsg = "";
    _statusTimer = 0;
}));

Events.on(EventType.UnitDestroyEvent, cons(function (e) {
    if (e != null && e.unit != null) {
        delete _spentMissiles[e.unit.id];
    }
}));

Events.on(EventType.ClientLoadEvent, cons(function (e) {
    try {
        ensureMissileBullet();
        ensureSpentStatus();
        try {
            ensureMissileHud();
        } catch (err) {
            Log.err("[Endustry] Cyllion HUD error: " + err);
        }
        var unit = Vars.content.unit("endustry-cyllion");
        var full = Core.atlas.find("endustry-cyllion-full");
        if (unit != null && full != null && full.found()) {
            unit.uiIcon = full;
            unit.fullIcon = full;
        }
        Log.info("[Endustry] Initialized Cyllion detachable nose missile ([G] / HUD button + Right-Click).");
    } catch (err) {
        Log.err("[Endustry] Failed to init Cyllion missile: " + err);
    }
}));

Events.run(Packages.mindustry.game.EventType.Trigger.update, run(function () {
    if (Vars.state == null || !Vars.state.isPlaying()) {
        _targetingMode = false;
        if (_hudTable != null) _hudTable.visible = false;
        if (_promptTable != null) _promptTable.visible = false;
        return;
    }

    // Wrap ensureMissileHud safely inside Trigger.update too so HUD never crashes the game
    try {
        ensureMissileHud();
    } catch (err) {
        Log.err("[Endustry] Cyllion HUD error: " + err);
    }

    if (_statusTimer > 0) {
        _statusTimer -= Math.min(Core.graphics.getDeltaTime(), 0.05);
        if (_statusTimer <= 0) _statusMsg = "";
    }

    var armed = getControlledArmedCyllions();
    var showHud = armed.length > 0 && !Vars.state.isEditor();

    // Update bottom-right HUD button
    if (_hudTable != null) {
        _hudTable.visible = showHud;
        if (showHud) {
            _hudCountLabel.setText("x" + armed.length);
            if (Vars.mobile) {
                _hudBtn.setText(_targetingMode ? "Cancel" : "Launch");
            } else {
                _hudBtn.setText(_targetingMode ? "Cancel [G]" : "Launch [G]");
            }
        }
    }

    // Cancel targeting automatically if no armed Cyllions remain selected
    if (_targetingMode && armed.length === 0) {
        _targetingMode = false;
    }

    var KeyCode = Packages.arc.input.KeyCode;
    var inDialog = (Vars.ui != null && Vars.ui.chatfrag != null && Vars.ui.chatfrag.shown());
    var hasFocus = (Core.scene != null && Core.scene.getKeyboardFocus() != null);

    // [G] toggles missile targeting mode
    if (!inDialog && !hasFocus && Core.input.keyTap(KeyCode.g)) {
        if (armed.length > 0) {
            _targetingMode = !_targetingMode;
            setStatus("", 0);
        }
    }

    // [Esc] cancels missile targeting mode
    if (_targetingMode && Core.input.keyTap(KeyCode.escape)) {
        _targetingMode = false;
        setStatus("", 0);
    }

    // Right-click (desktop) or tap on world (mobile) fires missile(s) from armed Cyllions within range
    var overUi = (Core.scene != null && Core.scene.hasMouse());
    var fireTap = Core.input.keyTap(KeyCode.mouseRight) || (Vars.mobile && !overUi && Core.input.keyTap(KeyCode.mouseLeft));
    if (_targetingMode && fireTap) {
        var wp = Core.input.mouseWorld();
        var tx = wp.x;
        var ty = wp.y;
        var fired = 0;
        for (var i = 0; i < armed.length; i++) {
            var u = armed[i];
            if (Mathf.dst(u.x, u.y, tx, ty) <= MISSILE_RANGE) {
                if (launchFromUnit(u, tx, ty)) fired++;
            }
        }
        if (fired > 0) {
            _targetingMode = false;
            setStatus("Missile launched! (" + fired + ")", 1.4);
        } else {
            setStatus("Target is out of range!", 1.5);
        }
    }

    // Update top-center prompt banner
    if (_promptTable != null) {
        if (_targetingMode) {
            var wp2 = Core.input.mouseWorld();
            var anyInRange = false;
            for (var j = 0; j < armed.length; j++) {
                if (Mathf.dst(armed[j].x, armed[j].y, wp2.x, wp2.y) <= MISSILE_RANGE) {
                    anyInRange = true;
                    break;
                }
            }
            _promptTable.visible = true;
            if (_statusMsg !== "") {
                _promptLabel.setText(_statusMsg);
                _promptLabel.setColor(Color.valueOf("ff7043"));
            } else if (anyInRange) {
                _promptLabel.setText((Vars.mobile ? "Tap" : "Right-click") + " to launch missile (" + armed.length + " ready)" + (Vars.mobile ? "" : "  •  [G]/[Esc] cancel"));
                _promptLabel.setColor(Color.valueOf("81cbb9"));
            } else {
                _promptLabel.setText("Out of range — move cursor inside circle" + (Vars.mobile ? "" : "  •  [G]/[Esc] cancel"));
                _promptLabel.setColor(Color.valueOf("ffd711"));
            }
        } else if (_statusMsg !== "") {
            _promptTable.visible = true;
            _promptLabel.setText(_statusMsg);
            _promptLabel.setColor(Color.valueOf("edb8a3"));
        } else {
            _promptTable.visible = false;
        }
    }
}));

Events.run(Packages.mindustry.game.EventType.Trigger.draw, run(function () {
    if (Vars.state == null || !Vars.state.isPlaying()) return;
    try {
        var mReg = Core.atlas.find("endustry-cyllion-missile");
        if (mReg != null && mReg.found()) {
            Draw.z(Layer.flyingUnit + 0.02);
            Groups.unit.each(cons(function (u) {
                if (!isArmedCyllion(u)) return;
                var mx = u.x + Angles.trnsx(u.rotation, MISSILE_FORWARD_OFFSET);
                var my = u.y + Angles.trnsy(u.rotation, MISSILE_FORWARD_OFFSET);
                Draw.rect(mReg, mx, my, u.rotation - 90);
            }));
        }

        // Draw range rings + target reticle while aiming missile
        if (_targetingMode) {
            var armed = getControlledArmedCyllions();
            var wp = Core.input.mouseWorld();
            var tx = wp.x;
            var ty = wp.y;
            var anyIn = false;
            var pulse = 0.5 + 0.5 * Math.sin(Time.time * 0.14);

            Draw.z(Layer.overlayUI);
            for (var i = 0; i < armed.length; i++) {
                var u = armed[i];
                var d = Mathf.dst(u.x, u.y, tx, ty);
                var inR = d <= MISSILE_RANGE;
                if (inR) anyIn = true;

                Draw.color(inR ? Color.valueOf("edb8a3") : Color.valueOf("ffd711"), 0.28 + 0.18 * pulse);
                Lines.stroke(1.2);
                Lines.dashCircle(u.x, u.y, MISSILE_RANGE);

                if (inR) {
                    var mx = u.x + Angles.trnsx(u.rotation, MISSILE_FORWARD_OFFSET);
                    var my = u.y + Angles.trnsy(u.rotation, MISSILE_FORWARD_OFFSET);
                    Draw.color(Color.valueOf("edb8a3"), 0.55);
                    Lines.stroke(1.0);
                    Lines.dashLine(mx, my, tx, ty, Math.max(4, Math.floor(d / 10)));
                }
            }

            // Target reticle & blast radius preview at cursor
            var retCol = anyIn ? Color.valueOf("81cbb9") : Color.valueOf("ff5a36");
            Draw.color(retCol, 0.75 + 0.25 * pulse);
            Lines.stroke(1.6);
            Lines.circle(tx, ty, MISSILE_BLAST_RADIUS); // blast radius preview
            Lines.line(tx - 8, ty, tx + 8, ty);
            Lines.line(tx, ty - 8, tx, ty + 8);
        }

        Draw.reset();
    } catch (err) { }
}));

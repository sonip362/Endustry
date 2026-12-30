// Endreospore custom turquoise mining beam overlay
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


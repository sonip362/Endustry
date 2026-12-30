// Starry End void menu background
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


exports.setupEnderiaMenu = setupEnderiaMenu;

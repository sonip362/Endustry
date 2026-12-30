// Custom menu, campaign, and editor music + Enderia fog rules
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


exports.setupEnderiaMusic = setupEnderiaMusic;
exports.isEnderiaSector = isEnderiaSector;

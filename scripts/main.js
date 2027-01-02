// ==============================================================================
// Endustry - Entry Point
// ==============================================================================
var helpers = require("lib/helpers");
var music = require("audio/music");
var menu = require("ui/menu");
var loadout = require("campaign/loadout");
var coreAndWalls = require("blocks/core-and-walls");
var production = require("blocks/production");
var power = require("blocks/power");
var turrets = require("blocks/turrets");
var endapult = require("blocks/endapult");
var pressureLogistics = require("blocks/pressure-logistics");

// Event-driven modules (register their own Trigger / WorldLoadEvent listeners)
require("units/endreospore");
require("units/cyllion");
require("campaign/tutorial-pale-thresholds");
require("campaign/tutorial-cyllium-ridge");

Events.on(EventType.ClientLoadEvent, cons(function (e) {
    try {
        production.setupEndofluricPump();
        production.setupEndothermicDrill();
        power.setupEndervineGenerator();
        coreAndWalls.setupCoreEnd();
        production.setupCylliumFoundry();
        power.setupCyllivineGenerator();
        turrets.setupCytrophillionTurret();
        endapult.setupEndapult();
        production.setupEndermiteFactorizer();
        production.setupEndermiteRefactorizer();
        pressureLogistics.setupPressureLogistics();
        coreAndWalls.setupAmberWalls();
        helpers.applyCustomIcons();
        loadout.setupEnderiaLoadout();
        menu.setupEnderiaMenu();
        music.setupEnderiaMusic();
    } catch (err) {
        Log.err("[Endustry] Failed to setup custom blocks: " + err);
    }
}));

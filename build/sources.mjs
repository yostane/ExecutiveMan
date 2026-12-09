/**
 * Single source of truth for the game's script load order.
 *
 * The game is plain ES5 sharing one global scope, so order matters: a file
 * may only use, at load time, globals declared by files listed before it.
 * Both the dev server (one <script> tag per entry) and the production build
 * (one concatenated bundle) read this list. To add a source file, add it here.
 */

/**
 * Vendored, already-minified libraries. Concatenated as-is in production.
 */
export var vendorScripts = [
  "libs/polyfill.js",
  "libs/easeljs-0.8.0.min.js",
  "libs/soundjs-0.6.0.min.js",
  "libs/preload-NEXT.min.js",
];

/**
 * Levels generated from leveljson/<name><n>.json, in load order.
 * The value is the halfway point screen index (respawn point after dying
 * past the middle of the level). Each entry becomes the globals
 * <name>maps, <name>HalfwayPoint and <name>BossPoint.
 */
export var levels = {
  wasteman: 6,
  accountingman: 7,
  materialman: 8,
  visionaryman: 8,
  warehouseman: 0,
  hrman: 0,
  itman: 0,
  salesman: 0,
  demo: 0,
};

/**
 * Game source files, minified in production.
 */
export var gameScripts = [
  "objects/healthbar.js",
  "objects/death.js",
  "objects/bosspoint.js",
  "objects/door.js",
  "objects/explosivebarrel.js",
  "objects/platform.js",
  "objects/droppingplatform.js",
  "objects/disappearingplatform.js",
  "objects/rotatingplatform.js",
  "objects/bosshealthbar.js",
  "objects/bighealth.js",
  "objects/littlehealth.js",
  "objects/extralife.js",
  "objects/beam.js",
  "objects/halfwaypoint.js",
  "objects/weaponbar.js",
  "objects/healthbriefcase.js",

  "enemies/killcopy.js",
  "enemies/wasteman.js",
  "enemies/accountingman.js",
  "enemies/printerguy.js",
  "enemies/flood.js",
  "enemies/shieldguy.js",
  "enemies/copter.js",
  "enemies/phone.js",
  "enemies/filingcabinet.js",
  "enemies/warehouseman.js",
  "enemies/materialman.js",
  "enemies/wallgun.js",
  "enemies/annoyingthing.js",
  "enemies/computerguy.js",
  "enemies/sixshooter.js",
  "enemies/shootythingy.js",
  "enemies/staplerdude.js",
  "enemies/coffeecopter.js",

  "mechanics/constants.js",
  "mechanics/common.js",
  "mechanics/globals.js",
  "mechanics/loader.js",
  "mechanics/main.js",
  "mechanics/collision.js",
  "mechanics/fastCollision.js",
  "mechanics/renderer.js",
  "src/ai/GameDecisionHelper.js",
  "mechanics/player.js",
  "mechanics/titlescreen.js",
  "mechanics/pausemenu.js",
  "mechanics/showoffboss.js",
  "mechanics/bossscreen.js",
  "mechanics/soundwrapper.js",
  "mechanics/basiccollision.js",
  "mechanics/savesystem.js",
  "mechanics/optionsmenu.js",
  "mechanics/joystick.js",
  "mechanics/mainmenu.js",
  "mechanics/dialog.js",
];

# AGENTS.md

ExecutiveMan is a browser MegaMan clone written in plain ES5 JavaScript on top of CreateJS (EaselJS for rendering, SoundJS, PreloadJS). It has no package manager, no module system, no tests and no linter. Every file declares globals and runs in one shared global scope.

## Run

Serve the repo root over HTTP. Opening the files with `file://` breaks asset loading.

```sh
python3 -m http.server 8000
```

- http://localhost:8000/testindex.html loads the **unminified source** directly. Use it while developing.
- http://localhost:8000/index.html loads the committed `game.min.js` bundle.
- Query params: `?level=0|1|8` jumps straight into WasteMan, AccountingMan or VisionaryMan. `?soundoff=true` turns off all sound and `?musicoff=true` turns off music.

## Build

```sh
./compile.sh   # needs Java; uses the bundled Closure Compiler (compiler.jar)
```

`compile.sh` does two things:
1. It regenerates `levels/*level.js` from `leveljson/*.json` with `leveljson/makelevel.sh <name> <halfwayScreenIndex>`.
2. It concatenates and minifies every source file into `game.min.js`.

`levels/*.js` and `game.min.js` are generated, but both are committed. Don't edit them by hand. Edit the sources, run `./compile.sh` and commit the regenerated output. Otherwise `index.html` will serve stale code.

## Layout

| Path | Contents |
|---|---|
| `mechanics/` | Engine core: `main.js` (init, game loop `handleTick`), `renderer.js` (map loading, screen transitions, enemy spawning), `player.js`, collision (`collision.js`, `fastCollision.js`, `basiccollision.js`), menus/screens, `loader.js` (asset manifest), `soundwrapper.js`, `savesystem.js` (localStorage), `globals.js`, `constants.js` |
| `enemies/` | One constructor per enemy or boss (e.g. `Flood`, `WasteMan`) |
| `objects/` | Pickups, platforms, doors, HUD bars, etc. |
| `leveljson/` | Tiled map exports, one JSON per screen: `<boss><n>.json`, numbered from 1 |
| `levels/` | Generated JS: `<boss>maps[]`, `<boss>HalfwayPoint`, `<boss>BossPoint` |
| `libs/` | Vendored CreateJS libs and `polyfill.js`. Don't modify them |
| `images/`, `sounds/`, `songs/` | Assets. Each one must be registered in `mechanics/loader.js` |

## Adding or removing a source file

Script order matters because files rely on globals. A new `.js` file has to be registered in **both** places:
- the `--js=` list in `compile.sh`
- a `<script>` tag in `testindex.html`

## Conventions

- ES5 only: `var`, constructor functions with methods assigned on `this`, no `class`, no arrow functions, no `let`/`const`. Closure Compiler and old browsers (IE/Xbox) are targets.
- Tabs for indentation. Double-quoted strings. JSDoc-style block comments above functions.
- Entity pattern (see `enemies/flood.js`): `function Name(stage, basicCollision, x, y, ...)` builds a `createjs.SpriteSheet` from `loader.getResult("<id>")`, adds `this.animations` to the stage and exposes `this.tickActions()`, which runs every frame. It also carries fields like `damage`, `hardshell`, `watchedElements`. Screen-space x is `this.x - renderer.completedMapsWidthOffset`.
- Animation speeds are divided by the global `skipFrames`. Keep that when you add animations.
- Shared state lives in globals (`player`, `renderer`, `maps`, `bossnumber`, `gamestage`, …). Add new globals to `mechanics/globals.js` with a comment.

## Levels (Tiled)

- Each screen JSON has 5 tile layers, **in this order** because `renderer.js` reads them by index: `0` background, `1` collision, `2` kill (death tiles), `3` enemies, `4` foreground. Platforms, beams, `halfwaypoint`, `bosspoint`, `explosivebarrel` and `dialog` go in object groups, keyed by `type`.
- Map properties: `nextMapDirection` (`right`/`left`/`up`/`down`), `stitchx`, `backgroundColor`.
- Tile IDs in the enemies layer map to constructors in `renderer.initEnemies` (`mechanics/renderer.js`), e.g. 1 ShieldGuy, 2 Flood, … 97–99 pickups, 100+ bosses. To add an enemy, add a branch there.
- `BossPoint` is `screenCount - 2`. The halfway index is the second argument to `makelevel.sh` in `compile.sh`.
- After you edit level JSON, run `./compile.sh` (or at least the matching `makelevel.sh` line from inside `leveljson/`).

## Gotchas

- Boss numbers don't line up across files. `mechanics/showoffboss.js` (boss select → `maps`/music) uses 6 = warehouseman and 7 = visionaryman. `mechanics/main.js` (respawn at halfway/boss point) uses 7 and 8. Check both when you touch level selection.
- `main.js` references `visionaryManBossPoint`/`visionaryManHalfwayPoint` (capital M). The generated names are `visionarymanBossPoint`/`visionarymanHalfwayPoint`.
- No automated tests. Verify changes by playing `testindex.html` in a browser and watching the console. Then check `index.html` after `./compile.sh`.

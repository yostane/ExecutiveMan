# AGENTS.md

ExecutiveMan is a browser MegaMan clone written in plain ES5 JavaScript on top of CreateJS (EaselJS for rendering, SoundJS, PreloadJS). Vite provides the dev server and the production build, but the game itself has no module system: every file is a classic script that declares globals in one shared global scope. There are no tests and no linter.

## Run

Requires Node.js (npm).

```sh
npm install
npm run dev       # dev server, http://localhost:5173, full reload on change
```

- In dev, every source file is loaded as its own unmodified `<script>`, so stack traces point at the real files.
- Query params: `?level=0|1|8` jumps straight into WasteMan, AccountingMan or VisionaryMan. `?soundoff=true` turns off all sound and `?musicoff=true` turns off music.

## Build

```sh
npm run build     # outputs dist/
npm run preview   # serves dist/ locally
```

The build concatenates every script in load order into one classic script, minifies the game code with esbuild (target ES5) and writes `dist/assets/game-<hash>.js`. Vendored libs are concatenated as-is. `dist/` uses a relative base, so it can be deployed under any sub-path. Neither `dist/` nor the generated levels are committed.

How it works: `build/executiveman-plugin.mjs` (Vite plugin) replaces the `<!-- executiveman:scripts -->` placeholder in `index.html` with the scripts listed in `build/sources.mjs`. Don't turn the game files into ES modules there: Rolldown/strict mode would break the shared globals.

## Layout

| Path | Contents |
|---|---|
| `mechanics/` | Engine core: `main.js` (init, game loop `handleTick`), `renderer.js` (map loading, screen transitions, enemy spawning), `player.js`, collision (`collision.js`, `fastCollision.js`, `basiccollision.js`), menus/screens, `loader.js` (asset manifest), `soundwrapper.js`, `savesystem.js` (localStorage), `globals.js`, `constants.js` |
| `enemies/` | One constructor per enemy or boss (e.g. `Flood`, `WasteMan`) |
| `objects/` | Pickups, platforms, doors, HUD bars, etc. |
| `leveljson/` | Tiled map exports, one JSON per screen: `<boss><n>.json`, numbered from 1 |
| `libs/` | Vendored CreateJS libs and `polyfill.js`. Don't modify them |
| `public/` | Runtime assets (`images/`, `sounds/`, `songs/`), served at the site root, so code refers to them as `images/...`. Each one must be registered in `mechanics/loader.js` or `mechanics/soundwrapper.js` |
| `build/` | Build tooling: `sources.mjs` (script order, level list), `levels.mjs` (level generation), `executiveman-plugin.mjs` (Vite plugin) |
| `8bm.ttf` | Menu font, referenced from the CSS in `index.html` and bundled by Vite |

## Adding or removing a source file

Script order matters because files rely on globals. Register a new `.js` file in `build/sources.mjs` (`gameScripts`), and only there. A file may only use, at load time, globals from files listed before it.

## Conventions

- ES5 only: `var`, constructor functions with methods assigned on `this`, no `class`, no arrow functions, no `let`/`const`. Old browsers (IE/Xbox) are targets. The esbuild ES5 target fails the build on most newer syntax.
- Code runs in sloppy mode as classic scripts. Still declare every global; don't rely on implicit globals.
- Tabs for indentation. Double-quoted strings. JSDoc-style block comments above functions.
- Entity pattern (see `enemies/flood.js`): `function Name(stage, basicCollision, x, y, ...)` builds a `createjs.SpriteSheet` from `loader.getResult("<id>")`, adds `this.animations` to the stage and exposes `this.tickActions()`, which runs every frame. It also carries fields like `damage`, `hardshell`, `watchedElements`. Screen-space x is `this.x - renderer.completedMapsWidthOffset`.
- Animation speeds are divided by the global `skipFrames`. Keep that when you add animations.
- Shared state lives in globals (`player`, `renderer`, `maps`, `bossnumber`, `gamestage`, …). Add new globals to `mechanics/globals.js` with a comment.

## Levels (Tiled)

- Each screen JSON has 5 tile layers, **in this order** because `renderer.js` reads them by index: `0` background, `1` collision, `2` kill (death tiles), `3` enemies, `4` foreground. Platforms, beams, `halfwaypoint`, `bosspoint`, `explosivebarrel` and `dialog` go in object groups, keyed by `type`.
- Map properties: `nextMapDirection` (`right`/`left`/`up`/`down`), `stitchx`, `backgroundColor`.
- Tile IDs in the enemies layer map to constructors in `renderer.initEnemies` (`mechanics/renderer.js`), e.g. 1 ShieldGuy, 2 Flood, … 97–99 pickups, 100+ bosses. To add an enemy, add a branch there.
- Each level becomes the globals `<boss>maps[]`, `<boss>HalfwayPoint` and `<boss>BossPoint`. They are generated from `leveljson/` by `build/levels.mjs`: on the fly in dev (`/levels/<boss>level.js`) and inlined into the bundle in production. Nothing to regenerate by hand; the dev server reloads when a JSON changes.
- `BossPoint` is `screenCount - 2`. The halfway index is set per level in `levels` in `build/sources.mjs`. A new level must be added there too.

## Gotchas

- Boss numbers don't line up across files. `mechanics/showoffboss.js` (boss select → `maps`/music) uses 6 = warehouseman and 7 = visionaryman. `mechanics/main.js` (respawn at halfway/boss point) uses 7 and 8. Check both when you touch level selection.
- `main.js` references `visionaryManBossPoint`/`visionaryManHalfwayPoint` (capital M). The generated names are `visionarymanBossPoint`/`visionarymanHalfwayPoint`.
- No automated tests. Verify changes by playing `npm run dev` in a browser and watching the console. Then check `npm run build && npm run preview`.

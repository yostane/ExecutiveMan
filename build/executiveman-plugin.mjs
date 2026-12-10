/**
 * Vite plugin that loads the game as classic (non-module) scripts sharing one
 * global scope, exactly like the original <script> tags did.
 *
 * - dev:   injects one <script> per source file into index.html, serves the
 *          files untouched, generates levels/<name>level.js on the fly from
 *          leveljson/ and fully reloads the page when any of them changes.
 * - build: concatenates everything in order into one classic script,
 *          minifies the game code with esbuild (target ES5, which also rejects
 *          non-ES5 syntax) and emits it as assets/game-<hash>.js.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { transform } from "esbuild";
import { vendorScripts, levels, gameScripts } from "./sources.mjs";
import { buildLevelSource } from "./levels.mjs";

var PLACEHOLDER = "<!-- executiveman:scripts -->";
var LEVEL_URL = /^\/levels\/([a-z]+)level\.js$/;

/**
 * @param  {string} name  level name
 * @return {string}       URL path of the generated level script (no leading slash)
 */
function levelPath(name) {
  return "levels/" + name + "level.js";
}

/**
 * Ordered list of every script URL path loaded by the game in dev.
 * @return {string[]}
 */
function devScriptPaths() {
  return vendorScripts
    .concat(Object.keys(levels).map(levelPath))
    .concat(gameScripts);
}

/**
 * @param  {string} html     index.html source
 * @param  {string} scripts  HTML that replaces the placeholder
 * @return {string}
 */
function injectScripts(html, scripts) {
  if (html.indexOf(PLACEHOLDER) === -1) {
    throw new Error("index.html must contain " + PLACEHOLDER);
  }
  return html.replace(PLACEHOLDER, scripts);
}

/**
 * @return {import("vite").Plugin}
 */
export default function executiveman() {
  var root;
  var base;
  var isBuild;
  var bundleFileName;

  /**
   * @param  {string} file  path relative to the project root
   * @return {string}       file contents
   */
  function read(file) {
    return fs.readFileSync(path.join(root, file), "utf8");
  }

  /**
   * @param  {string} name  level name
   * @return {string}       generated level source
   */
  function level(name) {
    return buildLevelSource(path.join(root, "leveljson"), name, levels[name]);
  }

  return {
    name: "executiveman-classic-scripts",

    configResolved: function (config) {
      root = config.root;
      base = config.base;
      isBuild = config.command === "build";
    },

    configureServer: function (server) {
      var served = {};
      vendorScripts.concat(gameScripts).forEach(function (file) {
        served["/" + file] = file;
      });

      // Runs before Vite's own middlewares so the scripts are served
      // verbatim instead of going through the ES module pipeline.
      server.middlewares.use(function (req, res, next) {
        var url = (req.url || "").split("?")[0];
        var body;
        try {
          var levelMatch = LEVEL_URL.exec(url);
          if (
            levelMatch &&
            Object.prototype.hasOwnProperty.call(levels, levelMatch[1])
          ) {
            body = level(levelMatch[1]);
          } else if (Object.prototype.hasOwnProperty.call(served, url)) {
            body = read(served[url]);
          } else {
            return next();
          }
        } catch (e) {
          return next(e);
        }
        res.setHeader("Content-Type", "text/javascript; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache");
        res.end(body);
      });

      var watched = vendorScripts.concat(gameScripts).map(function (file) {
        return path.join(root, file);
      });
      var levelDir = path.join(root, "leveljson") + path.sep;
      server.watcher.on("change", function (file) {
        if (
          watched.indexOf(file) !== -1 ||
          (file.indexOf(levelDir) === 0 && /\.json$/.test(file))
        ) {
          server.ws.send({ type: "full-reload" });
        }
      });
    },

    buildStart: async function () {
      if (!isBuild) {
        return;
      }
      var gameSource = Object.keys(levels)
        .map(function (name) {
          return "// " + levelPath(name) + "\n" + level(name);
        })
        .concat(
          gameScripts.map(function (file) {
            return "// " + file + "\n" + read(file);
          }),
        )
        .join("\n;\n");

      // No `format` and no tree shaking: esbuild keeps the code a classic
      // script, leaves top-level names alone (they are the shared
      // globals) and drops nothing.
      var result = await transform(gameSource, {
        loader: "js",
        target: "es6",
        minify: true,
        treeShaking: false,
        legalComments: "none",
        charset: "utf8",
      });
      var warnings = result.warnings;
      warnings.forEach(function (warning) {
        this.warn(
          "esbuild: " +
            warning.text +
            (warning.location
              ? " (bundle line " + warning.location.line + ")"
              : ""),
        );
      }, this);

      var vendorSource = vendorScripts.map(read).join("\n;\n");
      var source = vendorSource + "\n;\n" + result.code;
      var hash = crypto
        .createHash("sha256")
        .update(source)
        .digest("hex")
        .slice(0, 8);
      bundleFileName = "assets/game-" + hash + ".js";
      this.emitFile({
        type: "asset",
        fileName: bundleFileName,
        source: source,
      });
    },

    transformIndexHtml: {
      // "post" so Vite does not try to bundle the classic script tag.
      order: "post",
      handler: function (html, ctx) {
        if (ctx.server) {
          return injectScripts(
            html,
            devScriptPaths()
              .map(function (file) {
                return '<script src="' + file + '"></script>';
              })
              .join("\n\t"),
          );
        }
        return injectScripts(
          html,
          '<script src="' + base + bundleFileName + '"></script>',
        );
      },
    },
  };
}

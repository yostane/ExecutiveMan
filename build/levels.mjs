/**
 * Turns the Tiled screen exports in leveljson/ into the level globals the
 * game expects (replaces the old leveljson/makelevel.sh).
 */
import fs from "node:fs";
import path from "node:path";

/**
 * Returns the screen JSON files of a level (<name>1.json, <name>2.json, ...)
 * sorted by screen number.
 * @param  {string} levelDir  absolute path of leveljson/
 * @param  {string} name      level name, e.g. "wasteman"
 * @return {string[]}         absolute file paths
 */
export function levelScreenFiles(levelDir, name) {
	var pattern = new RegExp("^" + name + "(\\d+)\\.json$");
	return fs.readdirSync(levelDir)
		.map(function(file) {
			var match = pattern.exec(file);
			return match ? { file: file, index: Number(match[1]) } : null;
		})
		.filter(Boolean)
		.sort(function(a, b) {
			return a.index - b.index;
		})
		.map(function(entry, i) {
			if (entry.index !== i + 1) {
				throw new Error("leveljson: expected " + name + (i + 1) + ".json, found " + entry.file);
			}
			return path.join(levelDir, entry.file);
		});
}

/**
 * Builds the classic-script source declaring <name>HalfwayPoint,
 * <name>BossPoint and <name>maps.
 * @param  {string} levelDir      absolute path of leveljson/
 * @param  {string} name          level name, e.g. "wasteman"
 * @param  {number} halfwayPoint  screen index of the halfway respawn point
 * @return {string}               JavaScript source
 */
export function buildLevelSource(levelDir, name, halfwayPoint) {
	var files = levelScreenFiles(levelDir, name);
	if (files.length === 0) {
		throw new Error("leveljson: no screens found for level " + name);
	}
	var screens = files.map(function(file) {
		try {
			return JSON.stringify(JSON.parse(fs.readFileSync(file, "utf8")));
		} catch (e) {
			throw new Error("leveljson: invalid JSON in " + path.basename(file) + ": " + e.message);
		}
	});
	return "var " + name + "HalfwayPoint = " + halfwayPoint + ";\n" +
		"var " + name + "BossPoint = " + (files.length - 2) + ";\n" +
		"var " + name + "maps = [\n" + screens.join(",\n") + "\n];\n";
}

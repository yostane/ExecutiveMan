import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

test("captureState snapshots solid and lethal tiles in world coordinates", () => {
  const renderer = {
    gamestage: { canvas: { width: 320, height: 240 } },
    completedMapsWidthOffset: 480,
    widthOffset: 24,
    mapcounter: 2,
    mapData: { tilewidth: 16, tileheight: 16 },
    collisionArray: [[false, false, false], [true, false, true]],
    deathCollisionArray: [[false, true, false], [false, false, false]],
    enemies: [],
    getCurrentHeightOffset: () => 32,
    getNextMapDirection: () => "right",
  };
  const context = { renderer, gameDecisionHelper: null };
  runInNewContext(
    readFileSync(new URL("../src/ai/GameDecisionHelper.js", import.meta.url), "utf8"),
    context,
  );
  const player = {
    x: 520,
    y: 32,
    animations: { spriteSheet: { _frameWidth: 16, _frameHeight: 32 } },
  };
  const state = context.gameDecisionHelper.captureState(player, {
    collisionResults: {},
  });

  assert.equal(state.level.mapIndex, 2);
  assert.equal(state.level.x, 504);
  assert.equal(state.level.y, 32);
  assert.equal(state.level.tileWidth, 16);
  assert.equal(state.level.tileHeight, 16);
  assert.equal(state.level.solid[1][0], true);
  assert.equal(state.level.solid[1][1], false);
  assert.equal(state.level.lethal[0][1], true);
  assert.equal(state.level.lethal[1][1], false);

  renderer.collisionArray[1][0] = false;
  renderer.deathCollisionArray[0][1] = false;
  assert.equal(state.level.solid[1][0], true);
  assert.equal(state.level.lethal[0][1], true);
  state.level.solid[1][2] = false;
  assert.equal(renderer.collisionArray[1][2], true);

  renderer.mapcounter = 3;
  renderer.completedMapsWidthOffset = 900;
  const nextState = context.gameDecisionHelper.captureState(player, {
    collisionResults: {},
  });
  assert.equal(nextState.level.mapIndex, 3);
  assert.equal(nextState.level.x, 924);
  assert.equal(nextState.level.lethal[0][1], false);
});

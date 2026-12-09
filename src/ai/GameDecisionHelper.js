/**
 * Decision model that drives the player instead of the keyboard/gamepad.
 * Toggled in game with the "d" key (see aiControlEnabled in globals.js).
 *
 * Every frame where the player can act, Player.tickActions() calls
 * captureState() then predictNewGameState() and uses the returned object
 * as its input actions.
 */
class GameDecisionHelper {
  /**
   * Builds a snapshot of what the model can see this frame.
   * Coordinates are world-space (same as player.x / enemy.x) unless the
   * name says screen. dx/dy are relative to the player's top-left corner.
   * @param  {Player} player       the player being driven
   * @param  {Object} gameActions  actions passed to player.tickActions (holds collisionResults)
   * @return {Object}              game state
   */
  captureState(player, gameActions) {
    var collision = gameActions.collisionResults;
    var screenWidth = renderer.gamestage.canvas.width;
    var screenHeight = renderer.gamestage.canvas.height;
    var screenLeft = renderer.completedMapsWidthOffset;
    var enemies = [];
    var enemyShots = [];

    renderer.enemies.forEach((enemy) => {
      if (
        !enemy.dead &&
        (enemy.health > 0 || typeof enemy.health === "undefined")
      ) {
        const screenX = enemy.x - screenLeft;
        if (screenX > -32 && screenX < screenWidth + 32) {
          enemies.push({
            entity: enemy, // raw object, e.g. for `instanceof Flood`
            x: enemy.x,
            y: enemy.y,
            dx: enemy.x - player.x,
            dy: enemy.y - player.y,
            width: enemy.animations.spriteSheet._frameWidth,
            height: enemy.animations.spriteSheet._frameHeight,
            health: enemy.health,
            damage: enemy.damage,
            hostile: enemy.damage > 0,
            hardshell: !!enemy.hardshell,
          });
        }
      }

      (enemy.watchedElements || []).forEach(function (shot) {
        if (!shot.disabled && typeof shot.x === "number") {
          enemyShots.push({
            x: shot.x,
            y: shot.y,
            dx: shot.x - player.x,
            dy: shot.y - player.y,
            damage: shot.damage,
          });
        }
      });
    });

    return {
      player: {
        x: player.x,
        y: player.y,
        screenX: player.x - screenLeft,
        width: player.animations.spriteSheet._frameWidth,
        height: player.animations.spriteSheet._frameHeight,
        facing: player.animations.scaleX, // 1 = right, -1 = left
        jumping: player.jumping, // true while airborne (jumping or falling)
        falling: player.falling,
        jumpspeed: player.jumpspeed, // < 0 rising, > 0 falling
        onplatform: player.onplatform,
        health: player.health,
        weapon: player.currentWeapon,
      },
      // false means a tile blocks that direction
      collision: {
        left: collision.leftmove,
        right: collision.rightmove,
        up: collision.upmove,
        down: collision.downmove,
      },
      enemies: enemies,
      enemyShots: enemyShots,
      screen: {
        width: screenWidth,
        height: screenHeight,
        nextMapDirection: renderer.getNextMapDirection(),
      },
    };
  }

  /**
   * Decides which inputs are held this frame.
   * Holding jump gives a full-height jump, releasing it early cuts the jump,
   * and jump must be released before the next jump triggers (same as a key).
   * Holding attack fires every 15 frames.
   * Placeholder policy: run right, jump over walls and incoming shots,
   * shoot hostile enemies ahead at the same height.
   * @param  {Object} state  see captureState()
   * @return {Object}        {playerLeft, playerRight, playerJump, playerAttack}
   */
  predictNewGameState(state) {
    var p = state.player;
    var onGround = !p.jumping;
    var needJump = !state.collision.right;
    var shoot = false;

    state.enemyShots.forEach(function (shot) {
      if (
        shot.dx > 0 &&
        shot.dx < 40 &&
        Math.abs(shot.dy - p.height / 2) < p.height
      ) {
        needJump = true;
      }
    });

    state.enemies.forEach(function (enemy) {
      if (
        enemy.hostile &&
        enemy.dx > 0 &&
        enemy.dx < 140 &&
        Math.abs(enemy.dy) < p.height
      ) {
        shoot = true;
      }
    });

    return {
      playerLeft: false,
      playerRight: true,
      // press when grounded, keep holding while rising for full height
      playerJump: (onGround && needJump) || (p.jumping && p.jumpspeed < 0),
      playerAttack: shoot,
    };
  }

  // https://github.com/explainers-by-googlers/decisions-api
  async load() {
    const schema = {
      expectedInputs: [{ type: "text", languages: ["en"] }],
      questions: [
        {
          id: "player_action",
          type: "choice",
          prompt:
            "Which action shall the player take to complete the level and not die?",
          options: [
            {
              label: "left",
              description: "move the character to the left",
            },
            {},
          ],
        },
        {
          id: "price_tier",
          type: "score",
          prompt: "Rate the target price tier from 0 (budget) to 3 (luxury).",
          options: [
            { label: "0", description: "Budget or inexpensive stay" },
            { label: "1", description: "Moderate or mid-range price" },
            { label: "2", description: "Upscale or premium property" },
            { label: "3", description: "Luxury or five-star resort" },
          ],
        },
      ],
    };

    const status = await DecisionModel.availability(schema);
  }
}

gameDecisionHelper = new GameDecisionHelper();

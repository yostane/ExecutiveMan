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
   * Level grids are row-major booleans: solid tiles block movement and
   * lethal tiles kill the player. Empty cells can reveal gaps in the floor.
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

      (enemy.watchedElements || []).forEach((shot) => {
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
      collision: {
        left: collision.leftmove,
        right: collision.rightmove,
        up: collision.upmove,
        down: collision.downmove,
      },
      enemies: enemies,
      enemyShots: enemyShots,
      level: {
        mapIndex: renderer.mapcounter,
        x: screenLeft + renderer.widthOffset,
        y: renderer.getCurrentHeightOffset(),
        tileWidth: renderer.mapData.tilewidth,
        tileHeight: renderer.mapData.tileheight,
        solid: renderer.collisionArray.map(function (row) {
          return row.slice();
        }),
        lethal: renderer.deathCollisionArray.map(function (row) {
          return row.slice();
        }),
      },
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
  async predictNewGameState(state) {
    const result = await this.model.decide(state);
    console.log("action:", result.action.label, result);
    return {
      playerLeft: result.action.label === "left",
      playerRight: result.action.label === "right",
      playerJump: result.action.label === "jump",
      playerAttack: result.action.label === "shoot",
    };
  }

  async load() {
    if (this.loaded) {
      return;
    }
    const schema = {
      context:
        "You are a character in a 2D video game. You can move left, right, jump, and shoot. While jumping, you can still move left or right and shoot.",
      questions: [
        {
          id: "action",
          type: "choice",
          prompt: `You must decide the best action to take at this moment in the game based on the current state of the game.`,
          options: [
            {
              label: "left",
              description: "move the character to the left",
            },
            {
              label: "right",
              description: "move the character to the right",
            },
            {
              label: "jump",
              description: "make the character jump",
            },
            {
              label: "shoot",
              description: "make the character shoot",
            },
          ],
        },
      ],
    };

    const status = await DecisionModel.availability(schema);
    console.log("decision model status:", status);
    if (status !== "available" && status !== "downloadable") {
      throw new Error("Decision model is not available or downloadable");
    }
    console.log("Loading decision model...");
    this.model = await DecisionModel.create(schema);
    this.loaded = true;
  }

  constructor() {
    console.log(window.DecisionModel);
  }
}

window.gameDecisionHelper = new GameDecisionHelper();

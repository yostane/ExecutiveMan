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

    state.enemyShots.forEach((shot) => {
      if (
        shot.dx > 0 &&
        shot.dx < 40 &&
        Math.abs(shot.dy - p.height / 2) < p.height
      ) {
        needJump = true;
      }
    });

    state.enemies.forEach((enemy) => {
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

  async load() {
    const schema = {
      questions: [
        {
          id: "player_action",
          type: "choice",
          prompt: `You are a character in a 2D video game.
          You can move left, right, jump, and shoot. While jumping, you can still move left or right and shoot.
          You must decide the best action to take at this moment in the game based on the current state of the game.`,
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
    if (status !== "available" && status !== "downloadable") {
      throw new Error("Decision model is not available or downloadable");
    }

    const model = await DecisionModel.create(schema);
    const result = await model.decide(state);

    // 3. Inspect the result object (keyed by question id)
    // {
    //   pet_friendly: {
    //     id: "pet_friendly", label: "true", confidence: 0.96,
    //     probabilities: { true: 0.98, false: 0.02 }
    //   },
    //   property_type: {
    //     id: "property_type", label: "hotel", confidence: 0.92,
    //     probabilities: {
    //       hotel: 0.94,
    //       rental: 0.03,
    //       hostel: 0.01,
    //       any: 0.02
    //     }
    //   },
    //   price_tier: {
    //     id: "price_tier", label: "0", score: 0.24, confidence: 0.76,
    //     probabilities: { "0": 0.88, "1": 0.04, "2": 0.04, "3": 0.04 }
    //   }
    // }

    // Apply confident filter selections; show suggested filter chips when ambiguous
    if (result.pet_friendly.confidence > 0.85) {
      setPetFilter(result.pet_friendly.label === "true");
    }
    if (result.property_type.confidence > 0.85) {
      setPropertyFilter(result.property_type.label, result.price_tier.score);
    } else {
      showSuggestedFilterChips(result.property_type.probabilities);
    }

    model.destroy();
  }
}

gameDecisionHelper = new GameDecisionHelper();

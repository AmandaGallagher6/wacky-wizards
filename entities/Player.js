// =====================================================================
// entities/Player.js — the wizard.
//
// "extends Entity" means a Player IS an Entity, plus extra player stuff.
// "super(...)" runs Entity's constructor first to set x, y, etc.
//
// The player never reads the keyboard itself. Each frame it is handed an
// "intent" (what the controlling person WANTS to do) and acts on it.
// That way a second player — local or online — just means a second
// Player getting intents from somewhere else.
// =====================================================================

// Every symbol id in the game: elements first, then modifiers.
function allSymbolIds() {
  return [...Object.keys(ELEMENTS), ...Object.keys(MODIFIERS)];
}

// Every symbol a spell uses (its element and all its modifiers).
function spellSymbolIds(spell) {
  return [spell.element, ...spell.modifiers, ...(spell.noEffect || [])];
}

class Player extends Entity {
  constructor(id, x, y) {
    super(x, y, CONFIG.PLAYER_RADIUS, "player");
    this.id = id;                    // e.g. "p1"; used to match intents to players
    this.speed = CONFIG.PLAYER_SPEED;
    this.canHideBehind = true; // can go behind objects in teal areas (enemies can too)
    this.behind = false;       // true = drawn underneath the map's overlays

    // ---- How the sprite looks (drawing only; never affects gameplay) ----
    this.faceLeft = false;  // which pair of columns in player.png
    this.faceBack = false;  // false = front row (toward you), true = back row
    this.moving = false;    // trying to walk this frame (picks the walking frame)
    this.walkPhase = 0;     // counts hops: 0.5 = top of the first hop, 1 = landed…
    this.walkAmount = 0;    // 0 = standing upright, 1 = full hop/tilt (eases in and out)

    // ---- Mushroom bouncing (systems/Mushrooms.js) ----
    this.bounce = null;     // the bounce in progress (plain data), or null
    this.bounceLift = 0;    // how far above the ground to draw the sprite mid-bounce
    this.ignoreZone = 0;    // the orange zone we're standing in that shouldn't trigger (0 = none)

    // ---- Health ----
    this.maxHp = CONFIG.PLAYER_MAX_HP;
    this.hp = this.maxHp;
    this.invulnerableTimer = 0; // >0 = can't be hurt (just got hit)
    this.hurtTimer = 0;         // >0 = just lost health (screen shake + flash)
    this.dead = false;
    this.staffCooldown = 0;     // seconds until the next staff swing

    // ---- Magic ----
    this.maxMana = CONFIG.PLAYER_MAX_MANA;
    this.mana = this.maxMana;
    this.manaRegen = CONFIG.MANA_REGEN; // mana per second (grows each wave)
    this.readySpell = null;  // the spell "in hand" (a SpellBuilder spell object)
    this.freshCast = false;  // true = just drawn: the next cast costs the normal price
    this.castCooldown = 0;   // seconds until the next cast is allowed
    // Active Ice shields, OUTER first. Damage hits shields[0] first.
    this.shields = [];
    // Lightning + Enlarge effects:
    this.sizeScale = 1;      // 1 = normal; bigger also means a bigger hitbox
    this.growTimer = 0;      // seconds left at the bigger size
    this.empower = 0;        // next spell's main stats get +this (0.25 = +25%)

    // Symbols this player can use (element and modifier ids). The rest
    // are earned from reward cards after each wave.
    this.unlocked = CONFIG.START_WITH_ALL_SYMBOLS
      ? allSymbolIds()
      : [...CONFIG.STARTING_SYMBOLS];
  }

  // Get hit. Shields soak up damage first (outer shield first), and
  // whatever is left comes off health. After any hit you're briefly
  // invulnerable, so a crowd can't drain you all in one instant.
  takeDamage(amount, game) {
    if (this.dead || this.invulnerableTimer > 0) return;
    this.invulnerableTimer = CONFIG.PLAYER_INVULNERABLE_TIME;

    for (const sh of this.shields) {
      if (amount <= 0) break;
      const absorbed = Math.min(sh.absorb, amount);
      sh.absorb -= absorbed;
      amount -= absorbed;
    }
    const before = this.shields.length;
    this.shields = this.shields.filter((sh) => sh.absorb > 0);
    if (this.shields.length < before) game.addText(this, "Shield broke!");

    if (amount > 0) {
      this.hp -= amount;
      this.hurtTimer = CONFIG.HURT_FLASH_TIME;
      if (this.hp <= 0) {
        this.hp = 0;
        this.dead = true;
      }
    }
  }

  // What the spell in hand costs right now: normal if it was just drawn,
  // otherwise the quick-cast price.
  currentCost() {
    if (!this.readySpell) return 0;
    return this.freshCast ? this.readySpell.cost : SpellBuilder.quickCost(this.readySpell);
  }

  // Can this player cast this spell? (Every symbol in it must be unlocked.)
  canUse(spell) {
    return spellSymbolIds(spell).every((id) => this.unlocked.includes(id));
  }

  // Grow bigger for a while (Lightning + Enlarge).
  grow(scale, duration) {
    this.sizeScale = scale;
    this.growTimer = duration;
    this.radius = CONFIG.PLAYER_RADIUS * scale; // the hitbox grows too
  }

  // Which way the sprite faces, and the walk hop. (dx, dy) is the
  // normalised movement direction.
  updateLook(dx, dy, dt) {
    // FACING: left/right picks the columns, up/down picks the row.
    // Moving straight sideways keeps the last front/back, and moving
    // straight up or down keeps the last left/right. Stopping keeps both.
    if (dx < 0) this.faceLeft = true;
    if (dx > 0) this.faceLeft = false;
    if (dy > 0) this.faceBack = false; // down the screen = toward you = front
    if (dy < 0) this.faceBack = true;

    this.moving = dx !== 0 || dy !== 0;

    // walkAmount slides toward 1 while walking and back to 0 when you
    // stop, taking WALK_STOP_EASE_TIME seconds either way. The renderer
    // multiplies the tilt and hop by it, so stopping eases upright
    // instead of snapping.
    const change = dt / CONFIG.WALK_STOP_EASE_TIME;
    if (this.moving) {
      this.walkAmount = Math.min(1, this.walkAmount + change);
      this.walkPhase += CONFIG.WALK_STEPS_PER_SECOND * dt; // one hop = +1
    } else {
      this.walkAmount = Math.max(0, this.walkAmount - change);
      if (this.walkAmount === 0) this.walkPhase = 0; // next walk starts with a fresh step
    }
  }

  // dt     = seconds since the last frame (e.g. 0.0167 at 60 FPS)
  // intent = { moveX, moveY, ... } from the InputManager
  update(dt, intent) {
    let dx = intent.moveX;
    let dy = intent.moveY;

    // DIAGONAL FIX: holding W+D gives (1, 1), which is about 1.41 long,
    // so you'd move 41% faster diagonally. Dividing by the length
    // ("normalising") makes every direction length 1.
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length > 0) {
      dx /= length;
      dy /= length;
    }

    // FRAME-RATE FIX: speed is in pixels per SECOND. Multiplying by dt
    // (seconds this frame) gives how far to move THIS frame. At 30 FPS
    // dt is twice as big as at 60 FPS, so each step is twice as long and
    // the player covers the same distance per second either way.
    // We only work out where we WANT to go; Game.moveEntity() then moves
    // us, stopping at walls (main_movement.png).
    this.wantX = dx * this.speed * dt;
    this.wantY = dy * this.speed * dt;

    this.setFacingFromVector(dx, dy);
    this.updateLook(dx, dy, dt);

    // Mana slowly comes back, up to the maximum.
    this.mana = Math.min(this.maxMana, this.mana + this.manaRegen * dt);

    // Count timers down.
    if (this.castCooldown > 0) this.castCooldown -= dt;
    if (this.staffCooldown > 0) this.staffCooldown -= dt;
    if (this.invulnerableTimer > 0) this.invulnerableTimer -= dt;
    if (this.hurtTimer > 0) this.hurtTimer -= dt;
    for (const sh of this.shields) sh.timeLeft -= dt;
    this.shields = this.shields.filter((sh) => sh.timeLeft > 0); // drop worn-off shields
    if (this.growTimer > 0) {
      this.growTimer -= dt;
      if (this.growTimer <= 0) {
        // Back to normal size.
        this.sizeScale = 1;
        this.radius = CONFIG.PLAYER_RADIUS;
      }
    }
  }
}

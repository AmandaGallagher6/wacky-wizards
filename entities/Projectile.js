// =====================================================================
// entities/Projectile.js — a spell flying through the world (Fire).
//
// It moves in a straight line at its spell's speed and disappears after
// travelling its range or leaving the arena. Hitting enemies (and
// burning / exploding) is handled in systems/Combat.js.
//
// Like every Entity, x/y is its position ON THE GROUND (its shadow).
// It's drawn floating CONFIG.PROJECTILE_HEIGHT pixels above that, which
// makes it look like it's flying in the 3/4 view and keeps y-sorting
// correct.
// =====================================================================

class Projectile extends Entity {
  // owner: the player who cast it. angle: direction in radians.
  constructor(owner, spell, angle) {
    const stats = spell.stats;
    super(owner.x, owner.y, stats.size, spell.element + "Projectile");
    this.ownerId = owner.id;
    this.element = spell.element;
    this.stats = stats;             // damage, burn, explosion (see Combat.js)
    this.angle = angle;             // the renderer points the shape this way
    this.vx = Math.cos(angle) * stats.speed;
    this.vy = Math.sin(angle) * stats.speed;
    this.travelled = 0;
    this.dead = false;              // true = remove it at the end of the frame

    // Drawing hints for the renderer.
    this.facing = null;             // projectiles don't use 8-way facing
    this.drawSize = stats.size * 2; // diameter
    this.height = CONFIG.PROJECTILE_HEIGHT;
    this.age = 0;                   // seconds since cast (for its animation)
    this.reachedEnd = false;        // true = it ran out of range (Enhance explodes)
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.travelled += this.stats.speed * dt;
    this.age += dt;

    const offArena = this.x < -50 || this.x > CONFIG.WORLD_WIDTH + 50 ||
                     this.y < -50 || this.y > CONFIG.WORLD_HEIGHT + 50;
    if (this.travelled >= this.stats.range && !offArena) this.reachedEnd = true;
    if (this.travelled >= this.stats.range || offArena) this.dead = true;
  }
}

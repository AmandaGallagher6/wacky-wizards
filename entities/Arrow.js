// =====================================================================
// entities/Arrow.js — an arrow shot by an Archer Goblin.
//
// Flies in a straight line; hurts the first player it touches (shields
// absorb it like any other hit), then disappears. Like spells, it's
// drawn floating above its shadow.
// =====================================================================

class Arrow extends Entity {
  // (x, y) = where it starts on the ground and height = how high above
  // that it flies (the archer's bow tip); default: from his feet. x, y is
  // always the arrow's TIP, so its small hitbox circle is at the tip.
  constructor(shooter, angle, x = shooter.x, y = shooter.y, height = CONFIG.PROJECTILE_HEIGHT) {
    super(x, y, 5, "arrow");
    this.damage = shooter.damage;
    this.speed = shooter.data.arrowSpeed;
    this.range = shooter.data.arrowRange;
    this.angle = angle;            // the renderer points the shape this way
    this.vx = Math.cos(angle) * this.speed;
    this.vy = Math.sin(angle) * this.speed;
    this.travelled = 0;
    this.dead = false;

    // Drawing hints for the renderer.
    this.facing = null;
    this.height = height;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.travelled += this.speed * dt;
    const offArena = this.x < -50 || this.x > CONFIG.WORLD_WIDTH + 50 ||
                     this.y < -50 || this.y > CONFIG.WORLD_HEIGHT + 50;
    if (this.travelled >= this.range || offArena) this.dead = true;
  }
}

// =====================================================================
// entities/Clone.js — a copy of a player left behind by Lightning+Split.
//
// It stands still where the player teleported FROM. The next time its
// owner casts a FIRE (projectile) spell, the clone casts the same spell
// from its own position toward the same target, for free, and then
// disappears. If it isn't used within its lifetime, it fades away.
//
// (Shield and teleport spells don't use up the clone: a shield on a
// clone that's about to vanish wouldn't do anything.)
// =====================================================================

class Clone extends Entity {
  constructor(owner, x, y, lifetime) {
    super(x, y, CONFIG.PLAYER_RADIUS, "playerClone");
    this.ownerId = owner.id;   // which player it copies
    this.id = owner.id;        // spells it casts count as the owner's
    this.facing = owner.facing;
    this.timeLeft = lifetime;
    this.dead = false;
    // Look (set by SpellCaster): enhanced art, facing, size.
    this.enhanced = false;
    this.faceLeft = false;
    this.sizeScale = 1;
  }

  update(dt) {
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) this.dead = true;
  }
}

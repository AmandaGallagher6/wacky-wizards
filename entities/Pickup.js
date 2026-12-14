// =====================================================================
// entities/Pickup.js — a drop lying on the ground: a spell scroll, a
// mana potion or a health potion. Walk over it to collect it.
//
// It bobs gently above its shadow so it stands out, and blinks during
// its last few seconds before it disappears.
// =====================================================================

// kind → which entry in ASSETS draws it
const PICKUP_VISUALS = {
  spell: "pickupSpell",
  mana: "pickupMana",
  heal: "pickupHeal",
};

class Pickup extends Entity {
  // symbolId: for spell scrolls, which symbol it teaches.
  constructor(kind, x, y, lifetime = DROPS.lifetime, symbolId = null) {
    super(x, y, 12, PICKUP_VISUALS[kind]);
    this.kind = kind;            // "spell", "mana" or "heal"
    this.symbolId = symbolId;
    this.timeLeft = lifetime;
    // Scrolls show which symbol they teach, e.g. "SCROLL: ICE".
    if (symbolId) this.label = "SCROLL: " + (ELEMENTS[symbolId] || MODIFIERS[symbolId]).name.toUpperCase();
    this.age = 0;
    this.dead = false;
    this.facing = null;          // no facing arrow
    this.height = 12;            // floats a little above the ground
  }

  update(dt) {
    this.age += dt;
    this.timeLeft -= dt;
    this.height = 12 + Math.sin(this.age * 4) * 4; // gentle bob
    if (this.timeLeft <= 0) this.dead = true;
  }

  // True during the last 3 seconds, on alternating moments (for blinking).
  get blinkingOff() {
    return this.timeLeft < 3 && Math.floor(this.timeLeft * 6) % 2 === 0;
  }
}

// =====================================================================
// data/elements.js — the spell ELEMENTS (every spell has exactly one).
//
// The key on the left ("fire") is the element's id. It's used
// everywhere in code and as the name of its drawing template, so don't
// change an id once you've recorded templates for it.
//
// To add a new element: add an entry here, record templates for it in
// the template recorder (title screen → T), and say in modifiers.js what
// each modifier does to it.
//
//   name          shown to the player
//   short         a few words for the symbol legend next to the canvas
//   description   shown to the player
//   baseCost      mana cost before modifiers
//   delivery      HOW the spell works:
//                   "projectile" flies toward the mouse cursor
//                   "shield"     surrounds the player
//                   "teleport"   moves the player toward the mouse cursor
//   empowerStats  which stats an "empowered" cast boosts (see Enlarge
//                 on Lightning in modifiers.js)
//   stats         the numbers modifiers can change. Each delivery type
//                 uses its own stats.
// =====================================================================

const ELEMENTS = {
  fire: {
    name: "Fire",
    short: "Fireball that burns",   // shown in the symbol legend
    description: "Fireball that sets enemies on fire.",
    baseCost: 10,
    delivery: "projectile",
    empowerStats: ["damage", "burnDps"],
    stats: {
      damage: 12,          // on hit
      burnDps: 4,          // burn damage per second afterwards
      burnDuration: 3,     // seconds
      size: 12,            // radius in pixels
      speed: 500,          // pixels per second
      range: 700,          // pixels before it fizzles out
      count: 1,            // how many projectiles
      spreadDegrees: 10,   // angle between projectiles when count > 1
      // Explosion on hit (Enhance turns it on by setting a radius > 0).
      explosionRadius: 0,          // pixels around the hit; 0 = no explosion
      explosionDamageFactor: 0.5,  // nearby enemies take 50% of the hit damage
      explosionScale: 1,           // the blast's size multiplier (Enlarge: 1.5)
    },
  },
  ice: {
    name: "Ice",
    short: "Shield around you",
    description: "Shield around you that absorbs damage and slows enemies that touch it.",
    baseCost: 15,
    delivery: "shield",
    empowerStats: ["absorb"],
    stats: {
      absorb: 30,          // damage it blocks before breaking
      duration: 5,         // seconds
      radius: 50,          // pixels
      slowAmount: 0.4,     // 0.4 = enemies touching it move 40% slower
      // A second, smaller shield inside the first (Split turns it on).
      innerShield: false,
      innerSizeFactor: 0.6,      // 60% of the outer shield's radius
      innerAbsorbFactor: 0.5,    // absorbs half as much
      innerDurationFactor: 2,    // lasts twice as long
    },
  },
  lightning: {
    name: "Lightning",
    short: "Teleport to the cursor",
    description: "Teleport toward the mouse cursor.",
    baseCost: 12,
    delivery: "teleport",
    empowerStats: ["range"],
    stats: {
      range: 250,          // maximum teleport distance in pixels
      // Split: leave a clone where you teleported from.
      clone: false,
      cloneLifetime: 8,    // seconds before an unused clone fades
      // Enlarge: grow bigger for a while, and empower your next spell.
      growScale: 1,        // 1 = normal size, 1.25 = 25% bigger
      growDuration: 5,     // seconds
      empowerNext: 0,      // 0.25 = next spell's main stats +25%
    },
  },
};

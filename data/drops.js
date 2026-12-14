// =====================================================================
// data/drops.js — what defeated enemies sometimes leave behind.
//
// Each enemy type has its own drop chance (dropChance in enemies.js).
// When something drops, WHAT it is depends on how you're doing:
//   • low on health  → a HEALTH potion
//   • low on mana    → a MANA potion
//   • otherwise      → a random pick by the weights below (a SPELL
//                      SCROLL only while you still have symbols to unlock)
// Plus two guarantees (below): at least one scroll every wave, and Ice
// no later than wave 2.
// Being low also makes drops more likely (lowChanceMultiplier).
//
// Walk over a drop to pick it up. It disappears after `lifetime`.
// =====================================================================

const DROPS = {
  lowThreshold: 0.35,       // "low" = below 35% of the maximum
  lowChanceMultiplier: 2,   // drop chance x2 while you're low on health or mana

  // How likely each kind is when you're NOT low on anything.
  weights: { spell: 1, mana: 1.5, heal: 1 },

  // Spell scrolls per wave: never more than this many (at least one is
  // guaranteed — see below), so they stay special.
  maxScrollsPerWave: 2,

  // The guaranteed scroll drops DURING the fight: at the start of each
  // wave, a random kill between these two points (as a fraction of the
  // wave's enemies) is chosen. When you reach it, a scroll drops if none
  // has yet. (If that somehow can't happen, the wave's last enemy drops it.)
  midFightScrollFrom: 0.25,
  midFightScrollTo: 0.7,
  midFightScrollLifetime: 30, // seconds it stays on the ground

  healAmount: 30,           // health potion
  manaAmount: 40,           // mana potion

  lifetime: 12,             // seconds before a drop vanishes (blinks for the last 3)

  // ---- Guarantees ----
  // At least one spell scroll per wave: if none has dropped by the time
  // the wave's last enemy dies, that enemy drops one, lasting this long.
  guaranteedLifetime: 60,
  // This symbol is guaranteed by this wave: from then on, while it's
  // still locked, every new scroll is this symbol. (Ice before wave 3.)
  guaranteedSymbol: "ice",
  guaranteedSymbolByWave: 2,
  // This symbol is saved for LAST: it only drops once every other symbol
  // is unlocked, and never before this wave.
  lastSymbol: "lightning",
  lastSymbolEarliestWave: 5,
  pickupRange: 10,          // extra pixels of reach when walking over one
};

// =====================================================================
// data/enemies.js — every enemy type and its numbers.
//
// To add an enemy: add an entry here and a matching look in assets.js.
// Wave files refer to enemies by their id ("goblin").
//
// Shared fields:
//   name           shown in labels
//   visual         which entry in ASSETS to draw with
//   behavior       how it moves and attacks:
//                    "chase"  — walk straight at you and hit you up close
//                    "ranged" — keep its distance and shoot arrows
//                    "ambush" — vanish, reappear behind you, strike,
//                               then teleport away
//   hp             health
//   speed          pixels per second
//   radius         size of its collision footprint
//   damage         per hit (or per arrow)
//   attackRange    how close (gap between edges, pixels) it must be to hit
//                  — for "ranged", the furthest it will shoot from
//   attackCooldown seconds between attacks
//   windup         seconds of warning before an attack
//   dropChance     0–1 chance to drop a pickup when defeated (see drops.js)
//   manaDropAmount (optional) mana in ITS mana potions (default: drops.js)
//   manaDropWeight (optional) how much more likely its drops are mana (x)
//   hitWidth, hitHeight  the size of its BODY as drawn (pixels, a box
//                  standing on its feet, measured from its art). Spells
//                  hit it where they look like they touch it on screen.
// =====================================================================

// How enemies move as a group (all enemy types).
const ENEMY_GROUP = {
  // Spacing: enemies gently push apart once the gap between their edges
  // is smaller than spacingGap, faster the closer they are (up to
  // spacingSpeed pixels per second). Walls still stop them. (They can
  // never overlap at all: that hard rule is in Combat.separate.)
  spacingGap: 18,
  spacingSpeed: 70,

  // Melee enemies (goblin, brute): only maxAttackers may attack a player
  // at once. Each attacker gets its own spot in a ring of ringSlots spots
  // around the player (left, right, behind...). The rest wait, circling
  // at about waitRadius pixels, until an attacker dies or wanders off
  // (further than attackerLeash), freeing a place.
  maxAttackers: 3,
  ringSlots: 8,
  waitRadius: 120,
  circleSpeed: 0.6,      // how fast waiting enemies move around (radians/second)
  attackerLeash: 400,

  // Archers pick a spot at their preferredRange with a clear line of
  // sight to the player (no red in between), at least archerSpacing
  // pixels from other archers' spots, and pick again every
  // archerRepickTime seconds (or when the spot stops working).
  archerSpacing: 160,
  archerRepickTime: 1.5,

  // Sneaky goblins appear on the side of the player with the fewest
  // enemies within sneakCrowdRadius (ties: behind the player, as before).
  sneakCrowdRadius: 350,

  // Awareness. Enemies start out ROAMING: wandering around their spawn
  // point (within roamRadius, at roamSpeed of their normal speed,
  // pausing roamPauseMin–roamPauseMax seconds between walks). They start
  // CHASING when a player comes within aggroRange or hurts them, and
  // then alert every roaming enemy within alertRadius. A chasing enemy
  // gives up (back to roaming, wherever it is) after the player has been
  // further than giveUpDistance for giveUpTime seconds.
  aggroRange: 500,
  alertRadius: 400,
  giveUpDistance: 900,
  giveUpTime: 5,
  roamRadius: 250,
  roamSpeed: 0.5,
  roamPauseMin: 1,
  roamPauseMax: 3,

  // Performance. Only enemies within drawMargin map pixels of the camera
  // view are drawn (and shaded / animated); the rest still exist and act.
  // Enemies further than farDistance from the player think (decide where
  // to go, count down their timers) only farThinkRate times a second,
  // but still move smoothly every frame in between.
  drawMargin: 100,
  farDistance: 1200,
  farThinkRate: 5,
};

const ENEMIES = {
  goblin: {
    name: "Goblin",
    visual: "goblin",
    behavior: "chase",
    hp: 30,
    speed: 110,
    radius: 14,
    damage: 8,
    attackRange: 8,
    attackCooldown: 1.0,
    windup: 0.4,
    dropChance: 0.15,    // chance to drop something when defeated
    hitWidth: 40, hitHeight: 74,
  },
  brute: {
    name: "Brute",
    visual: "brute",
    behavior: "chase",
    hp: 90,
    speed: 60,
    radius: 22,
    damage: 20,
    attackRange: 10,
    attackCooldown: 1.8,
    windup: 0.6,
    dropChance: 0.5,     // chance to drop something when defeated
    manaDropAmount: 70,   // its mana potions are bigger than normal
    manaDropWeight: 2,     // and mana is 2x as likely among its drops
    hitWidth: 90, hitHeight: 129,
  },
  archer: {
    name: "Archer Goblin",
    visual: "archerGoblin",
    behavior: "ranged",
    hp: 20,
    speed: 90,
    radius: 13,
    damage: 6,             // per arrow
    attackRange: 450,      // shoots when you're closer than this
    attackCooldown: 2.2,
    windup: 0.8,           // the aiming line shows during the last 0.4s
    dropChance: 0.4,     // chance to drop something when defeated
    manaDropAmount: 60,   // its mana potions are bigger than normal
    manaDropWeight: 2,     // and mana is 2x as likely among its drops
    // Ranged-only:
    preferredRange: 300,   // tries to stay about this far from you
    arrowSpeed: 330,       // pixels per second
    arrowRange: 550,       // how far an arrow flies
    hitWidth: 34, hitHeight: 88,
  },
  sneak: {
    name: "Sneaky Goblin",
    visual: "sneakGoblin",
    behavior: "ambush",
    hp: 22,
    speed: 120,
    radius: 13,
    damage: 12,
    attackRange: 24,       // it only hits if you're still this close when it strikes
    attackCooldown: 4.5,   // seconds of lurking between ambushes
    windup: 0.35,          // pause after appearing, before striking
    dropChance: 0.45,    // chance to drop something when defeated
    manaDropAmount: 60,   // its mana potions are bigger than normal
    manaDropWeight: 2,     // and mana is 2x as likely among its drops
    // Ambush-only:
    telegraph: 0.7,        // seconds the "!!" marker shows before it appears
    lurkDistance: 340,     // hangs back about this far from you
    behindDistance: 12,    // gap (pixels) between you and it when it appears behind you
    hitWidth: 42, hitHeight: 95,
  },
};

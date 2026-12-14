// =====================================================================
// data/waves.js — the waves of enemies, and the breaks between them.
//
// A run goes:  BREAK → WAVE 1 → BREAK → WAVE 2 → BREAK → ...
// Each break is shorter than the last. A wave ends when every enemy in
// it has spawned AND been defeated. The game is endless: after the last
// wave in the list, that wave repeats, a little harder each time.
// =====================================================================

const WAVE_SETTINGS = {
  // ---- Breaks ----
  firstBreak: 45,      // seconds before wave 1
  breakDecrease: 3,    // each break is this many seconds shorter...
  minBreak: 10,        // ...but never shorter than this

  // ---- Messages ----
  incomingWarning: 5,  // show "WAVE X INCOMING" for the last N seconds of a break
  bannerTime: 2.5,     // seconds the "WAVE X" / "WAVE CLEARED" banners stay up

  // ---- Difficulty growth (applies to EVERY wave after wave 1) ----
  hpPerWave: 0.08,         // enemies get +8% health per wave (wave 5 = +32%)
  damagePerWave: 0.05,     // and +5% damage per wave (wave 5 = +20%)

  // ---- After the last wave in the list (endless mode) ----
  // Each wave past the end repeats the last wave with more enemies:
  extraCountPerWave: 0.25, // +25% more enemies per extra wave

  // ---- Growing stronger ----
  manaPerWaveCleared: 25,  // max mana goes up this much after each cleared wave...
  maxManaCap: 500,         // ...up to this limit
  regenPerWaveCleared: 1,  // and mana regenerates this much faster (per second)

  // ---- Finding the enemies ----
  spawnScatter: 60,        // enemies appear up to this far from their spawn point
  // Most enemies start out roaming. In later waves a growing share start
  // already chasing you: wave 1 none, then +chaseSharePerWave each wave,
  // up to chaseShareMax (0.1 = 10%).
  chaseSharePerWave: 0.1,
  chaseShareMax: 0.7,
  // If stallTime seconds pass in a wave with nobody chasing you and
  // nobody defeated, every enemy left starts chasing (so the wave can end).
  stallTime: 40,
};

// Where wave enemies appear: spawn points spread around the map (map
// pixels; picked so they're open ground, reachable, far apart, away from
// the start and the mushrooms). Each enemy appears at one the player
// can't see right now (if there is one), scattered up to spawnScatter
// pixels, and roams around there until it notices the player.
const SPAWN_POINTS = [
  { x: 2620, y: 1852 },
  { x: 1828, y: 676 },
  { x: 748,  y: 988 },
  { x: 1612, y: 1708 },
  { x: 2092, y: 1276 },
  { x: 1060, y: 1420 },
  { x: 2188, y: 1732 },
  { x: 1228, y: 1900 },
];

// Each wave is a list of GROUPS. A group spawns `count` enemies of one
// type, one every `interval` seconds, starting `delay` seconds into the
// wave, each at a spawn point (above).
const WAVES = [
  // Wave 1: a gentle start.
  { groups: [
    { enemy: "goblin", count: 5, interval: 1.5, delay: 0 },
  ] },
  // Wave 2: more goblins.
  { groups: [
    { enemy: "goblin", count: 8, interval: 1.0, delay: 0 },
  ] },
  // Wave 3: the first ARCHERS and the first brute.
  { groups: [
    { enemy: "goblin", count: 7, interval: 1.0, delay: 0 },
    { enemy: "archer", count: 2, interval: 2,   delay: 3 },
    { enemy: "brute",  count: 1, interval: 0,   delay: 6 },
  ] },
  // Wave 4: the first SNEAKY GOBLIN.
  { groups: [
    { enemy: "goblin", count: 10, interval: 0.8, delay: 0 },
    { enemy: "archer", count: 3,  interval: 2,   delay: 2 },
    { enemy: "sneak",  count: 1,  interval: 0,   delay: 5 },
    { enemy: "brute",  count: 2,  interval: 4,   delay: 4 },
  ] },
  // Wave 5: two packs of goblins, archers, sneaks and brutes.
  { groups: [
    { enemy: "goblin", count: 6, interval: 0.7, delay: 0 },
    { enemy: "goblin", count: 6, interval: 0.7, delay: 0 },
    { enemy: "archer", count: 3, interval: 1.5, delay: 3 },
    { enemy: "sneak",  count: 2, interval: 4,   delay: 5 },
    { enemy: "brute",  count: 3, interval: 3,   delay: 6 },
  ] },
  // Wave 6
  { groups: [
    { enemy: "goblin", count: 14, interval: 0.6, delay: 0 },
    { enemy: "archer", count: 4,  interval: 1.5, delay: 2 },
    { enemy: "sneak",  count: 3,  interval: 3,   delay: 4 },
    { enemy: "brute",  count: 3,  interval: 2.5, delay: 3 },
  ] },
  // Wave 7
  { groups: [
    { enemy: "goblin", count: 16, interval: 0.5, delay: 0 },
    { enemy: "archer", count: 6,  interval: 1.2, delay: 1 },
    { enemy: "sneak",  count: 4,  interval: 2.5, delay: 3 },
    { enemy: "brute",  count: 5,  interval: 2,   delay: 2 },
  ] },
  // Wave 8: everything at once. Repeats (harder each time) after this.
  { groups: [
    { enemy: "brute",  count: 8,  interval: 1.5, delay: 0 },
    { enemy: "goblin", count: 12, interval: 0.6, delay: 3 },
    { enemy: "archer", count: 6,  interval: 1,   delay: 2 },
    { enemy: "sneak",  count: 5,  interval: 2,   delay: 4 },
  ] },
];

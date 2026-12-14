// =====================================================================
// data/modifiers.js — MODIFIER symbols (zero or more per spell).
//
// Same rules as elements.js: the key ("enlarge") is the id, used as the
// template name, so keep it stable once you've recorded templates.
//
//   short    a few words for the symbol legend next to the canvas
//   cost     extra mana (see "MANA COST" below)
//   effects  what this modifier does, PER ELEMENT. Two kinds of change:
//              multiply: { size: 1.5 }   → size becomes 1.5x bigger
//              set:      { clone: true } → clone becomes true
//            One effect can use both. The stat names must match the
//            element's stats in elements.js. If an element isn't listed,
//            the modifier has NO EFFECT on it: the spell still works,
//            the modifier is marked "no effect" and you aren't charged.
//
// USING THE SAME MODIFIER TWICE (e.g. Enlarge + Enlarge):
//   "multiply" effects stack with diminishing returns. Each extra copy
//   gives CONFIG.REPEAT_EFFECT_FACTOR (0.5) of the previous change:
//   Enlarge x1 = 1.5x, x2 = 1.5 * 1.25, x3 = ... * 1.125.
//   "set" effects can't stack: a second Split adds nothing.
//
// MANA COST = element base cost + modifier costs, where each extra
//   modifier costs 25% more than the one before (CONFIG.MODIFIER_COST_STEP).
//   The cheapest modifier counts first, so drawing order never matters.
// =====================================================================

const MODIFIERS = {
  enlarge: {
    name: "Enlarge",
    short: "Bigger (lightning: grow)",  // shown in the symbol legend
    description: "Bigger fireball, bigger shield. Lightning: shorter jump, but you grow and your next spell is stronger.",
    cost: 5,
    effects: {
      fire:      { multiply: { size: 1.5, explosionScale: 1.5 } }, // bigger explosion too
      ice:       { multiply: { radius: 1.5 } },
      lightning: {
        multiply: { range: 0.7 },                 // teleport 30% shorter
        set: { growScale: 1.25, empowerNext: 0.25 }, // grow 25%, next spell +25%
      },
    },
  },
  enhance: {
    name: "Enhance",
    short: "Stronger (fire explodes)",
    description: "Stronger: fire damage (and it explodes on hit), shield strength, teleport distance.",
    cost: 8,
    effects: {
      fire:      { multiply: { damage: 1.5, burnDps: 1.5 },
                   set: { explosionRadius: 60 } },      // and explodes on hit
      ice:       { multiply: { absorb: 1.5 } },
      lightning: { multiply: { range: 1.5 } },    // teleport 50% farther
    },
  },
  split: {
    name: "Split",
    short: "Doubles up (3 shots / 2 shields / clone)",
    description: "Fire: 3 projectiles. Ice: a second, longer-lasting inner shield. Lightning: leaves a clone that copies your next fire spell.",
    cost: 10,
    effects: {
      fire:      { set: { count: 3 } },
      ice:       { set: { innerShield: true } },
      lightning: { set: { clone: true } },
    },
  },
};

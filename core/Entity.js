// =====================================================================
// core/Entity.js — the base class for anything that exists in the world
// (players now; enemies and spells later).
//
// A "class" is a blueprint. `new Entity(...)` builds one object from it.
// Later, Player and Enemy will "extend" Entity: they get everything
// written here for free and add their own extras.
//
// IMPORTANT IDEA: x, y is the point at the entity's FEET (where it
// touches the ground), not the middle of its picture. In a top-down 3/4
// view, the feet decide who stands in front of whom (y-sorting) and
// where collisions happen, so tall art can overlap things behind it.
//
// Entities only hold plain data (numbers and strings). That keeps the
// game state easy to save or send over a network later.
// =====================================================================

// The 8 facing directions, in the order of their angles: starting at
// "E" (pointing right) and going clockwise (because y grows DOWNWARD
// on screens, angles go clockwise in p5).
const DIRECTIONS_8 = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];

class Entity {
  constructor(x, y, radius, visual) {
    this.x = x;             // feet position
    this.y = y;
    this.radius = radius;   // collision footprint size
    this.visual = visual;   // which entry in ASSETS to draw with
    this.facing = "S";      // which of the 8 directions it faces
  }

  // Turn a movement direction (dx, dy) into one of the 8 facing names.
  // Leaves facing unchanged if the entity isn't moving.
  setFacingFromVector(dx, dy) {
    if (dx === 0 && dy === 0) return;
    // Math.atan2 gives the angle of the vector in radians (-PI..PI).
    const angle = Math.atan2(dy, dx);
    // Each direction covers 1/8 of a full circle (2*PI / 8).
    // Rounding to the nearest slice picks the closest direction.
    const slice = Math.round(angle / (Math.PI / 4));
    // "% 8" wraps negative slices around (e.g. -1 becomes 7 = "NE").
    this.facing = DIRECTIONS_8[(slice + 8) % 8];
  }
}

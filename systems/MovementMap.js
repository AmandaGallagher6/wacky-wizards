// =====================================================================
// systems/MovementMap.js — where things can walk, read from
// main_movement.png.
//
// Reading pixels from an image is slow, so it's done ONCE at load: every
// pixel becomes one number in a big list (a "Uint8Array", one byte per
// pixel). After that, "what's under this point?" is instant.
//
// Legend (colours in CONFIG.MOVEMENT_LEGEND):
//   green  WALK            walkable
//   red    BLOCKED         walls, water, cliffs
//   blue   STAIRS          only entered/left through pink
//   pink   STAIR_ENTRANCE  the ends of each staircase
//   yellow MUSHROOM        bouncy mushroom tops (only reached by bouncing)
//   orange BOUNCE          bounce trigger zones (walkable; step E)
// Anti-aliased edge pixels snap to the nearest legend colour, and any
// pixel that's see-through in main_ground.png (or in the movement map)
// is BLOCKED.
//
// It also reads main_depth.png, where only two colours matter:
//   teal   BEHIND        walkable area behind an object: walkable even where
//                        the movement map is red, and used for drawing
//   purple STAIRS_BEHIND the right staircase passing UNDER the log. In the
//                        movement map that's green (the walkway on top of
//                        the log), so whether you're on the stairs or on
//                        the walkway depends on your "on stairs" state.
//
// THE "ON STAIRS" STATE (entity.onStairs):
//   • You're on the stairs while on blue, and you STAY on them while
//     going through purple (under the log).
//   • Blue is entered only from pink (or from more stairs).
//   • While on the stairs you can only move onto blue, pink or purple:
//     no stepping off sideways. Pink takes you off the stairs.
// =====================================================================

const DEPTH = { NONE: 0, BEHIND: 1, STAIRS_BEHIND: 2 };

const TERRAIN = {
  BLOCKED: 0,
  WALK: 1,
  STAIRS: 2,
  STAIR_ENTRANCE: 3,
  MUSHROOM: 4,
  BOUNCE: 5,
};
const TERRAIN_NAMES = ["blocked", "walk", "stairs", "stair entrance", "mushroom", "bounce zone"];

class MovementMap {
  // movementImg, groundImg, depthImg, overlayImg: p5.Images of the same size.
  constructor(movementImg, groundImg, depthImg, overlayImg) {
    this.width = movementImg.width;
    this.height = movementImg.height;
    this.codes = new Uint8Array(this.width * this.height);
    this.depth = new Uint8Array(this.width * this.height);
    this.overlay = new Uint8Array(this.width * this.height); // 1 = an overlay covers this pixel
    this.offMap = new Uint8Array(this.width * this.height);  // 1 = see-through in the map art
    this.build(movementImg, groundImg);
    // The mushroom tops as painted (kept before teal can change them: the
    // bouncing in step E lands on these).
    this.mushroomMask = this.codes.map((c) => (c === TERRAIN.MUSHROOM ? 1 : 0));
    if (depthImg) {
      this.buildDepth(depthImg);
      this.tealIsWalkable();
    }
    if (overlayImg) this.buildOverlayMask(overlayImg);
  }

  // Which pixels main_overlays.png covers (anything not see-through).
  buildOverlayMask(overlayImg) {
    overlayImg.loadPixels();
    const op = overlayImg.pixels;
    for (let i = 0, k = 3; i < this.overlay.length; i++, k += 4) {
      if (op[k] >= 128) this.overlay[i] = 1;
    }
  }

  // ---------------- shading from main_shadows.png ----------------
  //
  // The shadow layer is kept as its raw pixels (read once) so we can ask
  // "how much shade is at this spot?" every frame without get().
  setShadowLayer(shadowImg) {
    shadowImg.loadPixels();
    this.shadowPixels = shadowImg.pixels; // 4 numbers per pixel: r, g, b, alpha
  }

  // How a character standing at (x, y) should be tinted, as a MULTIPLY
  // colour: 255 = unchanged, lower = darker. A shadow pixel of colour c
  // and opacity a darkens each channel to 255 - a·(255 - c), exactly like
  // the map's own multiplied shadow. Also returns that pixel's opacity
  // (0–255), used to fade the player's own shadow.
  shadeAt(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (!this.shadowPixels || x < 0 || y < 0 || x >= this.width || y >= this.height) {
      return { r: 255, g: 255, b: 255, a: 0 };
    }
    const k = (y * this.width + x) * 4;
    const sp = this.shadowPixels;
    const a = sp[k + 3] / 255;
    return {
      r: 255 - a * (255 - sp[k]),
      g: 255 - a * (255 - sp[k + 1]),
      b: 255 - a * (255 - sp[k + 2]),
      a: sp[k + 3],
    };
  }

  overlayAt(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    return this.overlay[y * this.width + x] === 1;
  }

  // ---------------- behind objects ----------------
  //
  // entity.behind = true means "drawn underneath the overlays".
  //
  // TEAL: you only go behind if you step into teal from plain green
  // ground (not orange, not purple, not stairs) at a spot the overlay
  // doesn't cover yet: i.e. you were in teal BEFORE reaching the object.
  // Walking straight into the overlay's area from outside teal keeps you
  // in front. Once behind, you stay behind until you leave teal.
  // Only entities with canHideBehind (the player and enemies) do this;
  // anything else passes through teal normally.
  //
  // PURPLE: behind the log only while on the stairs (onStairs).
  updateBehind(entity) {
    const x = entity.x, y = entity.y;
    const depth = this.depthAt(x, y);
    const inTeal = depth === DEPTH.BEHIND;

    if (!inTeal || !entity.canHideBehind) {
      entity.behindTeal = false;
    } else if (!entity.wasInTeal) {
      // Just stepped into teal this frame. Characters move several pixels
      // per frame, and the strip of teal before an overlay can be thinner
      // than that, so trace the path we moved along, pixel by pixel, to
      // find the FIRST teal pixel we crossed and what was just before it.
      entity.behindTeal = this.enteredTealBehind(entity, x, y);
    } // (else: still in teal — keep whatever it was)
    const behindLog = !!entity.onStairs && depth === DEPTH.STAIRS_BEHIND;
    entity.behind = entity.behindTeal || behindLog;

    // Remember this frame's spot for next time.
    entity.wasInTeal = inTeal;
    entity.lastX = x;
    entity.lastY = y;
    entity.lastOnStairs = !!entity.onStairs;
  }

  // Walking from (lastX, lastY) to (x, y) took us into teal. Did we get
  // there from plain green ground, at a teal pixel the overlay doesn't
  // cover? (That's "in teal before reaching the object" → behind.)
  enteredTealBehind(entity, x, y) {
    if (entity.lastX === undefined || entity.lastOnStairs) return false; // placed here, or came off the stairs
    const dist = Math.hypot(x - entity.lastX, y - entity.lastY);
    const steps = Math.max(1, Math.ceil(dist)); // one sample per pixel
    let px = entity.lastX, py = entity.lastY;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = entity.lastX + (x - entity.lastX) * t;
      const sy = entity.lastY + (y - entity.lastY) * t;
      if (this.depthAt(sx, sy) === DEPTH.BEHIND) {
        // (px, py) is the last point before teal: was it plain green?
        const fromPlainGround = this.codeAt(px, py) === TERRAIN.WALK &&
          this.depthAt(px, py) === DEPTH.NONE;
        return fromPlainGround && !this.overlayAt(sx, sy);
      }
      px = sx;
      py = sy;
    }
    return false;
  }

  // main_depth.png → DEPTH codes. It also contains the movement colours;
  // those (and anything else) snap to NONE.
  buildDepth(depthImg) {
    depthImg.loadPixels();
    const dp = depthImg.pixels;
    const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const legend = [
      { code: DEPTH.BEHIND, rgb: toRgb(CONFIG.DEPTH_LEGEND.BEHIND) },
      { code: DEPTH.STAIRS_BEHIND, rgb: toRgb(CONFIG.DEPTH_LEGEND.STAIRS_BEHIND) },
      ...Object.values(CONFIG.MOVEMENT_LEGEND).map((hex) => ({ code: DEPTH.NONE, rgb: toRgb(hex) })),
    ];
    const cache = new Map();
    for (let i = 0, k = 0; i < this.depth.length; i++, k += 4) {
      if (dp[k + 3] < 128) continue; // see-through = NONE (already 0)
      const key = (dp[k] << 16) | (dp[k + 1] << 8) | dp[k + 2];
      let code = cache.get(key);
      if (code === undefined) {
        let best = Infinity;
        for (const c of legend) {
          const d = (dp[k] - c.rgb[0]) ** 2 + (dp[k + 1] - c.rgb[1]) ** 2 + (dp[k + 2] - c.rgb[2]) ** 2;
          if (d < best) { best = d; code = c.code; }
        }
        cache.set(key, code);
      }
      this.depth[i] = code;
    }
  }

  // Teal = "walkable area behind an object". The movement map often has
  // that ground painted red (it's behind the object's base), so teal
  // overrides it: red or mushroom under teal becomes walkable. (Never
  // where the map art itself is see-through.)
  tealIsWalkable() {
    for (let i = 0; i < this.codes.length; i++) {
      if (this.depth[i] !== DEPTH.BEHIND || this.offMap[i]) continue;
      const c = this.codes[i];
      if (c === TERRAIN.BLOCKED || c === TERRAIN.MUSHROOM) this.codes[i] = TERRAIN.WALK;
    }
  }

  depthAt(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return DEPTH.NONE;
    return this.depth[y * this.width + x];
  }

  build(movementImg, groundImg) {
    movementImg.loadPixels();
    groundImg.loadPixels();
    const mp = movementImg.pixels;
    const gp = groundImg.pixels;
    const legend = Object.entries(CONFIG.MOVEMENT_LEGEND).map(([name, hex]) => ({
      code: TERRAIN[name],
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16),
    }));
    // Most pixels are an exact legend colour, so remember answers by
    // colour to avoid recalculating ("cache").
    const cache = new Map();

    for (let i = 0, k = 0; i < this.codes.length; i++, k += 4) {
      // See-through in either image → never walkable.
      if (gp[k + 3] < 128 || mp[k + 3] < 128) {
        this.codes[i] = TERRAIN.BLOCKED;
        this.offMap[i] = 1; // see-through: never walkable, not even if teal
        continue;
      }
      const key = (mp[k] << 16) | (mp[k + 1] << 8) | mp[k + 2];
      let code = cache.get(key);
      if (code === undefined) {
        // Snap to the nearest legend colour (smallest colour difference).
        let best = Infinity;
        for (const c of legend) {
          const d = (mp[k] - c.r) ** 2 + (mp[k + 1] - c.g) ** 2 + (mp[k + 2] - c.b) ** 2;
          if (d < best) { best = d; code = c.code; }
        }
        cache.set(key, code);
      }
      this.codes[i] = code;
    }
  }

  // What's at this map point? Outside the map counts as BLOCKED.
  codeAt(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return TERRAIN.BLOCKED;
    return this.codes[y * this.width + x];
  }

  // Never stand on these.
  isSolid(code) {
    return code === TERRAIN.BLOCKED || code === TERRAIN.MUSHROOM;
  }

  // `state` = where the feet are coming from: { code, onStairs }.
  // May they move onto the point (x, y)? (The stair rules above.)
  canEnter(state, x, y) {
    const code = this.codeAt(x, y);
    if (this.isSolid(code)) return false;
    // Behind an object, teal-covered stair pixels are just ground UNDER
    // the staircase (e.g. walking behind the left staircase).
    if (state.behind && this.isStairCode(code) && this.depthAt(x, y) === DEPTH.BEHIND) return true;
    if (code === TERRAIN.STAIRS) return state.onStairs || state.code === TERRAIN.STAIR_ENTRANCE;
    if (state.onStairs) {
      return code === TERRAIN.STAIR_ENTRANCE || this.depthAt(x, y) === DEPTH.STAIRS_BEHIND;
    }
    return true;
  }

  // The state after arriving at (x, y) from `state`.
  stateAt(state, x, y) {
    let code = this.codeAt(x, y);
    // (see canEnter) behind an object, teal stair pixels count as ground
    if (state.behind && this.isStairCode(code) && this.depthAt(x, y) === DEPTH.BEHIND) code = TERRAIN.WALK;
    const onStairs = code === TERRAIN.STAIRS ||
      (state.onStairs && code !== TERRAIN.STAIR_ENTRANCE && this.depthAt(x, y) === DEPTH.STAIRS_BEHIND);
    return { code, onStairs, behind: state.behind };
  }

  isStairCode(code) {
    return code === TERRAIN.STAIRS || code === TERRAIN.STAIR_ENTRANCE;
  }

  // An entity's current state (worked out fresh if it has none yet).
  stateOf(entity) {
    if (entity.terrain === undefined) {
      return { code: this.codeAt(entity.x, entity.y), onStairs: this.codeAt(entity.x, entity.y) === TERRAIN.STAIRS, behind: !!entity.behind };
    }
    return { code: entity.terrain, onStairs: !!entity.onStairs, behind: !!entity.behind };
  }

  setState(entity, state) {
    entity.terrain = state.code;
    entity.onStairs = state.onStairs;
  }

  // Can feet coming from `state` stand at (x, y)? The feet point must
  // follow the stair rules, and a few points around it (CONFIG.FOOT_RADIUS)
  // must not be inside a wall, so characters don't poke into walls.
  canStand(x, y, state) {
    if (!this.canEnter(state, x, y)) return false;
    const r = CONFIG.FOOT_RADIUS;
    return !this.isSolid(this.codeAt(x + r, y)) && !this.isSolid(this.codeAt(x - r, y)) &&
           !this.isSolid(this.codeAt(x, y + r)) && !this.isSolid(this.codeAt(x, y - r));
  }

  // Is the straight line between two points free of red / mushroom
  // (checked every few pixels)? Used for archers' line of sight.
  lineClear(x1, y1, x2, y2) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 6));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.isSolid(this.codeAt(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t))) return false;
    }
    return true;
  }

  // A good fresh spot (spawning, landing): plain ground, not stairs.
  isOpenGround(x, y) {
    const code = this.codeAt(x, y);
    return (code === TERRAIN.WALK || code === TERRAIN.BOUNCE) &&
      this.canStand(x, y, { code: TERRAIN.WALK, onStairs: false });
  }

  // Move an entity by (dx, dy), stopping at walls. If the full move is
  // blocked, try just the x part, then just the y part, so walking into
  // a wall at an angle SLIDES along it.
  tryMove(entity, dx, dy) {
    const state = this.stateOf(entity);
    const tries = [[dx, dy], [dx, 0], [0, dy]];
    for (const [mx, my] of tries) {
      if (mx === 0 && my === 0) continue;
      const nx = entity.x + mx, ny = entity.y + my;
      if (this.canStand(nx, ny, state)) {
        entity.x = nx;
        entity.y = ny;
        this.setState(entity, this.stateAt(state, nx, ny));
        return true;
      }
    }
    return false; // completely blocked
  }

  // The closest open ground to (x, y), searching outward in rings up to
  // maxRadius pixels. Returns {x, y} or null.
  nearestOpenGround(x, y, maxRadius = 200) {
    if (this.isOpenGround(x, y)) return { x, y };
    for (let r = 6; r <= maxRadius; r += 6) {
      const steps = Math.max(8, Math.round(r / 3));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (this.isOpenGround(px, py)) return { x: px, y: py };
      }
    }
    return null;
  }

  // For teleports: the furthest open-ground point along the line from
  // (x0, y0) toward (x1, y1). Walks back from the far end until it finds
  // somewhere you could stand. Returns {x, y} (the start if nothing works).
  landingAlong(x0, y0, x1, y1) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    for (let d = dist; d > 0; d -= 4) {
      const t = d / dist;
      const px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
      if (this.isOpenGround(px, py)) return { x: px, y: py };
    }
    return { x: x0, y: y0 };
  }
}

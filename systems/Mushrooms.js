// =====================================================================
// systems/Mushrooms.js — bouncy mushrooms (yellow) and their bounce
// trigger zones (orange) in main_movement.png.
//
// AT LOAD (once):
//   • Each yellow shape becomes one MUSHROOM: its centre (where you land)
//     and its size (how many pixels it covers).
//     Some yellow shapes touch each other, which would make two mushrooms
//     look like one. So we first SHRINK all yellow shapes by
//     CONFIG.MUSHROOM_SPLIT_RADIUS pixels ("erode": a pixel survives only
//     if everything around it is yellow too). Thin joins between
//     mushrooms disappear, the shapes come apart, and we number them.
//     Then we GROW each numbered shape back over the original yellow, so
//     every yellow pixel belongs to exactly one mushroom.
//   • Each orange shape becomes one ZONE. Big ones (at least
//     CONFIG.BOUNCE_TOP_ZONE_MIN_AREA pixels) are TOP zones, at the top
//     of a mushroom climb. Small ones are the BOTTOM circles.
//
// WHILE PLAYING (player only; enemies just walk over orange):
//   Step onto an orange zone → bouncing starts, with no control until it
//   ends. The first bounce goes to the closest mushroom. Then:
//     from a BOTTOM circle (going UP): each bounce goes to the closest
//       LARGER mushroom; when there's none, the last bounce lands in the
//       nearest TOP zone, and you walk on from there.
//     from a TOP zone (going DOWN): each bounce goes to the closest
//       SMALLER mushroom; when there's none, you bounce onto the nearest
//       BOTTOM circle, then one small hop onto the nearest plain ground.
//   The zone you land in is ignored until you step out of it and back in
//   (otherwise you'd bounce straight back the way you came).
//
// The bounce itself (player.bounce) is plain data: where from, where to,
// how far along. The player's x, y (the ground point, used for
// collisions, sorting and shading) slides straight along the ground;
// player.bounceLift is how high above it to DRAW the sprite (an arc).
// =====================================================================

class Mushrooms {
  constructor(terrain) {
    this.terrain = terrain;
    this.width = terrain.width;
    this.height = terrain.height;
    this.mushrooms = this.findMushrooms(terrain.mushroomMask); // [{ id, x, y, area }]
    this.zoneMap = new Uint8Array(this.width * this.height);   // orange zone id per pixel (0 = none)
    this.zones = this.findZones();                              // [{ id, x, y, area, top, spots }]
  }

  // ---------------- finding mushrooms and zones (load time) ----------------

  findMushrooms(mask) {
    const W = this.width;
    const box = this.boundingBox(mask);
    if (!box) return [];
    const r = CONFIG.MUSHROOM_SPLIT_RADIUS;
    const shrunk = this.erode(mask, box, r);

    // Number the shrunk shapes: label[i] = mushroom number (0 = none).
    const label = new Int32Array(mask.length);
    let count = 0;
    for (let y = box.y0; y <= box.y1; y++) {
      for (let x = box.x0; x <= box.x1; x++) {
        const i = y * W + x;
        if (shrunk[i] && !label[i]) this.fill(i, ++count, label, (k) => shrunk[k] === 1);
      }
    }

    // Grow them back over the original yellow. This is a "flood fill from
    // many starts at once" (a queue): every labelled pixel spreads its
    // number to yellow neighbours that don't have one yet, ring by ring,
    // so each mushroom reclaims the edge pixels nearest to it.
    let queue = [];
    for (let y = box.y0; y <= box.y1; y++) {
      for (let x = box.x0; x <= box.x1; x++) {
        if (label[y * W + x]) queue.push(y * W + x);
      }
    }
    while (queue.length > 0) {
      const next = [];
      for (const i of queue) {
        for (const k of [i - 1, i + 1, i - W, i + W]) {
          if (mask[k] && !label[k]) {
            label[k] = label[i];
            next.push(k);
          }
        }
      }
      queue = next;
    }

    // Size and centre of each mushroom.
    const sums = [];
    for (let n = 1; n <= count; n++) sums[n] = { area: 0, sx: 0, sy: 0 };
    for (let y = box.y0; y <= box.y1; y++) {
      for (let x = box.x0; x <= box.x1; x++) {
        const n = label[y * W + x];
        if (!n) continue;
        sums[n].area++;
        sums[n].sx += x;
        sums[n].sy += y;
      }
    }
    const result = [];
    for (let n = 1; n <= count; n++) {
      const s = sums[n];
      if (s.area < CONFIG.MUSHROOM_MIN_AREA) continue; // a speck, not a mushroom
      result.push({ id: result.length + 1, x: s.sx / s.area, y: s.sy / s.area, area: s.area });
    }
    return result;
  }

  findZones() {
    const W = this.width;
    const codes = this.terrain.codes;
    const isOrange = (k) => codes[k] === TERRAIN.BOUNCE;
    const box = this.boundingBox(codes.map((c) => (c === TERRAIN.BOUNCE ? 1 : 0)));
    if (!box) return [];
    const label = new Int32Array(codes.length);
    const zones = [];
    let count = 0;
    for (let y = box.y0; y <= box.y1; y++) {
      for (let x = box.x0; x <= box.x1; x++) {
        const i = y * W + x;
        if (!isOrange(i) || label[i]) continue;
        const pixels = this.fill(i, ++count, label, isOrange);
        if (pixels.length < CONFIG.MUSHROOM_MIN_AREA || zones.length >= 255) continue; // a speck
        const id = zones.length + 1;
        let sx = 0, sy = 0;
        for (const k of pixels) {
          this.zoneMap[k] = id;
          sx += k % W;
          sy += Math.floor(k / W);
        }
        zones.push({ id, x: sx / pixels.length, y: sy / pixels.length, area: pixels.length,
          top: pixels.length >= CONFIG.BOUNCE_TOP_ZONE_MIN_AREA, spots: [] });
      }
    }
    // Landing spots: points well inside each zone (so you don't land
    // on its edge), every 3 pixels.
    const inset = CONFIG.BOUNCE_LAND_INSET;
    for (let y = box.y0; y <= box.y1; y += 3) {
      for (let x = box.x0; x <= box.x1; x += 3) {
        const id = this.zoneAt(x, y);
        if (!id) continue;
        const inside = this.zoneAt(x + inset, y) === id && this.zoneAt(x - inset, y) === id &&
          this.zoneAt(x, y + inset) === id && this.zoneAt(x, y - inset) === id;
        if (inside) zones[id - 1].spots.push({ x, y });
      }
    }
    return zones;
  }

  // The smallest rectangle holding every pixel where mask is 1 (so the
  // slow steps only look there, not at the whole map). null = none.
  boundingBox(mask) {
    const W = this.width;
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue;
      const x = i % W, y = Math.floor(i / W);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    if (x1 < 0) return null;
    // One pixel of margin, but never past the map's edge.
    return { x0: Math.max(1, x0 - 1), y0: Math.max(1, y0 - 1),
      x1: Math.min(W - 2, x1 + 1), y1: Math.min(this.height - 2, y1 + 1) };
  }

  // Shrink the shapes in `mask` by r pixels (inside `box`). A pixel stays
  // only if the whole (2r+1) x (2r+1) square around it is in the mask.
  // Done in two passes (rows, then columns) using "how many in a row so
  // far" counts, so it's fast even for big r.
  erode(mask, box, r) {
    const W = this.width;
    const across = new Uint8Array(mask.length);
    for (let y = box.y0; y <= box.y1; y++) {
      let run = 0;
      const runs = [];
      for (let x = box.x0; x <= box.x1; x++) {
        run = mask[y * W + x] ? run + 1 : 0;
        runs.push(run);
      }
      // Pixel x survives if the run ending at x + r is at least 2r + 1 long.
      for (let x = box.x0 + r; x <= box.x1 - r; x++) {
        if (runs[x + r - box.x0] >= 2 * r + 1) across[y * W + x] = 1;
      }
    }
    const out = new Uint8Array(mask.length);
    for (let x = box.x0; x <= box.x1; x++) {
      let run = 0;
      const runs = [];
      for (let y = box.y0; y <= box.y1; y++) {
        run = across[y * W + x] ? run + 1 : 0;
        runs.push(run);
      }
      for (let y = box.y0 + r; y <= box.y1 - r; y++) {
        if (runs[y + r - box.y0] >= 2 * r + 1) out[y * W + x] = 1;
      }
    }
    return out;
  }

  // Flood fill: give number n to pixel `start` and every touching pixel
  // where test(pixel) is true. Returns the list of pixels filled.
  fill(start, n, label, test) {
    const W = this.width;
    const stack = [start];
    const filled = [];
    label[start] = n;
    while (stack.length > 0) {
      const i = stack.pop();
      filled.push(i);
      for (const k of [i - 1, i + 1, i - W, i + W]) {
        if (k < 0 || k >= label.length || label[k] || !test(k)) continue;
        label[k] = n;
        stack.push(k);
      }
    }
    return filled;
  }

  zoneAt(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
    return this.zoneMap[y * this.width + x];
  }

  // ---------------- bouncing (every frame) ----------------

  // Called after the player walks. Starts bouncing when they step into a
  // zone that isn't being ignored. Leaving every zone clears the ignore.
  checkStart(player) {
    const zone = this.zoneAt(player.x, player.y);
    if (!zone) {
      player.ignoreZone = 0;
      return;
    }
    if (zone === player.ignoreZone) return;
    const dir = this.zones[zone - 1].top ? "down" : "up";
    const first = this.closestMushroom(player.x, player.y, () => true);
    if (!first) return; // no mushroom in range: just walk on it
    player.ignoreZone = zone; // (so we don't restart while still standing in it)
    player.walkAmount = 0;    // the walk hop/tilt is off while bouncing
    player.walkPhase = 0;
    player.behind = false;    // in the air: always in front of objects
    this.startHop(player, dir, first, null);
  }

  // Begin one hop toward a mushroom (target = a mushroom) or a final
  // landing spot (target = { x, y }, with final = "top" / "bottom" / "ground").
  startHop(player, dir, target, final, zone = 0) {
    const distance = Math.hypot(target.x - player.x, target.y - player.y);
    player.bounce = {
      dir,                                     // "up" or "down"
      fromX: player.x, fromY: player.y,
      toX: target.x, toY: target.y,
      mushroom: final ? null : target.id,      // which mushroom we'll land on
      final,                                   // null = more hops to come
      zone,                                    // the zone a final hop lands in
      time: 0,
      duration: Math.max(CONFIG.BOUNCE_MIN_TIME, distance / CONFIG.BOUNCE_SPEED),
      height: final === "ground" ? CONFIG.BOUNCE_GROUND_HOP_HEIGHT : CONFIG.BOUNCE_HEIGHT,
    };
    // Face the way we're jumping (same rules as walking).
    const dx = target.x - player.x, dy = target.y - player.y;
    if (dx < 0) player.faceLeft = true;
    if (dx > 0) player.faceLeft = false;
    if (dy > 0) player.faceBack = false;
    if (dy < 0) player.faceBack = true;
  }

  // Move a bouncing player along their hop; when a hop ends, pick the next.
  update(player, dt, game) {
    const b = player.bounce;
    b.time = Math.min(b.duration, b.time + dt);
    const t = b.time / b.duration; // 0 = take-off, 1 = landing
    // The ground point slides in a straight line…
    player.x = b.fromX + (b.toX - b.fromX) * t;
    player.y = b.fromY + (b.toY - b.fromY) * t;
    // …and the sprite rises and falls in an arc above it. 4·t·(1 − t) is
    // 0 at take-off, 1 halfway, 0 at landing: a smooth hill shape.
    player.bounceLift = b.height * 4 * t * (1 - t);
    if (t < 1) return;

    player.bounceLift = 0;
    if (b.final) {
      this.finish(player, b, game);
      return;
    }
    this.nextHop(player, b);
  }

  // Just landed on mushroom b.mushroom: where next?
  nextHop(player, b) {
    const here = this.mushrooms[b.mushroom - 1];
    const next = b.dir === "up"
      ? this.closestMushroom(here.x, here.y, (m) => m.area > here.area)
      : this.closestMushroom(here.x, here.y, (m) => m.area < here.area);
    if (next) {
      this.startHop(player, b.dir, next, null);
      return;
    }
    // No bigger (going up) / smaller (going down) mushroom left: jump to
    // the nearest top zone / bottom circle.
    const wantTop = b.dir === "up";
    const landing = this.closestZoneSpot(here.x, here.y, wantTop);
    if (landing) {
      this.startHop(player, b.dir, landing, wantTop ? "top" : "bottom", landing.zone);
    } else {
      // (A map with no zone to land in: hop down onto plain ground.)
      const ground = this.groundNear(here.x, here.y);
      this.startHop(player, b.dir, ground || { x: b.fromX, y: b.fromY }, "ground");
    }
  }

  finish(player, b, game) {
    if (b.final === "bottom") {
      // On the small circle: one more small hop onto plain ground.
      const ground = this.groundNear(player.x, player.y);
      if (ground) {
        this.startHop(player, b.dir, ground, "ground");
        return;
      }
    }
    player.bounce = null;
    game.placeEntity(player, player.x, player.y); // back to normal walking from here
    // Ignore the zone we landed in until we step out and back in.
    player.ignoreZone = this.zoneAt(player.x, player.y);
  }

  // The closest mushroom to (x, y), within CONFIG.BOUNCE_RANGE, among
  // those where allowed(mushroom) is true. null = none.
  closestMushroom(x, y, allowed) {
    let best = null, bestDist = CONFIG.BOUNCE_RANGE;
    for (const m of this.mushrooms) {
      const d = Math.hypot(m.x - x, m.y - y);
      if (d < bestDist && d > 1 && allowed(m)) {
        best = m;
        bestDist = d;
      }
    }
    return best;
  }

  // The closest landing spot in a top zone (wantTop) or bottom circle.
  // Bottom circles land at their middle; top zones at the spot nearest
  // to you. Returns { x, y, zone } or null.
  closestZoneSpot(x, y, wantTop) {
    let best = null, bestDist = Infinity;
    for (const z of this.zones) {
      if (z.top !== wantTop || z.spots.length === 0) continue;
      // For a circle, aim at the spot nearest its centre.
      const aimX = wantTop ? x : z.x, aimY = wantTop ? y : z.y;
      let spot = z.spots[0], spotDist = Infinity;
      for (const s of z.spots) {
        const d = Math.hypot(s.x - aimX, s.y - aimY);
        if (d < spotDist) { spot = s; spotDist = d; }
      }
      const d = Math.hypot(spot.x - x, spot.y - y);
      if (d < bestDist) {
        best = { x: spot.x, y: spot.y, zone: z.id };
        bestDist = d;
      }
    }
    return best;
  }

  // The nearest plain green ground to (x, y) that you can stand on with
  // no orange under or right next to your feet (so landing there doesn't
  // start another bounce). Searches outward in rings.
  groundNear(x, y) {
    const t = this.terrain;
    const gap = CONFIG.FOOT_RADIUS + 4;
    const ok = (px, py) => t.codeAt(px, py) === TERRAIN.WALK && t.isOpenGround(px, py) &&
      !this.zoneAt(px, py) && !this.zoneAt(px + gap, py) && !this.zoneAt(px - gap, py) &&
      !this.zoneAt(px, py + gap) && !this.zoneAt(px, py - gap);
    for (let r = 4; r <= CONFIG.BOUNCE_RANGE; r += 4) {
      const steps = Math.max(8, Math.round(r / 2));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (ok(px, py)) return { x: px, y: py };
      }
    }
    return null;
  }

  // DEBUG (with the movement map shown): mushroom centres and sizes, and
  // each zone's kind.
  drawDebug() {
    textAlign(CENTER, CENTER);
    worldTextSize(11);
    for (const m of this.mushrooms) {
      noStroke();
      fill(0);
      ellipse(m.x, m.y, 8, 8);
      text("mushroom " + m.id + " (" + m.area + ")", m.x, m.y - 12);
    }
    for (const z of this.zones) {
      fill(0);
      text(z.top ? "TOP ZONE" : "bottom circle", z.x, z.y);
    }
  }
}

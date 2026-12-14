// =====================================================================
// systems/FlowField.js — how enemies find their way to a player around
// walls, water and stairs.
//
// THE IDEA (a "flow field"): split the map into small square CELLS
// (CONFIG.FLOW_CELL_SIZE pixels). Starting at the player's cell, work out
// for every cell nearby how far you'd have to WALK from there to reach the
// player (not as the crow flies: around walls). That's one number per
// cell, like a height map that slopes down toward the player. An enemy
// then just steps into whichever neighbouring cell has the smallest
// number: it slides "downhill" along the shortest path, and walls are
// never in the way because cells behind a wall have bigger numbers.
// One field serves every enemy chasing that player, so 100 enemies cost
// no more than one.
//
// STAIRS: a cell can be stood on in two ways, "on the ground" or "on the
// stairs" (layer 0 and layer 1), with the same rules as walking
// (systems/MovementMap.js):
//   • blue stairs are entered only from pink, and are always layer 1
//   • on the stairs you can only move onto blue, pink (back to the
//     ground) or the purple bit under the log (still on the stairs)
//   • on the ground, purple is just the walkway on top of the log
// So the field is worked out for both layers. canStep() below copies
// MovementMap.canEnter/stateAt: if the stair rules there change, change
// them here too.
//
// It's rebuilt when the player moves to a new cell, at most every
// CONFIG.FLOW_REBUILD_TIME seconds, and only CONFIG.FLOW_RANGE pixels
// around the player (enemies further away just walk straight at you).
//
// The "shortest distance" search is DIJKSTRA'S ALGORITHM: always expand
// the closest not-yet-finished cell next (kept in a "heap", a list that
// can hand back its smallest item quickly). Straight steps cost 1 and
// diagonal steps √2, so paths aren't zig-zaggy.
// =====================================================================

class FlowField {
  constructor(terrain) {
    this.terrain = terrain;
    this.size = CONFIG.FLOW_CELL_SIZE;
    this.cols = Math.ceil(terrain.width / this.size);
    this.rows = Math.ceil(terrain.height / this.size);
    const n = this.cols * this.rows;

    // What's at each cell, read once (so building a field never has to
    // look at the map's pixels again).
    this.code = new Uint8Array(n);     // TERRAIN code at the cell's centre
    this.purple = new Uint8Array(n);   // 1 = the stairs-under-the-log purple
    this.foot = new Uint8Array(n);     // 1 = feet fit here: no wall pixel within FOOT_RADIUS
    this.nearWall = new Uint8Array(n); // 1 = a wall is close by (paths try to keep off these)

    // To check EVERY pixel around a cell (even walls 1 pixel thin, which
    // a few sample points would miss), we use a "summed-area table":
    // sum[y][x] = how many wall pixels are above-left of (x, y). Then the
    // number of wall pixels in any rectangle is just 4 lookups.
    const W = terrain.width, H = terrain.height, SW = W + 1;
    const sum = new Int32Array(SW * (H + 1));
    for (let y = 0; y < H; y++) {
      let rowCount = 0;
      for (let x = 0; x < W; x++) {
        if (terrain.isSolid(terrain.codes[y * W + x])) rowCount++;
        sum[(y + 1) * SW + (x + 1)] = sum[y * SW + (x + 1)] + rowCount;
      }
    }
    // Wall pixels in the square of half-size h around (x, y) (off the map counts as wall).
    const wallsAround = (x, y, h) => {
      const x0 = Math.floor(x - h), y0 = Math.floor(y - h), x1 = Math.floor(x + h) + 1, y1 = Math.floor(y + h) + 1;
      if (x0 < 0 || y0 < 0 || x1 > W || y1 > H) return 1;
      return sum[y1 * SW + x1] - sum[y0 * SW + x1] - sum[y1 * SW + x0] + sum[y0 * SW + x0];
    };
    const r = CONFIG.FOOT_RADIUS;
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const c = row * this.cols + col;
        const x = (col + 0.5) * this.size, y = (row + 0.5) * this.size;
        this.code[c] = terrain.codeAt(x, y);
        this.purple[c] = terrain.depthAt(x, y) === DEPTH.STAIRS_BEHIND ? 1 : 0;
        this.foot[c] = wallsAround(x, y, r) === 0 ? 1 : 0;
        this.nearWall[c] = wallsAround(x, y, r + this.size) > 0 ? 1 : 0;
      }
    }

    // dist[layer * n + cell] = walking distance to the player, in cells
    // (Infinity = can't get there, or too far away to have looked).
    this.dist = new Float32Array(n * 2).fill(Infinity);
    this.heapNodes = new Int32Array(n * 2 * 4); // big enough for every push
    this.heapCosts = new Float32Array(n * 2 * 4);
    this.touched = [];   // which entries of dist were set last time (to reset quickly)
    this.builtFor = -1;  // the node the last build started from
    this.timer = 0;      // seconds since the last build
  }

  cellAt(x, y) {
    const col = Math.floor(x / this.size), row = Math.floor(y / this.size);
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return -1;
    return row * this.cols + col;
  }

  centreOf(c) {
    return { x: ((c % this.cols) + 0.5) * this.size, y: (Math.floor(c / this.cols) + 0.5) * this.size };
  }

  // Can a cell be stood on in this layer at all?
  isNode(c, layer) {
    const code = this.code[c];
    if (!this.foot[c] || this.terrain.isSolid(code)) return false;
    if (layer === 1) return code === TERRAIN.STAIRS || (this.purple[c] === 1 && code !== TERRAIN.STAIR_ENTRANCE);
    return code !== TERRAIN.STAIRS;
  }

  // Stepping from ground of type fromCode (in layer fromLayer) onto cell
  // `to`: which layer do you end up in? -1 = you can't step there.
  // (The same rules as MovementMap.canEnter + stateAt; see the top.)
  canStep(fromCode, fromLayer, to) {
    const code = this.code[to];
    if (!this.foot[to] || this.terrain.isSolid(code)) return -1;
    if (code === TERRAIN.STAIRS) {
      return fromLayer === 1 || fromCode === TERRAIN.STAIR_ENTRANCE ? 1 : -1;
    }
    if (fromLayer === 1) {
      if (code === TERRAIN.STAIR_ENTRANCE) return 0; // off the stairs
      return this.purple[to] ? 1 : -1;               // under the log, still on the stairs
    }
    return 0;
  }

  // Count time; rebuild if the player has moved to another cell (and
  // the last build was long enough ago), or if there's no field yet.
  update(dt, player) {
    this.timer += dt;
    const seed = this.seedFor(player);
    if (seed === this.builtFor) return;
    if (this.builtFor !== -1 && this.timer < CONFIG.FLOW_REBUILD_TIME) return;
    this.build(player);
  }

  // The node (layer × cells + cell) the player is standing on. Mid-bounce
  // on a mushroom (where nobody can walk) it's their last safe spot.
  seedFor(player) {
    const x = player.bounce ? player.safeX : player.x;
    const y = player.bounce ? player.safeY : player.y;
    const c = this.cellAt(x, y);
    if (c < 0) return -1;
    return (player.onStairs && !player.bounce ? 1 : 0) * this.code.length + c;
  }

  build(player) {
    const n = this.code.length;
    for (const i of this.touched) this.dist[i] = Infinity; // forget the old field
    this.touched = [];
    this.timer = 0;
    let seed = this.seedFor(player);
    this.builtFor = seed;
    if (seed < 0) return;
    // The player may stand where a cell's CENTRE is in a wall (right next
    // to one): start from the nearest usable cell instead.
    if (!this.isNode(seed % n, Math.floor(seed / n))) seed = this.nearestNode(seed % n);
    if (seed < 0) return;

    const maxCost = CONFIG.FLOW_RANGE / this.size;
    const dist = this.dist, hn = this.heapNodes, hc = this.heapCosts;
    let heapSize = 0;
    const push = (node, cost) => {
      if (heapSize >= hn.length) return; // (never happens in practice: just a safety net)
      // Add to the end, then move it up while it's smaller than its parent.
      let i = heapSize++;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (hc[parent] <= cost) break;
        hn[i] = hn[parent]; hc[i] = hc[parent];
        i = parent;
      }
      hn[i] = node; hc[i] = cost;
    };
    const pop = () => {
      // Take the first (smallest); move the last item down into its place.
      const top = hn[0];
      const node = hn[--heapSize], cost = hc[heapSize];
      let i = 0;
      while (true) {
        let child = 2 * i + 1;
        if (child >= heapSize) break;
        if (child + 1 < heapSize && hc[child + 1] < hc[child]) child++;
        if (hc[child] >= cost) break;
        hn[i] = hn[child]; hc[i] = hc[child];
        i = child;
      }
      hn[i] = node; hc[i] = cost;
      return top;
    };

    dist[seed] = 0;
    this.touched.push(seed);
    push(seed, 0);
    const cols = this.cols;
    while (heapSize > 0) {
      const cost0 = hc[0];
      const u = pop();
      if (cost0 > dist[u]) continue; // an old, longer entry for a cell already done
      const cu = u % n, lu = Math.floor(u / n);
      const col = cu % cols, row = Math.floor(cu / cols);
      // We search BACKWARD from the player: for each neighbour v, can an
      // enemy standing on v step onto u (and land in u's layer)?
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nc = col + dx, nr = row + dy;
          if (nc < 0 || nr < 0 || nc >= cols || nr >= this.rows) continue;
          const cv = nr * cols + nc;
          // Diagonal: don't cut through a wall's corner.
          if (dx !== 0 && dy !== 0 && (!this.foot[row * cols + nc] || !this.foot[nr * cols + col])) continue;
          // Diagonal steps are √2 long. Steps onto a cell next to a wall
          // cost extra, so paths keep a little away from walls instead
          // of scraping along them (and catching on their corners).
          let step = dx !== 0 && dy !== 0 ? Math.SQRT2 : 1;
          if (this.nearWall[cv]) step *= 1 + CONFIG.FLOW_WALL_PENALTY;
          const cost = cost0 + step;
          if (cost > maxCost) continue;
          for (let lv = 0; lv <= 1; lv++) {
            const v = lv * n + cv;
            if (cost >= dist[v] || !this.isNode(cv, lv)) continue;
            if (this.canStep(this.code[cv], lv, cu) !== lu) continue;
            if (dist[v] === Infinity) this.touched.push(v);
            dist[v] = cost;
            push(v, cost);
          }
        }
      }
    }
  }

  // The nearest cell to c (either layer) that can be stood on, within a
  // few cells. Returns a node, or -1.
  nearestNode(c) {
    const n = this.code.length, cols = this.cols;
    const col = c % cols, row = Math.floor(c / cols);
    for (let r = 1; r <= 4; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; // just the ring
          const nc = col + dx, nr = row + dy;
          if (nc < 0 || nr < 0 || nc >= cols || nr >= this.rows) continue;
          const cv = nr * cols + nc;
          if (this.isNode(cv, 0)) return cv;
          if (this.isNode(cv, 1)) return n + cv;
        }
      }
    }
    return -1;
  }

  // Walking distance (map pixels, a bit more near walls) from (x, y) on
  // the ground to the player, or Infinity. Used to pick reachable spawn
  // points.
  groundDistanceAt(x, y) {
    const c = this.cellAt(x, y);
    return c < 0 ? Infinity : this.dist[c] * this.size;
  }

  // Which way should `entity` walk to follow the field? Returns a
  // direction { x, y } (not normalised), or null if it's off the field
  // (too far away, or somewhere the player can't be reached from).
  directionFor(entity) {
    const n = this.code.length, cols = this.cols;
    const c = this.cellAt(entity.x, entity.y);
    if (c < 0) return null;
    const layer = entity.onStairs ? 1 : 0;
    // What the feet are on. The cell's centre can differ from the feet:
    // standing on a thin pink entrance whose cell centre is already blue,
    // or on green in a cell whose centre is pink. Either way, if the feet
    // OR the cell centre is pink, count it as pink (an entrance), so the
    // way onto the stairs is found; the walk there crosses the pink.
    const feetCode = entity.terrain ?? this.code[c];
    const fromCode = feetCode === TERRAIN.STAIR_ENTRANCE || this.code[c] === TERRAIN.STAIR_ENTRANCE
      ? TERRAIN.STAIR_ENTRANCE : feetCode;
    let best = -1;
    let bestDist = this.dist[layer * n + c];
    const col = c % cols, row = Math.floor(c / cols);
    // Look at the 8 neighbouring cells we could step onto from here and
    // pick the one closest to the player.
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nc = col + dx, nr = row + dy;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= this.rows) continue;
        const cv = nr * cols + nc;
        if (dx !== 0 && dy !== 0 && (!this.foot[row * cols + nc] || !this.foot[nr * cols + col])) continue;
        const lv = this.canStep(fromCode, layer, cv);
        if (lv < 0) continue;
        const d = this.dist[lv * n + cv];
        if (d < bestDist) {
          bestDist = d;
          best = cv;
        }
      }
    }
    if (best < 0) return null; // already at the bottom (the player's cell), or lost
    // Heading onto the stairs, but the feet aren't on pink yet (only the
    // cell's centre is): walk to the centre of this cell first, which IS
    // pink, and step onto the stairs from there.
    const ontoStairs = layer === 0 && this.code[best] === TERRAIN.STAIRS;
    const target = ontoStairs && feetCode !== TERRAIN.STAIR_ENTRANCE ? this.centreOf(c) : this.centreOf(best);
    // Aim at that cell's centre from where we actually are, which also
    // gently pulls enemies back to the middle of narrow paths.
    return { x: target.x - entity.x, y: target.y - entity.y };
  }
}

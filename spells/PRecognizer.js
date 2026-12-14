// =====================================================================
// spells/PRecognizer.js — the "$P Point-Cloud Recognizer".
//
// Based on the published algorithm by Vatavu, Anthony & Wobbrock (2012),
// "Gestures as Point Clouds: A $P Recognizer for User Interface
// Prototypes". Written fresh here in plain JavaScript, no libraries.
//
// THE IDEA, in plain words:
//   A drawing is turned into a "cloud" of 32 dots, spread evenly along
//   the line. Before comparing two clouds we make them the same SIZE
//   and move them to the same POSITION, so a small fire symbol in the
//   corner matches a big one in the middle. Then we pair up each dot in
//   one cloud with the closest unused dot in the other, and add up how
//   far apart the pairs are. Small total = similar shapes.
//
// Because it only looks at where the dots ARE (not the order they were
// drawn in), it doesn't matter which direction you draw a stroke, or
// (later, if we allow it) the order of several strokes.
//
// It DOES notice rotation: a "V" and a "<" are different symbols.
// =====================================================================

const PRecognizer = {
  NUM_POINTS: 32, // dots per cloud. More = slower but slightly more precise.

  // Turn raw points [{x, y}, ...] into a normalised 32-dot cloud.
  normalize(points) {
    let pts = this.resample(points, this.NUM_POINTS);
    pts = this.scale(pts);
    pts = this.translateToOrigin(pts);
    return pts;
  },

  // Compare two normalised clouds. Returns a distance: 0 = identical.
  distance(cloudA, cloudB) {
    // Try several starting dots and keep the best result (this is the
    // "greedy" shortcut from the paper; trying all would be slower).
    const n = cloudA.length;
    const step = Math.floor(Math.pow(n, 0.5));
    let best = Infinity;
    for (let start = 0; start < n; start += step) {
      // Compare both ways round, since pairing isn't symmetrical.
      best = Math.min(best, this.cloudDistance(cloudA, cloudB, start));
      best = Math.min(best, this.cloudDistance(cloudB, cloudA, start));
    }
    return best;
  },

  // Turn a distance into a score from 0 (no match) to 1 (perfect).
  // (Same conversion as the original paper.)
  scoreFromDistance(d) {
    return Math.max((2.0 - d) / 2.0, 0);
  },

  // ---------------- the steps, in detail ----------------

  // Spread exactly n dots evenly along the path.
  resample(points, n) {
    // Copy the points so we don't change the caller's list.
    const pts = points.map((p) => ({ x: p.x, y: p.y }));
    const interval = this.pathLength(pts) / (n - 1); // gap between dots
    const out = [{ x: pts[0].x, y: pts[0].y }];

    // A stroke with no length (all points the same): just repeat it.
    if (interval === 0) {
      while (out.length < n) out.push({ x: pts[0].x, y: pts[0].y });
      return out;
    }

    let travelled = 0; // distance since the last dot we placed
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (travelled + d >= interval) {
        // Place a new dot part-way between a and b.
        const t = (interval - travelled) / d;
        const q = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
        out.push(q);
        // Continue measuring FROM the new dot.
        pts.splice(i, 0, q);
        travelled = 0;
      } else {
        travelled += d;
      }
    }
    // Rounding errors can leave us one short (or one over).
    while (out.length < n) out.push({ ...pts[pts.length - 1] });
    return out.slice(0, n);
  },

  // Shrink/grow so the larger of width or height becomes 1.
  // Using the SAME factor for x and y keeps the shape's proportions,
  // so a tall thin symbol stays different from a wide flat one.
  scale(pts) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    const size = Math.max(maxX - minX, maxY - minY) || 1; // avoid dividing by 0
    return pts.map((p) => ({ x: (p.x - minX) / size, y: (p.y - minY) / size }));
  },

  // Move the cloud so its centre (average position) is at (0, 0).
  translateToOrigin(pts) {
    let cx = 0, cy = 0;
    for (const p of pts) { cx += p.x; cy += p.y; }
    cx /= pts.length;
    cy /= pts.length;
    return pts.map((p) => ({ x: p.x - cx, y: p.y - cy }));
  },

  // Pair each dot in A with its closest unused dot in B, starting from
  // dot "start". Early pairs count more (weight near 1) than late ones
  // (weight near 0), because the late ones only have leftovers to pick.
  cloudDistance(a, b, start) {
    const n = a.length;
    const used = new Array(n).fill(false);
    let sum = 0;
    let i = start;
    do {
      let bestJ = -1;
      let bestD = Infinity;
      for (let j = 0; j < n; j++) {
        if (used[j]) continue;
        const d = Math.hypot(a[i].x - b[j].x, a[i].y - b[j].y);
        if (d < bestD) { bestD = d; bestJ = j; }
      }
      used[bestJ] = true;
      const weight = 1 - ((i - start + n) % n) / n;
      sum += weight * bestD;
      i = (i + 1) % n;
    } while (i !== start);
    return sum;
  },

  pathLength(pts) {
    let d = 0;
    for (let i = 1; i < pts.length; i++) {
      d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return d;
  },
};

// =====================================================================
// core/DrawUtils.js — small drawing helpers used in several places.
// =====================================================================

// textSize() for text drawn IN THE WORLD (labels, damage numbers). The
// camera zooms the world in, so world text is shrunk to stay readable.
function worldTextSize(size) {
  textSize(size * CONFIG.WORLD_TEXT_SCALE);
}

// Draw a stroke shrunk (or grown) to fit inside the box x, y, w, h,
// keeping its proportions and centring it. Points can be [x, y] pairs
// (how templates are saved) or {x, y} objects (how strokes are drawn).
// Uses whatever stroke() colour and strokeWeight() are already set.
function drawPointsFitted(points, x, y, w, h) {
  if (!points || points.length === 0) return;
  const px = (p) => (Array.isArray(p) ? p[0] : p.x);
  const py = (p) => (Array.isArray(p) ? p[1] : p.y);

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, px(p)); maxX = Math.max(maxX, px(p));
    minY = Math.min(minY, py(p)); maxY = Math.max(maxY, py(p));
  }
  const scale = Math.min(w / ((maxX - minX) || 1), h / ((maxY - minY) || 1));
  const ox = x + (w - (maxX - minX) * scale) / 2;
  const oy = y + (h - (maxY - minY) * scale) / 2;

  noFill();
  beginShape();
  for (const p of points) vertex(ox + (px(p) - minX) * scale, oy + (py(p) - minY) * scale);
  endShape();
}

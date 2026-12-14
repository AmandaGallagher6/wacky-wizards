// =====================================================================
// systems/Camera.js — which part of the map is on screen.
//
// The camera always shows CONFIG.CAMERA_VIEW_HEIGHT map pixels of height
// (about 450). The width follows the window's shape: on a 16:9 window
// that's about 800 map pixels. It follows the player smoothly and never
// shows past the edges of the map.
//
// Coordinates:
//   world  = map pixels (where everything in the game lives)
//   screen = the HUD's space: 720 units tall, width set by the window
//   zoom   = how many screen units one map pixel takes up (720 / 450 = 1.6)
// =====================================================================

class Camera {
  constructor() {
    this.x = 0; // top-left corner of the view, in map pixels
    this.y = 0;
  }

  // zoom = screen units per map pixel. It's set so that one map pixel is
  // a WHOLE number of real screen pixels (2, 3...), which keeps pixel art
  // (the player) sharp and even: the whole number nearest the planned
  // zoom, unless that would show more than CAMERA_VIEW_MAX_STRETCH times
  // the planned height (enemies spawn only a little outside the view),
  // in which case it zooms in one step instead.
  get zoom() {
    const k = this.realPixels();
    const wanted = CONFIG.GAME_HEIGHT / CONFIG.CAMERA_VIEW_HEIGHT * k; // real px per map px
    let n = Math.max(1, Math.round(wanted));
    if (CONFIG.GAME_HEIGHT * k / n > CONFIG.CAMERA_VIEW_HEIGHT * CONFIG.CAMERA_VIEW_MAX_STRETCH) n++;
    return n / k;
  }
  get viewH() { return CONFIG.GAME_HEIGHT / this.zoom; }
  get viewW() { return this.viewH * CONFIG.GAME_WIDTH / CONFIG.GAME_HEIGHT; }

  // Real screen pixels per screen unit (window zoom x the screen's pixel
  // density, e.g. 2 on a Retina screen).
  realPixels() {
    return gameScreen.scale * pixelDensity();
  }

  // Round a world position to the nearest real screen pixel.
  snapWorld(v) {
    const n = this.zoom * this.realPixels(); // real pixels per map pixel
    return Math.round(v * n) / n;
  }

  // Where the camera WANTS to be: the player in the middle of the view.
  // (Centred a little above the feet, on the body.)
  targetFor(player) {
    return {
      x: player.x - this.viewW / 2,
      y: player.y - CONFIG.CAMERA_FOCUS_HEIGHT - this.viewH / 2,
    };
  }

  // Jump straight to the player (at the start of a run).
  snapTo(player) {
    const t = this.targetFor(player);
    this.x = t.x;
    this.y = t.y;
    this.clamp();
  }

  // Glide toward the player. Using 1 - e^(-speed * dt) makes the glide
  // feel the same at any frame rate.
  follow(player, dt) {
    const t = this.targetFor(player);
    const k = 1 - Math.exp(-CONFIG.CAMERA_SMOOTHING * dt);
    this.x += (t.x - this.x) * k;
    this.y += (t.y - this.y) * k;
    this.clamp();
  }

  // Never show past the map edges. (If the map is smaller than the view
  // in one direction, centre it instead.)
  clamp() {
    const mw = CONFIG.WORLD_WIDTH, mh = CONFIG.WORLD_HEIGHT;
    this.x = this.viewW >= mw ? (mw - this.viewW) / 2 : constrain(this.x, 0, mw - this.viewW);
    this.y = this.viewH >= mh ? (mh - this.viewH) / 2 : constrain(this.y, 0, mh - this.viewH);
  }

  // Start drawing in world coordinates (call inside gameScreen.beginGame()).
  begin() {
    push();
    scale(this.zoom);
    // Moved by whole real pixels, so sprites drawn on whole pixels stay sharp.
    translate(-this.snapWorld(this.x), -this.snapWorld(this.y));
  }

  end() {
    pop();
  }

  // Convert a screen point (e.g. the mouse) to a world point.
  toWorld(sx, sy) {
    return { x: sx / this.zoom + this.x, y: sy / this.zoom + this.y };
  }

  // The part of a w×h image the camera can see, in whole pixels (with a
  // 1-pixel margin so there are no gaps at the edges).
  visibleRect(w, h) {
    const x0 = Math.max(0, Math.floor(this.x) - 1);
    const y0 = Math.max(0, Math.floor(this.y) - 1);
    const x1 = Math.min(w, Math.ceil(this.x + this.viewW) + 1);
    const y1 = Math.min(h, Math.ceil(this.y + this.viewH) + 1);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
}

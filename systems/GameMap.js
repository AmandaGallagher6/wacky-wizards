// =====================================================================
// systems/GameMap.js — loads your map art and draws it.
//
// All map files are the same size and perfectly aligned. To keep drawing
// fast, two layers are PRE-RENDERED once at load (combined into one image
// each), so every frame draws just two images:
//
//   base = main_ground  ×  main_shadows   (shadows applied with MULTIPLY)
//   top  = main_overlays × main_shadows   (overlays drawn in front of
//                                           characters, shadowed the same way)
//
// Each frame only the part of the map the camera can see is drawn.
// (Movement and depth colour maps are read in later steps.)
// =====================================================================

class GameMap {
  // Load every image, then build the two combined layers. "async" means
  // it can wait ("await") for the files to arrive before carrying on.
  async load() {
    const p = CONFIG.MAP_FILES;
    this.ground = await loadImage(p.ground);
    this.shadows = await loadImage(p.shadows);
    this.overlays = await loadImage(p.overlays);
    this.movementImage = await loadImage(p.movement);
    const depthImage = await loadImage(p.depth);

    // Where things can walk, and the depth zones (read once into fast
    // lookup grids).
    this.movement = new MovementMap(this.movementImage, this.ground, depthImage, this.overlays);
    // Characters are tinted by the shadow under their feet.
    this.movement.setShadowLayer(this.shadows);
    // The bouncy mushrooms and their orange trigger zones.
    this.movement.mushrooms = new Mushrooms(this.movement);

    this.width = this.ground.width;
    this.height = this.ground.height;

    this.base = this.combine(this.ground, this.shadows);
    this.top = this.combine(this.overlays, this.shadows);
  }

  // Make a new image: `art`, with `shadow` multiplied on top, cut back to
  // the shape of `art` (so shadows never appear where there's no art).
  combine(art, shadow) {
    const g = createGraphics(this.width, this.height);
    g.pixelDensity(1); // 1 = real size. (On a Retina screen the default 2 would use 4x the memory.)
    g.image(art, 0, 0);
    g.blendMode(MULTIPLY);
    g.image(shadow, 0, 0);
    g.blendMode(BLEND);
    // Keep only the pixels where `art` exists. ("destination-in" is a
    // browser canvas mode: keep what's there, but only inside the new shape.)
    g.drawingContext.globalCompositeOperation = "destination-in";
    g.image(art, 0, 0);
    g.drawingContext.globalCompositeOperation = "source-over";
    return g;
  }

  // Draw the ground + shadows layer (call inside camera.begin()/end()).
  drawBase(camera) {
    this.drawVisible(this.base, camera);
  }

  // Draw the overlays layer, in front of characters.
  drawTop(camera) {
    this.drawVisible(this.top, camera);
  }

  // DEBUG: the movement map, see-through, over the world.
  drawMovementDebug(camera) {
    push();
    tint(255, 90); // 90 of 255 = mostly see-through
    this.drawVisible(this.movementImage, camera);
    pop();
    if (this.movement.mushrooms) this.movement.mushrooms.drawDebug();
  }

  // Draw only the rectangle of `layer` that the camera can see. p5's
  // image() can copy part of an image: (img, where x, y, w, h, from x, y, w, h).
  drawVisible(layer, camera) {
    const v = camera.visibleRect(this.width, this.height);
    if (v.w <= 0 || v.h <= 0) return;
    // No smoothing: the camera shows each map pixel as a whole number of
    // screen pixels, so every map pixel comes out as an even, sharp square.
    drawingContext.imageSmoothingEnabled = false;
    image(layer, v.x, v.y, v.w, v.h, v.x, v.y, v.w, v.h);
    drawingContext.imageSmoothingEnabled = true;
  }
}

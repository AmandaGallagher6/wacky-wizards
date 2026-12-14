// =====================================================================
// systems/Renderer.js — draws the game WORLD (not the HUD: see HUD.js).
// It only READS the game state; it never changes it.
//
// Order, back to front (all in world/map pixels, through the camera):
//  1. the map's ground with its shadows (pre-combined in GameMap)
//  1b. shadows of characters that are behind an object (MULTIPLY)
//  2. Y-SORTED things that are BEHIND an object (entity.behind, worked
//     out in MovementMap.updateBehind): further up the map first
//  3. the map's overlays (trees, roofs…), which cover those
//  3b. shadows of characters in front of the overlays, so a shadow isn't
//      hidden by the very object you're standing on (the big log)
//  4. Y-SORTED everything else, in front of the overlays
//  5. effects (floating text, rings)
// So a character behind a tree is hidden where the tree covers it (no
// fading, no silhouette), and a character in front is never covered.
// Each entity's "visual" is looked up in ASSETS: a sprite sheet (the
// player) or a labelled grey placeholder shape (everything else).
// Players and enemies are tinted by entity.shade, the map shadow under
// their feet (worked out in Game.updateShading).
// =====================================================================

class Renderer {
  drawWorld(game, camera, map) {
    this.camera = camera; // for snapping sprites to whole screen pixels
    // Colour behind the map, for its see-through edges.
    noStroke();
    fill(CONFIG.MAP_BACKGROUND);
    rect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);

    camera.begin(); // from here on: map pixels
    // SCREEN SHAKE: right after the player loses health, nudge the whole
    // world a few pixels in a random direction (fading out quickly).
    push();
    const p = game.players[0];
    if (p && p.hurtTimer > 0) {
      const strength = CONFIG.SHAKE_STRENGTH * (p.hurtTimer / CONFIG.HURT_FLASH_TIME);
      translate(random(-strength, strength), random(-strength, strength));
    }

    this.markOnScreen(game, camera);
    map.drawBase(camera); // 1. ground + shadows
    // 1b. Shadows of characters behind an object: under the overlays too.
    for (const pl of game.players) if (pl.behind) this.drawSpriteShadow(pl);
    for (const e of game.enemies) if (e.behind && !e.hidden && e.onScreen) this.drawEnemyShadow(e);

    // Collect everything that should be y-sorted: players, clones and
    // spells now; enemies and level objects will join this list later.
    // [...a, ...b] makes ONE new list containing all of them.
    // (Vanished sneaky goblins aren't drawn — only their "!!" marker is.)
    const drawList = [
      ...game.pickups, ...game.players, ...game.clones,
      ...game.enemies.filter((e) => !e.hidden && e.onScreen), // only ones near the view
      ...game.projectiles, ...game.enemyProjectiles,
    ];

    // Smaller y (higher on screen) first.
    drawList.sort((a, b) => a.y - b.y);

    // Archers about to shoot: a faint dashed line toward their target,
    // drawn under everything so it doesn't hide anything.
    for (const e of game.enemies) {
      if (!e.aiming) continue;
      const t = game.nearestPlayer(e.x, e.y);
      if (!t) continue;
      stroke(20, 150);
      strokeWeight(1.5);
      drawingContext.setLineDash([6, 6]);
      line(e.x, e.y - 20, t.x, t.y - 20);
      drawingContext.setLineDash([]);
    }

    for (const entity of drawList) {
      if (entity.behind) this.drawEntity(entity); // 2. behind objects
    }
    map.drawTop(camera); // 3. overlays
    // 3b. Shadows of characters in front: on top of the overlays, so
    // walking on the log (which is overlay art) keeps your shadow.
    for (const pl of game.players) if (!pl.behind) this.drawSpriteShadow(pl);
    for (const e of game.enemies) if (!e.behind && !e.hidden && e.onScreen) this.drawEnemyShadow(e);
    for (const a of game.enemyProjectiles) this.drawArrowShadow(a, map);
    for (const pk of game.pickups) this.drawDropShadow(pk, map);
    for (const entity of drawList) {
      if (!entity.behind) this.drawEntity(entity); // 4. in front
    }
    if (CONFIG.SHOW_DEBUG && CONFIG.DEBUG_SHOW_MOVEMENT_MAP) map.drawMovementDebug(camera);

    // 4. Effects (floating text, rings, lightning flashes) go on top of
    //    everything, then any ice shields popping.
    Effects.draw(game.effects);
    this.drawShieldPops(Math.min(deltaTime / 1000, 0.1));
    pop(); // end of screen shake
    camera.end();
  }

  // Which enemies to draw: those whose picture (about 100 pixels each
  // side of the feet and 160 above) reaches within drawMargin of the
  // camera view. e.onScreen is a plain true/false the game also reads to
  // skip shading and animation for the others. Coming back on screen
  // marks the shade "stale" so it's set at once, not faded in.
  markOnScreen(game, camera) {
    const m = ENEMY_GROUP.drawMargin;
    const left = camera.x - m - 100, right = camera.x + camera.viewW + m + 100;
    const top = camera.y - m - 30, bottom = camera.y + camera.viewH + m + 160;
    this.enemiesDrawn = 0;
    for (const e of game.enemies) {
      const on = e.x > left && e.x < right && e.y > top && e.y < bottom;
      if (on && e.onScreen === false) e.shadeStale = true;
      e.onScreen = on;
      if (on && !e.hidden) this.enemiesDrawn++;
    }
  }

  drawEntity(entity) {
    const asset = ASSETS[entity.visual];
    if (!asset) {
      // Missing asset entry: draw an obvious warning instead of crashing.
      this.drawMissing(entity);
      return;
    }
    if (entity instanceof Clone && SPELL_IMAGES.lightning.split) {
      // A Lightning + Split clone: the lightning-shaped copy, fading out
      // during its last moments.
      const fade = Math.min(1, entity.timeLeft / CONFIG.CLONE_FADE_TIME);
      this.drawLightning(entity.enhanced ? "enhanceSplit" : "split", entity.x, entity.y, entity.faceLeft, entity.sizeScale, fade);
      return;
    }
    if (entity instanceof Pickup && DROP_IMAGES[entity.kind]) {
      this.drawDrop(entity); // the drop's own art (no label: scrolls are a surprise)
      return;
    } else if (entity instanceof Arrow && ENEMY_IMAGES.archer?.arrows?.front) {
      this.drawFlyingArrow(entity);
    } else if (entity instanceof Enemy && ENEMY_IMAGES[entity.type]) {
      this.drawEnemySprite(entity); // the enemy's own art
    } else if (asset.kind === "placeholder") {
      this.drawPlaceholder(entity, asset);
    } else if (asset.kind === "sprite") {
      this.drawPlayerSprite(entity, asset);
    } else if (asset.kind === "fireball") {
      this.drawFireball(entity, asset);
    }

    // Enemies: a small health bar and any status effects.
    if (entity instanceof Enemy) this.drawEnemyStatus(entity);

    // Spell scrolls: a small picture of the symbol they teach, under them.
    if (entity instanceof Pickup && entity.symbolId) this.drawScrollSymbol(entity);

    // Shields: outer first. Only players have them. With the art, one
    // bubble picture (on top of the player); otherwise placeholder rings.
    if (entity.shields) {
      if (SPELL_IMAGES.ice.normal) this.drawIceBubble(entity);
      else entity.shields.forEach((sh, i) => this.drawShield(entity, sh, i));
    }
  }

  drawPlaceholder(entity, asset) {
    const x = entity.x;
    const y = entity.y;          // feet / ground position
    // Some entities (projectiles) set their own size from spell stats;
    // others can be scaled up (a player grown by Lightning + Enlarge).
    const scale = entity.sizeScale ?? 1;
    const w = (entity.drawSize ?? asset.width) * scale;
    const h = (entity.drawSize ?? asset.height) * scale;
    // "height" = how far above the ground it floats (0 = standing on it).
    const lift = entity.height ?? 0;
    // Standing things sit ON their feet point; floating things are
    // centred "lift" pixels above their shadow.
    const centerY = lift > 0 ? y - lift : y - h / 2;

    // Soft shadow on the ground: shows where the "ground" point is.
    noStroke();
    fill(0, 60);                 // black, mostly transparent
    ellipse(x, y, w * 0.9, w * 0.35);

    // The main shape. Flash white right after being hit; blink while
    // invulnerable (alpha = see-through-ness, 255 = solid).
    const flashing = entity.flashTimer > 0;
    const blinking = (entity.invulnerableTimer > 0 && Math.floor(entity.invulnerableTimer * 12) % 2 === 0) ||
      entity.blinkingOff; // a drop that's about to vanish
    // Darker in the map's shadows: multiply the grey by entity.shade.
    const grey = flashing ? 255 : asset.shade;
    const sh = entity.shade;
    if (sh) fill((grey * sh.r) / 255, (grey * sh.g) / 255, (grey * sh.b) / 255, blinking ? 90 : 255);
    else fill(grey, blinking ? 90 : 255);
    stroke(40);
    strokeWeight(2);
    if (asset.shape === "circle") {
      ellipse(x, centerY, w, h);
    } else if (asset.shape === "square") {
      rectMode(CENTER);
      rect(x, centerY, w, h);
      rectMode(CORNER);          // put p5 back to its default
    } else if (asset.shape === "triangle") {
      if (entity.angle !== undefined) {
        // A triangle pointing the way the entity moves (projectiles).
        push();
        translate(x, centerY);
        rotate(entity.angle);
        triangle(w / 2, 0, -w / 2, -h * 0.4, -w / 2, h * 0.4);
        pop();
      } else {
        triangle(x, centerY - h / 2, x - w / 2, centerY + h / 2, x + w / 2, centerY + h / 2);
      }
    }

    // Facing indicator: a small dark triangle pointing where the entity
    // faces, so you can check all 8 directions before real sprites exist.
    if (entity.facing) this.drawFacingArrow(x, centerY, entity.facing, w / 2);

    // Label above the shape.
    noStroke();
    fill(20);
    textAlign(CENTER, BOTTOM);
    worldTextSize(lift > 0 ? 10 : 13);
    text(entity.label ?? asset.label, x, centerY - h / 2 - 4); // an entity can override its label
  }

  // ---------------- enemy sprites ----------------

  // The frame an enemy shows right now: front or back, stand or walk.
  enemyFrame(e) {
    const art = CONFIG.ENEMY_ART[e.type];
    const frames = ENEMY_IMAGES[e.type][e.faceBack ? "back" : "front"];
    // Attacking: hit_1 = wind-up, hit_2 = swing (if it has those frames).
    if (e.attackPose && art.attackFrames !== false) return e.attackPose === "swing" ? frames.hit_2 : frames.hit_1;
    if (!e.moving) return frames.stand;
    return Math.floor(e.walkTime * art.walkRate) % 2 === 0 ? frames.walk_1 : frames.walk_2;
  }

  // An enemy, standing on its feet point, flipped to face left when
  // needed (around the feet, so it doesn't jump sideways), darkened by
  // map shadows and flashing white just after it's hit.
  drawEnemySprite(e) {
    const art = CONFIG.ENEMY_ART[e.type];
    push();
    translate(this.camera.snapWorld(e.x), this.camera.snapWorld(e.y));
    scale(e.faceLeft ? -art.scale : art.scale, art.scale);
    this.drawFrame(this.enemyFrame(e), art.feetX, art.feetY, e.shade, e.flashTimer > 0);
    // The archer's arrow on his bow (lined up with his frames), while loaded.
    const arrows = ENEMY_IMAGES[e.type].arrows;
    if (arrows && e.arrowLoaded) {
      this.drawFrame(arrows[e.faceBack ? "back" : "front"], art.feetX, art.feetY, e.shade, e.flashTimer > 0);
    }
    pop();
  }

  // ---------------- generated shadows ----------------

  // A solid silhouette of a frame in ENEMY_SHADOW_COLOR (same shape, from
  // its alpha). Made once per frame and remembered ("cached") in a
  // WeakMap: a list keyed by the frame itself.
  silhouette(frame) {
    if (!this.silhouettes) this.silhouettes = new WeakMap();
    let s = this.silhouettes.get(frame);
    if (!s) {
      s = document.createElement("canvas");
      s.width = frame.width;
      s.height = frame.height;
      const g = s.getContext("2d");
      g.drawImage(frame, 0, 0);
      const c = CONFIG.ENEMY_SHADOW_COLOR;
      g.globalCompositeOperation = "source-in"; // keep only the shape
      g.fillStyle = `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
      g.fillRect(0, 0, s.width, s.height);
      this.silhouettes.set(frame, s);
    }
    return s;
  }

  // How visible a shadow is at a spot: full, fading out in map shadow.
  shadowAlpha(opacity, mapShadow) {
    return opacity * (1 - constrain(mapShadow / CONFIG.PLAYER_SHADOW_FADE_FULL, 0, 1));
  }

  // Squash and slant from the feet (the origin): a point h pixels up ends
  // up h × SQUASH up and h × SQUASH × tan(SLANT) to the right.
  //   applyMatrix(a, b, c, d, e, f): x' = a·x + c·y + e,  y' = b·x + d·y + f
  shadowTransform() {
    const squash = CONFIG.ENEMY_SHADOW_SQUASH;
    const lean = Math.tan(CONFIG.ENEMY_SHADOW_SLANT * Math.PI / 180) * squash;
    applyMatrix(1, 0, -lean, squash, 0, 0); // y is negative upward, so -lean leans right
  }

  // An enemy's shadow: the silhouette of the frame it shows now (and the
  // archer's arrow on his bow), mirrored with it, then squashed and slanted
  // so it always falls to the right, with its feet on the enemy's feet.
  drawEnemyShadow(e) {
    if (!ENEMY_IMAGES[e.type]) return;
    const alpha = this.shadowAlpha(CONFIG.ENEMY_SHADOW_OPACITY, e.shade ? e.shade.a : 0);
    if (alpha <= 0.01) return;
    const art = CONFIG.ENEMY_ART[e.type];
    const ctx = drawingContext;
    push();
    translate(this.camera.snapWorld(e.x), this.camera.snapWorld(e.y));
    this.shadowTransform();                                     // falls right…
    scale(e.faceLeft ? -art.scale : art.scale, art.scale);      // …only the shape mirrors
    blendMode(MULTIPLY);
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.silhouette(this.enemyFrame(e)), -art.feetX, -art.feetY);
    const arrows = ENEMY_IMAGES[e.type].arrows;
    if (arrows && e.arrowLoaded) {
      ctx.drawImage(this.silhouette(arrows[e.faceBack ? "back" : "front"]), -art.feetX, -art.feetY);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;
    blendMode(BLEND);
    pop();
  }

  // ---------------- drops ----------------

  // How big a drop is drawn, and how far up it is right now (bobbing).
  dropLook(pk) {
    const L = CONFIG.DROP_LOOK;
    const big = pk.kind === "mana" && pk.amount > DROPS.manaAmount;
    return {
      scale: L.scale * (big ? L.bigManaScale : 1),
      bob: (0.5 + 0.5 * Math.sin(pk.age * L.bobSpeed)) * L.bobHeight,
    };
  }

  // A drop: its picture standing on its ground point (the bottom-middle
  // of its solid part), lifted by the bob; faint while it's blinking out.
  drawDrop(pk) {
    const d = DROP_IMAGES[pk.kind];
    const look = this.dropLook(pk);
    const ctx = drawingContext;
    push();
    translate(this.camera.snapWorld(pk.x), this.camera.snapWorld(pk.y - look.bob));
    scale(look.scale);
    if (pk.blinkingOff) ctx.globalAlpha = 0.35;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(d.image.canvas || d.image.elt, -(d.box.x0 + d.box.x1 + 1) / 2, -(d.box.y1 + 1));
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;
    pop();
  }

  // A drop's shadow: its silhouette squashed and slanted like the
  // enemies' shadows, staying on the ground while the drop bobs, fading
  // in map shadows.
  drawDropShadow(pk, map) {
    const d = DROP_IMAGES[pk.kind];
    if (!d || pk.dead) return;
    const mapShadow = map && map.movement ? map.movement.shadeAt(pk.x, pk.y).a : 0;
    const alpha = this.shadowAlpha(CONFIG.DROP_LOOK.shadowOpacity, mapShadow) * (pk.blinkingOff ? 0.35 : 1);
    if (alpha <= 0.01) return;
    if (!d.canvas) {
      // (A plain canvas copy, so silhouette() can use it like a frame.)
      d.canvas = document.createElement("canvas");
      d.canvas.width = d.image.width;
      d.canvas.height = d.image.height;
      d.canvas.getContext("2d").drawImage(d.image.canvas || d.image.elt, 0, 0);
    }
    const look = this.dropLook(pk);
    const ctx = drawingContext;
    push();
    translate(this.camera.snapWorld(pk.x), this.camera.snapWorld(pk.y));
    this.shadowTransform();
    scale(look.scale);
    blendMode(MULTIPLY);
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.silhouette(d.canvas), -(d.box.x0 + d.box.x1 + 1) / 2, -(d.box.y1 + 1));
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;
    blendMode(BLEND);
    pop();
  }

  // A flying arrow's small shadow: its silhouette on the ground, moved
  // the way a point at the arrow's height falls (right and a little up),
  // pointing the same way as the arrow.
  drawArrowShadow(a, map) {
    const arrow = ENEMY_IMAGES.archer?.arrows?.front;
    if (!arrow) return;
    const mapShadow = map && map.movement ? map.movement.shadeAt(a.x, a.y).a : 0;
    const alpha = this.shadowAlpha(CONFIG.ARROW_SHADOW_OPACITY, mapShadow);
    if (alpha <= 0.01) return;
    const art = CONFIG.ENEMY_ART.archer;
    const squash = CONFIG.ENEMY_SHADOW_SQUASH;
    const lean = Math.tan(CONFIG.ENEMY_SHADOW_SLANT * Math.PI / 180) * squash;
    const ctx = drawingContext;
    push();
    translate(this.camera.snapWorld(a.x + a.height * lean), this.camera.snapWorld(a.y - a.height * squash));
    rotate(a.angle);
    scale(art.scale);
    blendMode(MULTIPLY);
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.silhouette(arrow), -art.arrowTipX, -art.arrowTipY);
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;
    blendMode(BLEND);
    pop();
  }

  // A flying arrow: always archer_arrow.png (the whole arrow), turned so
  // its tip points the way it flies, with the tip on the arrow's position
  // (lifted to its flying height).
  drawFlyingArrow(a) {
    const art = CONFIG.ENEMY_ART.archer;
    push();
    translate(this.camera.snapWorld(a.x), this.camera.snapWorld(a.y - a.height));
    rotate(a.angle); // the art points right, which is angle 0
    scale(art.scale);
    this.drawFrame(ENEMY_IMAGES.archer.arrows.front, art.arrowTipX, art.arrowTipY, null, false);
    pop();
  }

  // Draw a single picture (canvas) with (feetX, feetY) at the origin,
  // without smoothing (sharp pixels), multiplied by shade = { r, g, b }
  // (255 = no change) and optionally flashed white.
  drawFrame(frame, feetX, feetY, shade, flash) {
    const ctx = drawingContext;
    const tinted = shade && (shade.r < 254.5 || shade.g < 254.5 || shade.b < 254.5);
    let source = frame;
    if (tinted || flash) {
      // Work on a scratch canvas: copy, multiply the shade colour over
      // it, cut back to the frame's own shape, then (if hit) brighten.
      if (!this.frameScratch) this.frameScratch = document.createElement("canvas");
      const c = this.frameScratch;
      if (c.width !== frame.width || c.height !== frame.height) { c.width = frame.width; c.height = frame.height; }
      const g = c.getContext("2d");
      g.globalCompositeOperation = "source-over";
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(frame, 0, 0);
      if (tinted) {
        g.globalCompositeOperation = "multiply";
        g.fillStyle = `rgb(${shade.r}, ${shade.g}, ${shade.b})`;
        g.fillRect(0, 0, c.width, c.height);
        g.globalCompositeOperation = "destination-in";
        g.drawImage(frame, 0, 0);
      }
      if (flash) {
        g.globalCompositeOperation = "source-atop"; // only where it's solid
        g.fillStyle = "rgba(255, 255, 255, 0.7)";
        g.fillRect(0, 0, c.width, c.height);
      }
      g.globalCompositeOperation = "source-over";
      source = c;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, -feetX, -feetY);
    ctx.imageSmoothingEnabled = true;
  }

  // ---------------- the player's sprite ----------------

  // Where the walk cycle is right now (see Player.updateLook):
  //   tilt = lean in radians, lift = map pixels above the ground,
  //   hop  = 0 on the ground … 1 at the top of a hop.
  // walkPhase counts hops. With cos/sin of (PI × phase):
  //   phase 0   → landed, leaning one way   (cos = 1,  sin = 0)
  //   phase 0.5 → top of the hop, upright   (cos = 0,  sin = 1)
  //   phase 1   → landed, leaning the OTHER way (cos = -1)
  // so one smooth formula gives "land tilted → rise upright → land tilted
  // the other way → …". abs(sin) is a bounce: it hits 0 at each landing.
  // walkAmount (0–1) fades all of it in and out when you start / stop.
  // A mushroom bounce adds p.bounceLift on top (and its own "hop"
  // amount, so the shadow shrinks at the top of a big bounce too).
  walkPose(p) {
    const amount = p.walkAmount ?? 0;
    const phase = p.walkPhase ?? 0;
    const hop = Math.abs(Math.sin(Math.PI * phase)) * amount;
    const bounceLift = p.bounceLift ?? 0;
    const bounceHop = p.bounce ? bounceLift / p.bounce.height : 0;
    return {
      tilt: radians(CONFIG.WALK_TILT_DEGREES) * Math.cos(Math.PI * phase) * amount,
      lift: CONFIG.WALK_HOP_HEIGHT * hop + bounceLift,
      hop: Math.max(hop, bounceHop),
    };
  }

  // Which cell of the sheet to use: { col, row }. Walking frame while
  // moving or bouncing UP the mushrooms; standing frame when still or
  // bouncing DOWN.
  spriteCell(p, asset) {
    const side = asset.columns[p.faceLeft ? "left" : "right"];
    const walking = p.bounce ? p.bounce.dir === "up" : p.moving;
    return { col: walking ? side.walk : side.stand, row: p.faceBack ? 1 : 0 };
  }

  drawPlayerSprite(p, asset) {
    const images = SPRITE_IMAGES[p.visual];
    if (!images) {
      this.drawMissing(p); // the PNG didn't load
      return;
    }
    const pose = this.walkPose(p);
    const { col, row } = this.spriteCell(p, asset);
    // Blink while invulnerable (just got hit).
    const blinking = p.invulnerableTimer > 0 && Math.floor(p.invulnerableTimer * 12) % 2 === 0;

    push();
    // Move to the feet, lift by the hop, then rotate: rotating AFTER
    // moving to the feet makes the sprite lean around its feet.
    // (Snapped to a whole screen pixel, so the art's pixels stay sharp.)
    translate(this.camera.snapWorld(p.x), this.camera.snapWorld(p.y - pose.lift));
    rotate(pose.tilt);
    scale(asset.scale * (p.sizeScale ?? 1)); // Lightning + Enlarge makes you bigger
    if (blinking) drawingContext.globalAlpha = 0.35;
    this.drawCell(images.image, col, row, asset, p.shade);
    drawingContext.globalAlpha = 1;
    pop();
  }

  // A fireball: start frame, then flickering between its 2 frames. The
  // art points left, so it's turned to face the way it flies, around its
  // head (the bright core), which sits on the fireball's position (lifted
  // to its flying height). Never shaded by map shadows.
  drawFireball(p, asset) {
    const images = SPRITE_IMAGES[p.visual];
    if (!images) {
      this.drawMissing(p); // the PNGs didn't load
      return;
    }
    const set = p.stats.explosionRadius > 0 ? "enhanced" : "normal"; // Enhance = explodes
    const art = asset[set];
    const frames = images[set];
    const img = p.age < CONFIG.FIRE_START_TIME ? frames.start
      : frames.frames[Math.floor((p.age - CONFIG.FIRE_START_TIME) * CONFIG.FIRE_FLICKER_RATE) % 2];
    // Enlarge: drawn bigger by the same amount as its hitbox.
    const s = p.stats.size / ELEMENTS.fire.stats.size;

    push();
    translate(this.camera.snapWorld(p.x), this.camera.snapWorld(p.y - (p.height ?? 0)));
    rotate(p.angle - Math.PI); // the art faces left, which is angle PI
    scale(s);
    drawingContext.imageSmoothingEnabled = false; // sharp pixel art
    drawingContext.drawImage(img.canvas || img.elt, -art.headX, -art.headY);
    drawingContext.imageSmoothingEnabled = true;
    pop();
  }

  // The player's shadow on the ground (player_shadow.png, MULTIPLY). It
  // doesn't hop or lean; at the top of a hop it gets a little smaller
  // (but stays just as dark). Standing in a map shadow fades it out, so
  // the two shadows don't stack into an extra-dark patch.
  drawSpriteShadow(p) {
    const asset = ASSETS[p.visual];
    const images = SPRITE_IMAGES[p.visual];
    if (!asset || asset.kind !== "sprite" || !images || !images.shadow) return;
    const pose = this.walkPose(p);
    const mapShadow = p.shade ? p.shade.a : 0; // how opaque the map shadow is here
    const alpha = 1 - constrain(mapShadow / CONFIG.PLAYER_SHADOW_FADE_FULL, 0, 1);
    if (alpha <= 0.01) return;

    const { col, row } = this.spriteCell(p, asset);
    push();
    translate(this.camera.snapWorld(p.x), this.camera.snapWorld(p.y));
    scale(asset.scale * (p.sizeScale ?? 1) * (1 - CONFIG.PLAYER_SHADOW_HOP_SHRINK * pose.hop));
    blendMode(MULTIPLY);
    drawingContext.globalAlpha = alpha;
    this.drawCell(images.shadow, col, row, asset, null);
    drawingContext.globalAlpha = 1;
    blendMode(BLEND);
    pop();
  }

  // Draw one cell of a sprite sheet with its feet at (0, 0), optionally
  // tinted (MULTIPLIED) by shade = { r, g, b } (255 = no change).
  //
  // Why not p5's tint()? In p5 2.x, tint() re-colours the WHOLE sheet
  // every frame and isn't a pure multiply. Here we copy just the one cell
  // onto a small scratch canvas, multiply a colour over it, and cut the
  // result back to the cell's own shape ("destination-in") so the see-
  // through parts stay see-through.
  drawCell(img, col, row, asset, shade) {
    const w = asset.cellWidth, h = asset.cellHeight;
    const sx = col * w, sy = row * h;
    const source = img.canvas || img.elt; // the browser image behind the p5.Image
    const ctx = drawingContext;
    const tinted = shade && (shade.r < 254.5 || shade.g < 254.5 || shade.b < 254.5);
    // Pixel art: no smoothing, so each art pixel stays a sharp square.
    ctx.imageSmoothingEnabled = false;
    if (!tinted) {
      ctx.drawImage(source, sx, sy, w, h, -asset.feetX, -asset.feetY, w, h);
      ctx.imageSmoothingEnabled = true;
      return;
    }
    if (!this.scratch) this.scratch = document.createElement("canvas");
    const c = this.scratch;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d");
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, w, h);
    g.drawImage(source, sx, sy, w, h, 0, 0, w, h);
    g.globalCompositeOperation = "multiply";
    g.fillStyle = `rgb(${shade.r}, ${shade.g}, ${shade.b})`;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(source, sx, sy, w, h, 0, 0, w, h);
    g.globalCompositeOperation = "source-over";
    ctx.drawImage(c, -asset.feetX, -asset.feetY);
    ctx.imageSmoothingEnabled = true;
  }

  // The symbol a scroll teaches, drawn in a little tile under it, using
  // your most typical recording of that symbol (like the canvas icons).
  drawScrollSymbol(pk) {
    const size = 40;
    const x = pk.x - size / 2;
    const y = pk.y + 8;               // just below its shadow
    const alpha = pk.blinkingOff ? 90 : 255;
    fill(250, alpha);
    stroke(30, alpha);
    strokeWeight(1.5);
    rect(x, y, size, size, 6);
    const drawing = symbolRecognizer.representative(pk.symbolId);
    if (drawing) {
      stroke(20, alpha);
      strokeWeight(2);
      drawPointsFitted(drawing, x + 6, y + 6, size - 12, size - 12);
    }
  }

  // A health bar under an enemy, plus "BURNING" / "SLOWED" if they apply.
  drawEnemyStatus(e) {
    const w = Math.max(30, e.radius * 2.4);
    const x = e.x - w / 2;
    const y = e.y + 6;
    noStroke();
    fill(30);
    rect(x, y, w, 5);
    fill(220);
    rect(x, y, w * Math.max(0, e.hp / e.maxHp), 5);

    const status = [];
    if (e.burn) status.push("BURNING");
    if (e.slowTimer > 0) status.push("SLOWED");
    if (status.length > 0) {
      fill(240);
      textAlign(CENTER, TOP);
      worldTextSize(10);
      text(status.join(" "), e.x, y + 7);
    }
  }

  // ---------------- Lightning and Ice art ----------------

  // A lightning picture (flash or clone) standing on (x, y): flipped to
  // face the same way as the player, sized like them, `alpha` 0–1.
  // The art faces the opposite way to the player's default look, so it's
  // flipped when the player is NOT facing left.
  drawLightning(look, x, y, faceLeft, size, alpha) {
    const img = SPELL_IMAGES.lightning[look] || SPELL_IMAGES.lightning.normal;
    if (!img) return;
    const art = SPELL_ART.lightning;
    const ctx = drawingContext;
    push();
    translate(this.camera.snapWorld(x), this.camera.snapWorld(y));
    scale(faceLeft ? size : -size, size);
    ctx.globalAlpha = constrain(alpha, 0, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img.canvas || img.elt, -art.feetX, -art.feetY);
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;
    pop();
  }

  // An entity's ice shields as ONE bubble picture: the two-shield version
  // while both are up (sized to the outer one), otherwise the single one
  // (sized to whichever is left). Enhanced spells use the enhanced art.
  // Centred ICE_LOOK.height above the feet, a little see-through, drawn on
  // top of the player, not shaded. A shield that disappears (broken or
  // timed out) pops: grows a little while fading (see drawShieldPops).
  drawIceBubble(entity) {
    const shields = entity.shields;
    this.noteShieldPops(entity);
    if (!shields || shields.length === 0) return;
    const outer = shields[0];
    const two = shields.length > 1;
    const look = (outer.enhanced ? "enhance" : "normal");
    const key = two ? (outer.enhanced ? "enhanceSplit" : "split") : look;
    this.drawBubble(key, entity.x, entity.y - CONFIG.ICE_LOOK.height, outer.radius, CONFIG.ICE_LOOK.opacity);
  }

  // One bubble picture centred on (cx, cy) with its outer edge `radius` away.
  drawBubble(key, cx, cy, radius, alpha) {
    const img = SPELL_IMAGES.ice[key];
    if (!img) return;
    const art = SPELL_ART.ice;
    const artR = key.startsWith("enhance") ? art.enhancedRadius : art.radius;
    const k = radius / artR;
    const ctx = drawingContext;
    push();
    translate(this.camera.snapWorld(cx), this.camera.snapWorld(cy));
    scale(k);
    ctx.globalAlpha = constrain(alpha, 0, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img.canvas || img.elt, -art.centreX, -art.centreY);
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;
    pop();
  }

  // Watch an entity's shields from frame to frame: one that's gone since
  // last frame (broken or run out) gets a short "pop" (drawn by
  // drawShieldPops). Purely for looks, so the game itself is untouched.
  noteShieldPops(entity) {
    if (!this.lastShields) this.lastShields = new Map();
    if (!this.pops) this.pops = [];
    const before = this.lastShields.get(entity) || [];
    const now = entity.shields || [];
    // New shields appeared = a recast replaced the old ones: no pop then.
    const recast = now.some((n) => !before.includes(n));
    for (const sh of before) {
      if (recast || now.includes(sh)) continue;
      this.pops.push({
        entity, key: sh.enhanced ? "enhance" : "normal", radius: sh.radius, age: 0,
      });
    }
    this.lastShields.set(entity, [...now]);
  }

  // The popping bubbles: growing to popScale while fading out over popTime.
  drawShieldPops(dt) {
    if (!this.pops) return;
    const L = CONFIG.ICE_LOOK;
    for (const p of this.pops) {
      p.age += dt;
      const t = Math.min(1, p.age / L.popTime);
      const e = p.entity;
      this.drawBubble(p.key, e.x, e.y - L.height, p.radius * lerp(1, L.popScale, t), L.opacity * (1 - t));
    }
    this.pops = this.pops.filter((p) => p.age < L.popTime);
  }

  // An Ice shield: a ring around the entity. index 0 = outer, 1 = inner.
  drawShield(entity, sh, index) {
    const asset = ASSETS.iceShield;
    const cy = entity.y - 20;
    // Fade out during the last second so you can see it's ending.
    const alpha = 255 * Math.min(1, sh.timeLeft);
    noFill();
    stroke(asset.shade, alpha);
    strokeWeight(3);
    ellipse(entity.x, cy, sh.radius * 2, sh.radius * 2);
    noStroke();
    fill(asset.shade, alpha);
    worldTextSize(10);
    // Just a short label here; the HUD tags show strength and time left.
    // Labels stack BELOW the biggest (outer) ring: outer first, then inner.
    const outerRadius = Math.max(...entity.shields.map((s) => s.radius));
    textAlign(CENTER, TOP);
    text(index === 0 ? asset.label : "INNER SHIELD", entity.x, cy + outerRadius + 4 + index * 12);
  }

  drawFacingArrow(cx, cy, facing, distance) {
    const index = DIRECTIONS_8.indexOf(facing);
    const angle = index * (Math.PI / 4);   // undo Entity's slicing
    push();                                 // save drawing settings
    translate(cx, cy);
    rotate(angle);
    noStroke();
    fill(40);
    // A triangle pointing right (+x); rotate() turns it to face the angle.
    triangle(distance + 8, 0, distance - 2, -6, distance - 2, 6);
    pop();                                  // restore drawing settings
  }

  drawMissing(entity) {
    noFill();
    stroke(0);
    strokeWeight(2);
    rectMode(CENTER);
    rect(entity.x, entity.y - 20, 40, 40);
    rectMode(CORNER);
    noStroke();
    fill(0);
    textAlign(CENTER, BOTTOM);
    worldTextSize(12);
    text("MISSING ASSET: " + entity.visual, entity.x, entity.y - 44);
  }
}

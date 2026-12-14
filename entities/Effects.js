// =====================================================================
// entities/Effects.js — short-lived visual effects: floating text
// ("Not enough mana") and fading rings (teleport marks).
//
// Effects are plain objects with a "life" in seconds that counts down.
// They don't affect gameplay at all; they're just feedback.
// =====================================================================

const Effects = {
  // Text that floats upward and fades out, e.g. above the player.
  text(x, y, str, life = 1.6) {
    return { kind: "text", x, y, text: str, life, maxLife: life };
  },

  // A ring that grows slightly and fades out.
  // visual: an ASSETS key (for its shade and label).
  ring(x, y, radius, visual, life = 0.6) {
    return { kind: "ring", x, y, radius, visual, life, maxLife: life };
  },

  // The Fire + Enhance explosion: a circle on the ground that grows to
  // the blast radius, then fades out (times and colours in CONFIG).
  blast(x, y, radius) {
    const life = CONFIG.FIRE_EXPLOSION_GROW_TIME + CONFIG.FIRE_EXPLOSION_FADE_TIME;
    return { kind: "blast", x, y, radius, life, maxLife: life };
  },

  // Lightning: a flash in the player's shape at (x, y) (their feet),
  // fading out over CONFIG.LIGHTNING_FLASH_TIME.
  flash(x, y, enhanced, faceLeft, size) {
    const life = CONFIG.LIGHTNING_FLASH_TIME;
    return { kind: "flash", x, y, enhanced, faceLeft, size, life, maxLife: life };
  },

  // A quick wedge-shaped flash, for the staff swing.
  arc(x, y, angle, radius, width, life = 0.15) {
    return { kind: "arc", x, y, angle, radius, width, visual: "staffSwing", life, maxLife: life };
  },

  // Count down every effect's life and drop the finished ones.
  update(list, dt) {
    for (const e of list) e.life -= dt;
    return list.filter((e) => e.life > 0);
  },

  draw(list) {
    for (const e of list) {
      // t goes from 1 (just created) down to 0 (about to disappear).
      const t = e.life / e.maxLife;
      if (e.kind === "text") {
        noStroke();
        fill(255, 255 * t);                   // fades out
        textAlign(CENTER, BOTTOM);
        worldTextSize(15);
        text(e.text, e.x, e.y - (1 - t) * 30); // floats upward
      } else if (e.kind === "ring") {
        const asset = ASSETS[e.visual];
        noFill();
        stroke(asset.shade, 255 * t);
        strokeWeight(asset.lineWeight ?? 3);
        const r = e.radius * (1.3 - 0.3 * t);  // grows a little
        ellipse(e.x, e.y - 20, r * 2, r * 2);
        noStroke();
        fill(asset.shade, 255 * t);
        textAlign(CENTER, BOTTOM);
        worldTextSize(asset.labelSize ?? 11);
        text(asset.label, e.x, e.y - 20 - r - 2);
      } else if (e.kind === "flash") {
        renderer.drawLightning(e.enhanced ? "enhance" : "normal", e.x, e.y, e.faceLeft, e.size, t);
      } else if (e.kind === "blast") {
        // Growing (ease-out: fast, then slowing), then fading.
        const age = e.maxLife - e.life;
        const grow = Math.min(1, age / CONFIG.FIRE_EXPLOSION_GROW_TIME);
        const r = e.radius * (1 - (1 - grow) * (1 - grow));
        const fade = age <= CONFIG.FIRE_EXPLOSION_GROW_TIME ? 1
          : 1 - (age - CONFIG.FIRE_EXPLOSION_GROW_TIME) / CONFIG.FIRE_EXPLOSION_FADE_TIME;
        const f = CONFIG.FIRE_EXPLOSION_FILL, o = CONFIG.FIRE_EXPLOSION_OUTLINE;
        fill(f[0], f[1], f[2], f[3] * fade);
        stroke(o[0], o[1], o[2], o[3] * fade);
        strokeWeight(CONFIG.FIRE_EXPLOSION_OUTLINE_WEIGHT);
        circle(e.x, e.y, r * 2);
      } else if (e.kind === "arc") {
        const asset = ASSETS[e.visual];
        noStroke();
        fill(asset.shade, 140 * t);
        // p5's arc(): centre, width, height, start angle, end angle, PIE
        // (PIE = a filled wedge from the centre).
        arc(e.x, e.y - 20, e.radius * 2, e.radius * 2,
          e.angle - e.width / 2, e.angle + e.width / 2, PIE);
      }
    }
  },
};

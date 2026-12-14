// =====================================================================
// spells/SpellCaster.js — makes a spell actually HAPPEN in the world.
//
// Game.castSpell() has already checked mana and taken the cost. This
// file only does the effect, chosen by the element's "delivery" in
// elements.js:
//   "projectile" → fire Projectiles toward the aim point
//   "shield"     → put shields around the caster
//   "teleport"   → move the caster toward the aim point (plus any
//                  clone / grow / empower extras from modifiers)
//
// "caster" is usually a Player, but a Clone can cast projectiles too.
//
// To add a new kind of delivery: write a new castXxx() function here
// and add it to the list in cast().
// =====================================================================

const SpellCaster = {
  cast(game, caster, spell, aimX, aimY) {
    const delivery = ELEMENTS[spell.element].delivery;
    if (delivery === "projectile") this.castProjectile(game, caster, spell, aimX, aimY);
    else if (delivery === "shield") this.castShield(game, caster, spell);
    else if (delivery === "teleport") this.castTeleport(game, caster, spell, aimX, aimY);
    else console.warn("Unknown delivery type:", delivery);
  },

  castProjectile(game, caster, spell, aimX, aimY) {
    const s = spell.stats;
    // Angle from the caster to the aim point.
    const baseAngle = Math.atan2(aimY - caster.y, aimX - caster.x);
    const spread = s.spreadDegrees * Math.PI / 180; // degrees → radians

    // With count = 3, offsets are -1, 0, +1 spreads: a fan centred on the aim.
    for (let i = 0; i < s.count; i++) {
      if (game.projectiles.length >= CONFIG.MAX_PROJECTILES) break;
      const angle = baseAngle + (i - (s.count - 1) / 2) * spread;
      game.projectiles.push(new Projectile(caster, spell, angle));
    }
  },

  castShield(game, player, spell) {
    const s = spell.stats;
    // Casting again replaces the old shields with fresh ones.
    const enhanced = spell.modifiers.includes("enhance"); // (picks the bubble's look)
    player.shields = [{
      absorb: s.absorb,          // damage left before it breaks
      timeLeft: s.duration,
      radius: s.radius,
      slowAmount: s.slowAmount,  // how much it slows enemies touching it
      enhanced,
    }];
    // Split: a smaller, weaker inner shield that lasts longer.
    if (s.innerShield) {
      player.shields.push({
        absorb: s.absorb * s.innerAbsorbFactor,
        timeLeft: s.duration * s.innerDurationFactor,
        radius: s.radius * s.innerSizeFactor,
        slowAmount: s.slowAmount,
        enhanced,
        inner: true,
      });
    }
    game.addText(player, player.shields.length > 1 ? "Double ice shield up" : "Ice shield up");
  },

  castTeleport(game, player, spell, aimX, aimY) {
    const s = spell.stats;
    const dx = aimX - player.x;
    const dy = aimY - player.y;
    const distance = Math.hypot(dx, dy);
    const fromX = player.x;
    const fromY = player.y;

    // Go all the way to the cursor, unless that's further than the range.
    // On the map, land on the furthest open ground along the way (never
    // inside a wall, in the water or on stairs).
    if (distance >= 1) {
      const fraction = Math.min(1, s.range / distance);
      const tx = player.x + dx * fraction, ty = player.y + dy * fraction;
      const land = game.terrain ? game.terrain.landingAlong(player.x, player.y, tx, ty) : { x: tx, y: ty };
      player.x = land.x;
      player.y = land.y;
      player.terrain = undefined;
      player.lastX = undefined; // a teleport ARRIVES: it doesn't walk into teal
      // …and arriving in an orange zone doesn't start a mushroom bounce.
      if (game.mushrooms) player.ignoreZone = game.mushrooms.zoneAt(player.x, player.y);
      game.keepInsideArena(player);
    }

    // Flashes in your shape where you left and where you arrived (as big
    // as you'll be: Enlarge grows you, below).
    const enhanced = spell.modifiers.includes("enhance");
    const size = s.growScale > 1 ? s.growScale : (player.sizeScale ?? 1);
    game.addEffect(Effects.flash(fromX, fromY, enhanced, player.faceLeft, size));
    game.addEffect(Effects.flash(player.x, player.y, enhanced, player.faceLeft, size));

    // Split: leave a clone behind where you were. (One clone per player:
    // a new one replaces the old.)
    if (s.clone) {
      game.clones = game.clones.filter((c) => c.ownerId !== player.id);
      const clone = new Clone(player, fromX, fromY, s.cloneLifetime);
      clone.enhanced = enhanced;            // (for its look)
      clone.faceLeft = player.faceLeft;
      clone.sizeScale = size;
      game.clones.push(clone);
    }

    // Enlarge: grow, and charge up the next spell.
    if (s.growScale > 1) player.grow(s.growScale, s.growDuration);
    if (s.empowerNext > 0) {
      player.empower = Math.max(player.empower, s.empowerNext);
      game.addText(player, "Next spell +" + Math.round(player.empower * 100) + "%");
    }
  },
};

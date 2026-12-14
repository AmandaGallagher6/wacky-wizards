// =====================================================================
// systems/Combat.js — the rules for things hitting each other.
//
// Kept apart from Game.js so all the "who hurts whom" logic is in one
// file. Every function is given the game and changes it.
//
// All collisions use simple CIRCLES on the ground: two things touch when
// the distance between their centres is less than their radii added.
// That's cheap enough for ~100 enemies. (With many more, we'd add a
// "spatial grid" so each thing only checks its neighbours.)
// =====================================================================

const Combat = {
  // Do the two circles overlap?
  touching(a, b, extra = 0) {
    const r = a.radius + b.radius + extra;
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy < r * r; // comparing squares avoids a slow sqrt
  },

  // Projectiles (Fire) hit the first enemy they touch, then disappear.
  projectileHits(game) {
    for (const p of game.projectiles) {
      // Fire + Enhance also explodes where it runs out of range.
      if (p.dead && p.reachedEnd && !p.exploded && p.stats.explosionRadius > 0) {
        p.exploded = true;
        this.explode(game, p.x, p.y, p.stats, null);
      }
      if (p.dead) continue;
      for (const e of game.enemies) {
        if (e.dead || e.hidden || !this.spellTouches(p, e)) continue;
        this.damageEnemy(game, e, p.stats.damage);
        if (p.stats.burnDps > 0) e.setOnFire(p.stats.burnDps, p.stats.burnDuration);
        if (p.stats.explosionRadius > 0) this.explode(game, e.x, e.y, p.stats, e);
        p.dead = true;
        break; // this projectile is used up
      }
    }
  },

  // Does a flying spell touch an enemy? The spell flies `height` pixels
  // above its ground point, and the enemy's body stands up from its feet,
  // so check where they're DRAWN: the spell's circle against a box the
  // size of the enemy's body (hitWidth x hitHeight in enemies.js, scaled
  // like its art). That way a fireball that looks like it goes through an
  // enemy's body hits it, even if it's passing just in front or behind.
  // (Their footprints touching on the ground still counts too.)
  spellTouches(p, e) {
    if (this.touching(p, e)) return true;
    const scale = CONFIG.ENEMY_ART[e.type]?.scale ?? 1;
    const halfW = ((e.data.hitWidth ?? e.radius * 2) * scale) / 2 + p.radius;
    const h = (e.data.hitHeight ?? e.radius * 2) * scale;
    const drawnY = p.y - (p.height ?? 0); // where the spell is drawn
    return Math.abs(p.x - e.x) <= halfW && drawnY >= e.y - h - p.radius && drawnY <= e.y + p.radius;
  },

  // Archer arrows hit the first living player they touch.
  arrowHits(game) {
    for (const arrow of game.enemyProjectiles) {
      if (arrow.dead) continue;
      for (const p of game.players) {
        if (p.dead || !this.touching(arrow, p)) continue;
        p.takeDamage(arrow.damage, game);
        arrow.dead = true;
        break;
      }
    }
  },

  // Fire + Enhance: an explosion at (x, y), where it hit an enemy (hitEnemy)
  // or ran out of range (hitEnemy = null). Every OTHER enemy whose
  // footprint is inside the blast takes part of the hit damage.
  // Enlarge makes the blast bigger too (explosionScale).
  explode(game, x, y, stats, hitEnemy) {
    const R = stats.explosionRadius * (stats.explosionScale ?? 1);
    game.addEffect(Effects.blast(x, y, R));
    for (const e of game.enemies) {
      if (e === hitEnemy || e.dead || e.hidden) continue;
      const distance = Math.hypot(e.x - x, e.y - y);
      if (distance - e.radius <= R) {
        this.damageEnemy(game, e, stats.damage * stats.explosionDamageFactor);
      }
    }
  },

  // Ice shields slow any enemy touching them (the biggest shield counts).
  shieldSlows(game) {
    for (const player of game.players) {
      if (player.dead || player.shields.length === 0) continue;
      const biggest = Math.max(...player.shields.map((s) => s.radius));
      const slowAmount = Math.max(...player.shields.map((s) => s.slowAmount));
      for (const e of game.enemies) {
        if (e.hidden) continue;
        // The shield's radius stands in for the player's radius here.
        const dx = e.x - player.x;
        const dy = e.y - player.y;
        const r = biggest + e.radius;
        if (dx * dx + dy * dy < r * r) e.slow(slowAmount, 0.3); // re-applied every frame while touching
      }
    }
  },

  // A staff swing: hits every enemy inside a wedge in front of the player.
  staffSwing(game, player, aimX, aimY) {
    const aimAngle = Math.atan2(aimY - player.y, aimX - player.x);
    const halfArc = (CONFIG.STAFF_ARC_DEGREES / 2) * Math.PI / 180;
    player.setFacingFromVector(Math.cos(aimAngle), Math.sin(aimAngle));
    game.addEffect(Effects.arc(player.x, player.y, aimAngle, CONFIG.STAFF_RANGE, halfArc * 2));

    for (const e of game.enemies) {
      if (e.dead || e.hidden) continue;
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      const distance = Math.hypot(dx, dy);
      if (distance - e.radius > CONFIG.STAFF_RANGE) continue; // too far

      // Is the enemy inside the wedge? Find the angle between the aim
      // direction and the direction to the enemy, wrapped to -PI..PI.
      let diff = Math.atan2(dy, dx) - aimAngle;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (Math.abs(diff) > halfArc && distance > e.radius + player.radius) continue;

      this.damageEnemy(game, e, CONFIG.STAFF_DAMAGE);
      // Knock it back, away from the player.
      if (distance > 0) {
        e.x += (dx / distance) * CONFIG.STAFF_KNOCKBACK;
        e.y += (dy / distance) * CONFIG.STAFF_KNOCKBACK;
        game.keepInsideArena(e);
      }
    }
  },

  // Push overlapping enemies apart (and out of players), so they don't
  // all stack into one blob.
  // Gentle spacing: enemies close to each other drift apart a little
  // each frame (see ENEMY_GROUP in enemies.js), so a crowd spreads out
  // instead of stacking up. Each enemy adds up the pushes from all its
  // close neighbours, then makes one move (walls still apply).
  spread(game, dt) {
    const list = game.enemies.filter((e) => !e.hidden && !e.dead);
    const gap = ENEMY_GROUP.spacingGap;
    const push = list.map(() => ({ x: 0, y: 0 }));
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const reach = a.radius + b.radius + gap;
        const dx = a.x - b.x, dy = a.y - b.y;
        if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue; // quick skip
        const d = Math.hypot(dx, dy);
        if (d >= reach || d === 0) continue;
        // 1 when touching dead centre, 0 at the edge of "close".
        const strength = 1 - d / reach;
        push[i].x += (dx / d) * strength;
        push[i].y += (dy / d) * strength;
        push[j].x -= (dx / d) * strength;
        push[j].y -= (dy / d) * strength;
      }
    }
    for (let i = 0; i < list.length; i++) {
      const length = Math.hypot(push[i].x, push[i].y);
      if (length === 0) continue;
      const step = ENEMY_GROUP.spacingSpeed * Math.min(1, length) * dt;
      game.moveEntity(list[i], (push[i].x / length) * step, (push[i].y / length) * step);
    }
  },

  separate(game) {
    const list = game.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.hidden) continue; // vanished enemies don't push or get pushed
      // Each pair is checked once: j starts after i.
      for (let j = i + 1; j < list.length; j++) {
        if (!list[j].hidden) this.pushApart(a, list[j], 0.5);
      }
      for (const p of game.players) {
        if (p.dead) continue;
        // Only the enemy moves (but the tutorial's sleeping goblin stands
        // firm: you're the one pushed back).
        if (a.asleep) this.pushApart(p, a, 1, true);
        else this.pushApart(a, p, 1, true);
      }
    }
  },

  // If a and b overlap, move them apart. share = how much of the push a
  // takes (0.5 = both move half). onlyA = b doesn't move at all.
  pushApart(a, b, share, onlyA = false) {
    let dx = a.x - b.x;
    let dy = a.y - b.y;
    // Exactly on top of each other: there's no "away" direction, so
    // pick a random one.
    if (dx === 0 && dy === 0) {
      const angle = Math.random() * Math.PI * 2;
      dx = Math.cos(angle) * 0.01;
      dy = Math.sin(angle) * 0.01;
    }
    const minDist = a.radius + b.radius;
    const distSq = dx * dx + dy * dy;
    if (distSq >= minDist * minDist) return;
    const distance = Math.sqrt(distSq);
    const overlap = minDist - distance;
    const nx = dx / distance;
    const ny = dy / distance;
    a.x += nx * overlap * share;
    a.y += ny * overlap * share;
    if (!onlyA) {
      b.x -= nx * overlap * (1 - share);
      b.y -= ny * overlap * (1 - share);
    }
  },

  // Hurt an enemy and show the number. (Kills are counted in Game when
  // dead enemies are removed, so burn kills count too.)
  damageEnemy(game, enemy, amount) {
    enemy.takeDamage(amount);
    if (enemy.asleep) return; // the tutorial's sleeping goblin: just a flash
    if (enemy.mode === "roam") enemy.startChasing(game); // you hit it: it's after you now (and alerts others)
    if (CONFIG.SHOW_DAMAGE_NUMBERS) {
      game.addEffect(Effects.text(enemy.x, enemy.y - enemy.radius * 2 - 14, String(Math.round(amount)), 0.7));
    }
  },
};

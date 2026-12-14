// =====================================================================
// entities/Enemy.js — one enemy in the world.
//
// Its numbers come from data/enemies.js (looked up by type, e.g.
// "goblin"). Each frame it:
//   1. ticks its status effects (burning, slowed, hit flash)
//   2. runs its BEHAVIOR (set in enemies.js):
//      "chase"  — walk at the nearest player, hit them up close
//      "ranged" — keep its distance and shoot arrows
//      "ambush" — vanish, reappear behind the player, strike, teleport away
//
// Damage to players goes through player.takeDamage(), so shields and
// invulnerability are handled in one place.
// =====================================================================

class Enemy extends Entity {
  // hpScale / damageScale: extra toughness for later waves (1 = normal).
  constructor(type, x, y, hpScale = 1, damageScale = 1) {
    const data = ENEMIES[type];
    super(x, y, data.radius, data.visual);
    this.type = type;
    this.data = data;           // the numbers from enemies.js
    this.maxHp = data.hp * hpScale;
    this.hp = this.maxHp;
    this.damage = data.damage * damageScale;
    this.attackTimer = data.windup; // seconds until it may attack
    this.dead = false;

    // ---- Status effects ----
    this.burn = null;           // { dps, timeLeft } while on fire
    this.slowAmount = 0;        // 0.4 = 40% slower
    this.slowTimer = 0;         // seconds of slow left
    this.flashTimer = 0;        // >0 = just got hit (drawn brighter)

    // ---- Behavior extras ----
    this.hidden = false;        // true = vanished: not drawn, can't be hit
    this.aiming = false;        // "ranged": about to shoot (draws an aim line)
    // "ambush" works in phases: lurk → vanish → appear → (strike) → lurk
    this.phase = "lurk";
    this.phaseTimer = 2 + Math.random() * 2; // first ambush after 2–4s
    this.ambushX = 0;           // where it will reappear
    this.ambushY = 0;

    // ---- Look (for drawing only; doesn't change what it does) ----
    this.moving = false;        // walked this frame
    this.walkTime = 0;          // seconds spent walking (picks walk_1 / walk_2)
    this.faceBack = false;      // true = walking up/away (back frames)
    this.faceLeft = false;      // true = flipped to face left (the art faces right)
    // Attack pose: null, "windup" (hit_1, about to hit) or "swing" (hit_2,
    // just hit). Facing is locked while it's set.
    this.attackPose = null;
    this.swingTimer = 0;        // seconds of "swing" left
    // Like the player, it goes behind objects (teal areas) when it walks in
    // from open ground, and is then drawn under the overlays: hidden where
    // they cover it. (See MovementMap.updateBehind.)
    this.canHideBehind = true;
    this.behind = false;
    // ---- Awareness (ENEMY_GROUP in enemies.js) ----
    // "roam" = wandering near home, hasn't noticed you; "chase" = its
    // normal behaviour (chase / ranged / ambush). Enemies made outside a
    // wave (debug keys, tests) chase straight away.
    this.mode = "chase";
    // The tutorial's goblin starts "asleep": it stands still, doesn't
    // attack, and spells hit it (it flashes) without hurting it, until
    // the tutorial wakes it (Tutorial.enter, wakeGoblin).
    this.asleep = false;
    this.homeX = x;             // the middle of the area it roams
    this.homeY = y;
    this.roamTarget = null;     // where it's wandering to (or null)
    this.roamPause = 0;         // seconds to stand still before wandering on
    this.farTimer = 0;          // seconds the player has been too far away

    // ---- Performance (see update) ----
    this.thinkTimer = 0;        // far away: seconds until it next thinks
    this.thinkTime = 0;         // far away: seconds since it last thought
    this.moveScale = 1;         // how much of its step a walk() takes
    this.velX = 0;              // far away: the speed it keeps moving at
    this.velY = 0;              //   between thinks (pixels per second)

    // ---- Spreading out (see Game.assignAttackers and ENEMY_GROUP) ----
    this.attackerOf = null;     // melee: id of the player it may attack (null = waiting)
    this.slot = -1;             // its spot in the ring around that player
    this.circleSign = Math.random() < 0.5 ? -1 : 1; // which way it circles while waiting
    this.waitAngle = null;      // its own angle around the player while waiting
    this.post = null;           // archer: the spot it's heading for / standing at
    this.postTimer = 0;         // archer: seconds until it picks a spot again
    // Archer: is an arrow on the bow? (Hidden for a moment after a shot.)
    this.arrowLoaded = true;
    this.reloadTimer = 0;
  }

  // Lose health. Returns true if this hit killed it.
  takeDamage(amount) {
    if (this.dead) return false;
    if (this.asleep) { this.flashTimer = 0.12; return false; } // tutorial: hit, but not hurt
    this.hp -= amount;
    this.flashTimer = 0.12;
    if (this.hp <= 0) {
      this.dead = true;
      return true;
    }
    return false;
  }

  setOnFire(dps, duration) {
    if (this.asleep) return; // the tutorial's sleeping goblin can't burn
    // A new burn replaces a weaker one, and always restarts the timer.
    const oldDps = this.burn ? this.burn.dps : 0;
    this.burn = { dps: Math.max(dps, oldDps), timeLeft: duration };
  }

  slow(amount, duration) {
    this.slowAmount = Math.max(this.slowAmount, amount);
    this.slowTimer = Math.max(this.slowTimer, duration);
  }

  update(dt, game) {
    // ---- 1. Status effects ----
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.burn) {
      this.takeDamage(this.burn.dps * dt);
      this.flashTimer = 0; // burning shouldn't make it flash constantly
      this.burn.timeLeft -= dt;
      if (this.burn.timeLeft <= 0) this.burn = null;
    }
    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) this.slowAmount = 0;
    }
    if (this.dead) return;

    // Asleep (the tutorial's goblin): just stand there, facing you.
    if (this.asleep) {
      this.updateLook(0, 0, dt, game);
      return;
    }

    // ---- 2. Behavior ----
    const beforeX = this.x, beforeY = this.y;
    const G = ENEMY_GROUP;
    const target = game.nearestPlayer(this.x, this.y);
    const distance = target ? Math.hypot(target.x - this.x, target.y - this.y) : Infinity;

    if (distance > G.farDistance) {
      // FAR AWAY: think only farThinkRate times a second. A thinking
      // frame gets all the time since the last one (so timers stay
      // right) but walks only one frame's worth (moveScale); the frames
      // in between keep moving at that same speed and direction.
      this.thinkTime += dt;
      this.thinkTimer -= dt;
      if (this.thinkTimer <= 0) {
        this.moveScale = dt / this.thinkTime;
        this.think(game, this.thinkTime, target, distance);
        this.moveScale = 1;
        this.thinkTime = 0;
        this.thinkTimer = 1 / G.farThinkRate;
        // Remember the speed it walked at (a teleport isn't walking).
        const vx = (this.x - beforeX) / dt, vy = (this.y - beforeY) / dt;
        const ok = Math.hypot(vx, vy) <= this.data.speed * 1.5;
        this.velX = ok ? vx : 0;
        this.velY = ok ? vy : 0;
      } else if (this.velX || this.velY) {
        game.moveEntity(this, this.velX * dt, this.velY * dt);
      }
    } else {
      this.thinkTime = 0;
      this.thinkTimer = 0;
      this.think(game, dt, target, distance);
    }

    // ---- 3. Look ---- (not for enemies off screen: nobody sees it)
    if (this.onScreen === false) { this.moving = false; return; }
    this.updateLook(this.x - beforeX, this.y - beforeY, dt, game);
  }

  // Decide and act for dt seconds: roam (and notice players), or run
  // its normal behaviour (and maybe give up).
  think(game, dt, target, distance) {
    const G = ENEMY_GROUP;
    if (this.mode === "roam") {
      this.roam(dt, game);
      if (distance < G.aggroRange) this.startChasing(game); // noticed you!
    } else {
      const behavior = this.data.behavior;
      if (behavior === "chase") this.chase(dt, game);
      else if (behavior === "ranged") this.ranged(dt, game);
      else if (behavior === "ambush") this.ambush(dt, game);
      // Lost you? After giveUpTime seconds far away, back to roaming
      // (not while a sneaky goblin is mid-ambush).
      if (distance > G.giveUpDistance && !this.hidden && this.phase === "lurk") {
        this.farTimer += dt;
        if (this.farTimer >= G.giveUpTime) this.stopChasing();
      } else {
        this.farTimer = 0;
      }
    }
  }

  // Drawing-only state from how it moved this frame (dx, dy).
  updateLook(dx, dy, dt, game) {
    // The swing pose lasts swingTime, then it's back to normal. (The
    // sneaky goblin holds it until it teleports away; see ambush().)
    if (this.attackPose === "swing" && this.phase !== "swinging") {
      this.swingTimer -= dt;
      if (this.swingTimer <= 0) this.attackPose = null;
    }

    const step = Math.hypot(dx, dy);
    // Walking = a normal-sized step. (A teleport jump isn't walking.)
    this.moving = step > 0.01 && step <= this.data.speed * dt * 1.5 + 1;
    if (this.moving) {
      this.walkTime += dt;
    } else {
      this.walkTime = 0;
    }
    // During an attack the facing is locked, so it can't flip mid-swing.
    if (this.attackPose) return;
    // Front frames walking down, back frames walking up, like the
    // player. Mostly-sideways steps keep whichever it had.
    if (this.moving && Math.abs(dy) > step * 0.3) this.faceBack = dy < 0;
    // Always turned toward the nearest player.
    const target = game.nearestPlayer(this.x, this.y);
    if (target && Math.abs(target.x - this.x) > 2) this.faceLeft = target.x < this.x;
  }

  // Where the tip of the archer's loaded arrow is: a ground point (x, y)
  // and how high above it (height). From his art's feet point and the
  // arrow tip in CONFIG.ENEMY_ART.archer, mirrored when facing left.
  bowTip() {
    const art = CONFIG.ENEMY_ART[this.type];
    if (!art || art.arrowTipX === undefined) return { x: this.x, y: this.y, height: CONFIG.PROJECTILE_HEIGHT };
    const side = this.faceLeft ? -1 : 1;
    return {
      x: this.x + side * (art.arrowTipX - art.feetX) * art.scale,
      y: this.y,
      height: (art.feetY - art.arrowTipY) * art.scale,
    };
  }

  // Start the swing pose (hit_2) — called the moment it deals its hit.
  startSwing() {
    this.attackPose = "swing";
    this.swingTimer = CONFIG.ENEMY_ART[this.type]?.swingTime ?? 0.25;
  }

  // Take one step toward (dirX, dirY) — or away, with a negative speed.
  // Slowed enemies move slower. maxStep stops it overshooting.
  // (game moves us, so walls and stairs are respected.)
  // If something small blocks the way (a speck of wall the step can't
  // slide along), try turning a little, then more: 45°, then 90°.
  walk(game, dirX, dirY, dt, sign = 1, maxStep = Infinity) {
    const length = Math.hypot(dirX, dirY);
    if (length === 0) return;
    const speed = this.data.speed * (1 - this.slowAmount);
    // moveScale < 1 while a far-away enemy catches up on thinking (see update).
    const step = Math.min(speed * dt * this.moveScale, maxStep);
    const angle = Math.atan2(dirY * sign, dirX * sign);
    for (const turn of [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2]) {
      const beforeX = this.x, beforeY = this.y;
      game.moveEntity(this, Math.cos(angle + turn) * step, Math.sin(angle + turn) * step);
      // Moved at least a quarter of a step: good enough.
      if (Math.hypot(this.x - beforeX, this.y - beforeY) >= step * 0.25) return;
    }
  }

  // Walk toward a player along the path around walls (Game.pathDirection
  // and systems/FlowField.js), at most maxStep pixels. Returns the
  // direction it walked.
  walkToward(game, target, dt, maxStep = Infinity) {
    const dir = game.pathDirection(this, target);
    this.walk(game, dir.x, dir.y, dt, 1, maxStep);
    return dir;
  }

  // Walk at the nearest living player; attack when in range.
  chase(dt, game) {
    const target = game.nearestPlayer(this.x, this.y);
    if (!target) return;

    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const distance = Math.hypot(dx, dy);
    // The gap between the edges of the two footprints.
    const gap = distance - this.radius - target.radius;

    if (this.attackerOf !== target.id) {
      // WAITING (too many attacking already): circle around at a distance
      // until a place frees up. No attacking from here.
      this.attackTimer = Math.max(this.attackTimer, this.data.windup);
      if (this.attackPose === "windup") this.attackPose = null;
      this.circle(game, target, dt, distance);
    } else if (gap > this.data.attackRange) {
      // ATTACKER, too far: head for its own ring spot around the player
      // (along the path while far away), so attackers come from
      // different sides instead of all aiming at one point.
      const spot = this.ringSpot(target);
      let dir;
      if (distance > ENEMY_GROUP.waitRadius * 1.5 || !game.isOpenSpot(spot.x, spot.y)) {
        dir = this.walkToward(game, target, dt, gap);
      } else {
        dir = { x: spot.x - this.x, y: spot.y - this.y };
        this.walk(game, dir.x, dir.y, dt, 1, Math.hypot(dir.x, dir.y));
        // Reached the spot but still not in range (e.g. the player moved
        // next to a wall): just go straight at them.
        if (Math.hypot(spot.x - this.x, spot.y - this.y) < 3) this.walkToward(game, target, dt, gap);
      }
      this.setFacingFromVector(dir.x, dir.y);
      // Not in range, so make sure there's a windup before the next hit.
      this.attackTimer = Math.max(this.attackTimer, this.data.windup);
      if (this.attackPose === "windup") this.attackPose = null; // wind-up called off
    } else {
      // In range: count down, then hit.
      this.attackTimer -= dt;
      if (this.attackTimer <= 0) {
        target.takeDamage(this.damage, game);
        this.attackTimer = this.data.attackCooldown;
        this.startSwing(); // hit_2 appears as the damage lands
      } else if (this.attackTimer <= this.data.windup && this.attackPose !== "swing") {
        this.attackPose = "windup"; // the last "windup" seconds before a hit: hit_1
      }
    }
  }

  // ---------------- roaming and noticing you ----------------

  // Start chasing. alertOthers: also wake up roaming enemies within
  // alertRadius (they don't pass it on further).
  startChasing(game, alertOthers = true) {
    if (this.mode === "chase") return;
    this.mode = "chase";
    this.farTimer = 0;
    this.roamTarget = null;
    if (!alertOthers) return;
    for (const e of game.enemies) {
      if (e === this || e.dead || e.mode !== "roam") continue;
      if (Math.hypot(e.x - this.x, e.y - this.y) < ENEMY_GROUP.alertRadius) e.startChasing(game, false);
    }
  }

  // Give up and roam where it is now (that becomes its new home), so it
  // never has to find its way back across the map.
  stopChasing() {
    this.mode = "roam";
    this.homeX = this.x;
    this.homeY = this.y;
    this.roamTarget = null;
    this.roamPause = 0;
    this.farTimer = 0;
    this.attackerOf = null;
    this.post = null;
    this.aiming = false;
    if (this.attackPose === "windup") this.attackPose = null;
    this.attackTimer = Math.max(this.attackTimer, this.data.windup);
  }

  // Wander: walk (slowly) to a random open spot near home, stand a
  // moment, pick another.
  roam(dt, game) {
    const G = ENEMY_GROUP;
    this.aiming = false;
    if (this.roamPause > 0) {
      this.roamPause -= dt;
      return;
    }
    if (!this.roamTarget) {
      for (let i = 0; i < 8 && !this.roamTarget; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * G.roamRadius;
        const x = this.homeX + Math.cos(a) * r, y = this.homeY + Math.sin(a) * r;
        if (game.isOpenSpot(x, y)) this.roamTarget = { x, y };
      }
      if (!this.roamTarget) { this.roamPause = 1; return; }
    }
    const dx = this.roamTarget.x - this.x, dy = this.roamTarget.y - this.y;
    const d = Math.hypot(dx, dy);
    const beforeX = this.x, beforeY = this.y;
    if (d > 4) this.walk(game, dx, dy, dt * G.roamSpeed, 1, d);
    const moved = Math.hypot(this.x - beforeX, this.y - beforeY);
    // Arrived, or stuck against something: rest, then pick a new spot.
    if (d <= 4 || moved < 0.05) {
      this.roamTarget = null;
      this.roamPause = G.roamPauseMin + Math.random() * (G.roamPauseMax - G.roamPauseMin);
    }
    this.setFacingFromVector(dx, dy);
  }

  // An attacker's ring spot around the player: just inside its reach.
  ringSpot(target) {
    const a = (this.slot / ENEMY_GROUP.ringSlots) * Math.PI * 2;
    const r = target.radius + this.radius + this.data.attackRange * 0.5;
    return { x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r };
  }

  // A waiting melee enemy: move around the player at about waitRadius,
  // a little ahead of where it is now (so it slowly circles). Far away,
  // it first comes closer along the path.
  circle(game, target, dt, distance) {
    const G = ENEMY_GROUP;
    if (distance > G.waitRadius * 1.6) {
      const dir = this.walkToward(game, target, dt, distance - G.waitRadius);
      this.setFacingFromVector(dir.x, dir.y);
      return;
    }
    // Its own angle around the player (shared out evenly by
    // Game.assignAttackers), or a bit ahead of where it is.
    const angle = this.waitAngle ?? Math.atan2(this.y - target.y, this.x - target.x) + this.circleSign * G.circleSpeed * 0.5;
    const gx = target.x + Math.cos(angle) * G.waitRadius;
    const gy = target.y + Math.sin(angle) * G.waitRadius;
    if (!game.isOpenSpot(gx, gy)) return; // that spot is in a wall: wait where it is
    const dx = gx - this.x, dy = gy - this.y;
    const d = Math.hypot(dx, dy);
    if (d > 2) this.walk(game, dx, dy, dt, 1, d * Math.min(1, G.circleSpeed));
    this.setFacingFromVector(target.x - this.x, target.y - this.y);
  }

  // ARCHER: stay about preferredRange away, shoot arrows when in range.
  ranged(dt, game) {
    const target = game.nearestPlayer(this.x, this.y);
    if (!target) return;
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const distance = Math.hypot(dx, dy);
    const want = this.data.preferredRange;

    // Pick a spot at preferredRange with a clear line of sight, away
    // from other archers (Game.archerPost); pick again now and then, or
    // when it's no longer a good distance from the player.
    this.postTimer -= dt;
    const postOff = this.post && Math.abs(Math.hypot(this.post.x - target.x, this.post.y - target.y) - want) > 80;
    if (this.postTimer <= 0 || postOff) {
      this.post = game.archerPost(this, target);
      this.postTimer = ENEMY_GROUP.archerRepickTime;
    }

    if (distance > want + 150) {
      this.walkToward(game, target, dt); // far away: come closer along the path
    } else if (this.post) {
      const px = this.post.x - this.x, py = this.post.y - this.y;
      const d = Math.hypot(px, py);
      if (d > 6) this.walk(game, px, py, dt, 1, d); // walk to its spot
    } else {
      // No good spot found: the old rule. Too far → step closer. Too
      // close → back away. (The gap between the two numbers stops it
      // jittering back and forth.)
      if (distance > want + 40) this.walkToward(game, target, dt);  // closer, around walls
      else if (distance < want - 60) this.walk(game, dx, dy, dt, -1); // straight back
    }
    this.setFacingFromVector(dx, dy); // always faces you

    // Reloading: the arrow is back on the bow reloadTime after a shot.
    if (!this.arrowLoaded) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) this.arrowLoaded = true;
    }

    if (distance <= this.data.attackRange) {
      this.attackTimer -= dt;
      this.aiming = this.attackTimer < 0.4; // show the aim line just before shooting
      if (this.attackTimer <= 0) {
        if (game.enemyProjectiles.length < CONFIG.MAX_PROJECTILES) {
          // The arrow leaves from the tip of the one on his bow, aimed at
          // where you are right now.
          const tip = this.bowTip();
          const angle = Math.atan2(target.y - tip.y, target.x - tip.x);
          game.enemyProjectiles.push(new Arrow(this, angle, tip.x, tip.y, tip.height));
          this.arrowLoaded = false;
          this.reloadTimer = CONFIG.ENEMY_ART.archer?.reloadTime ?? 0.5;
        }
        this.attackTimer = this.data.attackCooldown;
        this.aiming = false;
      }
    } else {
      this.aiming = false;
      this.attackTimer = Math.max(this.attackTimer, this.data.windup);
    }
  }

  // SNEAKY GOBLIN: lurk at a distance, then vanish and reappear BEHIND
  // you (where you're facing away from), strike, and teleport away.
  // The "!!" marker shows where it will appear, so you can dodge.
  ambush(dt, game) {
    const target = game.nearestPlayer(this.x, this.y);
    if (!target) return;
    const d = this.data;
    this.phaseTimer -= dt;

    if (this.phase === "lurk") {
      // Hang around lurkDistance away from you.
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const distance = Math.hypot(dx, dy);
      if (distance > d.lurkDistance + 40) this.walkToward(game, target, dt);
      else if (distance < d.lurkDistance - 60) this.walk(game, dx, dy, dt, -1);
      this.setFacingFromVector(dx, dy);

      if (this.phaseTimer <= 0) {
        // VANISH. Pick where to appear: next to the player, on the side
        // with the fewest other enemies (ties: behind them, where they're
        // not looking). Chosen NOW, so moving away dodges it.
        const behind = target.radius + this.radius + d.behindDistance;
        const spot = game.sneakSpot(this, target, behind);
        this.ambushX = spot.x;
        this.ambushY = spot.y;
        game.addEffect(Effects.ring(this.x, this.y + 20, 20, "sneakTeleport", 0.4));
        game.addEffect(Effects.ring(this.ambushX, this.ambushY + 20, 24, "ambushMarker", d.telegraph));
        this.hidden = true;
        this.phase = "vanished";
        this.phaseTimer = d.telegraph;
      }
    } else if (this.phase === "vanished") {
      if (this.phaseTimer <= 0) {
        // APPEAR behind where the player was.
        game.placeEntity(this, this.ambushX, this.ambushY); // (nearest open ground if needed)
        this.hidden = false;
        this.setFacingFromVector(target.x - this.x, target.y - this.y);
        game.addEffect(Effects.ring(this.x, this.y + 20, 20, "sneakTeleport", 0.3));
        this.phase = "striking";
        this.phaseTimer = d.windup;
        this.attackPose = "windup"; // hit_1 while it gets ready (facing locked)
      }
    } else if (this.phase === "striking") {
      if (this.phaseTimer <= 0) {
        // STRIKE — but only if you didn't get away in time.
        const gap = Math.hypot(target.x - this.x, target.y - this.y) - this.radius - target.radius;
        if (gap <= d.attackRange) target.takeDamage(this.damage, game);
        // Then it stays a moment showing its swing (hit_2) before leaving.
        this.startSwing();
        this.phase = "swinging";
        this.phaseTimer = this.swingTimer;
      }
    } else if (this.phase === "swinging") {
      if (this.phaseTimer <= 0) {
        this.attackPose = null;
        // TELEPORT AWAY to a random spot lurkDistance from you.
        game.addEffect(Effects.ring(this.x, this.y + 20, 20, "sneakTeleport", 0.4));
        const angle = Math.random() * Math.PI * 2;
        game.placeEntity(this, target.x + Math.cos(angle) * d.lurkDistance,
          target.y + Math.sin(angle) * d.lurkDistance);
        game.addEffect(Effects.ring(this.x, this.y + 20, 20, "sneakTeleport", 0.4));
        this.phase = "lurk";
        this.phaseTimer = d.attackCooldown;
      }
    }
  }
}

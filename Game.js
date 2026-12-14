// =====================================================================
// Game.js — owns the game world, its rules, and the GAME STATE.
//
// WHAT IS A GAME STATE?
// p5 has only one draw() loop, but the game behaves very differently
// on the title screen, while paused, or after you die. So the game is
// always in exactly ONE state, stored in this.state, and update() does
// different things depending on which state it's in. Moving from one
// state to another is called a "transition":
//
//   TITLE ◄──T/Esc──► TEMPLATE_RECORDER  (tool for recording symbols)
//
//   TITLE ──Enter──► BREAK ──countdown ends (or N)──► WAVE
//                    (a new game's first break starts with the TUTORIAL:
//                     game.tutorial is set, and the countdown waits)
//                      ▲                               │
//                      └──── all enemies defeated ─────┘
//
//   BREAK or WAVE ──P/Esc──► PAUSED ──P/Esc──► back where it came from
//
//   BREAK or WAVE ──player dies──► GAME_OVER ──R──► BREAK (new run)
//
// The WaveManager (systems/WaveManager.js) decides when breaks end and
// waves are cleared.
//
// NOTE: "drawing a spell" is NOT a state. You can draw during a break
// AND during a wave while the world keeps running. Each player's intent
// says whether they're drawing (intent.isDrawing); during a wave that
// slows the world down.
//
// Game doesn't know about keys or drawing. It receives intents and a
// time step (dt), and changes the state.
// =====================================================================

// The names of all states. Using STATES.PAUSED instead of typing
// "paused" everywhere means a typo becomes an error you can see,
// instead of a bug that silently does nothing.
const STATES = {
  TITLE: "title",
  BREAK: "break",
  WAVE: "wave",
  PAUSED: "paused",
  GAME_OVER: "gameOver",
  TEMPLATE_RECORDER: "templateRecorder", // tool screen for recording symbols
};

class Game {
  // terrain: the MovementMap (walls, stairs). Without one (some tests),
  // everything is walkable.
  constructor(terrain = null) {
    this.terrain = terrain;
    this.mushrooms = terrain ? terrain.mushrooms : null; // bouncy mushrooms (or null)
    this.flowFields = {}; // enemy pathfinding, one per player id (systems/FlowField.js)
    this.state = STATES.TITLE;
    this.stateBeforePause = null; // where to return to when unpausing
    this.stateTime = 0;           // seconds spent in the current state
    this.timeScale = 1;           // 1 = normal speed, less = slow motion
    this.debugMode = false;       // DEBUG: L on the pause screen (see debugChangeWave); never saved
    this.bestWave = this.loadBestWave(); // high score: best wave reached
    this.resetWorld();
  }

  // ---------------- high score ----------------

  loadBestWave() {
    try {
      return Number(localStorage.getItem(CONFIG.STORAGE_PREFIX + "bestWave")) || 0;
    } catch (err) {
      return 0;
    }
  }

  saveBestWave() {
    const reached = this.waves.waveNumber;
    this.newBest = reached > this.bestWave; // shown on the game over screen
    if (!this.newBest) return;
    this.bestWave = reached;
    try {
      localStorage.setItem(CONFIG.STORAGE_PREFIX + "bestWave", String(reached));
    } catch (err) {
      console.warn("Couldn't save the high score:", err);
    }
  }

  // Build a fresh world: used at startup and when restarting.
  resetWorld() {
    // Players are a LIST, even with one player, so co-op can be added
    // later without rewriting everything.
    this.players = [];
    this.players.push(new Player("p1", CONFIG.PLAYER_START.x, CONFIG.PLAYER_START.y));
    this.projectiles = []; // spells flying through the air
    this.enemyProjectiles = []; // archer arrows
    this.clones = [];      // player copies left by Lightning + Split
    this.enemies = [];
    this.pickups = [];     // drops lying on the ground
    // Spells just picked up whose paper is still to be shown:
    // [{ id, x, y }] (x, y = where the scroll was). While this isn't
    // empty the game is paused (see update); the HUD shows them in turn.
    this.revealQueue = [];
    this.scrollsThisWave = 0; // spell scrolls dropped in the current wave
    this.killsThisWave = 0;   // enemies defeated in the current wave
    this.scrollAtKill = 0;    // which kill drops the wave's guaranteed scroll
    this.effects = [];     // floating text, rings (visual only)
    this.kills = 0;        // enemies defeated this run
    this.waves = new WaveManager();
    // The tutorial (systems/Tutorial.js) while it runs, else null.
    this.tutorial = null;
    // Requests for the local UI (sketch.js), e.g. "clearPage" or
    // "closeBook" (the Game can't touch the spell book itself).
    this.uiRequests = [];
    // Sounds to play (names from AUDIO.effects, e.g. "fire", "boing").
    // sketch.js plays them after each update and empties the list.
    this.soundRequests = [];
  }

  // ---------------- the tutorial ----------------

  // The goblin that stands next to you during the tutorial. It's
  // "asleep" (doesn't move, attack or take damage) until the step that
  // wakes it (see Enemy.update / takeDamage).
  spawnTutorialGoblin() {
    const p = this.players[0];
    const o = TUTORIAL.goblinOffset;
    const goblin = this.spawnEnemyAt(TUTORIAL.goblinType, p.x + o.x, p.y + o.y);
    if (!goblin) return null;
    goblin.asleep = true;
    goblin.tutorialGoblin = true; // drops nothing and isn't counted as a kill
    goblin.homeX = goblin.x;
    goblin.homeY = goblin.y;
    return goblin;
  }

  // End the tutorial. startWave = true: the last step's Start Wave
  // button was clicked, so wave 1 starts now. false: Skip Tutorial was
  // pressed, so it's as if you'd just reached the first break (Fire and
  // Split known, the goblin gone, the break countdown starting).
  endTutorial(startWave) {
    const t = this.tutorial;
    if (!t) return;
    this.tutorial = null;
    if (t.goblin) {
      this.enemies = this.enemies.filter((e) => e !== t.goblin);
    }
    for (const p of this.players) {
      for (const id of ["fire", "split"]) if (!p.unlocked.includes(id)) p.unlocked.push(id);
    }
    this.uiRequests.push("closeBook");
    if (startWave) this.waves.startWave(this);
    else this.waves.beginBreak(this);
  }

  // ---------------- enemies ----------------

  // Add an enemy just outside the view around the player, on one side.
  // side: "top", "bottom", "left", "right" or "random".
  // hpScale / damageScale: 1 = normal, 1.2 = 20% more (later waves).
  // Returns the enemy, or null if the world is at its enemy limit.
  // (The view size comes from the camera settings, not the window, so the
  // rules are the same for everyone.)
  //
  // With a map, the spot must be open ground that can WALK to the player
  // (checked with the player's flow field) within SPAWN_MAX_WALK pixels,
  // so enemies never appear on an unreachable cliff or island. We try
  // random spots on the chosen side first, then any side.
  spawnEnemy(type, side = "random", hpScale = 1, damageScale = 1) {
    const sides = ["top", "bottom", "left", "right"];
    if (side === "random") side = sides[Math.floor(Math.random() * 4)];
    const p = this.nearestPlayer(CONFIG.WORLD_WIDTH / 2, CONFIG.WORLD_HEIGHT / 2) || this.players[0];
    const field = this.flowFieldFor(p);
    if (field) {
      field.update(0, p); // make sure it's up to date for this spot
      for (let i = 0; i < 80; i++) {
        const s = i < 40 ? side : sides[Math.floor(Math.random() * 4)];
        const spot = this.offscreenSpot(p, s, Math.random() * CONFIG.SPAWN_DEPTH);
        if (!this.terrain.isOpenGround(spot.x, spot.y)) continue;
        if (field.groundDistanceAt(spot.x, spot.y) > CONFIG.SPAWN_MAX_WALK) continue;
        return this.spawnEnemyAt(type, spot.x, spot.y, hpScale, damageScale);
      }
    }
    // No map (some tests), or no good spot found: just outside the view.
    const spot = this.offscreenSpot(p, side, 0);
    return this.spawnEnemyAt(type, spot.x, spot.y, hpScale, damageScale);
  }

  // A random point just outside the view around player p, on one side,
  // `extra` pixels further out.
  offscreenSpot(p, side, extra) {
    const margin = 40 + extra;
    const halfH = CONFIG.CAMERA_VIEW_HEIGHT / 2 + margin;
    const halfW = (CONFIG.CAMERA_VIEW_HEIGHT * 16 / 9) / 2 + margin;
    const along = Math.random() * 2 - 1; // -1..1 along that side
    if (side === "top")    return { x: p.x + along * halfW, y: p.y - halfH };
    if (side === "bottom") return { x: p.x + along * halfW, y: p.y + halfH };
    if (side === "left")   return { x: p.x - halfW, y: p.y + along * halfH };
    return { x: p.x + halfW, y: p.y + along * halfH };
  }

  // The pathfinding field leading to player p (made the first time it's
  // needed). null without a map.
  flowFieldFor(p) {
    if (!this.terrain) return null;
    if (!this.flowFields[p.id]) this.flowFields[p.id] = new FlowField(this.terrain);
    return this.flowFields[p.id];
  }

  // Which way `entity` should walk to reach `target` (a player): along
  // the flow field around walls, or straight at them when close, off the
  // field, or with no map. Returns { x, y } (not normalised).
  pathDirection(entity, target) {
    const straight = { x: target.x - entity.x, y: target.y - entity.y };
    const field = this.flowFields[target.id];
    if (!field) return straight;
    // Right next to the target, the cells are too coarse: just go at them.
    if (Math.hypot(straight.x, straight.y) < entity.radius + target.radius + CONFIG.FLOW_CELL_SIZE * 2) return straight;
    return field.directionFor(entity) || straight;
  }

  // ---------------- spreading enemies out ----------------

  // Melee enemies around each player share out up to maxAttackers
  // "attacker" places (ENEMY_GROUP in enemies.js). Attackers keep theirs
  // until they die or wander further than attackerLeash; free places go
  // to the closest waiting enemies. Each attacker also gets a ring spot
  // (e.slot), the free one nearest the side it's already on.
  assignAttackers() {
    const G = ENEMY_GROUP;
    for (const p of this.players) {
      if (p.dead) continue;
      const dist = (e) => Math.hypot(e.x - p.x, e.y - p.y);
      const melee = this.enemies.filter((e) => !e.dead && !e.hidden && !e.asleep && e.mode === "chase" &&
        e.data.behavior === "chase" && this.nearestPlayer(e.x, e.y) === p);
      const attackers = melee.filter((e) => e.attackerOf === p.id && dist(e) < G.attackerLeash);
      for (const e of melee) if (!attackers.includes(e)) e.attackerOf = null;
      const waiting = melee.filter((e) => !attackers.includes(e)).sort((a, b) => dist(a) - dist(b));
      while (attackers.length < G.maxAttackers && waiting.length > 0) {
        const e = waiting.shift();
        e.attackerOf = p.id;
        e.slot = -1;
        attackers.push(e);
      }
      // Ring spots: keep yours; newcomers take the nearest free one.
      const used = new Set(attackers.filter((e) => e.slot >= 0).map((e) => e.slot));
      for (const e of attackers) {
        if (e.slot >= 0) continue;
        const myAngle = Math.atan2(e.y - p.y, e.x - p.x);
        let best = -1, bestDiff = Infinity;
        for (let s = 0; s < G.ringSlots; s++) {
          if (used.has(s)) continue;
          const diff = this.angleGap(myAngle, (s / G.ringSlots) * Math.PI * 2);
          if (diff < bestDiff) { bestDiff = diff; best = s; }
        }
        e.slot = best;
        used.add(best);
      }

      // Waiting enemies share the circle evenly: in the order they
      // already stand around the player (so nobody has to cross paths),
      // each gets its own angle, n equal steps apart. The whole ring is
      // turned a little ahead of where they stand, so they slowly circle.
      const waitingAll = melee.filter((e) => e.attackerOf !== p.id);
      const n = waitingAll.length;
      if (n > 0) {
        const angleOf = (e) => Math.atan2(e.y - p.y, e.x - p.x);
        waitingAll.sort((a, b) => angleOf(a) - angleOf(b));
        // The turn that best fits where they are now (an average of angles).
        let sx = 0, sy = 0;
        waitingAll.forEach((e, i) => {
          const off = angleOf(e) - (i / n) * Math.PI * 2;
          sx += Math.cos(off);
          sy += Math.sin(off);
        });
        const base = Math.atan2(sy, sx) + G.circleSpeed * 0.25;
        waitingAll.forEach((e, i) => { e.waitAngle = base + (i / n) * Math.PI * 2; });
      }
    }
  }

  // The difference between two angles, 0..PI (going the short way round).
  angleGap(a, b) {
    const d = Math.abs(a - b) % (Math.PI * 2);
    return d > Math.PI ? Math.PI * 2 - d : d;
  }

  // Can this spot be stood on? (No map = anywhere.)
  isOpenSpot(x, y) {
    return !this.terrain || this.terrain.isOpenGround(x, y);
  }

  // An archer's spot: on a circle of its preferredRange around the
  // player, on open ground, with a clear line of sight to the player,
  // not too close to other archers' spots, and as close to the archer as
  // possible. null = none found (it then just keeps its distance).
  archerPost(archer, target) {
    const G = ENEMY_GROUP;
    const R = archer.data.preferredRange;
    const others = this.enemies.filter((e) => e !== archer && e.post && !e.dead).map((e) => e.post);
    let best = null, bestScore = Infinity;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const x = target.x + Math.cos(a) * R, y = target.y + Math.sin(a) * R;
      if (!this.isOpenSpot(x, y)) continue;
      if (this.terrain && !this.terrain.lineClear(x, y, target.x, target.y)) continue;
      let score = Math.hypot(x - archer.x, y - archer.y); // shorter walk = better
      for (const o of others) {
        const d = Math.hypot(x - o.x, y - o.y);
        if (d < G.archerSpacing) score += (G.archerSpacing - d) * 6; // crowded = worse
      }
      if (score < bestScore) { bestScore = score; best = { x, y }; }
    }
    return best;
  }

  // Where a sneaky goblin should appear around the player: the open
  // spot (distance `behind`) on the side with the fewest other enemies
  // within sneakCrowdRadius; among equally empty sides, the one most
  // behind the player (where they're not looking).
  sneakSpot(sneak, target, behind) {
    const others = this.enemies.filter((e) => e !== sneak && !e.dead && !e.hidden &&
      Math.hypot(e.x - target.x, e.y - target.y) < ENEMY_GROUP.sneakCrowdRadius)
      .map((e) => Math.atan2(e.y - target.y, e.x - target.x));
    const facing = DIRECTIONS_8.indexOf(target.facing) * (Math.PI / 4);
    const backAngle = facing + Math.PI;
    let best = null, bestScore = -Infinity;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const x = target.x + Math.cos(a) * behind, y = target.y + Math.sin(a) * behind;
      if (!this.isOpenSpot(x, y)) continue;
      // How far (as an angle) is this side from the nearest other enemy?
      let emptiness = Math.PI;
      for (const o of others) emptiness = Math.min(emptiness, this.angleGap(a, o));
      const score = emptiness * 2 + Math.cos(a - backAngle); // empty first, then behind
      if (score > bestScore) { bestScore = score; best = { x, y }; }
    }
    // Nowhere open: straight behind, as before (placing finds ground).
    return best || { x: target.x - Math.cos(facing) * behind, y: target.y - Math.sin(facing) * behind };
  }

  // A wave enemy: at a spawn point (SPAWN_POINTS in waves.js) the
  // player can't see right now if possible, scattered a little. It roams
  // there, or chases straight away if `chasing`.
  spawnWaveEnemy(type, hpScale, damageScale, chasing) {
    const p = this.players[0];
    const halfH = CONFIG.CAMERA_VIEW_HEIGHT / 2 + 100;
    const halfW = CONFIG.CAMERA_VIEW_HEIGHT * 16 / 9 / 2 + 100;
    const seen = (pt) => p && Math.abs(pt.x - p.x) < halfW && Math.abs(pt.y - p.y) < halfH;
    const hidden = SPAWN_POINTS.filter((pt) => !seen(pt));
    const choices = hidden.length > 0 ? hidden : SPAWN_POINTS;
    const pt = choices[Math.floor(Math.random() * choices.length)];
    let x = pt.x, y = pt.y;
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * WAVE_SETTINGS.spawnScatter;
      if (this.isOpenSpot(pt.x + Math.cos(a) * r, pt.y + Math.sin(a) * r)) {
        x = pt.x + Math.cos(a) * r;
        y = pt.y + Math.sin(a) * r;
        break;
      }
    }
    const enemy = this.spawnEnemyAt(type, x, y, hpScale, damageScale);
    if (!enemy) return null;
    enemy.homeX = enemy.x;
    enemy.homeY = enemy.y;
    enemy.mode = chasing ? "chase" : "roam";
    return enemy;
  }

  // Add an enemy at an exact position (moved to the nearest open ground
  // if that spot is a wall or water).
  spawnEnemyAt(type, x, y, hpScale = 1, damageScale = 1) {
    if (this.enemies.length >= CONFIG.MAX_ENEMIES) return null;
    const enemy = new Enemy(type, x, y, hpScale, damageScale);
    this.placeEntity(enemy, x, y);
    this.enemies.push(enemy);
    return enemy;
  }

  // The closest living player to a point (or null if everyone is dead).
  nearestPlayer(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const p of this.players) {
      if (p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) { bestDist = d; best = p; }
    }
    return best;
  }

  // Change state. Everything goes through here, so it's one place to
  // add "when entering state X, do Y".
  setState(newState) {
    console.log("State:", this.state, "→", newState); // visible in the browser console
    this.state = newState;
    this.stateTime = 0;

    // Every break starts with full mana, so you can test spells freely.
    if (newState === STATES.BREAK && CONFIG.REFILL_MANA_ON_BREAK) {
      for (const p of this.players) p.mana = p.maxMana;
    }
    if (newState === STATES.GAME_OVER) this.saveBestWave();
  }

  // ---------------- casting ----------------

  // Try to cast a player's ready spell toward (aimX, aimY).
  // All the rules live here; SpellCaster only does the effect.
  castSpell(player, aimX, aimY) {
    const spell = player.readySpell;
    if (!spell) {
      this.addText(player, "No spell ready: press Q to draw one");
      return;
    }
    if (player.castCooldown > 0) return; // too soon, silently ignore
    const cost = player.currentCost(); // normal if just drawn, else +20%
    if (player.mana < cost) {
      this.addText(player, "Not enough mana (need " + cost + ")");
      return;
    }

    player.mana -= cost;
    player.freshCast = false; // from now on this spell is a quick-cast
    player.castCooldown = CONFIG.CAST_COOLDOWN;
    player.setFacingFromVector(aimX - player.x, aimY - player.y); // face the target

    // Empowered (from Lightning + Enlarge)? Boost THIS cast only, then
    // use the charge up. The spell in hand itself stays normal.
    let castThis = spell;
    if (player.empower > 0) {
      castThis = SpellBuilder.empower(spell, player.empower);
      this.addText(player, "Empowered +" + Math.round(player.empower * 100) + "%!");
      player.empower = 0;
    }

    SpellCaster.cast(this, player, castThis, aimX, aimY);
    // The element's sound, once per cast (also with Split's extra copies).
    this.soundRequests.push(castThis.element);
    if (this.tutorial) this.tutorial.note("cast", spell);

    // Clones (from Lightning + Split) copy the next FIRE spell for free,
    // from where they stand, then disappear.
    if (ELEMENTS[castThis.element].delivery === "projectile") {
      for (const clone of this.clones) {
        if (clone.ownerId !== player.id) continue;
        SpellCaster.cast(this, clone, castThis, aimX, aimY);
        clone.dead = true;
        this.addEffect(Effects.ring(clone.x, clone.y, 22, "teleportMark"));
      }
    }
  }

  // ---------------- effects (visual feedback only) ----------------

  addEffect(effect) {
    if (this.effects.length < CONFIG.MAX_EFFECTS) this.effects.push(effect);
  }

  // Floating text above a player's head. A new message replaces that
  // player's previous one, so messages never pile up on top of each other.
  addText(player, str) {
    this.effects = this.effects.filter((e) => !(e.kind === "text" && e.ownerId === player.id));
    const effect = Effects.text(player.x, player.y - 62, str);
    effect.ownerId = player.id;
    this.addEffect(effect);
  }

  // dt        = seconds since last frame
  // intents   = an object like { p1: {...} }, one intent per player id
  // focusLost = true if the browser window just lost focus
  update(dt, intents, focusLost) {
    // Menu-style keys (start, pause, restart) come from player 1.
    const main = intents.p1 || {};

    switch (this.state) {
      case STATES.TITLE:
        if (main.confirm) this.startRun();
        else if (main.openRecorder) this.setState(STATES.TEMPLATE_RECORDER);
        // DEBUG: U on the title screen toggles "start with every symbol".
        else if (main.debugUnlockAll) CONFIG.START_WITH_ALL_SYMBOLS = !CONFIG.START_WITH_ALL_SYMBOLS;
        // DEBUG: [ and ] choose which wave the run starts at.
        else if (main.debugWaveUp) CONFIG.DEBUG_START_WAVE++;
        else if (main.debugWaveDown) CONFIG.DEBUG_START_WAVE = Math.max(1, CONFIG.DEBUG_START_WAVE - 1);
        break;

      case STATES.TEMPLATE_RECORDER:
        // The recorder screen runs itself (see sketch.js). The world is
        // frozen; we only watch for leaving.
        if (main.openRecorder || main.cancel) this.setState(STATES.TITLE);
        break;

      case STATES.BREAK:
      case STATES.WAVE:
        // A new spell's paper is showing: everything stays exactly as it
        // is (enemies, spells, timers, mana regeneration) until it closes.
        if (this.revealQueue.length > 0) break;
        // Check for pausing FIRST, so a paused frame doesn't also move.
        if (main.pause || (focusLost && CONFIG.PAUSE_ON_FOCUS_LOSS)) {
          this.pause();
          break;
        }
        // Skip Tutorial was pressed.
        if (this.tutorial && main.skipTutorial) this.endTutorial(false);
        // DEBUG: [ and ] (by = +1 or −1).
        if (main.debugWaveUp || main.debugWaveDown) {
          const by = main.debugWaveUp ? 1 : -1;
          // Debug mode on (L on the pause screen): change the wave, any time.
          if (this.debugMode) this.debugChangeWave(by);
          // Otherwise: during the tutorial, one step back / forward…
          else if (this.tutorial) this.tutorial.jump(this, by);
          // …and during a break, which wave comes next.
          else if (this.state === STATES.BREAK) this.skipToWave(Math.max(1, this.waves.waveNumber + 1 + by));
        }
        // DEBUG: U unlocks every symbol, any time during a run.
        if (main.debugUnlockAll) this.debugUnlockAll();
        // Test keys, only while CONFIG.SHOW_DEBUG is on.
        if (CONFIG.SHOW_DEBUG) {
          if (main.debugSpawnGoblin) this.spawnEnemy("goblin");
          if (main.debugSpawnBrute) this.spawnEnemy("brute");
        }
        // SLOW MOTION: if anyone has the spell canvas open during a wave,
        // the world runs slower. ("Object.values" lists every intent.)
        const anyoneDrawing = Object.values(intents).some((i) => i.isDrawing);
        const timeScale = (this.state === STATES.WAVE && anyoneDrawing) ? CONFIG.DRAW_TIME_SCALE : 1;
        this.timeScale = timeScale; // remembered so the screen can show it
        const worldDt = dt * timeScale;

        this.updateWorld(worldDt, intents);
        // The timer only counts real play time, so it freezes while paused.
        this.stateTime += worldDt;

        // Everyone dead? Then it's game over.
        if (this.players.every((p) => p.dead)) {
          this.setState(STATES.GAME_OVER);
          break;
        }

        // During the tutorial the break doesn't count down: the tutorial
        // decides when it's over. (It can start wave 1 itself.)
        if (this.tutorial) {
          this.tutorial.update(worldDt, this, main);
          break;
        }
        // Breaks count down; waves spawn enemies and check if cleared.
        // N during a break starts the wave straight away.
        this.waves.update(worldDt, this, this.state === STATES.BREAK && main.startWave);
        break;

      case STATES.PAUSED:
        // Nothing in the world moves. Listen for "unpause"…
        if (main.pause || main.confirm) this.resume();
        // …DEBUG: L turns debug mode on / off…
        else if (main.debugMode) this.debugMode = !this.debugMode;
        // …and while it's on, [ / ] and U work right here too.
        else if (this.debugMode) {
          if (main.debugWaveUp || main.debugWaveDown) this.debugChangeWave(main.debugWaveUp ? 1 : -1);
          if (main.debugUnlockAll) this.debugUnlockAll();
        }
        break;

      case STATES.GAME_OVER:
        if (main.restart) this.startRun();
        break;
    }
  }

  // ---------------- drops ----------------

  // A defeated enemy might drop something (chance from enemies.js).
  maybeDrop(enemy) {
    const p = this.players[0];
    const low = p.hp / p.maxHp < DROPS.lowThreshold || p.mana / p.maxMana < DROPS.lowThreshold;
    const chance = (enemy.data.dropChance || 0) * (low ? DROPS.lowChanceMultiplier : 1);
    if (Math.random() >= chance) return;
    const kind = this.chooseDropKind(enemy.data.manaDropWeight || 1);
    this.dropAt(kind, enemy.x, enemy.y, DROPS.lifetime, enemy.data.manaDropAmount);
  }

  // Put a drop on the ground. Spell scrolls decide their symbol now, so
  // the scroll can show it ("SCROLL: ICE").
  // manaAmount: for mana potions, how much they give (special enemies drop bigger ones).
  dropAt(kind, x, y, lifetime = DROPS.lifetime, manaAmount = DROPS.manaAmount) {
    if (kind === "spell") {
      const id = this.chooseScrollSymbol();
      if (!id) kind = "mana"; // nothing left to learn: mana instead
      else {
        this.pickups.push(new Pickup("spell", x, y, lifetime, id));
        if (this.state === STATES.WAVE) this.scrollsThisWave++;
        return;
      }
    }
    const pk = new Pickup(kind, x, y, lifetime);
    if (kind === "mana") {
      pk.amount = manaAmount;
      pk.label = "MANA +" + manaAmount;
    }
    this.pickups.push(pk);
  }

  // Symbols a new scroll could teach right now: locked, not already on
  // the ground as a scroll, and not the "last" symbol (Lightning) until
  // everything else is unlocked and the wave is late enough.
  scrollableSymbols() {
    const onGround = this.pickups.filter((pk) => pk.kind === "spell" && !pk.dead).map((pk) => pk.symbolId);
    const locked = this.lockedSymbols();
    const last = DROPS.lastSymbol;
    const lastAllowed = locked.every((id) => id === last) && this.waves.waveNumber >= DROPS.lastSymbolEarliestWave;
    return locked.filter((id) => !onGround.includes(id) && (id !== last || lastAllowed));
  }

  // Which symbol a new scroll teaches. From the wave set in drops.js
  // (iceByWave) onward, a missing Ice always comes first; otherwise random.
  chooseScrollSymbol() {
    const options = this.scrollableSymbols();
    if (options.length === 0) return null;
    const ice = DROPS.guaranteedSymbol;
    if (options.includes(ice) && this.waves.waveNumber >= DROPS.guaranteedSymbolByWave) return ice;
    return options[Math.floor(Math.random() * options.length)];
  }

  // Mid-fight guarantee: when this wave's chosen kill is reached and no
  // scroll has dropped yet, that enemy drops one.
  midFightScroll(enemy) {
    if (this.state !== STATES.WAVE || this.scrollsThisWave > 0) return;
    if (this.killsThisWave < this.scrollAtKill || this.scrollableSymbols().length === 0) return;
    this.dropAt("spell", enemy.x, enemy.y, DROPS.midFightScrollLifetime);
  }

  // Backup: if this wave is now over and NO scroll has dropped in it,
  // the last enemy drops one for sure (and it lasts longer).
  guaranteeScroll(lastEnemy) {
    if (this.state !== STATES.WAVE || this.scrollsThisWave > 0) return;
    const waveOver = this.waves.schedule.length === 0 && this.enemies.every((e) => e.dead);
    if (!waveOver || this.scrollableSymbols().length === 0) return;
    this.dropAt("spell", lastEnemy.x, lastEnemy.y, DROPS.guaranteedLifetime);
  }

  // What should drop? Whatever you're short of, otherwise a weighted
  // random pick. Spell scrolls only while there's something to unlock.
  // manaWeight: extra chance for mana (special enemies use 2 = twice as likely).
  chooseDropKind(manaWeight = 1) {
    const p = this.players[0];
    const hp = p.hp / p.maxHp;
    const mana = p.mana / p.maxMana;
    const low = DROPS.lowThreshold;
    if (hp < low && hp <= mana) return "heal";
    if (mana < low) return "mana";
    if (hp < low) return "heal";

    const weights = { ...DROPS.weights };
    weights.mana *= manaWeight;
    if (this.scrollableSymbols().length === 0) weights.spell = 0; // nothing to teach right now
    if (this.scrollsThisWave >= DROPS.maxScrollsPerWave) weights.spell = 0; // this wave's limit reached
    const total = weights.spell + weights.mana + weights.heal;
    let roll = Math.random() * total;
    for (const kind of ["spell", "mana", "heal"]) {
      roll -= weights[kind];
      if (roll < 0) return kind;
    }
    return "mana";
  }

  // Any living player touching a drop picks it up.
  collectPickups() {
    for (const pk of this.pickups) {
      if (pk.dead) continue;
      for (const p of this.players) {
        if (p.dead || !Combat.touching(p, pk, DROPS.pickupRange)) continue;
        this.applyPickup(p, pk.kind, pk.symbolId, pk.amount, pk);
        pk.dead = true;
        break;
      }
    }
  }

  // where: the drop (for where a spell's paper pops up from).
  applyPickup(player, kind, symbolId, amount, where = null) {
    if (kind === "heal") {
      const before = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + DROPS.healAmount);
      this.addText(player, "+" + Math.round(player.hp - before) + " health");
    } else if (kind === "mana") {
      const before = player.mana;
      player.mana = Math.min(player.maxMana, player.mana + (amount || DROPS.manaAmount));
      this.addText(player, "+" + Math.round(player.mana - before) + " mana");
    } else if (kind === "spell") {
      const id = symbolId;
      if (!id || !this.lockedSymbols().includes(id)) {
        // Already known (e.g. unlocked with debug U meanwhile): mana instead.
        this.applyPickup(player, "mana");
        return;
      }
      // Learned at once (it's in the book straight away), then its paper
      // is shown with the game paused (see revealQueue).
      for (const p of this.players) if (!p.unlocked.includes(id)) p.unlocked.push(id);
      this.revealQueue.push({ id, x: where ? where.x : player.x, y: where ? where.y : player.y });
    }
  }

  // ---------------- unlocking symbols ----------------

  // Symbols player 1 hasn't unlocked yet.
  lockedSymbols() {
    const p = this.players[0];
    return allSymbolIds().filter((id) => !p.unlocked.includes(id));
  }

  startRun() {
    this.runNumber = (this.runNumber || 0) + 1; // sketch.js clears the spell bar when this changes
    this.resetWorld();
    this.waves.beginBreak(this); // every run begins with a break to prepare
    if (CONFIG.DEBUG_START_WAVE > 1) this.skipToWave(CONFIG.DEBUG_START_WAVE);
    // Every new game starts with the tutorial (during that first break),
    // except when a debug option is on (start at a later wave / with
    // every symbol), so testing later waves stays quick.
    else if (TUTORIAL.enabled && !CONFIG.START_WITH_ALL_SYMBOLS) this.tutorial = new Tutorial(this);
  }

  // DEBUG: unlock every symbol for every player.
  debugUnlockAll() {
    for (const p of this.players) {
      p.unlocked = allSymbolIds();
      this.addText(p, "DEBUG: every symbol unlocked");
    }
  }

  // DEBUG (debug mode only): change which wave comes next by `by` (+1 or
  // −1), from anywhere in a run, also from the pause screen.
  //   In a break: the next wave goes up / down one (as [ / ] always did).
  //   Mid-wave (wave k): the wave is called off (its enemies and arrows
  //     vanish, no reward) and a break starts before wave k+1 / k−1.
  //   During the tutorial: the tutorial ends (like Skip), then the same.
  // If the game was paused, it stays paused (and unpauses into the break).
  debugChangeWave(by) {
    const paused = this.state === STATES.PAUSED;
    const here = paused ? this.stateBeforePause : this.state;
    let next;
    if (this.tutorial) {
      this.endTutorial(false); // (starts the first break)
      next = 1 + by;
    } else if (here === STATES.WAVE) {
      this.enemies = [];
      this.enemyProjectiles = [];
      this.waves.schedule = [];  // no more spawns for this wave
      this.waves.banner = null;
      this.waves.beginBreak(this);
      next = this.waves.waveNumber + by;
    } else {
      next = this.waves.waveNumber + 1 + by;
    }
    this.skipToWave(Math.max(1, next));
    if (paused) {
      // (endTutorial / beginBreak switched the state to BREAK: stay paused.)
      this.stateBeforePause = STATES.BREAK;
      this.state = STATES.PAUSED;
    }
  }

  // DEBUG: make wave n the next one, as if waves 1..n-1 were cleared:
  // the break length, max mana and regen all match that point in a run.
  skipToWave(n) {
    const cleared = n - 1;
    this.waves.waveNumber = cleared;
    this.waves.wavesCleared = cleared;
    this.waves.breakLength = this.waves.breakLengthFor(cleared);
    this.waves.breakTimeLeft = this.waves.breakLength;
    for (const p of this.players) {
      p.maxMana = Math.min(WAVE_SETTINGS.maxManaCap, CONFIG.PLAYER_MAX_MANA + WAVE_SETTINGS.manaPerWaveCleared * cleared);
      p.manaRegen = CONFIG.MANA_REGEN + WAVE_SETTINGS.regenPerWaveCleared * cleared;
      p.mana = p.maxMana;
      this.addText(p, "DEBUG: next wave is wave " + n);
    }
  }

  // Pausing deliberately does NOT use setState(), because setState()
  // resets stateTime to 0 and we want the break/wave timer to carry on
  // exactly where it was when we unpause.
  pause() {
    console.log("State:", this.state, "→", STATES.PAUSED);
    this.stateBeforePause = this.state;
    this.state = STATES.PAUSED;
  }

  resume() {
    console.log("State:", STATES.PAUSED, "→", this.stateBeforePause);
    this.state = this.stateBeforePause;
  }

  // Everything that happens while actually playing, in order:
  //   players act → enemies act → things move → hits are worked out
  //   → finished things are removed.
  updateWorld(dt, intents) {
    for (const player of this.players) {
      if (player.dead) continue;
      // If no intent arrived for this player, they stand still.
      let intent = intents[player.id] || { moveX: 0, moveY: 0 };
      // Mid-bounce on the mushrooms there's no control: no walking,
      // casting or swinging. ("{ ...intent, x: 1 }" = a copy of intent
      // with x changed.) A spell drawn meanwhile still goes in hand.
      const bouncing = !!player.bounce;
      const hopBefore = player.bounce; // (a new hop object below = a new bounce: "boing")
      if (bouncing) intent = { ...intent, moveX: 0, moveY: 0, cast: false, attack: false };
      player.update(dt, intent);
      if (bouncing) {
        this.mushrooms.update(player, dt, this);
      } else {
        // The player only says where it WANTS to go; walls decide.
        this.moveEntity(player, player.wantX, player.wantY);
        // Walked onto an orange zone? Start bouncing.
        if (this.mushrooms) this.mushrooms.checkStart(player);
      }
      if (player.bounce && player.bounce !== hopBefore) this.soundRequests.push("boing");

      // A newly built spell goes "in hand", replacing the old one.
      // readyFresh = it was just drawn (cheaper first cast), rather than
      // picked from the spell bar.
      if (intent.readySpell && !player.canUse(intent.readySpell)) {
        this.addText(player, "That spell uses a locked symbol");
      } else if (intent.readySpell) {
        player.readySpell = intent.readySpell;
        player.freshCast = !!intent.readyFresh;
        this.addText(player, intent.readySpell.name + " ready: click to cast");
      }
      if (intent.cast) this.castSpell(player, intent.aimX, intent.aimY);
      if (intent.attack && player.staffCooldown <= 0) {
        player.staffCooldown = CONFIG.STAFF_COOLDOWN;
        Combat.staffSwing(this, player, intent.aimX, intent.aimY);
      }
    }

    // Enemies chase and attack, following paths around walls.
    if (this.enemies.length > 0) {
      for (const p of this.players) if (!p.dead) this.flowFieldFor(p)?.update(dt, p);
    }
    this.assignAttackers(); // which melee enemies may attack, and where
    for (const e of this.enemies) e.update(dt, this);

    // Move projectiles and arrows.
    for (const p of this.projectiles) p.update(dt);
    for (const a of this.enemyProjectiles) a.update(dt);

    for (const c of this.clones) c.update(dt);

    // Work out hits and pushes.
    Combat.projectileHits(this);
    Combat.arrowHits(this);
    Combat.shieldSlows(this);
    Combat.spread(this, dt);   // gentle spacing between enemies
    Combat.separate(this);     // and never overlapping
    for (const e of this.enemies) this.keepInsideArena(e);
    // (Only the tutorial's sleeping goblin pushes players; see Combat.separate.)
    if (this.tutorial) for (const p of this.players) if (!p.dead) this.keepInsideArena(p);

    // Drops: walk over them to collect; they vanish after a while.
    for (const pk of this.pickups) pk.update(dt);
    this.collectPickups();

    // Remove everything that's finished. Defeated enemies first get a
    // chance to drop something, and count as kills.
    const justDied = this.enemies.filter((e) => e.dead);
    for (const e of justDied) {
      if (e.tutorialGoblin) continue; // the tutorial's goblin: no drop, no kill
      if (this.state === STATES.WAVE) this.killsThisWave++;
      this.maybeDrop(e);
      this.midFightScroll(e);
    }
    if (justDied.length > 0) this.guaranteeScroll(justDied[justDied.length - 1]);
    this.kills += justDied.filter((e) => !e.tutorialGoblin).length;
    this.pickups = this.pickups.filter((pk) => !pk.dead);
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    this.enemyProjectiles = this.enemyProjectiles.filter((a) => !a.dead);
    this.clones = this.clones.filter((c) => !c.dead);

    // Darken players and enemies standing in the map's shadows.
    for (const p of this.players) this.updateShading(p, dt);
    // (Enemies the renderer isn't drawing skip this; see Renderer.markOnScreen.)
    for (const e of this.enemies) if (e.onScreen !== false) this.updateShading(e, dt);

    this.effects = Effects.update(this.effects, dt);
  }

  // entity.shade = the multiply colour the renderer tints it with (see
  // MovementMap.shadeAt). It drifts toward the shade under the feet
  // instead of jumping, so stepping into a shadow darkens you smoothly
  // over about CONFIG.SHADE_BLEND_TIME seconds.
  updateShading(entity, dt) {
    if (!this.terrain) return;
    const target = this.terrain.shadeAt(entity.x, entity.y);
    if (!entity.shade || entity.shadeStale) {
      entity.shade = { ...target }; // first frame (or back on screen): no fade-in
      entity.shadeStale = false;
      return;
    }
    // "1 - e^(-3·dt/T)" moves 95% of the way in T seconds, at any frame
    // rate, and slows down smoothly as it gets close.
    const k = 1 - Math.exp((-3 * dt) / CONFIG.SHADE_BLEND_TIME);
    for (const c of ["r", "g", "b", "a"]) {
      entity.shade[c] += (target[c] - entity.shade[c]) * k;
    }
  }

  // ---------------- moving around the map ----------------

  // Walk an entity by (dx, dy): stops at walls and slides along them, and
  // follows the stair rules (see systems/MovementMap.js).
  moveEntity(entity, dx, dy) {
    if (dx === 0 && dy === 0) return;
    if (this.terrain) this.terrain.tryMove(entity, dx, dy);
    else { entity.x += dx; entity.y += dy; }
    this.keepInsideArena(entity);
  }

  // After something moved an entity WITHOUT walking (knockback, pushing,
  // teleport): if it ended up somewhere it can't be, put it back where it
  // last stood safely. Also remembers that safe spot for next time.
  keepInsideArena(entity) {
    const r = entity.radius;
    entity.x = constrain(entity.x, r, CONFIG.WORLD_WIDTH - r);
    entity.y = constrain(entity.y, r, CONFIG.WORLD_HEIGHT - r);
    if (!this.terrain) return;
    const state = this.terrain.stateOf(entity);
    if (this.terrain.canStand(entity.x, entity.y, state)) {
      entity.safeX = entity.x;
      entity.safeY = entity.y;
      this.terrain.setState(entity, this.terrain.stateAt(state, entity.x, entity.y));
      this.terrain.updateBehind(entity); // behind an object, or in front?
    } else if (entity.safeX !== undefined) {
      entity.x = entity.safeX;
      entity.y = entity.safeY;
    } else {
      this.placeEntity(entity, entity.x, entity.y); // never stood anywhere yet
    }
  }

  // Put an entity at (x, y), or the nearest open ground to it (searching
  // up to CONFIG.PLACE_SEARCH_RADIUS away). Never calls keepInsideArena,
  // so the two can't keep calling each other forever.
  placeEntity(entity, x, y) {
    let spot = { x, y };
    if (this.terrain) spot = this.terrain.nearestOpenGround(x, y, CONFIG.PLACE_SEARCH_RADIUS) || spot;
    entity.x = constrain(spot.x, entity.radius, CONFIG.WORLD_WIDTH - entity.radius);
    entity.y = constrain(spot.y, entity.radius, CONFIG.WORLD_HEIGHT - entity.radius);
    entity.terrain = undefined; // work out the ground type fresh
    if (this.terrain) this.terrain.setState(entity, this.terrain.stateOf(entity));
    entity.safeX = entity.x; // from now on, this is where it falls back to
    entity.safeY = entity.y;
    if (this.terrain) {
      entity.wasInTeal = false; // arriving fresh: counts as not having walked in
      // Arriving in an orange zone (spawn, teleport, landing a bounce)
      // doesn't start a bounce: only walking into one does.
      if (this.mushrooms) entity.ignoreZone = this.mushrooms.zoneAt(entity.x, entity.y);
      entity.lastX = undefined;
      this.terrain.updateBehind(entity);
    }
  }
}

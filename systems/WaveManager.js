// =====================================================================
// systems/WaveManager.js — runs breaks and waves, using data/waves.js.
//
//   beginBreak()  works out this break's length and starts counting down
//   startWave()   turns the wave's groups into a SPAWN SCHEDULE: a list
//                 of "spawn a goblin on the left at 3.2s", sorted by time
//   update()      during a break: count down, start the wave at 0
//                 during a wave:  spawn whatever is due; when nothing is
//                                 left to spawn and no enemies remain,
//                                 the wave is cleared → next break
//
// Everything in here is plain numbers and lists, so it's part of the
// game state that could be saved or sent over a network.
// =====================================================================

class WaveManager {
  constructor() {
    this.waveNumber = 0;      // the current (or last) wave; 0 = none yet
    this.wavesCleared = 0;
    this.breakTimeLeft = 0;   // seconds
    this.breakLength = 0;
    this.waveTime = 0;        // seconds since the current wave started
    this.schedule = [];       // [{ time, enemy, side, hpScale, damageScale }] still to spawn
    this.banner = null;       // { text, timeLeft } big message on screen
  }

  // How long the break before wave number (wavesCleared + 1) lasts.
  breakLengthFor(wavesCleared) {
    const s = WAVE_SETTINGS;
    return Math.max(s.minBreak, s.firstBreak - s.breakDecrease * wavesCleared);
  }

  beginBreak(game) {
    this.breakLength = this.breakLengthFor(this.wavesCleared);
    this.breakTimeLeft = this.breakLength;
    game.setState(STATES.BREAK); // (this also refills mana)
  }

  // Start the next wave now (when the countdown ends, or if the player
  // chooses to skip the rest of the break).
  startWave(game) {
    this.waveNumber++;
    this.waveTime = 0;
    game.scrollsThisWave = 0; // for the "at least one scroll per wave" rule
    this.schedule = this.buildSchedule(this.waveNumber);
    // Pick the kill (somewhere mid-fight) that will drop this wave's scroll.
    const total = this.schedule.length;
    const t = DROPS.midFightScrollFrom + Math.random() * (DROPS.midFightScrollTo - DROPS.midFightScrollFrom);
    game.killsThisWave = 0;
    game.scrollAtKill = Math.max(1, Math.round(total * t));
    this.quietTime = 0; // seconds with nobody chasing and nobody defeated
    this.killsSeen = 0;
    this.showBanner("WAVE " + this.waveNumber);
    game.setState(STATES.WAVE);
  }

  // Turn wave N's groups into a time-sorted list of single spawns.
  buildSchedule(n) {
    const s = WAVE_SETTINGS;
    // Every wave after the first: tougher, harder-hitting enemies.
    const hpScale = 1 + s.hpPerWave * (n - 1);
    const damageScale = 1 + s.damagePerWave * (n - 1);
    // Past the end of the list: repeat the last wave with more enemies.
    const extra = Math.max(0, n - WAVES.length);
    const wave = WAVES[Math.min(n, WAVES.length) - 1];
    const countScale = 1 + s.extraCountPerWave * extra;

    const list = [];
    for (const g of wave.groups) {
      const count = Math.round(g.count * countScale);
      for (let i = 0; i < count; i++) {
        list.push({ time: g.delay + i * g.interval, enemy: g.enemy, hpScale, damageScale });
      }
    }
    list.sort((a, b) => a.time - b.time);
    return list;
  }

  // How many enemies are still to come in this wave (spawned or not).
  enemiesLeft(game) {
    return this.schedule.length + game.enemies.length;
  }

  showBanner(text) {
    this.banner = { text, timeLeft: WAVE_SETTINGS.bannerTime };
  }

  // Called every frame during BREAK or WAVE. dt = world time this frame.
  // skipBreak = the player asked to start the wave now.
  update(dt, game, skipBreak) {
    if (this.banner) {
      this.banner.timeLeft -= dt;
      if (this.banner.timeLeft <= 0) this.banner = null;
    }

    if (game.state === STATES.BREAK) {
      this.breakTimeLeft -= dt;
      if (this.breakTimeLeft <= 0 || skipBreak) this.startWave(game);
      return;
    }

    // ---- During a wave ----
    this.waveTime += dt;
    // Spawn everything that's due. If the arena is at its enemy limit,
    // stop and try again next frame (nobody gets skipped).
    // In later waves, a growing share start already chasing you.
    const s = WAVE_SETTINGS;
    const chaseShare = Math.min(s.chaseShareMax, s.chaseSharePerWave * (this.waveNumber - 1));
    while (this.schedule.length > 0 && this.schedule[0].time <= this.waveTime) {
      const next = this.schedule[0];
      const enemy = game.spawnWaveEnemy(next.enemy, next.hpScale, next.damageScale, Math.random() < chaseShare);
      if (!enemy) break; // at the limit
      this.schedule.shift(); // remove it from the front of the list
    }

    // Stalled? If nobody has been chasing you and nobody has been
    // defeated for stallTime seconds, everyone left comes for you.
    const chasing = game.enemies.some((e) => e.mode === "chase");
    if (chasing || game.killsThisWave !== this.killsSeen) this.quietTime = 0;
    else this.quietTime += dt;
    this.killsSeen = game.killsThisWave;
    if (this.quietTime >= s.stallTime && game.enemies.length > 0) {
      for (const e of game.enemies) e.startChasing(game, false);
      this.quietTime = 0;
    }

    // Wave cleared?
    if (this.schedule.length === 0 && game.enemies.length === 0) {
      this.wavesCleared++;
      this.showBanner("WAVE " + this.waveNumber + " CLEARED");
      // Reward: more max mana and faster regen (the break then refills
      // you to the new max).
      for (const p of game.players) {
        const before = p.maxMana;
        p.maxMana = Math.min(WAVE_SETTINGS.maxManaCap, p.maxMana + WAVE_SETTINGS.manaPerWaveCleared);
        p.manaRegen += WAVE_SETTINGS.regenPerWaveCleared;
        game.addText(p, "Max mana +" + (p.maxMana - before) + ", regen " + p.manaRegen + "/s!");
      }
      this.beginBreak(game);
    }
  }

  // True during the last few seconds of a break.
  isIncoming(game) {
    return game.state === STATES.BREAK && this.breakTimeLeft <= WAVE_SETTINGS.incomingWarning;
  }
}

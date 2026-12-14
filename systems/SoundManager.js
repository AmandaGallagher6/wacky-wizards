// =====================================================================
// SoundManager — background music and sound effects (uses p5.sound).
//
// p5.sound is an add-on library for p5.js: index.html loads it right
// after p5.js with a <script> tag. It gives us loadSound() and sound
// objects with play(), pause(), loop() and rate() (playback speed, which
// also changes the pitch: 1.05 = 5% faster AND 5% higher).
//
// How the game uses it:
//   - The Game never plays sounds itself (it only changes game state).
//     When something should make a noise it adds the sound's name to
//     game.soundRequests ("fire", "boing"…), and sketch.js hands that
//     list to sounds.playRequests() after each update.
//   - sounds.update(musicOn) runs every frame: it pauses the music while
//     the game is paused (or a new spell is being revealed) and resumes
//     it afterwards.
//   - M toggles mute (sounds.toggleMute()).
//
// Browsers don't allow a web page to make any sound until the player
// has clicked or pressed a key on it. So nothing plays until then: the
// first click / key press "unlocks" audio and starts the music.
//
// Settings (volumes, file names) are in AUDIO in data/config.js.
// =====================================================================

class SoundManager {
  constructor() {
    this.music = null;     // the music's sound object (null = none / not loaded yet)
    this.effects = {};     // name → { copies: [sound objects], next: which copy plays next, volume }
    this.unlocked = false; // has the player clicked / pressed a key yet?
    this.muted = false;
    this.musicStarted = false;
  }

  // Load everything (called once from setup). The effects are waited
  // for; the music (a big file) loads in the background and starts
  // whenever it's ready.
  async load() {
    // No p5.sound (e.g. no internet to fetch it): play nothing, don't crash.
    if (typeof loadSound !== "function") {
      console.warn("Sound: p5.sound isn't loaded (see the <script> tags in index.html), so the game is silent.");
      return;
    }
    this.listenForFirstInput();

    // Effects. Each one is loaded maxCopies times: that's how many of the
    // same sound can play at once, each at its own pitch. (With p5.sound,
    // changing the pitch of one sound object changes every copy of it
    // that's already playing, so each copy needs its own object.)
    const jobs = Object.entries(AUDIO.effects).map(async ([name, def]) => {
      const copies = [];
      for (let i = 0; i < AUDIO.maxCopies; i++) {
        const sound = await this.loadFile(def.file, i === 0); // (warn only once)
        if (!sound) break; // missing: skip this effect
        copies.push(sound);
      }
      if (copies.length > 0) this.effects[name] = { copies, next: 0, volume: def.volume ?? 1 };
    });
    await Promise.all(jobs);

    // Music: the first format the browser can play and that exists.
    this.loadMusic();
  }

  async loadMusic() {
    for (const path of AUDIO.music) {
      if (!this.browserCanPlay(path)) continue;
      const sound = await this.loadFile(path, true);
      if (sound) {
        this.music = sound;
        this.music.loop(true); // when it ends, start again
        return;
      }
    }
    console.warn("Sound: no background music could be loaded.");
  }

  // Can this browser play files of this type? (Looks at the file ending.)
  browserCanPlay(path) {
    const type = { ogg: "audio/ogg", mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4" }[path.split(".").pop().toLowerCase()];
    return !!type && new Audio().canPlayType(type) !== "";
  }

  // One sound file, or null if it's missing or can't be loaded.
  // (p5.sound never finishes loading a file that doesn't exist, so we
  // first ask the server whether it's there, with a quick "HEAD" request
  // that doesn't download it.)
  async loadFile(path, warn) {
    try {
      const reply = await fetch(path, { method: "HEAD" });
      if (!reply.ok) throw new Error("not found");
    } catch (err) {
      if (warn) console.warn("Sound: couldn't find " + path + " (skipped)");
      return null;
    }
    try {
      // Give up after 20 seconds rather than wait forever.
      const giveUp = new Promise((_, reject) => setTimeout(() => reject(new Error("timed out")), 20000));
      return await Promise.race([loadSound(path), giveUp]);
    } catch (err) {
      if (warn) console.warn("Sound: couldn't load " + path + " (" + err.message + ", skipped)");
      return null;
    }
  }

  // The first click or key press anywhere unlocks audio (browsers need
  // this to happen INSIDE the click / key event itself).
  listenForFirstInput() {
    const unlock = () => {
      if (this.unlocked) return;
      this.unlocked = true;
      userStartAudio(); // p5.sound: let the page make sound from now on
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
  }

  // Set a sound object's volume (0..1) straight away. (p5.sound's own
  // amp() doesn't reach copies that are already playing, so this sets
  // the volume knob on its output instead.)
  setVolume(sound, volume) {
    sound.output.gain.value = volume;
  }

  // Every frame. musicOn: false while paused / revealing a spell.
  update(musicOn) {
    const m = this.music;
    if (!m || !this.unlocked) return;
    this.setVolume(m, this.muted ? 0 : AUDIO.musicVolume);
    if (musicOn && !m.isPlaying()) {
      m.play(); // starts it the first time; afterwards carries on from where it was paused
      this.musicStarted = true;
    } else if (!musicOn && m.isPlaying()) {
      m.pause();
    }
  }

  // Play the sounds the game asked for this frame. The same sound asked
  // for several times in one frame plays only once.
  playRequests(names) {
    for (const name of new Set(names)) this.play(name);
  }

  // Play one effect by name ("fire", "boing"…), slightly higher or lower
  // each time. If maxCopies of it are already playing, the oldest one is
  // cut off and reused, so fast casting never piles up into a loud mess.
  play(name) {
    const fx = this.effects[name];
    if (!fx || !this.unlocked || this.muted) return;
    const sound = fx.copies[fx.next];
    fx.next = (fx.next + 1) % fx.copies.length;
    sound.stop();
    const v = AUDIO.pitchVariation;
    sound.rate(1 + random(-v, v));
    this.setVolume(sound, AUDIO.effectsVolume * fx.volume);
    sound.play();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      // Cut off any effects that are still ringing.
      for (const fx of Object.values(this.effects)) for (const s of fx.copies) s.stop();
    }
  }
}

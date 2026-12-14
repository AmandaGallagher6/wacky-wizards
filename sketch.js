// =====================================================================
// sketch.js — the entry point of the game.
//
// p5.js looks for special functions you write yourself:
//   setup()         runs ONCE when the page loads.
//   draw()          runs OVER AND OVER, about 60 times per second.
//                   Each run of draw() is one "frame" of the game.
//   windowResized() runs whenever the browser window changes size.
//
// Every frame does the same three things, in this order:
//   1. INPUT  — read keys/mouse into intents (and feed the spell canvas)
//   2. UPDATE — move the game world forward by dt seconds
//   3. DRAW   — draw the world as it is now
// =====================================================================

// Named "gameScreen" because browsers already have a built-in "screen".
let gameScreen;
let input;
let renderer;
let hud;
let game;
let drawingCanvas;
let symbolRecognizer;
let templateRecorder;
let spellBook;
let lastRunNumber;  // to notice when a new run starts (to clear the spell bar)
let gameMap;        // your map art (systems/GameMap.js)
let camera;         // which part of the map is on screen
let bookArt;        // the spell book's pictures (spells/BookArt.js)
let sounds;         // music and sound effects (systems/SoundManager.js)

// "async" lets setup() WAIT for the map images to load ("await") before
// the game starts. p5 2.x only begins calling draw() once setup is done.
async function setup() {
  // The real canvas fills the whole browser window.
  createCanvas(windowWidth, windowHeight);
  // Smooth (not pixelated) scaling of the map art.
  smooth();
  drawingContext.imageSmoothingQuality = "high";

  // Screen space: 720 units tall, width set by the window's shape.
  gameScreen = new GameScreen(CONFIG.GAME_HEIGHT);
  gameScreen.update(windowWidth, windowHeight);

  // Show something while the (big) map images load.
  background(0);
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(24);
  text("Loading map…", width / 2, height / 2);

  gameMap = new GameMap();
  await gameMap.load();
  await loadSpriteImages(); // the player's sprite sheets
  await loadEnemyArt();     // every enemy's frames (cleaned up)
  bookArt = new BookArt();
  await bookArt.load();     // the spell book's pictures and font
  CONFIG.WORLD_WIDTH = gameMap.width;
  CONFIG.WORLD_HEIGHT = gameMap.height;
  camera = new Camera();

  input = new InputManager();
  renderer = new Renderer();
  hud = new HUD();
  await hud.load();         // the HUD's pictures (health/mana panel, wave panel…)
  sounds = new SoundManager();
  await sounds.load();      // sound effects (the music carries on loading in the background)
  await loadDropArt();      // scroll / health / mana drops
  await loadSpellArt();     // Lightning flashes / clone, Ice bubbles
  game = new Game(gameMap.movement); // the game knows where walls are
  // Set up enemy pathfinding now, while loading, instead of with a
  // little hitch when the first enemy appears.
  game.flowFieldFor(game.players[0]);

  // One recogniser, shared by the spell canvas and the recorder, so a
  // template you record is used in-game straight away.
  symbolRecognizer = new SymbolRecognizer();
  // Pick each symbol's icon drawing now, while loading, so opening the
  // canvas the first time doesn't stutter.
  for (const s of symbolRecognizer.symbols) symbolRecognizer.representative(s.id);
  drawingCanvas = new DrawingCanvas({ recognizer: symbolRecognizer, buildSpells: true, book: bookArt });
  templateRecorder = new TemplateRecorder(symbolRecognizer);
  spellBook = new SpellBook(); // loads your saved spells
  lastRunNumber = game.runNumber;
  camera.snapTo(game.players[0]);
}

// Load the PNGs of every "sprite" entry in data/assets.js into
// SPRITE_IMAGES, so the renderer can draw them.
async function loadSpriteImages() {
  for (const [name, asset] of Object.entries(ASSETS)) {
    if (asset.kind === "fireball") {
      // Each set's start frame and its two flicker frames.
      SPRITE_IMAGES[name] = {};
      for (const set of ["normal", "enhanced"]) {
        const frames = [];
        for (const path of asset[set].frames) frames.push(await loadImage(path));
        SPRITE_IMAGES[name][set] = { start: await loadImage(asset[set].start), frames };
      }
      continue;
    }
    if (asset.kind !== "sprite") continue;
    SPRITE_IMAGES[name] = {
      image: await loadImage(asset.image),
      shadow: asset.shadowImage ? await loadImage(asset.shadowImage) : null,
    };
  }
}

// Load the Lightning and Ice pictures into SPELL_IMAGES (a missing one
// just means that part keeps its placeholder look).
async function loadSpellArt() {
  for (const [spell, art] of Object.entries(SPELL_ART)) {
    for (const look of ["normal", "enhance", "split", "enhanceSplit"]) {
      try {
        SPELL_IMAGES[spell][look] = await loadImage(art[look]);
      } catch (err) {
        console.warn("Spell art: couldn't load " + art[look]);
      }
    }
  }
}

// Load the drop pictures into DROP_IMAGES (with the box around each
// one's solid part: it stands on the bottom-middle of that box).
async function loadDropArt() {
  for (const [kind, path] of Object.entries(DROP_ART)) {
    try {
      const image = await loadImage(path);
      DROP_IMAGES[kind] = { image, box: hud.solidBox(image) };
    } catch (err) {
      console.warn("Drop art: couldn't load " + path + " (that drop stays a placeholder)");
    }
  }
  // The reveal papers, one per spell.
  for (const id of allSymbolIds()) {
    try {
      REVEAL_IMAGES[id] = await loadImage(revealArtPath(id));
    } catch (err) {
      console.warn("Reveal art: couldn't load " + revealArtPath(id));
    }
  }
}

// Load every enemy's frames into ENEMY_IMAGES[id][front|back][action],
// each cleaned up once (cleanEnemyFrame). A missing file doesn't stop the
// game: the closest frame that exists is used instead, with a warning.
async function loadEnemyArt() {
  for (const [id, art] of Object.entries(CONFIG.ENEMY_ART)) {
    const actions = art.attackFrames === false ? ENEMY_ACTIONS.slice(0, 3) : ENEMY_ACTIONS;
    const found = { front: {}, back: {} };
    for (const side of ["front", "back"]) {
      for (const action of actions) {
        const path = "assets/enemies/" + id + "/" + id + "_" + side + "_" + action + ".png";
        try {
          found[side][action] = cleanEnemyFrame(await loadImage(path));
        } catch (err) {
          // (filled in below from the closest frame)
        }
      }
    }
    ENEMY_IMAGES[id] = { front: {}, back: {} };
    for (const side of ["front", "back"]) {
      for (const action of actions) {
        const pick = closestEnemyFrame(found, side, action);
        if (!pick) {
          console.warn("Enemy art: no frames at all for " + id + "; it stays a placeholder.");
          delete ENEMY_IMAGES[id];
          break;
        }
        if (pick.side !== side || pick.action !== action) {
          console.warn("Enemy art: " + id + "_" + side + "_" + action + ".png is missing, using " +
            id + "_" + pick.side + "_" + pick.action + ".png instead.");
        }
        ENEMY_IMAGES[id][side][action] = pick.frame;
      }
      if (!ENEMY_IMAGES[id]) break;
    }
    // Extra pictures (the archer's arrow on the bow, front and back).
    if (ENEMY_IMAGES[id] && art.arrows) {
      ENEMY_IMAGES[id].arrows = {};
      for (const [side, file] of Object.entries(art.arrows)) {
        try {
          ENEMY_IMAGES[id].arrows[side] = cleanEnemyFrame(await loadImage("assets/enemies/" + id + "/" + file));
        } catch (err) {
          console.warn("Enemy art: " + file + " is missing.");
        }
      }
      // A missing one uses the other side's; the flying arrow uses "front".
      const a = ENEMY_IMAGES[id].arrows;
      a.front = a.front || a.back;
      a.back = a.back || a.front;
    }
  }
}

// The closest loaded frame to (side, action): the same action from the
// same side, then from the other side, then similar actions.
function closestEnemyFrame(found, side, action) {
  const similar = {
    stand: ["walk_1", "walk_2"],
    walk_1: ["walk_2", "stand"],
    walk_2: ["walk_1", "stand"],
    hit_1: ["hit_2", "stand"],
    hit_2: ["hit_1", "stand"],
  };
  const other = side === "front" ? "back" : "front";
  for (const a of [action, ...similar[action]]) {
    for (const s of [side, other]) {
      if (found[s][a]) return { frame: found[s][a], side: s, action: a };
    }
  }
  return null;
}

// Fix accidental see-through spots in a frame, once at load: a partly
// see-through pixel INSIDE the character becomes fully solid (same
// colour). Fully see-through pixels stay see-through, and partly see-
// through pixels within CONFIG.ENEMY_EDGE_KEEP pixels of a fully see-
// through one are the soft outline, so they're left alone. Returns a
// plain canvas holding the cleaned picture.
function cleanEnemyFrame(img) {
  const w = img.width, h = img.height;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img.canvas || img.elt, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h);
  const px = data.data; // R, G, B, A for each pixel in turn

  // How far (in pixels, diagonals count as 1) each pixel is from a fully
  // see-through one, but only counted up to keep + 1. Outside the picture
  // counts as see-through. This is a "breadth-first search": start from
  // every see-through pixel and spread outward one ring at a time.
  const keep = CONFIG.ENEMY_EDGE_KEEP;
  const far = keep + 1;
  const dist = new Uint8Array(w * h).fill(far);
  let ring = [];
  for (let i = 0; i < w * h; i++) {
    const x = i % w, y = (i / w) | 0;
    if (px[i * 4 + 3] === 0) { dist[i] = 0; ring.push(i); }
    else if (x === 0 || y === 0 || x === w - 1 || y === h - 1) { dist[i] = 1; }
  }
  for (let d = 1; d < far && ring.length > 0; d++) {
    const next = [];
    for (const i of ring) {
      const x = i % w, y = (i / w) | 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const j = yy * w + xx;
          if (dist[j] > d) { dist[j] = d; next.push(j); }
        }
      }
    }
    ring = next;
  }

  for (let i = 0; i < w * h; i++) {
    const a = px[i * 4 + 3];
    if (a > 0 && a < 255 && dist[i] > keep) px[i * 4 + 3] = 255;
  }
  g.putImageData(data, 0, 0);
  return c;
}

function windowResized() {
  // Make the canvas match the new window size, then recalculate the fit.
  resizeCanvas(windowWidth, windowHeight);
  if (!gameScreen) return; // still loading
  gameScreen.update(windowWidth, windowHeight);
  drawingContext.imageSmoothingQuality = "high";
  if (drawingCanvas) drawingCanvas.layout();
  if (camera) camera.clamp();
}

function draw() {
  if (!game) return; // still loading the map (setup hasn't finished)
  // deltaTime is a p5 variable: milliseconds since the last frame.
  // Divide by 1000 to get seconds, and cap it (see CONFIG.MAX_FRAME_TIME).
  const dt = Math.min(deltaTime / 1000, CONFIG.MAX_FRAME_TIME);

  // 1. INPUT
  const intent = input.getIntent();

  // A spell's reveal paper is showing (the game is paused): clicks and
  // keys only close the paper, so nothing else may react to them.
  if (hud.updateReveal(game, input, camera)) {
    for (const key of Object.keys(intent)) {
      if (typeof intent[key] === "boolean") intent[key] = false;
    }
    intent.moveX = 0;
    intent.moveY = 0;
    drawingCanvas.finishStroke(); // (a stroke can't be left half-drawn)
    input.pointerEvents = [];
  }

  // ` key: debug info on / off (also turns the G / B test keys on / off).
  if (intent.toggleDebug) CONFIG.SHOW_DEBUG = !CONFIG.SHOW_DEBUG;
  // M key: sound on / off.
  if (intent.toggleMute) sounds.toggleMute();

  // AIM: where the mouse is, in WORLD (map) coordinates. Spells go toward it.
  const mouseScreen = gameScreen.toGame(mouseX, mouseY);
  const aim = camera.toWorld(mouseScreen.x, mouseScreen.y);
  intent.aimX = aim.x;
  intent.aimY = aim.y;
  // The canvas needs to know which symbols are locked (and, during the
  // tutorial, which tools and spells this step allows).
  applyBookLimits();
  // Was the spell book open at the start of this frame? (The tutorial
  // wants to know when it gets closed.)
  const bookWasOpen = drawingCanvas.isOpen;
  // Tutorial "click to continue": that click does nothing else.
  handleTutorialClicks(intent);
  // Clicks on the spell bar choose/delete spells instead of attacking.
  const clickedBar = handleSpellBar(intent);
  // CAST: a left-click this frame, but only while the spell canvas is
  // closed (clicks on the open canvas are for drawing).
  const worldClick = !drawingCanvas.isOpen && !clickedBar;
  intent.cast = worldClick && input.pointerEvents.some((e) => e.type === "down");
  // ATTACK: a right-click swings the staff (same rules).
  intent.attack = worldClick && input.pointerEvents.some((e) => e.type === "rightdown");


  const inRecorder = game.state === STATES.TEMPLATE_RECORDER;
  if (inRecorder) templateRecorder.handleInput(intent, input.pointerEvents, gameScreen);
  handleDrawingCanvas(intent);
  // What happened in the book this frame, for the tutorial.
  if (game.tutorial) intent.book = tutorialBookInfo(intent, bookWasOpen);
  // One intent per player, keyed by player id.
  const intents = { p1: intent };

  // 2. UPDATE (the Game decides what to do based on its current state)
  game.update(dt, intents, input.focusLost);

  // Things the game asked the spell book to do (it can't touch the book itself).
  for (const request of game.uiRequests) {
    if (request === "clearPage") drawingCanvas.clear(true);
    if (request === "closeBook") drawingCanvas.hide();
  }
  game.uiRequests = [];
  // Sounds the game asked for, and the music (paused while the game is
  // paused or a new spell is being revealed).
  sounds.playRequests(game.soundRequests);
  game.soundRequests = [];
  sounds.update(game.state !== STATES.PAUSED && game.revealQueue.length === 0);
  // Again, in case the tutorial just moved to another step (so this
  // frame is already drawn with the new step's book).
  applyBookLimits();

  // A new run (start or restart) begins with an empty spell bar.
  if (game.runNumber !== lastRunNumber) {
    spellBook.clearAll();
    lastRunNumber = game.runNumber;
    camera.snapTo(game.players[0]); // and the camera starts on the player
  }
  // The camera glides after the player (real time, so it isn't slowed
  // down by the slow motion while drawing).
  camera.follow(game.players[0], dt);
  drawingCanvas.update(dt);
  if (inRecorder) templateRecorder.update(dt);

  // 3. DRAW, back to front.
  background(0);
  gameScreen.beginGame();
  // All text in the game uses Pixelify Sans (the book's font).
  if (bookArt && bookArt.font) textFont(bookArt.font);
  if (inRecorder) {
    templateRecorder.draw();             // the recorder covers the whole screen
  } else {
    const inRun = game.state !== STATES.TITLE;
    renderer.drawWorld(game, camera, gameMap); // 1. the world (map + everything on it)
    if (inRun && game.state !== STATES.GAME_OVER) hud.drawPlay(game); // 2. bars, wave info
    // 3. spell bar (hidden while the spell book is open, to make room)
    if (inRun && !drawingCanvas.isOpen) spellBook.draw(game.players[0]);
    if (inRun && game.state !== STATES.GAME_OVER) hud.drawButtons(game); // Draw / Start Wave
    drawingCanvas.draw(input.isShiftHeld(), game.timeScale < 1); // 4. spell canvas
    if (inRun) hud.drawTutorial(game); // 4a. the tutorial's instruction, over the book
    hud.drawReveal(game); // 4b. a new spell's paper, over everything in play
    hud.drawScreens(game, symbolRecognizer); // 5. title / pause / game over
    if (CONFIG.SHOW_DEBUG) hud.drawDebug(game); // 6. debug, on top of all
  }
  gameScreen.endGame();

  // Forget this frame's one-time key presses and mouse events.
  input.endFrame();
}

// Everything to do with opening, closing and drawing on the spell canvas.
// The canvas is local UI (on this computer), so it's handled here rather
// than inside Game. Game only learns "is this player drawing?".
function handleDrawingCanvas(intent) {
  const playing = game.state === STATES.BREAK || game.state === STATES.WAVE;

  if (!playing) {
    if (game.state === STATES.PAUSED) {
      // Paused: keep the drawing, but end any stroke in progress.
      drawingCanvas.finishStroke();
    } else {
      // Title or game over: throw the drawing away.
      drawingCanvas.cancel();
    }
    intent.isDrawing = false;
    return;
  }

  // The tutorial can keep the book shut for a step (e.g. "click to release").
  if (intent.toggleCanvas && !drawingCanvas.isOpen && game.tutorial && !game.tutorial.bookAllowed()) {
    intent.toggleCanvas = false;
  }
  if (intent.toggleCanvas) drawingCanvas.toggle();

  if (drawingCanvas.isOpen) {
    if (intent.cancel) {
      drawingCanvas.cancel();
      // Esc is ALSO the pause key. While the canvas is open, Esc only
      // closes the canvas, so cancel the pause for this frame.
      intent.pause = false;
    }
    // (Keys only work while their tool is allowed: the tutorial hides some.)
    if (!drawingCanvas.toolAllowed("hourglass")) intent.undo = false;
    if (!drawingCanvas.toolAllowed("pageClear")) intent.clear = false;
    if (!drawingCanvas.toolAllowed("quill")) intent.build = false;
    if (intent.undo) drawingCanvas.undo();
    if (intent.clear) drawingCanvas.clear();
    if (intent.undo || intent.clear) drawingCanvas.undoUsed = true; // (for the tutorial)
    // Clicking the book's quill (last frame) is the same as Enter.
    if (drawingCanvas.takeBuildRequest()) intent.build = true;
    if (intent.build) {
      // The spell is already built live as you draw (see the preview at
      // the bottom of the panel). Enter puts it "in hand" and closes the
      // canvas (the page is blank again next time it opens).
      // It's also saved to the spell bar, with a mini picture of the drawing.
      const r = drawingCanvas.buildResult;
      if (r && r.ok) {
        intent.readySpell = r.spell; // the Game picks this up
        intent.readyFresh = true;    // just drawn → first cast at the normal price
        intent.spellSaved = true; // (for the tutorial)
        const slot = spellBook.add(r.spell, SpellBook.snapshot(drawingCanvas));
        if (slot === -1) {
          // Bar is full: the spell is still in hand, but say it wasn't saved.
          drawingCanvas.showMessage("In hand, but NOT saved: spell bar full. Right-click a slot to free one.");
        } else {
          drawingCanvas.hide();
        }
        console.log("Spell ready:", r.spell);
      } else {
        drawingCanvas.showMessage(r ? "Can't cast: " + r.errors[0] : "Nothing drawn yet");
      }
    }

    // Feed every mouse event from this frame into the canvas.
    for (const ev of input.pointerEvents) {
      drawingCanvas.handlePointer(ev, gameScreen);
    }
  }

  // Tell the game whether this player is drawing (for slow motion).
  intent.isDrawing = drawingCanvas.isOpen;
}

// The spell bar: clicking slots, number keys, and putting your chosen
// spell back in hand after a restart. Returns true if a click landed on
// the bar (so it isn't ALSO treated as a cast or staff swing).
function handleSpellBar(intent) {
  const playing = game.state === STATES.BREAK || game.state === STATES.WAVE;
  if (!playing) return false;
  const player = game.players[0];
  const unlocked = player.unlocked; // locked spells can't be chosen

  let clickedBar = false;
  if (!drawingCanvas.isOpen) {
    for (const ev of input.pointerEvents) {
      if (ev.type !== "down" && ev.type !== "rightdown") continue;
      const g = gameScreen.toGame(ev.x, ev.y);
      // The buttons next to the bar: Draw opens the book (like Q), Start
      // Wave starts the next wave now (like N).
      const button = hud.buttonAt(game, g.x, g.y);
      if (button) {
        clickedBar = true;
        if (ev.type === "down" && button === "draw") intent.toggleCanvas = true;
        if (ev.type === "down" && button === "start") intent.startWave = true;
        if (ev.type === "down" && button === "skip") intent.skipTutorial = true;
        continue;
      }
      const index = spellBook.slotAt(g.x, g.y);
      if (index === -1) continue; // not on the bar
      clickedBar = true;
      if (ev.type === "down") {
        const spell = spellBook.select(index, unlocked);
        if (spell) intent.readySpell = spell;
        else if (spellBook.slots[index]) game.addText(player, "Locked: that spell uses a symbol you haven't earned yet");
      } else {
        spellBook.remove(index);
      }
    }
  }

  // Space: next saved spell.
  if (intent.nextSpell) {
    const spell = spellBook.next(unlocked);
    if (spell) intent.readySpell = spell;
  }

  // Number keys 1–6.
  for (let k = 1; k <= CONFIG.SPELL_SLOTS; k++) {
    if (intent["slot" + k]) {
      const spell = spellBook.select(k - 1, unlocked);
      if (spell) intent.readySpell = spell;
      else if (spellBook.slots[k - 1]) game.addText(player, "Locked: that spell uses a symbol you haven't earned yet");
    }
  }

  // After a restart the player starts empty-handed: give them back the
  // spell that's selected on the bar.
  if (!player.readySpell && !intent.readySpell && spellBook.usable(spellBook.selected, unlocked)) {
    intent.readySpell = spellBook.selectedSpell;
  }
  return clickedBar;
}

// ---------------- the tutorial (systems/Tutorial.js) ----------------

// During a tutorial step that says "click to continue", a click (in the
// world, or on the book's page but not on a tool) continues, and is then
// removed so it doesn't ALSO cast a spell or start a stroke. Clicks on
// the buttons and the spell bar still work as usual.
function handleTutorialClicks(intent) {
  const t = game.tutorial;
  if (!t || !t.waitingForClick() || game.state !== STATES.BREAK) return;
  input.pointerEvents = input.pointerEvents.filter((ev) => {
    if (ev.type !== "down") return true;
    const g = gameScreen.toGame(ev.x, ev.y);
    if (drawingCanvas.isOpen) {
      if (drawingCanvas.toolAt(g.x, g.y)) return true; // a (shown) tool: works as usual
    } else if (hud.buttonAt(game, g.x, g.y) || spellBook.slotAt(g.x, g.y) !== -1) {
      return true; // a button or the spell bar: works as usual
    }
    intent.tutorialContinue = true;
    return false;
  });
}

// What happened in the spell book this frame, in plain data, for the
// tutorial (see the list at the top of systems/Tutorial.js).
function tutorialBookInfo(intent, bookWasOpen) {
  const symbols = drawingCanvas.strokes
    .filter((s) => s.type === "symbol" && s.recognized && s.recognized.id)
    .map((s) => s.recognized.id);
  const r = drawingCanvas.buildResult;
  const info = {
    open: drawingCanvas.isOpen,
    closed: bookWasOpen && !drawingCanvas.isOpen,
    symbols,
    spell: drawingCanvas.isOpen && r && r.ok ? r.spell : null,
    undid: !!drawingCanvas.undoUsed,
    saved: !!intent.spellSaved,
    continued: !!intent.tutorialContinue,
  };
  drawingCanvas.undoUsed = false;
  return info;
}

// Tell the spell book which symbols are known and, during the tutorial,
// what the current step allows: spells the step doesn't use count as
// locked (blank in the book, can't be drawn) and some tools are hidden.
function applyBookLimits() {
  const tutorial = game.tutorial;
  drawingCanvas.limits = tutorial ? tutorial.bookLimits() : null;
  drawingCanvas.unlocked = tutorial
    ? game.players[0].unlocked.filter((id) => tutorial.spellShown(id))
    : game.players[0].unlocked;
}

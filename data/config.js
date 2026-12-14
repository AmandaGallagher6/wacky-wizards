// =====================================================================
// data/config.js — general game settings in one place.
//
// "const" means this name can't be reassigned later. Every other file
// can read CONFIG.PLAYER_SPEED etc., because this file loads before them.
// Change numbers here to tune the game without touching any logic.
// =====================================================================

const CONFIG = {
  // Start of every name the game saves under in browser storage.
  // Opening the game with "?test" at the end of the address (e.g.
  // http://127.0.0.1:5500/index.html?test) uses a SEPARATE set of saved
  // data, so testing can never overwrite your real templates or spells.
  STORAGE_PREFIX: location.search.includes("test") ? "wizardGame.TEST." : "wizardGame.",

  // ---- Screen (the HUD's space) ----
  // The HUD is laid out as if the screen is GAME_HEIGHT units tall.
  // GAME_WIDTH is NOT fixed: core/GameScreen.js sets it from the window's
  // shape (about 1280 on a 16:9 window).
  GAME_WIDTH: 1280,
  GAME_HEIGHT: 720,

  // ---- World (your map, in map pixels) ----
  MAP_FILES: {
    ground:   "assets/maps/main/main_ground.png",
    shadows:  "assets/maps/main/main_shadows.png",
    overlays: "assets/maps/main/main_overlays.png",
    movement: "assets/maps/main/main_movement.png",
    depth:    "assets/maps/main/main_depth.png",
  },
  // Replaced with the real map size when the map loads.
  WORLD_WIDTH: 3003,
  WORLD_HEIGHT: 2615,
  // Colour shown where the map image is see-through (around its edges).
  MAP_BACKGROUND: "#3f8f78",
  // Where a run starts (map pixels): the big sandy area, bottom-left.
  PLAYER_START: { x: 660, y: 2100 },

  // main_movement.png colours → what they mean (see systems/MovementMap.js).
  // (Exact colours used in the map files, updated 2026-12-06 to match
  // the re-saved maps. Edge pixels snap to the nearest of these.)
  MOVEMENT_LEGEND: {
    WALK:           "#00FF00", // green: walkable
    BLOCKED:        "#FF0000", // red: blocked
    STAIRS:         "#0039FF", // blue: stairs (enter/leave only through pink)
    STAIR_ENTRANCE: "#FF00F0", // pink: stair entrances
    MUSHROOM:       "#FFF500", // yellow: bouncy mushroom tops
    BOUNCE:         "#FF8900", // orange: mushroom bounce trigger zones
  },
  // main_depth.png colours (only these two matter).
  DEPTH_LEGEND: {
    BEHIND:        "#00FFAC", // teal: walkable area behind an object
    STAIRS_BEHIND: "#9B00EB", // dark purple: stairs passing behind the log
  },
  // When placing something on a wall or in water (spawns, sneaky goblin
  // teleports), search this far for the nearest open ground.
  PLACE_SEARCH_RADIUS: 900,
  // Points this far around a character's feet must be clear of walls.
  FOOT_RADIUS: 5,
  // Debug (` key): also show the movement map, see-through, over the world.
  DEBUG_SHOW_MOVEMENT_MAP: true,

  // ---- Camera ----
  // Map pixels of height on screen (width follows the window). The real
  // view is nudged from this so each map pixel is a whole number of
  // screen pixels (sharp pixel art), but never more than
  // CAMERA_VIEW_MAX_STRETCH times taller (enemies spawn 40+ pixels
  // outside the planned view, so a little more is still safe).
  CAMERA_VIEW_HEIGHT: 450,
  CAMERA_VIEW_MAX_STRETCH: 1.1,
  CAMERA_SMOOTHING: 6,      // how quickly it catches up (higher = snappier)
  CAMERA_FOCUS_HEIGHT: 20,  // aim this far above the feet (at the body)
  // World labels (placeholder names, damage numbers…) are drawn at this
  // fraction of their size, because the camera zooms the world in ~1.6x.
  WORLD_TEXT_SCALE: 0.65,

  // ---- Enemy art (assets/enemies/<id>/<id>_<front|back>_<action>.png) ----
  // Per enemy (ids as in data/enemies.js):
  //   feetX, feetY  the feet point in its 185 x 166 frames (it's flipped
  //                 around this point and stands on it)
  //   scale         drawn size: 1 = one art pixel per map pixel, the same
  //                 as the player (keeps the pixels sharp and even)
  //   walkRate      walk_1 / walk_2 swaps per second while it moves
  //   attackFrames  false = it has no hit_1 / hit_2 frames (the archer)
  //   swingTime     seconds hit_2 (the swing) shows after it hits. hit_1
  //                 (the wind-up) shows for its "windup" in data/enemies.js,
  //                 the existing attack timing, so damage lands at the same
  //                 moment as before: exactly when hit_2 appears. The
  //                 sneaky goblin also stays this long before teleporting away.
  ENEMY_ART: {
    goblin: { feetX: 77, feetY: 140, scale: 1, walkRate: 6, swingTime: 0.25 },
    brute:  { feetX: 84, feetY: 140, scale: 1, walkRate: 4, swingTime: 0.35 },
    archer: { feetX: 89, feetY: 136, scale: 1, walkRate: 6, attackFrames: false,
              // The arrow (archer_arrow.png / _back.png, drawn on his bow
              // while loaded). Its tip is at (arrowTipX, arrowTipY) in the
              // frame: shots start there, and the flying arrow's hitbox is
              // a small circle at the tip. reloadTime = seconds after a
              // shot before the arrow is back on the bow.
              arrows: { front: "archer_arrow.png", back: "archer_arrow_back.png" },
              arrowTipX: 145, arrowTipY: 93, reloadTime: 0.5 },
    sneak:  { feetX: 90, feetY: 141, scale: 1, walkRate: 7, swingTime: 0.25 },
  },
  // Cleanup at load: partly see-through pixels INSIDE a character are
  // made solid, but ones within this many pixels of a fully see-through
  // pixel are the soft outline and are left alone.
  ENEMY_EDGE_KEEP: 2,
  // Enemy shadows, made in code from each frame: a solid silhouette in
  // this colour, squashed to SQUASH of its height and slanted to the
  // right by SLANT degrees (the same way the player's shadow falls),
  // drawn with MULTIPLY. Like the player's, it fades out in map shadows
  // (PLAYER_SHADOW_FADE_FULL). Flying arrows get a small one too.
  ENEMY_SHADOW_COLOR: [100, 186, 203],   // #64BACB
  ENEMY_SHADOW_SQUASH: 0.35,
  ENEMY_SHADOW_SLANT: 60,
  ENEMY_SHADOW_OPACITY: 1,               // 0 = invisible … 1 = full
  ARROW_SHADOW_OPACITY: 0.8,

  // ---- Player ----
  PLAYER_SPEED: 220,  // pixels per SECOND (not per frame!)
  PLAYER_RADIUS: 16,  // size of the player's collision "footprint" at their feet

  // ---- Player walk animation (drawing only; see Renderer.drawPlayerSprite) ----
  // Each STEP: land tilted to one side → rise upright to the top of a
  // little hop → land tilted to the other side. (Sprite size: data/assets.js.)
  WALK_TILT_DEGREES: 12,     // how far the sprite leans when it lands
  WALK_HOP_HEIGHT: 8,        // map pixels up at the top of each hop
  WALK_STEPS_PER_SECOND: 4,  // hops per second
  WALK_STOP_EASE_TIME: 0.1,  // seconds to ease back upright after stopping
  // The player's own shadow at the top of a hop is this much smaller
  // (0.1 = 10%). Its darkness stays the same.
  PLAYER_SHADOW_HOP_SHRINK: 0.1,
  // Standing in a map shadow fades the player's shadow out, so shadows
  // don't stack. A map shadow this opaque (0–255) hides it completely.
  PLAYER_SHADOW_FADE_FULL: 120,

  // ---- Enemy pathfinding (see systems/FlowField.js) ----
  FLOW_CELL_SIZE: 8,        // map pixels per pathfinding cell (smaller = finer paths, slower)
  // How far (walking distance) around the player paths are worked out.
  // Infinity = the whole map (about 3–4 ms per rebuild), so enemies
  // anywhere can find their way to you.
  FLOW_RANGE: Infinity,
  FLOW_REBUILD_TIME: 0.2,   // seconds between path updates while the player moves
  FLOW_WALL_PENALTY: 1.5,   // walking right next to a wall counts as this much further (1.5 = +150%)
  // Enemies spawn just outside the view, at most this far away by
  // WALKING distance (so they never appear somewhere they can't reach,
  // or on the far side of a cliff they'd need ages to walk around).
  SPAWN_MAX_WALK: 1000,
  SPAWN_DEPTH: 220,         // how far past the edge of the view spawns may be

  // ---- Mushroom bouncing (see systems/Mushrooms.js) ----
  // Touching yellow shapes are pulled apart by shrinking them this many
  // pixels when the game looks for separate mushrooms.
  MUSHROOM_SPLIT_RADIUS: 6,
  MUSHROOM_MIN_AREA: 200,          // yellow/orange shapes smaller than this (pixels) are ignored
  // Orange zones at least this big (pixels) are TOP zones (where a climb
  // ends); smaller ones are the BOTTOM circles.
  BOUNCE_TOP_ZONE_MIN_AREA: 3000,
  BOUNCE_RANGE: 300,               // the furthest one bounce can go (map pixels)
  BOUNCE_SPEED: 260,               // map pixels per second, along the ground
  BOUNCE_MIN_TIME: 0.35,           // seconds: even a short bounce takes at least this long
  BOUNCE_HEIGHT: 60,               // how high each bounce arcs (map pixels)
  BOUNCE_GROUND_HOP_HEIGHT: 25,    // the last little hop off a bottom circle
  BOUNCE_LAND_INSET: 8,            // land at least this far inside an orange zone

  // ---- Character shading ----
  // Players and enemies are tinted by main_shadows.png under their feet,
  // so they get darker in the shade. The tint changes smoothly over this
  // many seconds instead of jumping.
  SHADE_BLEND_TIME: 0.15,

  // ---- Health & staff attack ----
  PLAYER_MAX_HP: 100,
  PLAYER_INVULNERABLE_TIME: 0.6, // seconds of safety after being hit
  STAFF_DAMAGE: 6,
  STAFF_RANGE: 70,               // pixels from the player
  STAFF_ARC_DEGREES: 110,        // how wide the swing is
  STAFF_COOLDOWN: 0.4,           // seconds between swings
  STAFF_KNOCKBACK: 30,           // pixels enemies get pushed back

  // ---- Mana & casting ----
  PLAYER_MAX_MANA: 100,
  MANA_REGEN: 5,              // mana per second at the start (waves raise it)
  REFILL_MANA_ON_BREAK: true, // mana refills completely when a break starts
  CAST_COOLDOWN: 0.25,        // seconds between casts, so clicks can't spam
  PROJECTILE_HEIGHT: 22,      // how far above the ground projectiles fly (drawing only)
  MAX_PROJECTILES: 200,       // safety limit for frame rate
  MAX_EFFECTS: 100,           // safety limit for floating text / rings
  MAX_ENEMIES: 120,           // safety limit for frame rate
  SHOW_DAMAGE_NUMBERS: true,  // little numbers that pop up on hits

  // If one frame takes longer than this (in seconds), pretend it didn't.
  // Stops the player teleporting after you switch browser tabs and
  // come back (that one frame can be several seconds long).
  MAX_FRAME_TIME: 0.1,

  // Debug info (FPS, positions, G/B test keys). Off by default; the ` key
  // (top-left, under Esc) turns it on and off while playing.
  SHOW_DEBUG: false,

  // Feedback when you lose health: white flash + screen shake.
  HURT_FLASH_TIME: 0.3,  // seconds
  SHAKE_STRENGTH: 6,     // pixels

  // ---- Controls ----
  // Each action lists the keys that trigger it. These are "key codes"
  // (the physical key), so they work even with Caps Lock or Shift held.
  // Find names for other keys at: https://www.toptal.com/developers/keycode  (use "event.code")
  KEYS: {
    up:    ["KeyW", "ArrowUp"],
    down:  ["KeyS", "ArrowDown"],
    left:  ["KeyA", "ArrowLeft"],
    right: ["KeyD", "ArrowRight"],
    confirm: ["Enter", "Space"],   // start the game from the title screen
    pause:   ["KeyP", "Escape", "KeyH"], // H = pause and show the controls
    toggleDebug: ["Backquote"],          // the ` key: debug info on / off
    toggleMute:  ["KeyM"],               // sound on / off
    restart: ["KeyR"],             // on the game over screen

    // Spell drawing canvas
    toggleCanvas: ["KeyQ"],        // open / hide (keeps your drawing)
    cancel:       ["Escape"],      // close AND clear (when the canvas is open)
    undo:         ["Backspace"],   // remove the last stroke
    clear:        ["KeyC"],        // remove all strokes
    build:        ["Enter"],       // confirm the spell: put it in hand and save it to the bar

    // Spell bar: pick a saved spell
    nextSpell: ["Space"],          // switch to the next saved spell
    slot1: ["Digit1"], slot2: ["Digit2"], slot3: ["Digit3"],
    slot4: ["Digit4"], slot5: ["Digit5"], slot6: ["Digit6"],

    // Template recorder (open from the title screen)
    openRecorder:    ["KeyT"],
    menuUp:          ["ArrowUp", "KeyW"],
    menuDown:        ["ArrowDown", "KeyS"],
    recorderMode:    ["Tab"],       // switch RECORD / TEST
    exportTemplates: ["KeyE"],

    startWave: ["KeyN"],           // during a break: start the next wave now

    // Test keys: only work while SHOW_DEBUG is true.
    debugSpawnGoblin: ["KeyG"],    // spawn a goblin at a random edge
    debugSpawnBrute:  ["KeyB"],    // spawn a brute at a random edge
    debugWaveDown:    ["BracketLeft"],  // [  DEBUG: start wave − 1 (title) / next wave − 1 (break)
    debugWaveUp:      ["BracketRight"], // ]  DEBUG: start wave + 1 (title) / next wave + 1 (break)
    debugUnlockAll:   ["KeyU"],    // DEBUG: unlock every symbol (in a run), or toggle
                                   // "start with every symbol" (on the title screen)
    debugMode:        ["KeyL"],    // on the PAUSE screen: debug keys on / off. While on,
                                   // [ / ] change the wave at ANY time (even mid-wave or
                                   // mid-tutorial), and [ / ] / U also work on the pause screen
  },

  // Pause automatically when the browser window loses focus.
  PAUSE_ON_FOCUS_LOSS: true,

  // ---- Spell book (the art around the spell canvas) ----
  // The book and its tools (everything solid in assets/ui/book/, without
  // the empty margins around it) are centred on screen and scaled so
  // they're this fraction of the screen's height (0.85 = 85%). They
  // shrink further if the window is too narrow.
  BOOK_HEIGHT_FRACTION: 0.85,
  BOOK_WIDTH_FRACTION: 0.96,   // the most of the screen's width they may use
  // Where each tool's picture goes: its top-left corner, in BOOK pixels
  // (the pixels of book.png, before scaling). Measured from
  // assets/references/book_all_spells.png. Nudge these to move a tool.
  BOOK_TOOLS: {
    potSymbol:  { x: 544, y: 53 },   // blue pot
    potConnect: { x: 540, y: 130 },  // purple pot
    hourglass:  { x: 551, y: 193 },  // undo
    pageClear:  { x: 592, y: 208 },  // clear
    quill:      { x: 495, y: 253 },  // save / confirm
  },
  // Words written on the tools, centred on these points (book pixels,
  // measured from each tool's top-left corner).
  BOOK_TOOL_LABELS: {
    potSymbol:  { text: "SYMBOL",  x: 52,  y: 52 },  // on the pot's label
    potConnect: { text: "CONNECT", x: 61,  y: 44 },
    quill:      { text: "SAVE",    x: 117, y: 44 },  // just under the feather
  },
  // Pixelify Sans is drawn on a pixel grid: one of its "pixels" is a
  // tenth of the text size (measured). Text is crisp when each of those
  // is a whole number of REAL screen pixels, so BookArt snaps every size
  // to the nearest one that is (it depends on the window size).
  BOOK_FONT_PIXEL: 0.1,
  // Text sizes on the book, in BOOK pixels, so the text grows and shrinks
  // with the book and always fits the same way (before that snapping).
  BOOK_TEXT_SIZES: {
    label: 6,      // words on the tools
    small: 7,      // descriptions, messages
    normal: 8,     // spell names
    heading: 6,    // ELEMENTS / MODIFIERS
  },
  BOOK_HINT_TEXT_SIZE: 11,  // the hint box in the corner (screen units)
  BOOK_INK: [58, 38, 24],          // dark brown text on the parchment
  // The outline drawn around the pot (pen) you're using: its colour and
  // thickness in book pixels.
  BOOK_HIGHLIGHT_COLOR: [255, 255, 255],
  BOOK_HIGHLIGHT_THICKNESS: 2,
  // Ink colours, picked from the ink inside each pot: blue for symbols,
  // purple for connecting lines. Strokes that aren't part of the spell
  // are drawn paler (this much of the way toward the paper colour).
  BOOK_INK_SYMBOL: [48, 80, 152],
  BOOK_INK_CONNECT: [104, 40, 136],
  BOOK_PAPER: [240, 226, 196],
  BOOK_INK_FADE: 0.6,
  // The spell list on the left page (book pixels), laid out like
  // assets/references/book_all_spells.png. Each symbol is centred on
  // (symbolX, its row's y); its name, mana and description start at
  // textX and wrap before rightX. headings = where each section's title
  // is centred (ELEMENTS / MODIFIERS).
  BOOK_SPELL_LIST: {
    symbolX: 124,
    textX: 145,
    rightX: 292,
    headingX: 106,
    headings: { element: 47, modifier: 160 },
    rows: { fire: 64, ice: 95, lightning: 134, enlarge: 186, enhance: 222, split: 258 },
  },
  BOOK_INK_SOFT: [112, 82, 58],    // lighter brown: mana, descriptions, headings
  // A symbol you've drawn on the right page is shown in this blue on the
  // left page (brighter than the ink, so it stands out).
  BOOK_SYMBOL_HIGHLIGHT: [40, 130, 255],
  // A symbol the game doesn't recognise turns this grey, stays for
  // BOOK_UNKNOWN_SHOW seconds, then fades away over BOOK_UNKNOWN_FADE.
  BOOK_UNKNOWN_INK: [150, 142, 128],
  BOOK_UNKNOWN_SHOW: 0.5,
  BOOK_UNKNOWN_FADE: 0.4,
  // The short controls hint at the bottom of the right page: each line
  // is centred on x, at its y (book pixels). The page's bottom edge
  // curves up to y 256 in the middle, so keep the lines above that.
  BOOK_CONTROLS_HINT: {
    x: 414,
    lines: [
      { y: 238, text: "Drag = symbol    Shift = connect    Backspace = undo" },
      { y: 247, text: "C = clear    Enter = save    Q or Esc = close" },
    ],
  },
  BOOK_UNLOCK_FADE_TIME: 0.8,      // seconds for a newly unlocked spell to fade in
  // Ink drawn on the page is made of square pixels this many BOOK pixels
  // wide (1 = the same size as the book art's pixels; 2 = chunkier),
  // with lines this many ink pixels thick.
  BOOK_INK_PIXEL: 1,
  BOOK_INK_THICKNESS: 2,
  // The spell preview hint ("SPELL: ..." / "CAN'T CAST: ...") sits in a
  // small dark box in the bottom-left corner, this far from the edges.
  BOOK_PREVIEW_MARGIN: 10,

  // ---- Fire spell visuals ----
  FIRE_START_TIME: 0.1,      // seconds the start frame shows after casting
  FIRE_FLICKER_RATE: 10,     // then swaps between its 2 frames this many times a second
  // Enhance explosion (drawn in code): grows to the blast radius in
  // GROW_TIME, then fades out over FADE_TIME. Colours are [r, g, b, alpha].
  FIRE_EXPLOSION_GROW_TIME: 0.08,
  FIRE_EXPLOSION_FADE_TIME: 0.3,
  FIRE_EXPLOSION_FILL: [255, 130, 40, 110],     // translucent warm orange
  FIRE_EXPLOSION_OUTLINE: [255, 225, 130, 235], // brighter yellow edge
  FIRE_EXPLOSION_OUTLINE_WEIGHT: 3,

  // ---- HUD art (systems/HUD.js) ----
  // The panels are drawn at about `scale` screen units per art pixel,
  // rounded so each art pixel is a whole number of real screen pixels
  // (sharp pixel art). The health/mana panel and the wave panel sit in
  // the top corners with `edgeOverlap` art pixels of their solid edge
  // hanging off the screen. `margin` = gap for the small text boxes.
  HUD_LAYOUT: {
    scale: 1.5,
    barScale: 1.75,       // the bottom bar (slots + Draw / Start Wave) is a bit bigger
    // Colours for the HUD's boxes, from the stone of the health/mana panel:
    stoneLight: [172, 164, 144],   // the pause menu / controls box
    stoneDark: [140, 133, 117],    // the IN HAND and KILLS boxes (a bit darker)
    stoneEdge: [100, 92, 76],      // their outline
    ink: [40, 34, 28],             // text on the grey boxes
    outline: 0.12,                 // black outline around titles (x their size)
    edgeOverlap: 1,
    margin: 12,
    barShrinkTime: 0.2,   // seconds for a bar to slide down after losing health / mana
    // Labels on the health/mana panel: written just above each bar, at
    // the bar's left end (size and gap in art pixels).
    infoSize: 10,         // text in the IN HAND and KILLS boxes (screen units)
    barLabelSize: 8,
    barLabelGap: 2,
    // Text on the wave panel (art pixels from its top-left; sizes in art pixels).
    waveText: { x: 88, titleY: 28, infoY: 52, titleSize: 14, infoSize: 9 },
    // The six papers in spell_slots.png (art pixels: x, y, w, h), left to
    // right = slots 1–6. Measured from the picture; nudge to adjust.
    slots: [
      { x: 14,  y: 5, w: 40, h: 46 },
      { x: 67,  y: 5, w: 45, h: 46 },
      { x: 125, y: 5, w: 47, h: 47 },
      { x: 180, y: 6, w: 44, h: 47 },
      { x: 241, y: 5, w: 47, h: 48 },
      { x: 306, y: 7, w: 42, h: 46 },
    ],
    titleScale: 2,        // the title card on the title screen: screen units per art pixel
    slotLift: 4,          // the slot in hand sits this many art pixels higher
    slotOutline: 1,       // ...and has a light outline this many art pixels thick
    slotOutlineColour: [255, 248, 220],
    slotNumberSize: 11,   // hotkey number size (art pixels)
    buttonHoverScale: 1.06,
    buttonPressScale: 0.94,
  },

  // ---- Drops on the ground (art in DROP_ART) ----
  DROP_LOOK: {
    scale: 1,            // art pixels per map pixel (1 = same as the characters)
    bigManaScale: 1.4,   // bigger mana potions (brutes' etc.) are drawn this much larger
    bobHeight: 4,        // how far they bob up and down (map pixels)
    bobSpeed: 4,         // how fast (radians per second; 4 ≈ once every 1.6 s)
    shadowOpacity: 0.8,  // their generated shadow (made like the enemies')
  },

  // ---- Spell reveal (the paper shown when you pick up a scroll) ----
  // While a paper shows, the whole game is paused. It pops up from the
  // scroll's spot to the middle of the screen over popTime seconds,
  // ignores clicks and keys for inputGuard seconds (so a held key doesn't
  // skip it), then any click or key fades it out over fadeTime.
  REVEAL_LOOK: {
    scale: 1.5,       // screen units per art pixel (rounded to whole real pixels)
    popTime: 0.35,
    inputGuard: 0.4,
    fadeTime: 0.25,
    dim: 0.35,        // how much the game behind is darkened (0 = not at all)
  },

  // ---- Lightning and Ice visuals (art in SPELL_ART) ----
  LIGHTNING_FLASH_TIME: 0.15,  // the flash where you vanish and where you appear (fades out)
  CLONE_FADE_TIME: 0.3,        // a Split clone fades out over its last this-many seconds
  ICE_LOOK: {
    height: 40,       // the bubble's middle is this far above the feet (map pixels)
    opacity: 0.85,    // slightly see-through, so you can see the player inside
    popTime: 0.2,     // when a shield breaks or runs out: fades out over this long…
    popScale: 1.2,    // …while growing to this size (a little "pop")
  },

  // ---- Spell drawing canvas ----
  DRAW_PANEL_WIDTH: 640,
  DRAW_PANEL_HEIGHT: 520,   // the bottom 120 px show the spell preview
  // While the canvas is open DURING A WAVE, the world runs at this speed
  // (1 = normal, 0.15 = 15% speed). Breaks are never slowed.
  DRAW_TIME_SCALE: 0.15,
  // Points closer together than this (pixels) are skipped. Keeps strokes
  // small without changing their shape.
  STROKE_MIN_POINT_GAP: 2,
  // Strokes shorter than this in total (pixels) are treated as accidental
  // clicks and thrown away.
  STROKE_MIN_LENGTH: 8,
  // Safety limits so a very long scribble can't slow the game down.
  STROKE_MAX_POINTS: 600,
  // Recognised symbols snap to a tile icon about the size you drew them,
  // but never smaller or bigger than these radii (pixels).
  ICON_MIN_RADIUS: 26,
  ICON_MAX_RADIUS: 46,
  MAX_STROKES: 30,

  // ---- Symbol recognition ----
  // How sure the recogniser must be (0 to 1) before it accepts a symbol.
  // Lower = accepts sloppier drawings but mixes symbols up more often.
  // Higher = stricter, more "unknown symbol" results.
  // Use TEST mode in the template recorder to find a good value.
  RECOGNIZE_MIN_SCORE: 0.25,

  // ---- Building spells ----
  // How close (pixels) a connecting line's end must be to a symbol to
  // count as touching it. Ends inside a symbol's outline area count too.
  CONNECT_DISTANCE: 30,
  MAX_MODIFIERS: 4,          // per spell
  SPELL_SLOTS: 6,            // slots on the spell bar (keys 1–6)

  // ---- Earning symbols ----
  // A run starts with only these symbols. The others come from SPELL
  // SCROLLS that defeated enemies sometimes drop (see data/drops.js).
  STARTING_SYMBOLS: ["fire"],
  // DEBUG: true = start every run with every symbol unlocked.
  // (With debug info on — the ` key — U also unlocks everything.)
  START_WITH_ALL_SYMBOLS: false,
  // DEBUG: which wave a run starts at (1 = normal). Change it on the title
  // screen with [ and ]. Starting later also gives the max mana / regen
  // you'd have earned from the waves you skipped.
  DEBUG_START_WAVE: 1,
  // QUICK-CAST COST: only the FIRST cast after drawing a spell (and
  // pressing Enter) costs the normal price. Every other cast — recasting
  // it, or picking it from the spell bar — costs this much more.
  QUICK_CAST_MULTIPLIER: 1.2, // 1.2 = +20%
  MODIFIER_COST_STEP: 0.25,  // each extra modifier costs 25% more
  REPEAT_EFFECT_FACTOR: 0.5, // each repeat of a modifier gives half the bonus
};

// ---------------------------------------------------------------------
// Sound (systems/SoundManager.js). Volumes go from 0 (silent) to 1 (full).
// Files live in assets/audio/. A missing file is skipped (with a warning
// in the console) and the game carries on without it.
// ---------------------------------------------------------------------
const AUDIO = {
  musicVolume: 0.25,    // the background music
  effectsVolume: 0.6,   // all sound effects (each one's `volume` below multiplies this)
  // The music: the same track in different formats, tried in this order;
  // the first one the browser can play (and that exists) is used.
  music: ["assets/audio/music_background.ogg", "assets/audio/music_background.mp3"],
  // Sound effects, by name. `volume` (optional, default 1) fine-tunes one
  // sound against the others, e.g. 0.8 = a bit quieter.
  // fire / ice / lightning: played when a spell of that element is cast
  // (named after the element ids in data/elements.js). boing: each hop on
  // the mushrooms.
  effects: {
    fire:      { file: "assets/audio/sfx_fire.mp3",      volume: 1 },
    ice:       { file: "assets/audio/sfx_ice.mp3",       volume: 1 },
    lightning: { file: "assets/audio/sfx_lightning.mp3", volume: 1 },
    boing:     { file: "assets/audio/sfx_boing.mp3",     volume: 1 },
  },
  pitchVariation: 0.05, // each play is up to 5% higher or lower, so repeats don't sound robotic
  maxCopies: 3,         // at most this many of the SAME sound at once (the oldest is cut off)
};

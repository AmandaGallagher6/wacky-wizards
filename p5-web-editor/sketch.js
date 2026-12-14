// =====================================================================
// WIZARD GAME — everything in ONE file, for the p5.js Web Editor.
//
// Made automatically from the separate files in the wizard-game folder
// (in the same order index.html loads them). Paste this whole file
// into the editor's sketch.js. To change the game, edit the separate
// files in VS Code and rebuild this, rather than editing it here.
//
// The game also needs its images and font uploaded into the editor, in
// these folders (the same names as on your computer):
//   assets/maps/main/main_ground.png, main_shadows.png, main_overlays.png,
//                    main_movement.png, main_depth.png
//   assets/maps/player/player.png, player_shadow.png
//   assets/ui/book/book.png, draw_area.png, pot_symbol.png,
//                  pot_connect.png, quill_save.png, hourglass_undo.png,
//                  page_clear.png
//   assets/ui/symbols/fire.png, ice.png, lightning.png, enlarge.png,
//                     enhance.png, split.png
//   assets/fonts/PixelifySans-VariableFont_wght.ttf
//   assets/ui/hud/bars_full.png, bars_empty.png, wave_panel.png,
//                 spell_slots.png, button_draw_spell.png,
//                 button_start_wave.png
//   assets/ui/title/title.png
//   assets/audio/music_background.mp3 (and/or .ogg), sfx_fire.mp3,
//                sfx_ice.mp3, sfx_lightning.mp3, sfx_boing.mp3
//
// SOUND: the editor's index.html also loads p5.sound (copy
// p5-web-editor/index.html into the editor's index.html).
//   assets/ui/drops/drop_scroll.png, drop_health.png, drop_mana.png,
//                   reveal_element_<fire|ice|lightning>.png,
//                   reveal_modifier_<enlarge|enhance|split>.png
//   assets/enemies/<id>/<id>_<front|back>_<action>.png for goblin, brute,
//                      sneak (stand, walk_1, walk_2, hit_1, hit_2) and
//                      archer (stand, walk_1, walk_2 + archer_arrow.png,
//                      archer_arrow_back.png)
//   assets/spells/lightning/lightning.png, lightning_enhance.png,
//                           lightning_split.png, lightning_enhance_split.png
//   assets/spells/ice/ice.png, ice_enhance.png, ice_split.png,
//                     ice_enhance_split.png
//   assets/spells/fire/fire_start.png, fire_one.png, fire_2.png,
//                      fire_enhance_start.png, fire_enhance_1.png,
//                      fire_enhance_2.png
// =====================================================================

// ###################################################################
// ### FILE: data/config.js
// ###################################################################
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

// ###################################################################
// ### FILE: data/assets.js
// ###################################################################
// =====================================================================
// data/assets.js — how everything LOOKS. The one place to swap art.
//
// Every thing in the game has a "visual" name (like "player"). The
// renderer looks that name up here to decide how to draw it.
//
// The player uses your real art (a "sprite" entry); everything else is
// still a greyscale placeholder shape with a label. To swap in art
// later, change that thing's entry to a sprite like the player's, and
// the game logic won't need to change at all.
//
// Fields for sprites: see the "player" entry below.
//
// Fields for placeholders:
//   kind   : "placeholder"
//   shape  : "circle", "square", "triangle" or "ring"
//   shade  : grey level, 0 (black) to 255 (white)
//   width, height : size on screen in game pixels (some things, like
//            projectiles, get their size from spell stats instead)
//   label  : text drawn next to it so you know what it is
// =====================================================================

const ASSETS = {
  // The wizard: YOUR art. A "sprite" entry points at a sprite sheet (a
  // grid of pictures in one PNG). sketch.js loads every sprite entry's
  // images at start-up; Renderer.drawPlayerSprite() picks the cell.
  player: {
    kind: "sprite",
    image: "assets/maps/player/player.png",
    shadowImage: "assets/maps/player/player_shadow.png", // drawn with MULTIPLY
    cellWidth: 208,  // each picture in the grid is 208 x 128
    cellHeight: 128,
    feetX: 115,      // where the feet are inside each cell
    feetY: 115,
    scale: 1,        // drawn at full size (1 = each art pixel is one map
                     // pixel, which keeps its pixels sharp and even)
    // Which COLUMN (0 = first) to use. Columns 1–2 face left, 3–4 face
    // right; rows: 0 = front (toward you), 1 = back (away from you).
    columns: {
      left:  { stand: 1, walk: 0 },
      right: { stand: 3, walk: 2 },
    },
    label: "PLAYER",
  },

  // Left behind by Lightning + Split.
  playerClone: {
    kind: "placeholder",
    shape: "circle",
    shade: 190,      // a bit darker than the real player
    width: 40,
    height: 40,
    label: "CLONE",
  },

  // ---- Enemies (dark squares) ----
  goblin: {
    kind: "placeholder",
    shape: "square",
    shade: 75,
    width: 28,
    height: 28,
    label: "ENEMY: GOBLIN",
  },
  brute: {
    kind: "placeholder",
    shape: "square",
    shade: 45,
    width: 46,
    height: 46,
    label: "ENEMY: BRUTE",
  },

  archerGoblin: {
    kind: "placeholder",
    shape: "square",
    shade: 100,      // lighter than a goblin
    width: 24,
    height: 30,      // a bit taller and thinner
    label: "ENEMY: ARCHER GOBLIN",
  },
  sneakGoblin: {
    kind: "placeholder",
    shape: "square",
    shade: 20,       // nearly black
    width: 24,
    height: 24,
    label: "ENEMY: SNEAKY GOBLIN",
  },
  arrow: {
    kind: "placeholder",
    shape: "triangle", // points the way it's flying
    shade: 40,
    width: 18,
    height: 10,
    label: "ARROW",
  },
  ambushMarker: {
    kind: "placeholder",
    shape: "ring",     // warning where a sneaky goblin is about to appear
    shade: 15,
    label: "!!",
    labelSize: 26,     // big, so you notice it next to the player
    lineWeight: 5,
  },
  sneakTeleport: {
    kind: "placeholder",
    shape: "ring",     // puff where a sneaky goblin vanishes / appears
    shade: 30,
    label: "POOF",
  },

  // ---- Drops (pick them up by walking over them) ----
  pickupSpell: {
    kind: "placeholder",
    shape: "triangle",
    shade: 250,
    width: 22,
    height: 22,
    label: "SPELL SCROLL",
  },
  pickupMana: {
    kind: "placeholder",
    shape: "square",
    shade: 200,
    width: 18,
    height: 18,
    label: "MANA",
  },
  pickupHeal: {
    kind: "placeholder",
    shape: "circle",
    shade: 255,
    width: 20,
    height: 20,
    label: "HEALTH",
  },

  // ---- Player attacks ----
  staffSwing: {
    kind: "placeholder",
    shape: "arc",    // a quick fading arc in front of the player
    shade: 255,
    label: "STAFF",
  },

  // ---- Spells ----
  // Projectile visuals are named "<element id>Projectile".
  // The fireball (drawn by Renderer.drawFireball). Each set: a start
  // frame shown first, then two frames it flickers between. The art
  // points LEFT; head = the bright core (pixels in the PNG), which sits
  // on the fireball's position and is what it rotates around. At the
  // fire spell's normal size (radius 12) it's drawn at 1x; Enlarge
  // scales it with the size stat.
  fireProjectile: {
    kind: "fireball",
    normal: {
      start: "assets/spells/fire/fire_start.png",
      frames: ["assets/spells/fire/fire_one.png", "assets/spells/fire/fire_2.png"],
      headX: 58, headY: 52,      // 138 x 111 frames
    },
    enhanced: {                  // used when the fireball explodes (Enhance)
      start: "assets/spells/fire/fire_enhance_start.png",
      frames: ["assets/spells/fire/fire_enhance_1.png", "assets/spells/fire/fire_enhance_2.png"],
      headX: 49.5, headY: 57,    // 136 x 126 frames
    },
    label: "FIRE SPELL",
  },
  iceShield: {
    kind: "placeholder",
    shape: "ring",     // drawn around the player
    shade: 245,
    label: "ICE SHIELD",
  },
  explosion: {
    kind: "placeholder",
    shape: "ring",     // a quick expanding ring where Fire + Enhance hits
    shade: 255,
    label: "EXPLOSION",
  },
  teleportMark: {
    kind: "placeholder",
    shape: "ring",     // a fading ring where you left and arrived
    shade: 250,
    label: "TELEPORT",
  },
};

// HUD art (systems/HUD.js). bars_full / bars_empty are the same panel
// with full and empty bars: the pixels that differ ARE the bars (found
// at load time: the top one is health, the bottom one mana).
const HUD_ART = {
  barsFull: "assets/ui/hud/bars_full.png",
  barsEmpty: "assets/ui/hud/bars_empty.png",
  wavePanel: "assets/ui/hud/wave_panel.png",
  spellSlots: "assets/ui/hud/spell_slots.png",
  buttonDraw: "assets/ui/hud/button_draw_spell.png",
  buttonStartWave: "assets/ui/hud/button_start_wave.png",
  title: "assets/ui/title/title.png", // the "Wacky Wizardz" title card (title screen)
};

// Lightning and Ice art (all 165 x 164, aligned within each set).
// Loaded by loadSpellArt() in sketch.js into SPELL_IMAGES.lightning.normal etc.
//   lightning: flashes in the player's shape (feet at feetX, feetY); the
//              "split" ones are the clone left behind. The art faces the
//              opposite way to the player's default look (flipped to match).
//   ice: the shield bubble, centred on (centreX, centreY), `radius` art
//        pixels from its centre to its outer edge (enhanced: enhancedRadius).
const SPELL_ART = {
  lightning: {
    normal: "assets/spells/lightning/lightning.png",
    enhance: "assets/spells/lightning/lightning_enhance.png",
    split: "assets/spells/lightning/lightning_split.png",
    enhanceSplit: "assets/spells/lightning/lightning_enhance_split.png",
    feetX: 79, feetY: 116,
  },
  ice: {
    normal: "assets/spells/ice/ice.png",
    enhance: "assets/spells/ice/ice_enhance.png",
    split: "assets/spells/ice/ice_split.png",
    enhanceSplit: "assets/spells/ice/ice_enhance_split.png",
    centreX: 78.5, centreY: 76.5, radius: 62, enhancedRadius: 64.5,
  },
};
const SPELL_IMAGES = { lightning: {}, ice: {} };

// Drops on the ground (all spell scrolls look the same, so you can't
// tell which spell it is until you pick it up). Loaded by loadDropArt()
// in sketch.js into DROP_IMAGES[kind] = { image, box (its solid part) }.
const DROP_ART = {
  spell: "assets/ui/drops/drop_scroll.png",
  heal: "assets/ui/drops/drop_health.png",
  mana: "assets/ui/drops/drop_mana.png",
};
const DROP_IMAGES = {};

// The paper shown when you pick up a scroll: one per spell, with just its
// symbol drawn on it. Loaded into REVEAL_IMAGES[spellId].
function revealArtPath(id) {
  return "assets/ui/drops/reveal_" + (ELEMENTS[id] ? "element" : "modifier") + "_" + id + ".png";
}
const REVEAL_IMAGES = {};

// Enemy art: each enemy's frames, loaded, cleaned up and with any
// missing frame replaced by the closest one, by loadEnemyArt() in
// sketch.js:
//   ENEMY_IMAGES.goblin.front.walk_1 = a canvas (see CONFIG.ENEMY_ART)
const ENEMY_ACTIONS = ["stand", "walk_1", "walk_2", "hit_1", "hit_2"];
const ENEMY_IMAGES = {};

// The loaded pictures for every "sprite" entry above, filled in by
// loadSpriteImages() in sketch.js at start-up:
//   SPRITE_IMAGES.player = { image: p5.Image, shadow: p5.Image or null }
// (Kept apart from ASSETS so ASSETS stays plain, readable settings.)
const SPRITE_IMAGES = {};

// The spell book's art (drawn by spells/BookArt.js). All of these are
// 718 x 344 pixels except the tools, which are small pictures placed on
// the book at CONFIG.BOOK_TOOLS. draw_area.png's white part is where you
// can draw (the right page).
const BOOK_ART = {
  book: "assets/ui/book/book.png",
  drawArea: "assets/ui/book/draw_area.png",
  tools: {
    potSymbol: "assets/ui/book/pot_symbol.png",
    potConnect: "assets/ui/book/pot_connect.png",
    hourglass: "assets/ui/book/hourglass_undo.png",
    pageClear: "assets/ui/book/page_clear.png",
    quill: "assets/ui/book/quill_save.png",
  },
  font: "assets/fonts/PixelifySans-VariableFont_wght.ttf",
  // Backup copy of the same font (Pixelify Sans) online, if the file above is missing.
  fontOnline: "https://cdn.jsdelivr.net/fontsource/fonts/pixelify-sans@latest/latin-400-normal.ttf",
  // Each spell's symbol for the left page (named by spell id).
  symbols: {
    fire: "assets/ui/symbols/fire.png",
    ice: "assets/ui/symbols/ice.png",
    lightning: "assets/ui/symbols/lightning.png",
    enlarge: "assets/ui/symbols/enlarge.png",
    enhance: "assets/ui/symbols/enhance.png",
    split: "assets/ui/symbols/split.png",
  },
};

// ###################################################################
// ### FILE: data/elements.js
// ###################################################################
// =====================================================================
// data/elements.js — the spell ELEMENTS (every spell has exactly one).
//
// The key on the left ("fire") is the element's id. It's used
// everywhere in code and as the name of its drawing template, so don't
// change an id once you've recorded templates for it.
//
// To add a new element: add an entry here, record templates for it in
// the template recorder (title screen → T), and say in modifiers.js what
// each modifier does to it.
//
//   name          shown to the player
//   short         a few words for the symbol legend next to the canvas
//   description   shown to the player
//   baseCost      mana cost before modifiers
//   delivery      HOW the spell works:
//                   "projectile" flies toward the mouse cursor
//                   "shield"     surrounds the player
//                   "teleport"   moves the player toward the mouse cursor
//   empowerStats  which stats an "empowered" cast boosts (see Enlarge
//                 on Lightning in modifiers.js)
//   stats         the numbers modifiers can change. Each delivery type
//                 uses its own stats.
// =====================================================================

const ELEMENTS = {
  fire: {
    name: "Fire",
    short: "Fireball that burns",   // shown in the symbol legend
    description: "Fireball that sets enemies on fire.",
    baseCost: 10,
    delivery: "projectile",
    empowerStats: ["damage", "burnDps"],
    stats: {
      damage: 12,          // on hit
      burnDps: 4,          // burn damage per second afterwards
      burnDuration: 3,     // seconds
      size: 12,            // radius in pixels
      speed: 500,          // pixels per second
      range: 700,          // pixels before it fizzles out
      count: 1,            // how many projectiles
      spreadDegrees: 10,   // angle between projectiles when count > 1
      // Explosion on hit (Enhance turns it on by setting a radius > 0).
      explosionRadius: 0,          // pixels around the hit; 0 = no explosion
      explosionDamageFactor: 0.5,  // nearby enemies take 50% of the hit damage
      explosionScale: 1,           // the blast's size multiplier (Enlarge: 1.5)
    },
  },
  ice: {
    name: "Ice",
    short: "Shield around you",
    description: "Shield around you that absorbs damage and slows enemies that touch it.",
    baseCost: 15,
    delivery: "shield",
    empowerStats: ["absorb"],
    stats: {
      absorb: 30,          // damage it blocks before breaking
      duration: 5,         // seconds
      radius: 50,          // pixels
      slowAmount: 0.4,     // 0.4 = enemies touching it move 40% slower
      // A second, smaller shield inside the first (Split turns it on).
      innerShield: false,
      innerSizeFactor: 0.6,      // 60% of the outer shield's radius
      innerAbsorbFactor: 0.5,    // absorbs half as much
      innerDurationFactor: 2,    // lasts twice as long
    },
  },
  lightning: {
    name: "Lightning",
    short: "Teleport to the cursor",
    description: "Teleport toward the mouse cursor.",
    baseCost: 12,
    delivery: "teleport",
    empowerStats: ["range"],
    stats: {
      range: 250,          // maximum teleport distance in pixels
      // Split: leave a clone where you teleported from.
      clone: false,
      cloneLifetime: 8,    // seconds before an unused clone fades
      // Enlarge: grow bigger for a while, and empower your next spell.
      growScale: 1,        // 1 = normal size, 1.25 = 25% bigger
      growDuration: 5,     // seconds
      empowerNext: 0,      // 0.25 = next spell's main stats +25%
    },
  },
};

// ###################################################################
// ### FILE: data/modifiers.js
// ###################################################################
// =====================================================================
// data/modifiers.js — MODIFIER symbols (zero or more per spell).
//
// Same rules as elements.js: the key ("enlarge") is the id, used as the
// template name, so keep it stable once you've recorded templates.
//
//   short    a few words for the symbol legend next to the canvas
//   cost     extra mana (see "MANA COST" below)
//   effects  what this modifier does, PER ELEMENT. Two kinds of change:
//              multiply: { size: 1.5 }   → size becomes 1.5x bigger
//              set:      { clone: true } → clone becomes true
//            One effect can use both. The stat names must match the
//            element's stats in elements.js. If an element isn't listed,
//            the modifier has NO EFFECT on it: the spell still works,
//            the modifier is marked "no effect" and you aren't charged.
//
// USING THE SAME MODIFIER TWICE (e.g. Enlarge + Enlarge):
//   "multiply" effects stack with diminishing returns. Each extra copy
//   gives CONFIG.REPEAT_EFFECT_FACTOR (0.5) of the previous change:
//   Enlarge x1 = 1.5x, x2 = 1.5 * 1.25, x3 = ... * 1.125.
//   "set" effects can't stack: a second Split adds nothing.
//
// MANA COST = element base cost + modifier costs, where each extra
//   modifier costs 25% more than the one before (CONFIG.MODIFIER_COST_STEP).
//   The cheapest modifier counts first, so drawing order never matters.
// =====================================================================

const MODIFIERS = {
  enlarge: {
    name: "Enlarge",
    short: "Bigger (lightning: grow)",  // shown in the symbol legend
    description: "Bigger fireball, bigger shield. Lightning: shorter jump, but you grow and your next spell is stronger.",
    cost: 5,
    effects: {
      fire:      { multiply: { size: 1.5, explosionScale: 1.5 } }, // bigger explosion too
      ice:       { multiply: { radius: 1.5 } },
      lightning: {
        multiply: { range: 0.7 },                 // teleport 30% shorter
        set: { growScale: 1.25, empowerNext: 0.25 }, // grow 25%, next spell +25%
      },
    },
  },
  enhance: {
    name: "Enhance",
    short: "Stronger (fire explodes)",
    description: "Stronger: fire damage (and it explodes on hit), shield strength, teleport distance.",
    cost: 8,
    effects: {
      fire:      { multiply: { damage: 1.5, burnDps: 1.5 },
                   set: { explosionRadius: 60 } },      // and explodes on hit
      ice:       { multiply: { absorb: 1.5 } },
      lightning: { multiply: { range: 1.5 } },    // teleport 50% farther
    },
  },
  split: {
    name: "Split",
    short: "Doubles up (3 shots / 2 shields / clone)",
    description: "Fire: 3 projectiles. Ice: a second, longer-lasting inner shield. Lightning: leaves a clone that copies your next fire spell.",
    cost: 10,
    effects: {
      fire:      { set: { count: 3 } },
      ice:       { set: { innerShield: true } },
      lightning: { set: { clone: true } },
    },
  },
};

// ###################################################################
// ### FILE: data/enemies.js
// ###################################################################
// =====================================================================
// data/enemies.js — every enemy type and its numbers.
//
// To add an enemy: add an entry here and a matching look in assets.js.
// Wave files refer to enemies by their id ("goblin").
//
// Shared fields:
//   name           shown in labels
//   visual         which entry in ASSETS to draw with
//   behavior       how it moves and attacks:
//                    "chase"  — walk straight at you and hit you up close
//                    "ranged" — keep its distance and shoot arrows
//                    "ambush" — vanish, reappear behind you, strike,
//                               then teleport away
//   hp             health
//   speed          pixels per second
//   radius         size of its collision footprint
//   damage         per hit (or per arrow)
//   attackRange    how close (gap between edges, pixels) it must be to hit
//                  — for "ranged", the furthest it will shoot from
//   attackCooldown seconds between attacks
//   windup         seconds of warning before an attack
//   dropChance     0–1 chance to drop a pickup when defeated (see drops.js)
//   manaDropAmount (optional) mana in ITS mana potions (default: drops.js)
//   manaDropWeight (optional) how much more likely its drops are mana (x)
//   hitWidth, hitHeight  the size of its BODY as drawn (pixels, a box
//                  standing on its feet, measured from its art). Spells
//                  hit it where they look like they touch it on screen.
// =====================================================================

// How enemies move as a group (all enemy types).
const ENEMY_GROUP = {
  // Spacing: enemies gently push apart once the gap between their edges
  // is smaller than spacingGap, faster the closer they are (up to
  // spacingSpeed pixels per second). Walls still stop them. (They can
  // never overlap at all: that hard rule is in Combat.separate.)
  spacingGap: 18,
  spacingSpeed: 70,

  // Melee enemies (goblin, brute): only maxAttackers may attack a player
  // at once. Each attacker gets its own spot in a ring of ringSlots spots
  // around the player (left, right, behind...). The rest wait, circling
  // at about waitRadius pixels, until an attacker dies or wanders off
  // (further than attackerLeash), freeing a place.
  maxAttackers: 3,
  ringSlots: 8,
  waitRadius: 120,
  circleSpeed: 0.6,      // how fast waiting enemies move around (radians/second)
  attackerLeash: 400,

  // Archers pick a spot at their preferredRange with a clear line of
  // sight to the player (no red in between), at least archerSpacing
  // pixels from other archers' spots, and pick again every
  // archerRepickTime seconds (or when the spot stops working).
  archerSpacing: 160,
  archerRepickTime: 1.5,

  // Sneaky goblins appear on the side of the player with the fewest
  // enemies within sneakCrowdRadius (ties: behind the player, as before).
  sneakCrowdRadius: 350,

  // Awareness. Enemies start out ROAMING: wandering around their spawn
  // point (within roamRadius, at roamSpeed of their normal speed,
  // pausing roamPauseMin–roamPauseMax seconds between walks). They start
  // CHASING when a player comes within aggroRange or hurts them, and
  // then alert every roaming enemy within alertRadius. A chasing enemy
  // gives up (back to roaming, wherever it is) after the player has been
  // further than giveUpDistance for giveUpTime seconds.
  aggroRange: 500,
  alertRadius: 400,
  giveUpDistance: 900,
  giveUpTime: 5,
  roamRadius: 250,
  roamSpeed: 0.5,
  roamPauseMin: 1,
  roamPauseMax: 3,

  // Performance. Only enemies within drawMargin map pixels of the camera
  // view are drawn (and shaded / animated); the rest still exist and act.
  // Enemies further than farDistance from the player think (decide where
  // to go, count down their timers) only farThinkRate times a second,
  // but still move smoothly every frame in between.
  drawMargin: 100,
  farDistance: 1200,
  farThinkRate: 5,
};

const ENEMIES = {
  goblin: {
    name: "Goblin",
    visual: "goblin",
    behavior: "chase",
    hp: 30,
    speed: 110,
    radius: 14,
    damage: 8,
    attackRange: 8,
    attackCooldown: 1.0,
    windup: 0.4,
    dropChance: 0.15,    // chance to drop something when defeated
    hitWidth: 40, hitHeight: 74,
  },
  brute: {
    name: "Brute",
    visual: "brute",
    behavior: "chase",
    hp: 90,
    speed: 60,
    radius: 22,
    damage: 20,
    attackRange: 10,
    attackCooldown: 1.8,
    windup: 0.6,
    dropChance: 0.5,     // chance to drop something when defeated
    manaDropAmount: 70,   // its mana potions are bigger than normal
    manaDropWeight: 2,     // and mana is 2x as likely among its drops
    hitWidth: 90, hitHeight: 129,
  },
  archer: {
    name: "Archer Goblin",
    visual: "archerGoblin",
    behavior: "ranged",
    hp: 20,
    speed: 90,
    radius: 13,
    damage: 6,             // per arrow
    attackRange: 450,      // shoots when you're closer than this
    attackCooldown: 2.2,
    windup: 0.8,           // the aiming line shows during the last 0.4s
    dropChance: 0.4,     // chance to drop something when defeated
    manaDropAmount: 60,   // its mana potions are bigger than normal
    manaDropWeight: 2,     // and mana is 2x as likely among its drops
    // Ranged-only:
    preferredRange: 300,   // tries to stay about this far from you
    arrowSpeed: 330,       // pixels per second
    arrowRange: 550,       // how far an arrow flies
    hitWidth: 34, hitHeight: 88,
  },
  sneak: {
    name: "Sneaky Goblin",
    visual: "sneakGoblin",
    behavior: "ambush",
    hp: 22,
    speed: 120,
    radius: 13,
    damage: 12,
    attackRange: 24,       // it only hits if you're still this close when it strikes
    attackCooldown: 4.5,   // seconds of lurking between ambushes
    windup: 0.35,          // pause after appearing, before striking
    dropChance: 0.45,    // chance to drop something when defeated
    manaDropAmount: 60,   // its mana potions are bigger than normal
    manaDropWeight: 2,     // and mana is 2x as likely among its drops
    // Ambush-only:
    telegraph: 0.7,        // seconds the "!!" marker shows before it appears
    lurkDistance: 340,     // hangs back about this far from you
    behindDistance: 12,    // gap (pixels) between you and it when it appears behind you
    hitWidth: 42, hitHeight: 95,
  },
};

// ###################################################################
// ### FILE: data/waves.js
// ###################################################################
// =====================================================================
// data/waves.js — the waves of enemies, and the breaks between them.
//
// A run goes:  BREAK → WAVE 1 → BREAK → WAVE 2 → BREAK → ...
// Each break is shorter than the last. A wave ends when every enemy in
// it has spawned AND been defeated. The game is endless: after the last
// wave in the list, that wave repeats, a little harder each time.
// =====================================================================

const WAVE_SETTINGS = {
  // ---- Breaks ----
  firstBreak: 45,      // seconds before wave 1
  breakDecrease: 3,    // each break is this many seconds shorter...
  minBreak: 10,        // ...but never shorter than this

  // ---- Messages ----
  incomingWarning: 5,  // show "WAVE X INCOMING" for the last N seconds of a break
  bannerTime: 2.5,     // seconds the "WAVE X" / "WAVE CLEARED" banners stay up

  // ---- Difficulty growth (applies to EVERY wave after wave 1) ----
  hpPerWave: 0.08,         // enemies get +8% health per wave (wave 5 = +32%)
  damagePerWave: 0.05,     // and +5% damage per wave (wave 5 = +20%)

  // ---- After the last wave in the list (endless mode) ----
  // Each wave past the end repeats the last wave with more enemies:
  extraCountPerWave: 0.25, // +25% more enemies per extra wave

  // ---- Growing stronger ----
  manaPerWaveCleared: 25,  // max mana goes up this much after each cleared wave...
  maxManaCap: 500,         // ...up to this limit
  regenPerWaveCleared: 1,  // and mana regenerates this much faster (per second)

  // ---- Finding the enemies ----
  spawnScatter: 60,        // enemies appear up to this far from their spawn point
  // Most enemies start out roaming. In later waves a growing share start
  // already chasing you: wave 1 none, then +chaseSharePerWave each wave,
  // up to chaseShareMax (0.1 = 10%).
  chaseSharePerWave: 0.1,
  chaseShareMax: 0.7,
  // If stallTime seconds pass in a wave with nobody chasing you and
  // nobody defeated, every enemy left starts chasing (so the wave can end).
  stallTime: 40,
};

// Where wave enemies appear: spawn points spread around the map (map
// pixels; picked so they're open ground, reachable, far apart, away from
// the start and the mushrooms). Each enemy appears at one the player
// can't see right now (if there is one), scattered up to spawnScatter
// pixels, and roams around there until it notices the player.
const SPAWN_POINTS = [
  { x: 2620, y: 1852 },
  { x: 1828, y: 676 },
  { x: 748,  y: 988 },
  { x: 1612, y: 1708 },
  { x: 2092, y: 1276 },
  { x: 1060, y: 1420 },
  { x: 2188, y: 1732 },
  { x: 1228, y: 1900 },
];

// Each wave is a list of GROUPS. A group spawns `count` enemies of one
// type, one every `interval` seconds, starting `delay` seconds into the
// wave, each at a spawn point (above).
const WAVES = [
  // Wave 1: a gentle start.
  { groups: [
    { enemy: "goblin", count: 5, interval: 1.5, delay: 0 },
  ] },
  // Wave 2: more goblins.
  { groups: [
    { enemy: "goblin", count: 8, interval: 1.0, delay: 0 },
  ] },
  // Wave 3: the first ARCHERS and the first brute.
  { groups: [
    { enemy: "goblin", count: 7, interval: 1.0, delay: 0 },
    { enemy: "archer", count: 2, interval: 2,   delay: 3 },
    { enemy: "brute",  count: 1, interval: 0,   delay: 6 },
  ] },
  // Wave 4: the first SNEAKY GOBLIN.
  { groups: [
    { enemy: "goblin", count: 10, interval: 0.8, delay: 0 },
    { enemy: "archer", count: 3,  interval: 2,   delay: 2 },
    { enemy: "sneak",  count: 1,  interval: 0,   delay: 5 },
    { enemy: "brute",  count: 2,  interval: 4,   delay: 4 },
  ] },
  // Wave 5: two packs of goblins, archers, sneaks and brutes.
  { groups: [
    { enemy: "goblin", count: 6, interval: 0.7, delay: 0 },
    { enemy: "goblin", count: 6, interval: 0.7, delay: 0 },
    { enemy: "archer", count: 3, interval: 1.5, delay: 3 },
    { enemy: "sneak",  count: 2, interval: 4,   delay: 5 },
    { enemy: "brute",  count: 3, interval: 3,   delay: 6 },
  ] },
  // Wave 6
  { groups: [
    { enemy: "goblin", count: 14, interval: 0.6, delay: 0 },
    { enemy: "archer", count: 4,  interval: 1.5, delay: 2 },
    { enemy: "sneak",  count: 3,  interval: 3,   delay: 4 },
    { enemy: "brute",  count: 3,  interval: 2.5, delay: 3 },
  ] },
  // Wave 7
  { groups: [
    { enemy: "goblin", count: 16, interval: 0.5, delay: 0 },
    { enemy: "archer", count: 6,  interval: 1.2, delay: 1 },
    { enemy: "sneak",  count: 4,  interval: 2.5, delay: 3 },
    { enemy: "brute",  count: 5,  interval: 2,   delay: 2 },
  ] },
  // Wave 8: everything at once. Repeats (harder each time) after this.
  { groups: [
    { enemy: "brute",  count: 8,  interval: 1.5, delay: 0 },
    { enemy: "goblin", count: 12, interval: 0.6, delay: 3 },
    { enemy: "archer", count: 6,  interval: 1,   delay: 2 },
    { enemy: "sneak",  count: 5,  interval: 2,   delay: 4 },
  ] },
];

// ###################################################################
// ### FILE: data/drops.js
// ###################################################################
// =====================================================================
// data/drops.js — what defeated enemies sometimes leave behind.
//
// Each enemy type has its own drop chance (dropChance in enemies.js).
// When something drops, WHAT it is depends on how you're doing:
//   • low on health  → a HEALTH potion
//   • low on mana    → a MANA potion
//   • otherwise      → a random pick by the weights below (a SPELL
//                      SCROLL only while you still have symbols to unlock)
// Plus two guarantees (below): at least one scroll every wave, and Ice
// no later than wave 2.
// Being low also makes drops more likely (lowChanceMultiplier).
//
// Walk over a drop to pick it up. It disappears after `lifetime`.
// =====================================================================

const DROPS = {
  lowThreshold: 0.35,       // "low" = below 35% of the maximum
  lowChanceMultiplier: 2,   // drop chance x2 while you're low on health or mana

  // How likely each kind is when you're NOT low on anything.
  weights: { spell: 1, mana: 1.5, heal: 1 },

  // Spell scrolls per wave: never more than this many (at least one is
  // guaranteed — see below), so they stay special.
  maxScrollsPerWave: 2,

  // The guaranteed scroll drops DURING the fight: at the start of each
  // wave, a random kill between these two points (as a fraction of the
  // wave's enemies) is chosen. When you reach it, a scroll drops if none
  // has yet. (If that somehow can't happen, the wave's last enemy drops it.)
  midFightScrollFrom: 0.25,
  midFightScrollTo: 0.7,
  midFightScrollLifetime: 30, // seconds it stays on the ground

  healAmount: 30,           // health potion
  manaAmount: 40,           // mana potion

  lifetime: 12,             // seconds before a drop vanishes (blinks for the last 3)

  // ---- Guarantees ----
  // At least one spell scroll per wave: if none has dropped by the time
  // the wave's last enemy dies, that enemy drops one, lasting this long.
  guaranteedLifetime: 60,
  // This symbol is guaranteed by this wave: from then on, while it's
  // still locked, every new scroll is this symbol. (Ice before wave 3.)
  guaranteedSymbol: "ice",
  guaranteedSymbolByWave: 2,
  // This symbol is saved for LAST: it only drops once every other symbol
  // is unlocked, and never before this wave.
  lastSymbol: "lightning",
  lastSymbolEarliestWave: 5,
  pickupRange: 10,          // extra pixels of reach when walking over one
};

// ###################################################################
// ### FILE: data/tutorial.js
// ###################################################################
// =====================================================================
// data/tutorial.js — the guided tutorial at the start of every new game.
//
// The tutorial is a list of STEPS, played in order. Edit the text, add,
// remove or reorder steps here: no code changes needed. (The code that
// runs them is systems/Tutorial.js.)
//
// Each step can have:
//   id         a short name, used by `ifBookClosed` / `ifUndo` to jump
//              back to a step (so reordering steps doesn't break them)
//   message    the instruction shown on screen (see messageSize below). Coloured
//              words: {blue:word} = symbol ink blue, {purple:word} =
//              connecting ink purple. (Several words work too:
//              {blue:two words}.)
//   highlight  what glows to show where to click (a list):
//                "drawButton", "startButton", "mana",
//                "symbolPot", "connectPot", "undo", "clear", "save"
//   book       what's available in the spell book during this step:
//                spells: which entries are shown on the left page
//                tools:  which tools can be used ("symbolPot",
//                        "connectPot", "undo", "clear", "save")
//              (no `book` = the book works normally)
//   trace      symbols whose faint outline is shown on the page to
//              trace over, e.g. ["fire"] or ["fire", "split"]
//   guideLine  true = a faint dotted line between the traced symbols
//   noBook     true = the book can't be opened during this step
//   unlock     symbols learned when this step starts, e.g. ["split"]
//   clearPage  true = the drawing page starts blank in this step (not when
//              coming BACK to it after an undo)
//   wakeGoblin true = the tutorial goblin starts fighting in this step
//   showStart  true = the Start Wave button replaces Skip Tutorial
//   once       true = shown only the first time: if the player comes
//              back through this part (e.g. after an undo), it's skipped
//
//   doneWhen   what finishes the step:
//                "bookOpened"   the spell book is opened
//                "symbols"      every symbol in `trace` is drawn and recognised
//                "connected"    the traced symbols are linked into a working spell
//                "saved"        the spell is saved (quill or Enter)
//                "cast"         a spell is fired (spellHas: "split" = only one with Split)
//                "continue"     a click, or `wait` seconds pass
//                "goblinDead"   the tutorial goblin is defeated
//                "waveStarted"  the Start Wave button is clicked (ends the tutorial)
//   wait         seconds for "continue" steps
//   ifBookClosed if the book is closed during this step, go back to this
//                step (and the drawing is cleared)
//   ifUndo       if undo or clear is used during this step, go back to this step
// =====================================================================

const TUTORIAL_STEPS = [
  {
    id: "openBook",
    message: "Draw a spell.",
    highlight: ["drawButton"],
    doneWhen: "bookOpened",
  },
  {
    id: "drawFire",
    message: "Draw an {blue:element}.",
    book: { spells: ["fire"], tools: ["symbolPot"] },
    trace: ["fire"],
    doneWhen: "symbols",
    ifBookClosed: "openBook",
  },
  {
    id: "mistakes",
    once: true, // after an undo, drawing Fire again goes straight to "Save"
    message: "The hourglass undoes your last stroke, and the page flip clears everything.",
    highlight: ["undo", "clear"],
    book: { spells: ["fire"], tools: ["symbolPot", "undo", "clear"] },
    doneWhen: "continue",
    wait: 4,
    ifBookClosed: "openBook",
    ifUndo: "drawFire",
  },
  {
    id: "saveFire",
    message: "Save to continue.",
    highlight: ["save"],
    book: { spells: ["fire"], tools: ["symbolPot", "undo", "clear", "save"] },
    doneWhen: "saved",
    ifBookClosed: "openBook",
    ifUndo: "drawFire",
  },
  {
    id: "castFire",
    message: "Point and click to release.",
    noBook: true,
    doneWhen: "cast",
  },
  {
    id: "openBook2",
    message: "Now add a modifier.",
    highlight: ["drawButton"],
    doneWhen: "bookOpened",
  },
  {
    id: "drawBoth",
    message: "Modifiers can make elements stronger.",
    unlock: ["split"],
    clearPage: true,
    book: { spells: ["fire", "split"], tools: ["symbolPot", "connectPot", "undo", "clear"] },
    trace: ["fire", "split"],
    doneWhen: "symbols",
    ifBookClosed: "openBook2",
  },
  {
    id: "connect",
    message: "Use different ink to {purple:connect} the spells.",
    highlight: ["connectPot"],
    book: { spells: ["fire", "split"], tools: ["symbolPot", "connectPot", "undo", "clear"] },
    guideLine: true,
    doneWhen: "connected",
    ifBookClosed: "openBook2",
    ifUndo: "drawBoth",
  },
  {
    id: "saveSplit",
    message: "Save to continue.",
    highlight: ["save"],
    book: { spells: ["fire", "split"], tools: ["symbolPot", "connectPot", "undo", "clear", "save"] },
    doneWhen: "saved",
    ifBookClosed: "openBook2",
    ifUndo: "drawBoth",
  },
  {
    id: "castSplit",
    message: "Point and click to release.",
    noBook: true,
    doneWhen: "cast",
    spellHas: "split",
  },
  {
    id: "mana",
    message: "Mind your mana! Many modifiers can be added to an element, but the more you add, the more it costs.",
    highlight: ["mana"],
    noBook: true,
    doneWhen: "continue",
    wait: 4,
  },
  {
    id: "goblin",
    message: "Defeat the goblin.",
    wakeGoblin: true,
    doneWhen: "goblinDead",
  },
  {
    id: "startWave",
    message: "Start the wave when you're ready.",
    highlight: ["startButton"],
    showStart: true,
    doneWhen: "waveStarted",
  },
];

// How the tutorial looks and a few settings.
const TUTORIAL = {
  enabled: true,              // false = new games skip straight to the wave 1 break
  goblinType: "goblin",
  goblinOffset: { x: 170, y: -20 }, // where the goblin stands, from the player (map pixels)
  // Words marked {blue:…} / {purple:…}. Brighter than the book's inks
  // (BOOK_INK_SYMBOL / BOOK_INK_CONNECT) so they read on the black outline.
  colours: {
    blue: [70, 140, 255],
    purple: [175, 95, 235],
  },
  // The instruction sits just above the spell slots (book closed), or just
  // above the book (book open), shrinking only if a long message wouldn't
  // fit there.
  messageSize: 32,            // instruction text size (screen units)
  messageMinSize: 20,         // the smallest it may shrink to
  messageGap: 10,             // space between the message and the slots / book
  messageTop: 8,              // book open: the message never goes higher than this
  messageMaxWidth: 1000,      // lines wrap at this width (or 90% of the screen)
  messageLineGap: 1.2,        // line spacing (x the text size)
  continueText: "click to continue",
  continueSize: 18,
  tryAgainText: "Try again",  // in the book when a drawing isn't recognised (or isn't this step's spell)
  // Trace outlines (the symbol pictures from assets/ui/symbols/, in the
  // symbol ink colour, faint). Sizes and places are fractions of the
  // drawing page: one symbol sits in the middle; two sit side by side.
  traceOpacity: 0.25,
  traceHeight: 0.3,           // how tall a traced symbol is (x the page height)
  traceY: 0.42,               // its middle, from the top of the page
  traceTwoX: [0.26, 0.74],    // middles of two side-by-side symbols (x the page width)
  traceOneWidth: 0.7,         // the widest a single traced symbol may be (x the page width)
  traceTwoWidth: 0.4,         // the widest each of two side-by-side symbols may be
  // The dotted line between Fire and Split in the "connect" step.
  guideOpacity: 0.6,
  guideDotGap: 8,             // screen units from one dot to the next
  // Highlighted buttons / tools / bars: a big outline in outlineColour,
  // and every so often the thing grows a little and shrinks back, to
  // catch the eye.
  outlineColour: [255, 255, 255],
  outlineSize: 6,             // how thick the outline is (screen units)
  pulseGrow: 0.15,            // at the biggest, 15% bigger than normal
  pulseTime: 0.6,             // seconds to grow and shrink back
  pulseRest: 0.6,             // seconds at normal size before the next one
  // The skip button (drawn from button_start_wave.png with its words
  // wiped, then this written on it in Pixelify Sans).
  skipText: "Skip Tutorial",
  skipTextSize: 11,           // art pixels
  skipTextColour: [16, 52, 78],
};

// ###################################################################
// ### FILE: data/templates.js
// ###################################################################
// =====================================================================
// data/templates.js — the symbol drawings that ship with the game.
//
// (Filled on 2026-11-17 with the templates you recorded in the template
// recorder, recovered from browser storage.)
//
// HOW THIS FILE GETS FILLED:
//   1. Title screen → press T to open the template recorder.
//   2. Draw each symbol several times.
//   3. Press E to export: the text is copied to your clipboard.
//   4. Paste it over everything below this comment and save.
//
// The recorder also saves to your browser (localStorage) automatically,
// so you don't lose work. But browser storage can get cleared, and other
// people playing the game won't have it, so export here when you're happy.
//
// Format: { symbolId: [ stroke, stroke, ... ] }, where each stroke is a
// list of [x, y] points.
// =====================================================================

const DEFAULT_TEMPLATES = {
  "fire": [[[216,200],[216,196],[216,193],[216,189],[216,185],[216,181],[216,177],[216,173],[216,170],[216,167],[216,164],[216,161],[216,159],[216,155],[215,153],[214,151],[213,149],[212,145],[210,142],[209,140],[208,137],[206,134],[205,131],[203,127],[201,124],[199,121],[198,118],[196,114],[195,111],[193,108],[192,105],[191,102],[190,99],[187,94],[186,91],[185,89],[184,87],[183,85],[181,87],[181,89],[181,92],[181,94],[180,96],[180,99],[180,101],[180,103],[180,107],[180,109],[179,112],[178,116],[176,119],[175,123],[174,126],[172,130],[170,135],[169,138],[168,142],[166,146],[164,150],[163,153],[162,156],[162,158],[161,160],[160,162],[159,164],[158,166],[158,169],[157,171],[157,173],[156,175],[155,178],[155,181],[154,184],[154,187],[153,189],[152,192],[151,194],[150,197],[150,199],[151,201],[154,201],[156,200],[158,199],[160,197],[163,197],[169,195],[172,195],[175,194],[177,194],[180,194],[183,194],[186,194],[189,194],[192,195],[195,195],[197,195],[200,195],[202,195],[204,195],[206,195],[209,195],[211,195],[213,195]],[[383,190],[383,187],[383,185],[383,182],[383,180],[383,178],[382,175],[382,173],[380,170],[379,167],[378,165],[377,163],[376,160],[375,158],[374,156],[373,153],[372,151],[370,149],[369,147],[368,145],[366,143],[364,140],[362,138],[360,136],[359,134],[357,131],[355,129],[354,127],[352,125],[351,123],[350,121],[348,119],[347,117],[346,115],[344,112],[342,109],[341,107],[339,104],[337,101],[336,99],[335,96],[333,95],[332,93],[331,91],[329,88],[328,86],[326,85],[325,83],[324,81],[321,80],[320,83],[320,86],[320,89],[320,92],[320,94],[320,96],[319,98],[319,101],[318,103],[317,106],[315,109],[314,112],[312,115],[310,118],[309,121],[307,124],[306,127],[304,130],[303,133],[302,135],[300,139],[299,142],[298,145],[297,149],[296,152],[295,154],[295,156],[294,159],[293,161],[293,163],[291,167],[290,170],[289,173],[288,175],[287,177],[286,179],[286,181],[285,183],[285,185],[284,188],[284,190],[285,192],[288,192],[290,191],[292,190],[295,189],[297,189],[300,188],[302,188],[304,187],[306,187],[309,186],[311,186],[313,186],[315,186],[317,186],[319,186],[322,186],[326,186],[328,186],[332,187],[335,187],[337,187],[339,187],[342,187],[345,187],[352,187],[354,187],[357,186],[360,186],[363,185],[365,185],[368,185],[370,185],[372,184],[374,184],[376,184],[379,184],[381,184],[383,184],[385,184]],[[250,304],[250,301],[249,298],[249,295],[248,293],[247,290],[246,288],[244,285],[242,282],[241,279],[239,276],[238,274],[237,272],[236,269],[235,268],[234,265],[232,261],[231,259],[229,255],[228,253],[227,251],[226,248],[225,245],[224,243],[222,240],[221,236],[220,233],[218,229],[216,222],[214,220],[214,218],[213,216],[212,218],[212,221],[211,224],[211,227],[211,230],[211,233],[210,236],[210,239],[209,242],[207,245],[206,248],[204,252],[203,254],[202,256],[201,259],[200,262],[199,264],[198,267],[198,269],[197,273],[196,276],[195,279],[194,282],[194,284],[193,287],[192,289],[190,292],[190,293],[189,295],[187,297],[186,299],[186,302],[186,304],[186,306],[191,306],[193,304],[195,303],[197,303],[200,302],[202,301],[204,301],[207,301],[210,301],[213,301],[216,301],[219,301],[221,301],[225,302],[227,302],[231,303],[234,303],[237,303],[239,303],[241,303],[243,301],[244,300],[247,300]],[[381,227],[381,224],[381,220],[380,217],[379,215],[377,212],[375,209],[374,207],[373,205],[371,202],[369,200],[368,198],[367,196],[365,194],[363,191],[361,189],[359,185],[356,182],[353,178],[350,174],[347,169],[344,165],[342,162],[339,158],[328,139],[326,137],[325,135],[324,133],[322,131],[321,129],[320,131],[320,133],[320,135],[320,137],[320,140],[320,143],[320,145],[319,149],[319,151],[318,153],[317,155],[316,158],[315,161],[313,165],[312,169],[311,172],[310,176],[309,180],[308,182],[307,185],[306,188],[305,191],[305,193],[304,196],[303,198],[302,200],[302,202],[301,205],[300,207],[299,211],[298,213],[297,216],[295,219],[295,222],[294,224],[294,226],[293,228],[293,230],[292,232],[292,235],[293,237],[296,236],[298,235],[300,233],[302,232],[305,231],[307,231],[310,231],[314,231],[317,231],[320,231],[323,231],[326,231],[336,231],[339,231],[341,231],[343,231],[345,231],[348,231],[352,231],[354,231],[356,230],[359,230],[362,229],[365,229],[368,228],[370,228],[373,228],[376,228],[378,228],[380,228],[383,228],[384,226],[384,224]],[[269,150],[269,147],[268,145],[267,142],[266,140],[264,136],[263,134],[262,132],[261,130],[259,127],[258,125],[258,123],[256,119],[254,115],[251,110],[248,104],[245,98],[242,93],[240,89],[238,84],[236,82],[235,79],[234,77],[233,76],[232,79],[231,81],[230,83],[230,86],[230,89],[230,92],[230,94],[229,97],[228,100],[227,104],[226,108],[224,112],[222,117],[220,121],[218,125],[216,130],[214,134],[213,136],[212,139],[210,143],[208,147],[207,150],[205,153],[204,155],[203,157],[202,159],[200,162],[199,163],[197,166],[196,168],[196,170],[198,170],[201,170],[204,170],[206,170],[209,170],[211,170],[213,170],[217,170],[220,170],[224,170],[229,170],[234,170],[239,170],[243,170],[248,170],[251,170],[254,169],[256,169],[259,168],[261,167],[263,166],[265,165],[267,165],[270,163],[272,162],[272,160],[272,158],[273,156],[275,155],[275,153],[273,152],[271,151],[270,150],[268,148],[266,147]],[[309,307],[309,305],[307,302],[305,299],[303,297],[300,293],[296,289],[293,285],[291,281],[288,278],[286,274],[284,272],[283,269],[282,268],[281,265],[281,263],[280,261],[279,259],[278,257],[277,254],[274,250],[273,248],[271,246],[270,245],[268,242],[266,240],[265,239],[264,237],[262,235],[262,237],[262,240],[262,242],[262,244],[261,246],[261,248],[260,251],[259,253],[259,255],[258,257],[257,259],[256,262],[254,266],[253,268],[251,271],[249,275],[247,279],[245,282],[243,285],[241,288],[240,291],[239,293],[238,295],[237,299],[236,301],[235,303],[235,305],[234,308],[233,310],[231,314],[230,316],[230,318],[229,320],[229,323],[231,323],[233,323],[236,323],[238,323],[241,322],[243,321],[246,321],[250,321],[253,321],[256,321],[260,321],[263,321],[267,321],[270,321],[273,321],[275,321],[278,321],[280,321],[282,320],[285,319],[287,318],[290,317],[292,317],[295,316],[298,315],[301,315],[303,315],[305,314],[309,313],[311,313],[314,312],[316,311],[319,311],[321,310],[324,309],[327,308],[323,308],[321,308],[318,308],[315,308],[312,308],[309,308],[307,308],[305,308],[302,307],[300,306],[299,305],[297,302]],[[290,147],[290,144],[289,141],[286,137],[283,133],[280,128],[276,123],[274,120],[266,109],[265,107],[264,104],[262,100],[260,97],[258,93],[256,88],[252,83],[249,76],[246,70],[243,65],[241,61],[239,57],[237,53],[235,51],[234,47],[233,45],[232,43],[231,41],[230,39],[230,37],[228,39],[228,41],[228,45],[227,47],[227,49],[227,51],[226,53],[225,56],[224,60],[223,63],[221,67],[219,72],[216,77],[213,82],[210,88],[207,92],[205,96],[202,100],[200,104],[199,107],[197,110],[196,112],[195,114],[194,117],[193,119],[192,121],[190,123],[189,125],[187,127],[185,129],[183,131],[181,134],[180,136],[178,139],[177,142],[175,143],[173,146],[172,148],[170,150],[169,153],[167,156],[165,158],[163,161],[161,164],[160,166],[159,168],[157,171],[155,174],[153,177],[152,179],[145,189],[144,191],[144,194],[145,195],[147,195],[150,195],[153,195],[156,195],[159,195],[163,195],[167,195],[171,195],[176,195],[181,196],[187,197],[194,197],[200,198],[207,199],[214,200],[218,201],[222,202],[227,202],[232,203],[236,204],[241,204],[245,205],[249,205],[252,205],[256,205],[261,205],[264,205],[268,204],[272,203],[275,202],[279,201],[282,200],[285,199],[287,198],[290,197],[292,196],[295,195],[297,195],[299,194],[301,193],[303,193],[306,192],[308,192],[310,191],[312,191],[315,191],[317,191],[320,191],[323,191],[327,191],[331,191],[334,190],[337,190],[339,190],[342,189],[344,189],[340,188],[338,187],[336,187],[333,186],[330,186],[328,185],[325,184],[322,182],[320,180],[318,177],[316,174],[315,172],[313,170],[312,167],[310,165],[309,164],[307,162],[306,160],[305,157],[304,155],[303,152],[301,150],[300,148],[298,147],[296,145],[294,142],[292,140],[291,138],[289,136],[287,135],[285,134],[283,134]],[[439,344],[439,341],[439,338],[437,336],[436,332],[433,328],[430,324],[427,318],[421,309],[416,302],[412,296],[406,288],[401,280],[395,271],[389,262],[382,252],[375,242],[368,232],[360,221],[353,211],[346,201],[341,192],[336,185],[330,176],[324,168],[319,160],[314,152],[309,144],[304,136],[299,128],[294,121],[290,114],[285,107],[280,99],[276,93],[273,88],[269,82],[266,77],[264,73],[261,69],[259,65],[256,61],[254,57],[252,54],[250,50],[248,47],[246,43],[244,39],[242,36],[239,31],[236,28],[234,25],[232,21],[230,19],[228,16],[227,14],[224,13],[222,12],[221,16],[221,18],[221,21],[221,23],[221,25],[221,28],[221,32],[221,37],[221,42],[219,47],[217,53],[215,60],[212,67],[209,74],[206,81],[203,88],[199,94],[196,101],[193,109],[190,116],[187,124],[184,132],[181,138],[178,146],[175,154],[172,161],[169,170],[166,178],[163,186],[161,193],[158,201],[156,208],[153,216],[151,224],[148,232],[145,238],[135,263],[132,271],[131,274],[130,277],[128,280],[127,283],[126,287],[125,291],[124,295],[123,299],[122,303],[121,306],[120,310],[119,314],[118,318],[117,321],[116,324],[115,327],[115,329],[114,331],[113,334],[112,337],[111,341],[110,344],[110,346],[109,350],[108,354],[107,357],[106,360],[106,363],[105,366],[104,368],[104,370],[103,372],[106,373],[109,373],[113,371],[115,369],[119,368],[122,367],[126,366],[130,365],[136,365],[141,364],[146,363],[150,363],[154,363],[159,362],[164,362],[169,361],[174,361],[177,361],[182,360],[188,360],[193,359],[199,359],[205,358],[211,357],[215,357],[220,356],[225,356],[229,355],[233,355],[236,354],[239,354],[244,354],[248,354],[253,354],[259,354],[266,354],[275,354],[283,354],[288,354],[293,354],[299,354],[305,354],[310,354],[316,354],[322,354],[326,354],[331,354],[337,353],[342,352],[347,351],[352,350],[356,349],[360,348],[365,347],[368,346],[372,345],[376,344],[379,343],[382,341],[385,340],[386,339],[390,338],[392,337],[395,337],[397,337],[400,337],[402,337],[405,337],[407,337],[410,336],[412,336],[415,336],[417,336],[419,336],[421,336],[423,336],[426,336],[428,336],[430,335],[432,335],[435,334],[437,333],[439,332]],[[122,223],[122,221],[122,216],[122,207],[122,196],[122,186],[122,176],[122,165],[122,158],[122,153],[122,147],[122,144],[122,142],[122,139],[122,136],[123,134],[125,130],[127,125],[130,120],[134,113],[136,108],[138,104],[141,100],[143,97],[145,95],[149,94],[151,97],[152,99],[153,101],[154,104],[156,108],[158,113],[161,117],[163,123],[167,128],[170,135],[173,141],[177,148],[180,156],[184,164],[186,170],[188,174],[190,179],[191,182],[191,185],[192,189],[193,191],[194,194],[195,197],[197,199],[199,202],[202,206],[205,211],[208,215],[210,218],[213,221],[215,223],[217,226],[215,227],[212,227],[209,225],[206,225],[203,224],[199,224],[194,224],[187,224],[181,224],[174,225],[166,227],[156,230],[147,233],[139,235],[132,237],[126,239],[120,241],[114,243],[109,244],[105,245],[102,246],[99,247],[96,247],[93,248],[90,249],[87,250],[84,251],[82,252],[79,252],[76,253],[73,254],[71,255],[73,254],[75,252],[77,250],[79,248],[81,246],[83,244],[84,242],[87,239],[89,236],[92,233],[94,230],[97,226],[101,221],[104,216],[107,213],[109,209],[111,205],[113,200],[114,196],[115,193],[116,191],[117,188],[118,186],[119,184],[119,181]],[[243,307],[242,304],[242,299],[242,294],[242,286],[242,277],[242,269],[242,262],[242,253],[242,243],[242,235],[242,230],[242,226],[242,222],[242,218],[242,214],[242,212],[242,209],[242,207],[242,203],[242,201],[242,199],[242,197],[244,195],[246,195],[247,199],[248,202],[249,206],[251,211],[253,215],[255,218],[257,222],[274,247],[278,254],[283,261],[288,267],[293,273],[297,279],[300,283],[303,287],[306,292],[309,295],[311,299],[312,302],[314,304],[315,306],[317,309],[318,312],[320,315],[321,317],[322,318],[324,320],[325,322],[327,325],[328,326],[325,325],[322,324],[320,323],[318,322],[314,320],[312,319],[309,319],[305,318],[301,318],[296,318],[290,318],[283,318],[276,318],[269,318],[261,319],[255,320],[251,321],[245,322],[241,323],[237,324],[235,324],[233,325],[230,326],[228,326],[227,325],[227,322],[227,317],[227,315],[227,311],[227,308],[228,304],[229,300],[229,296],[230,292],[231,288],[231,285],[232,282],[233,280],[234,278],[236,274],[237,273],[239,272]],[[132,348],[132,344],[132,338],[132,329],[132,318],[132,306],[132,292],[132,282],[132,272],[132,261],[132,254],[132,250],[132,246],[132,242],[132,240],[133,238],[135,237],[137,237],[140,240],[142,243],[144,246],[147,250],[150,255],[156,261],[163,271],[171,282],[180,294],[188,305],[193,312],[197,318],[202,325],[206,331],[209,335],[211,338],[212,340],[213,341],[214,343],[215,347],[217,350],[218,353],[219,355],[221,358],[222,361],[224,363],[225,365],[227,367],[225,366],[222,366],[219,365],[217,364],[214,364],[205,362],[202,362],[198,362],[194,362],[189,362],[184,362],[178,362],[171,364],[165,366],[160,368],[156,369],[151,370],[147,371],[143,372],[140,373],[137,374],[135,374],[133,375],[131,376],[129,375],[128,373],[128,370],[128,368],[129,365],[129,362],[130,359],[130,356],[131,352],[132,346],[133,341],[133,335],[133,331],[133,326],[133,321],[133,318],[133,315],[133,312],[133,310]],[[164,284],[163,279],[163,273],[163,264],[163,252],[163,239],[163,228],[163,220],[163,208],[163,202],[163,199],[163,193],[163,188],[163,184],[163,182],[163,179],[163,176],[163,172],[164,169],[165,166],[167,163],[168,160],[170,158],[171,155],[172,153],[173,152],[175,150],[177,151],[180,155],[181,157],[183,160],[186,162],[189,164],[193,166],[197,167],[203,169],[209,170],[216,171],[223,173],[232,174],[238,175],[245,176],[253,178],[259,179],[264,180],[269,181],[274,181],[277,182],[280,182],[282,182],[284,183],[282,184],[279,185],[276,185],[274,186],[272,187],[269,191],[267,194],[264,199],[260,205],[256,213],[251,221],[245,230],[239,239],[232,249],[224,258],[217,267],[210,274],[203,281],[196,288],[189,295],[183,300],[178,304],[173,309],[169,313],[164,316],[161,320],[158,322],[155,325],[152,327],[149,328],[147,329],[145,329],[144,328],[143,326],[143,324],[143,321],[143,319],[145,317],[146,315],[147,312],[149,310],[150,307],[151,305],[152,302],[153,298],[154,294],[155,289],[156,282],[157,273],[158,264],[159,254],[160,243],[161,235],[161,229],[163,220],[165,213],[167,210],[168,207],[169,204],[170,202],[171,200],[172,198]]],
  "ice": [[[148,104],[148,107],[148,112],[148,119],[147,127],[146,133],[145,140],[144,147],[144,153],[143,157],[143,161],[143,164],[143,166],[143,168],[145,170],[148,170],[150,171],[153,172],[162,177],[171,181],[178,184],[182,186],[185,187],[189,188],[192,189],[194,190],[197,191],[200,192],[204,193],[208,194],[210,194],[217,195],[223,196],[226,196],[230,196],[232,196],[236,196],[238,196],[241,195],[245,192],[248,189],[252,185],[256,181],[261,176],[265,172],[269,167],[273,162],[276,159],[279,155],[282,152],[284,149],[286,147],[287,144],[288,143],[290,140],[291,137],[291,135],[291,132],[291,130],[291,128],[291,124],[291,120],[291,115],[291,108],[291,100],[291,94],[291,89],[291,84],[290,79],[289,75],[288,72],[287,70],[286,69],[284,68],[282,66],[281,64],[279,63],[276,63],[273,62],[271,62],[264,62],[261,62],[259,61],[256,60],[254,59],[251,58],[249,57],[246,56],[242,55],[240,55],[237,53],[233,52],[230,51],[227,50],[224,49],[222,49],[219,48],[217,48],[214,47],[212,47],[209,47],[207,47],[205,47],[203,48],[200,48],[198,49],[195,50],[193,50],[191,51],[188,52],[186,53],[184,54],[181,56],[180,57],[178,58],[176,59],[174,61],[172,62],[170,64],[169,66],[168,67],[166,69],[164,72],[162,74],[160,76],[159,77],[157,78],[156,80],[153,82],[152,84],[150,86],[148,89],[147,91],[146,93],[144,96],[142,99],[141,101],[141,104],[140,106],[140,109],[140,111],[141,114],[142,116],[144,121],[145,123],[146,125],[146,128]],[[385,283],[386,281],[386,277],[386,275],[386,273],[386,270],[386,267],[386,264],[386,261],[386,258],[386,256],[386,253],[386,250],[386,247],[386,244],[385,241],[384,238],[383,236],[382,233],[381,232],[380,230],[378,228],[377,226],[375,223],[374,221],[372,218],[369,215],[367,213],[365,210],[363,208],[362,206],[360,205],[358,203],[355,202],[352,200],[348,199],[346,199],[342,198],[339,197],[337,197],[334,196],[331,196],[327,195],[323,195],[320,194],[316,194],[312,194],[309,194],[306,194],[303,194],[300,194],[292,195],[289,196],[286,198],[284,199],[281,200],[279,201],[277,202],[274,204],[271,205],[269,207],[266,209],[264,210],[262,212],[260,213],[257,216],[255,218],[254,221],[252,225],[251,229],[251,231],[250,233],[249,236],[248,238],[248,240],[247,242],[247,244],[246,247],[245,251],[244,254],[244,257],[243,260],[243,263],[243,265],[243,268],[243,271],[243,274],[243,276],[243,278],[243,281],[243,283],[243,285],[243,287],[244,290],[245,292],[246,293],[247,296],[248,299],[250,301],[251,303],[252,305],[253,307],[255,310],[257,312],[258,313],[260,313],[263,314],[266,315],[269,315],[272,316],[274,316],[276,316],[279,316],[281,316],[283,316],[286,316],[288,315],[290,314],[301,314],[304,314],[308,314],[310,314],[313,314],[315,314],[318,314],[320,313],[322,312],[325,311],[328,310],[330,309],[332,309],[334,308],[336,307],[338,307],[342,306],[345,304],[348,303],[351,302],[353,301],[355,299],[357,298],[359,297],[361,297],[364,295],[366,294],[368,292],[369,291],[371,289],[372,287],[373,285],[375,284],[377,282],[378,280],[379,278],[379,275],[380,273],[381,272],[382,270]],[[336,86],[336,82],[336,80],[336,77],[336,75],[336,72],[335,68],[334,64],[332,61],[331,58],[330,55],[329,53],[327,51],[325,50],[323,50],[320,50],[318,50],[315,50],[310,50],[308,50],[305,50],[302,50],[299,50],[296,49],[292,49],[288,49],[284,48],[280,48],[277,48],[273,47],[270,47],[267,47],[264,47],[262,47],[260,47],[257,47],[255,47],[252,47],[248,47],[246,47],[244,47],[242,48],[239,48],[237,49],[235,50],[233,51],[231,53],[229,54],[227,56],[225,58],[223,61],[221,63],[219,66],[218,69],[216,72],[215,74],[212,78],[211,81],[210,83],[208,85],[207,88],[206,90],[205,92],[204,99],[204,102],[204,104],[204,107],[205,109],[205,111],[206,115],[207,117],[208,120],[209,123],[210,125],[210,127],[211,131],[212,135],[213,139],[214,142],[216,144],[217,147],[218,149],[219,151],[221,153],[223,153],[226,152],[228,151],[230,151],[233,151],[236,151],[238,152],[241,152],[243,153],[246,154],[249,154],[251,154],[254,154],[256,154],[258,154],[260,154],[262,154],[265,153],[267,153],[271,153],[273,153],[278,153],[281,153],[283,153],[285,153],[288,153],[290,152],[293,152],[295,152],[297,151],[300,151],[303,151],[306,150],[309,150],[311,149],[313,149],[317,148],[319,147],[321,146],[323,145],[327,140],[329,138],[330,136],[331,134],[332,132],[333,129],[334,127],[334,125],[335,122],[335,120],[335,118],[336,116],[336,114],[337,112],[337,109],[337,107],[337,105],[337,102],[337,100],[338,97],[338,95],[339,92],[339,90],[340,87],[340,85],[340,82],[340,80],[340,78],[340,76],[340,73]],[[314,279],[314,276],[314,273],[314,271],[314,268],[314,265],[314,263],[313,261],[310,260],[308,259],[306,258],[302,256],[300,255],[298,254],[294,252],[291,250],[286,248],[282,246],[276,243],[270,240],[265,237],[260,236],[255,234],[251,232],[248,231],[245,231],[242,230],[240,230],[237,230],[233,230],[231,230],[228,230],[224,231],[222,232],[219,233],[216,235],[212,237],[208,238],[205,240],[201,242],[198,244],[195,245],[193,247],[191,248],[189,250],[188,251],[186,253],[185,255],[183,257],[182,259],[180,261],[179,263],[178,265],[177,268],[177,271],[176,274],[175,277],[174,280],[173,282],[172,284],[172,286],[172,288],[171,290],[171,292],[170,295],[170,298],[170,301],[170,303],[170,306],[170,308],[170,310],[170,312],[170,315],[170,319],[171,321],[171,324],[172,326],[173,329],[173,331],[174,333],[175,337],[177,339],[179,341],[181,343],[182,345],[184,346],[188,348],[189,349],[191,351],[194,353],[196,355],[198,356],[200,357],[203,359],[205,360],[207,360],[209,360],[212,361],[214,362],[218,363],[220,363],[222,363],[225,364],[227,364],[229,364],[231,364],[234,364],[236,364],[239,364],[242,364],[256,363],[259,362],[261,361],[263,360],[265,359],[267,358],[269,357],[272,356],[274,355],[276,354],[278,352],[279,351],[282,349],[284,346],[286,345],[289,343],[290,341],[292,339],[295,336],[297,334],[298,332],[300,330],[301,328],[302,326],[303,323],[304,320],[305,317],[306,314],[307,312],[308,310],[309,307],[310,305],[310,302],[311,299],[312,297],[312,295],[313,293],[313,290],[314,288],[314,286],[315,284],[315,282],[315,279],[315,277],[315,274],[315,272],[315,269],[315,267],[315,264]],[[354,128],[354,124],[354,120],[354,116],[354,110],[354,103],[354,98],[354,93],[354,89],[354,85],[354,82],[354,80],[354,78],[352,76],[349,75],[347,74],[344,72],[340,70],[336,68],[333,67],[329,65],[325,63],[321,62],[318,61],[316,61],[313,60],[311,60],[308,60],[306,60],[304,60],[302,60],[299,60],[297,60],[295,60],[292,59],[290,59],[287,59],[284,59],[282,59],[280,59],[277,59],[275,59],[272,60],[269,61],[266,62],[264,63],[261,64],[258,66],[256,67],[252,70],[250,72],[247,74],[243,76],[240,79],[237,82],[234,85],[231,88],[229,92],[226,95],[224,98],[222,101],[220,104],[218,108],[216,110],[214,113],[212,115],[211,117],[209,120],[208,122],[206,124],[206,127],[205,129],[205,132],[204,134],[204,136],[204,138],[204,141],[203,145],[203,150],[203,156],[202,162],[202,168],[202,174],[202,179],[202,184],[201,189],[201,193],[201,196],[202,203],[203,205],[205,207],[207,208],[209,209],[212,210],[215,213],[217,214],[221,215],[223,216],[226,216],[230,217],[232,217],[235,218],[238,219],[240,219],[243,219],[245,219],[247,219],[250,219],[252,219],[255,219],[258,219],[261,218],[264,217],[267,217],[269,216],[272,215],[275,215],[278,214],[280,213],[284,212],[286,212],[289,211],[293,210],[296,210],[299,209],[303,208],[306,207],[310,205],[312,204],[314,203],[317,201],[319,200],[321,199],[322,198],[324,196],[326,195],[327,193],[328,191],[330,189],[331,185],[332,182],[334,180],[335,178],[337,176],[339,173],[341,171],[343,168],[345,166],[347,163],[349,161],[351,159],[352,157],[354,155],[355,153],[356,152],[358,149],[359,146],[360,144],[360,141],[360,135],[360,133],[360,130],[360,128],[360,126],[360,123],[360,121]],[[301,264],[301,262],[301,258],[301,255],[301,252],[300,249],[297,249],[292,248],[289,247],[286,247],[284,246],[281,245],[278,245],[275,244],[271,243],[267,243],[263,242],[258,241],[253,241],[248,240],[244,240],[240,240],[236,240],[232,240],[229,240],[227,240],[225,240],[221,241],[217,243],[212,245],[206,248],[200,252],[193,256],[188,259],[184,262],[180,266],[176,268],[173,270],[171,272],[170,274],[169,276],[168,279],[167,281],[166,283],[166,286],[165,288],[164,292],[162,295],[161,298],[161,302],[160,305],[159,307],[159,309],[158,313],[158,315],[158,317],[158,319],[158,321],[158,325],[158,327],[158,330],[158,333],[158,337],[158,339],[158,342],[158,345],[158,347],[158,349],[159,352],[159,354],[160,357],[161,360],[162,362],[165,364],[166,366],[169,368],[171,370],[173,371],[175,373],[177,375],[179,376],[182,377],[184,378],[186,380],[198,384],[200,385],[202,386],[206,386],[208,386],[210,387],[214,387],[217,387],[219,387],[222,387],[224,387],[227,387],[229,387],[232,387],[236,387],[238,387],[241,387],[244,386],[246,386],[249,385],[251,384],[254,383],[256,382],[258,381],[261,380],[265,378],[268,377],[271,375],[273,374],[276,372],[277,370],[280,369],[282,367],[284,365],[287,363],[289,361],[292,358],[295,356],[297,354],[299,351],[300,349],[302,346],[303,344],[305,342],[307,338],[309,335],[310,332],[311,329],[313,325],[314,322],[316,319],[317,316],[318,313],[319,311],[319,308],[320,305],[320,303],[321,300],[322,298],[322,296],[323,293],[323,291],[323,288],[323,286],[323,284],[323,282],[323,279],[323,277],[323,274],[322,272],[320,269],[319,267],[318,265],[317,263],[316,261],[314,260],[312,260],[310,260],[308,259],[304,258],[302,257],[300,256],[298,256]],[[300,67],[298,64],[297,62],[295,61],[292,60],[290,60],[288,60],[285,60],[283,60],[279,60],[275,61],[273,62],[271,62],[268,63],[266,64],[262,64],[258,65],[255,66],[250,66],[246,67],[241,68],[236,69],[232,69],[229,70],[225,71],[222,72],[221,73],[218,73],[215,75],[213,76],[211,77],[208,79],[206,80],[205,82],[203,84],[201,87],[199,89],[198,92],[196,96],[195,98],[194,100],[193,102],[193,104],[192,107],[191,109],[191,111],[191,115],[191,118],[191,120],[191,122],[191,124],[191,127],[191,129],[192,132],[193,134],[194,137],[195,139],[196,141],[197,143],[199,144],[200,147],[202,151],[203,152],[204,154],[206,157],[210,160],[212,161],[215,163],[218,165],[220,166],[223,168],[225,169],[227,171],[229,173],[232,174],[234,175],[236,176],[239,176],[243,176],[245,176],[249,176],[252,176],[255,176],[259,176],[262,176],[265,176],[267,176],[271,176],[273,176],[276,176],[278,174],[282,173],[285,172],[288,171],[291,170],[295,168],[298,167],[301,166],[303,165],[305,164],[308,162],[310,160],[312,159],[315,155],[317,153],[319,151],[320,150],[322,147],[323,144],[324,142],[325,138],[325,136],[325,133],[325,130],[325,127],[326,124],[326,121],[326,119],[326,116],[326,114],[326,110],[326,107],[326,104],[326,101],[326,98],[326,95],[326,91],[326,87],[325,84],[325,82],[325,78],[324,75],[324,73],[322,71],[321,70],[318,69],[316,69],[313,69],[311,69],[309,69],[307,69],[304,68],[302,68],[299,66],[297,66],[295,65]],[[325,215],[323,213],[320,211],[317,210],[313,208],[311,208],[308,208],[305,208],[301,208],[294,208],[284,208],[275,208],[265,208],[256,208],[248,208],[241,209],[235,210],[231,211],[228,212],[226,213],[223,215],[221,217],[218,221],[212,226],[204,234],[195,243],[188,250],[184,255],[179,261],[173,268],[168,274],[164,278],[162,282],[160,285],[159,289],[159,295],[159,303],[159,310],[160,321],[163,333],[166,343],[169,351],[172,358],[175,364],[177,369],[179,373],[181,375],[184,379],[187,382],[189,384],[192,387],[197,391],[202,396],[204,398],[207,401],[210,403],[212,405],[214,406],[218,407],[220,408],[225,409],[228,409],[233,410],[238,411],[241,411],[247,411],[251,411],[253,411],[256,411],[260,411],[264,411],[269,410],[275,409],[281,407],[288,405],[295,403],[300,401],[307,399],[313,397],[317,395],[323,392],[327,389],[331,385],[335,382],[339,379],[343,375],[346,372],[349,369],[353,366],[363,352],[364,350],[365,348],[365,346],[366,343],[367,340],[367,338],[368,332],[368,326],[368,323],[368,317],[368,310],[368,306],[368,303],[368,298],[368,292],[368,287],[368,285],[368,283],[367,279],[367,276],[366,273],[365,270],[364,268],[363,265],[362,262],[361,259],[360,256],[359,254],[357,253],[356,251],[354,250],[353,248],[351,245],[350,244],[349,242],[347,240],[346,237],[345,235],[343,234],[342,232],[341,230],[339,228],[338,227],[334,224],[332,223],[331,221],[329,219],[327,218],[326,216],[324,213],[322,212],[321,210],[318,210],[316,210]],[[342,130],[342,128],[341,126],[340,123],[338,119],[336,116],[335,114],[333,112],[330,110],[328,109],[324,109],[322,109],[319,109],[314,109],[309,109],[303,109],[296,109],[289,109],[284,109],[278,109],[272,110],[268,111],[264,112],[259,114],[255,116],[251,118],[246,121],[241,124],[235,128],[228,133],[221,137],[214,141],[209,144],[205,147],[201,150],[199,152],[197,153],[195,155],[193,157],[192,159],[190,162],[189,165],[188,168],[187,172],[186,175],[185,180],[185,184],[184,188],[184,192],[184,196],[184,199],[184,202],[184,206],[184,211],[184,217],[184,223],[184,229],[184,234],[185,240],[187,255],[188,258],[189,261],[190,264],[192,266],[194,267],[196,269],[199,271],[202,273],[204,275],[207,277],[209,278],[212,279],[215,281],[217,282],[219,283],[223,285],[228,288],[233,290],[235,291],[238,292],[240,293],[242,294],[245,294],[248,294],[251,294],[255,294],[258,294],[263,294],[267,294],[270,294],[275,294],[278,293],[281,292],[283,292],[286,291],[289,290],[291,289],[295,287],[299,286],[304,285],[310,282],[316,280],[322,278],[326,276],[330,274],[333,273],[336,271],[339,269],[341,267],[345,264],[348,261],[351,258],[353,254],[355,250],[357,247],[360,242],[362,237],[363,234],[365,230],[366,226],[367,223],[368,220],[370,216],[370,214],[371,211],[371,207],[371,202],[371,198],[371,194],[371,191],[371,187],[371,182],[371,178],[371,174],[371,171],[370,168],[369,165],[368,162],[368,160],[367,158],[365,155],[364,154],[361,150],[360,147],[359,145],[358,144],[356,141],[355,140],[354,138],[353,135],[351,133],[349,132],[348,130],[346,128],[342,124],[340,122],[338,120],[336,119]],[[214,247],[216,243],[216,240],[216,236],[216,231],[216,226],[216,222],[216,218],[216,215],[215,213],[214,211],[211,210],[205,209],[199,208],[191,208],[182,208],[174,208],[165,208],[157,208],[150,208],[144,208],[139,208],[134,208],[131,208],[128,209],[125,211],[123,214],[120,218],[117,224],[112,232],[106,243],[101,253],[96,263],[90,275],[86,283],[84,288],[82,294],[80,298],[80,301],[79,304],[79,307],[79,311],[88,333],[95,342],[101,348],[109,355],[118,361],[127,367],[136,371],[142,374],[148,376],[156,378],[163,379],[167,379],[172,379],[177,379],[181,379],[184,378],[187,376],[191,372],[194,369],[197,365],[200,362],[203,358],[205,354],[208,349],[210,344],[212,339],[214,334],[215,330],[216,325],[217,320],[218,315],[219,309],[219,302],[219,297],[219,292],[219,286],[219,281],[219,276],[219,270],[219,266],[219,261],[219,256],[219,251],[219,247],[219,243],[219,240],[219,238],[218,235],[216,233],[214,232]],[[386,155],[384,155],[381,157],[381,159],[381,162],[381,166],[380,169],[380,173],[380,177],[380,181],[380,187],[380,193],[380,200],[380,207],[380,212],[380,217],[380,222],[380,227],[380,230],[381,233],[383,235],[385,237],[388,240],[392,243],[394,244],[399,246],[405,249],[411,251],[419,254],[425,255],[430,256],[436,256],[441,256],[445,256],[449,256],[453,253],[456,250],[459,246],[462,241],[466,235],[469,228],[472,222],[475,215],[478,207],[479,202],[480,197],[481,189],[482,183],[482,177],[482,171],[482,166],[481,159],[479,153],[476,146],[472,140],[467,134],[462,128],[457,123],[453,119],[449,117],[445,114],[441,113],[438,112],[435,111],[433,111],[430,111],[428,111],[425,111],[423,112],[420,114],[418,116],[415,117],[411,119],[407,121],[404,123],[401,125],[397,127],[394,129],[391,130],[389,132],[386,133],[384,135],[382,137],[381,138],[379,140],[377,142],[375,144],[373,146],[371,148],[369,151],[368,153],[367,155],[366,157],[366,159],[365,161]],[[304,132],[301,131],[299,131],[296,131],[292,131],[288,131],[285,131],[283,131],[279,131],[277,134],[276,137],[275,142],[274,148],[273,155],[271,164],[271,169],[271,173],[271,178],[271,183],[271,187],[271,191],[271,194],[271,198],[272,203],[274,206],[277,210],[283,217],[289,223],[295,228],[302,233],[308,237],[314,241],[320,244],[327,246],[334,248],[340,249],[348,249],[356,249],[362,249],[370,248],[378,245],[388,239],[396,234],[400,231],[403,227],[407,223],[410,219],[412,216],[413,214],[414,211],[414,208],[414,205],[414,201],[412,196],[409,190],[405,183],[401,176],[399,171],[396,167],[394,163],[392,161],[389,158],[388,156],[386,155],[377,154],[373,154],[370,155],[367,157],[364,158],[361,159],[358,161],[356,162],[354,163],[352,163],[349,164],[347,165],[344,166],[341,167],[339,167],[337,168],[333,169],[330,170],[328,170]],[[175,172],[170,171],[167,171],[163,171],[161,171],[159,171],[157,171],[154,171],[151,171],[147,175],[144,179],[140,184],[136,190],[124,213],[121,221],[119,227],[118,231],[118,236],[118,243],[118,249],[118,254],[119,261],[123,268],[129,275],[134,280],[139,286],[146,294],[153,301],[158,307],[165,312],[171,318],[177,322],[183,327],[189,330],[195,332],[203,334],[209,335],[216,335],[222,335],[227,335],[232,335],[239,334],[246,332],[250,330],[255,327],[259,323],[263,319],[268,314],[272,308],[276,302],[279,297],[281,292],[283,285],[285,278],[286,272],[287,266],[288,259],[288,253],[288,246],[288,239],[288,231],[288,223],[288,217],[288,212],[287,207],[286,203],[285,200],[284,198],[282,195],[279,193],[278,192],[275,191],[272,190],[268,188],[263,187],[258,186],[252,185],[246,185],[241,184],[237,184],[232,184],[227,183],[224,183],[221,183],[219,183],[215,183],[213,183],[211,183],[209,185],[207,186],[205,188],[203,189],[201,191],[200,192],[198,193],[196,194],[194,195],[192,196],[189,198],[187,199],[185,200],[182,201],[179,202],[176,202],[174,203],[172,204],[168,205],[166,206]],[[256,32],[252,32],[248,32],[242,32],[235,32],[230,32],[222,32],[215,32],[209,34],[205,35],[202,36],[199,38],[196,41],[194,43],[191,47],[189,51],[188,55],[187,59],[186,64],[186,69],[185,76],[185,85],[185,94],[185,103],[185,109],[185,115],[185,120],[186,125],[188,129],[191,135],[196,140],[201,143],[207,147],[214,150],[221,154],[228,157],[237,160],[246,162],[254,164],[262,165],[268,165],[273,165],[279,165],[285,164],[290,163],[294,160],[298,157],[301,154],[304,151],[311,138],[313,133],[314,128],[314,123],[314,116],[314,109],[314,101],[314,94],[312,86],[310,81],[310,78],[308,73],[307,68],[306,65],[304,62],[303,60],[301,58],[298,57],[295,57],[292,56],[289,55],[286,54],[283,53],[280,52],[277,51],[273,50],[270,49],[267,48],[262,47],[258,46],[255,45],[250,44],[246,43],[243,43],[240,42],[237,42],[235,42],[233,42],[231,42],[228,42],[224,42],[222,41],[218,41],[216,40],[212,40],[210,40],[207,39],[205,39]],[[154,165],[151,165],[148,165],[145,165],[142,165],[138,167],[135,169],[133,170],[132,172],[130,174],[128,176],[127,179],[125,183],[123,187],[122,192],[121,197],[120,203],[120,210],[119,215],[118,219],[118,225],[118,230],[118,235],[118,240],[118,244],[118,248],[118,252],[119,255],[121,258],[123,260],[126,263],[130,266],[135,269],[141,272],[148,275],[157,278],[169,282],[180,285],[190,287],[202,289],[211,290],[218,291],[226,291],[234,291],[241,290],[246,286],[251,282],[255,276],[259,269],[261,263],[264,256],[265,250],[266,247],[267,240],[268,234],[268,229],[268,225],[268,222],[267,218],[263,214],[259,211],[254,208],[248,205],[241,201],[233,197],[225,193],[216,189],[206,185],[196,181],[186,177],[177,175],[165,172],[153,171],[144,170],[132,169],[120,169],[111,169],[100,169],[90,170],[81,172],[74,173],[69,175],[64,177],[46,184],[44,186],[42,186]],[[397,148],[393,146],[389,146],[384,146],[379,146],[373,146],[370,146],[368,146],[365,146],[363,146],[361,146],[358,147],[356,148],[354,151],[351,155],[347,161],[343,167],[340,172],[338,176],[335,181],[333,185],[331,188],[330,197],[330,199],[330,201],[331,203],[333,205],[336,208],[339,212],[341,214],[344,217],[349,223],[355,228],[357,231],[360,233],[363,235],[365,237],[368,238],[370,239],[372,239],[375,239],[377,239],[381,238],[385,237],[389,235],[393,232],[398,228],[400,225],[404,221],[407,214],[409,208],[410,201],[410,194],[411,187],[411,179],[411,172],[410,165],[408,157],[407,153],[405,147],[402,140],[400,136],[399,134],[398,131],[397,128],[395,126],[394,124],[393,122],[392,120],[390,118],[387,116],[385,115],[381,114],[378,113],[376,112],[373,111],[370,110],[367,110],[364,110],[361,110],[358,109],[354,109],[350,109],[346,109],[342,109],[339,109],[335,109]],[[173,285],[173,282],[172,279],[169,275],[161,268],[153,261],[145,255],[133,249],[123,244],[115,241],[104,239],[94,237],[85,236],[78,236],[71,236],[65,236],[58,236],[51,236],[45,238],[35,243],[27,249],[22,253],[14,259],[9,263],[6,267],[2,271],[0,274],[0,278],[0,282],[0,288],[0,293],[0,299],[0,306],[0,314],[0,324],[0,334],[0,345],[0,356],[0,367],[0,376],[0,382],[3,388],[6,393],[9,396],[12,400],[17,404],[20,405],[22,406],[26,407],[31,408],[35,409],[41,409],[47,409],[51,410],[57,410],[63,410],[68,409],[72,408],[77,406],[81,404],[85,402],[91,398],[96,396],[101,393],[104,391],[109,389],[115,386],[119,383],[121,382],[123,380],[126,378],[128,376],[130,374],[131,372],[132,369],[132,366],[133,363],[133,360],[133,355],[133,350],[133,344],[133,338],[133,332],[133,328],[133,323],[132,319],[132,317],[131,314]],[[359,129],[356,129],[354,129],[351,129],[348,129],[345,129],[342,129],[339,129],[336,130],[334,132],[332,135],[330,138],[328,141],[327,145],[325,150],[324,155],[322,162],[321,168],[320,175],[319,182],[319,191],[319,199],[319,207],[319,214],[319,221],[319,231],[319,239],[319,246],[320,252],[321,258],[323,263],[325,266],[326,268],[330,272],[334,276],[337,279],[343,282],[350,286],[355,288],[359,291],[363,292],[369,294],[374,295],[376,295],[379,295],[381,295],[386,293],[389,291],[392,288],[395,286],[398,282],[401,278],[405,275],[406,272],[409,268],[411,263],[417,230],[417,220],[417,209],[417,199],[417,189],[417,183],[417,179],[417,173],[417,167],[417,161],[417,155],[417,150],[417,146],[417,143],[416,140],[415,139],[412,137],[410,136],[408,136],[405,136],[402,138],[400,139],[396,141],[394,141],[391,142],[388,144],[386,146],[383,148],[381,150],[379,152],[377,153],[376,155]],[[241,96],[238,96],[234,96],[229,98],[223,101],[219,103],[215,106],[208,111],[206,113],[205,116],[204,119],[204,123],[203,130],[201,141],[199,154],[197,170],[197,183],[196,195],[196,208],[196,220],[196,230],[196,238],[196,243],[198,248],[201,254],[206,257],[212,259],[220,261],[229,263],[238,263],[252,263],[264,262],[270,259],[278,257],[285,254],[290,251],[297,246],[304,242],[307,239],[310,235],[314,229],[317,224],[318,221],[319,218],[320,215],[322,209],[323,202],[324,198],[324,194],[324,190],[324,182],[324,171],[324,165],[324,163],[324,160],[323,156],[322,153],[320,149],[317,146],[314,143],[310,141],[306,139],[302,138],[297,136],[291,135],[286,133],[280,132],[276,131],[272,130],[269,129],[267,128],[264,128],[261,128],[259,128],[256,128],[253,128]]],
  "lightning": [[[89,181],[90,179],[90,181],[90,184],[90,188],[90,193],[90,199],[90,205],[90,211],[90,218],[90,225],[90,232],[90,239],[90,246],[90,250],[90,252],[90,255],[90,258],[90,260],[90,263],[92,264],[94,263],[98,262],[102,260],[108,259],[116,257],[124,254],[134,251],[143,248],[151,245],[158,243],[166,239],[174,236],[182,233],[188,230],[192,228],[197,225],[200,224],[203,222],[205,221],[204,224],[203,226],[203,229],[203,232],[203,235],[203,238],[203,244],[204,250],[206,258],[208,268],[211,279],[213,291],[216,303],[218,315],[219,323],[220,329],[221,336],[223,342],[223,347],[224,350],[224,352],[225,354],[226,357],[226,359],[228,360],[229,358],[229,356],[230,352],[230,349],[230,345],[231,341],[231,335],[232,327],[232,316],[234,302],[236,291],[237,279],[239,266],[240,252],[242,239],[242,231],[243,224],[244,217],[244,212],[245,207],[245,203],[245,199],[245,196],[245,192],[245,187],[244,183],[243,179],[242,176],[241,173],[240,169],[238,165],[237,162],[236,159],[236,157],[235,155],[233,154],[230,156],[227,159],[225,161],[222,163],[218,164],[214,166],[208,168],[203,170],[196,172],[189,174],[182,176],[177,177],[172,178],[167,179],[162,180],[158,180],[155,181],[153,181],[151,182],[147,182],[145,182],[141,182],[138,182],[134,183],[131,183],[128,183],[125,183],[122,183],[119,183],[116,183],[114,183],[111,183],[109,183],[107,183],[104,183],[100,183],[98,183],[95,183],[93,183],[91,182],[89,181]],[[103,33],[104,36],[104,39],[104,41],[104,44],[104,47],[104,50],[104,53],[104,57],[104,61],[104,66],[104,71],[104,74],[104,76],[104,80],[104,84],[104,86],[104,89],[104,92],[104,94],[111,94],[114,94],[119,94],[127,94],[136,94],[149,94],[163,94],[179,95],[193,95],[205,95],[216,95],[225,95],[235,95],[242,95],[247,95],[250,94],[252,93],[254,92],[252,92],[249,92],[247,93],[245,94],[243,96],[242,98],[241,102],[241,106],[241,109],[241,115],[241,124],[242,135],[243,148],[245,163],[247,176],[249,189],[251,203],[253,217],[255,227],[256,235],[257,243],[258,250],[259,256],[259,260],[260,263],[260,266],[260,268],[260,271],[261,273],[262,271],[262,268],[263,265],[264,260],[265,254],[266,247],[268,240],[271,232],[273,222],[276,211],[280,196],[282,180],[285,166],[286,152],[287,142],[288,132],[288,118],[288,104],[289,94],[289,86],[289,79],[289,73],[289,68],[289,65],[289,63],[289,60],[289,57],[289,55],[289,53],[289,51],[287,49],[284,49],[281,50],[277,52],[274,53],[270,53],[265,54],[258,54],[250,54],[241,53],[230,52],[184,45],[175,44],[167,44],[160,43],[153,43],[145,43],[138,43],[133,43],[128,43],[123,43],[118,43],[113,43],[109,43],[105,43],[102,43],[100,43],[97,43],[95,43],[93,43],[90,43],[87,43]],[[115,209],[115,214],[115,218],[115,223],[115,228],[115,234],[115,240],[115,245],[115,249],[115,251],[115,255],[115,258],[115,261],[115,263],[115,266],[115,268],[115,271],[115,278],[115,280],[115,282],[117,284],[119,284],[122,284],[125,284],[128,283],[131,283],[134,283],[136,283],[139,283],[142,283],[145,283],[148,283],[151,283],[153,283],[156,283],[159,283],[161,281],[163,281],[163,283],[163,286],[163,289],[163,292],[163,295],[163,299],[163,302],[163,307],[163,312],[163,316],[163,320],[163,323],[163,326],[163,329],[163,331],[164,329],[164,326],[165,323],[165,319],[166,315],[167,310],[167,305],[169,299],[170,292],[172,285],[175,275],[177,268],[180,259],[182,249],[184,238],[187,226],[191,188],[191,184],[191,181],[191,178],[190,177],[188,177],[185,177],[183,177],[179,177],[177,177],[173,178],[168,178],[163,179],[157,180],[150,182],[141,183],[133,184],[128,186],[125,186],[121,188],[117,189],[113,189],[111,190],[108,191],[106,192],[104,194],[103,196]],[[246,19],[246,21],[246,24],[246,27],[246,31],[246,36],[246,41],[246,48],[246,54],[246,57],[246,61],[246,65],[246,68],[246,70],[246,74],[246,76],[246,78],[246,81],[246,84],[246,88],[246,90],[246,93],[249,94],[253,94],[257,94],[261,95],[268,96],[280,98],[293,100],[303,102],[312,103],[320,104],[325,105],[331,105],[338,106],[343,107],[346,107],[349,107],[352,107],[350,109],[348,111],[347,113],[347,115],[347,118],[347,122],[347,129],[348,138],[349,149],[350,163],[352,180],[354,198],[355,213],[356,226],[357,243],[357,258],[358,273],[358,282],[358,289],[358,297],[358,304],[358,311],[358,317],[358,322],[358,325],[358,328],[358,331],[358,333],[358,336],[358,333],[359,331],[360,326],[361,321],[363,315],[364,307],[367,299],[379,242],[381,229],[384,215],[388,192],[391,170],[393,157],[394,144],[395,129],[397,114],[398,102],[399,89],[400,79],[400,71],[400,60],[400,51],[400,41],[400,34],[400,28],[400,22],[400,17],[400,14],[400,12],[399,10],[396,9],[395,11],[393,13],[391,15],[390,17],[387,18],[384,18],[381,19],[377,20],[372,20],[366,20],[360,20],[354,21],[346,21],[337,21],[330,21],[322,21],[315,21],[310,21],[306,21],[302,21],[297,21],[292,21],[288,20],[284,20],[281,19],[278,19],[276,19],[274,19],[271,18],[268,18],[266,18],[264,18],[261,18],[259,18],[256,18],[254,18],[252,18],[249,18]],[[123,145],[123,147],[123,149],[123,152],[123,156],[123,158],[123,160],[123,163],[123,166],[123,168],[123,171],[123,173],[123,176],[123,180],[123,182],[123,185],[123,187],[122,189],[124,190],[127,190],[130,190],[135,190],[141,190],[147,190],[155,190],[164,190],[171,190],[177,190],[183,190],[188,190],[192,190],[195,190],[198,190],[200,190],[199,192],[199,195],[199,197],[199,202],[199,209],[199,218],[199,225],[200,233],[201,244],[202,257],[203,270],[204,280],[205,289],[205,297],[205,304],[205,309],[205,314],[205,317],[205,320],[205,322],[205,325],[205,327],[205,329],[205,331],[205,334],[206,329],[206,325],[207,321],[208,316],[209,310],[210,304],[213,297],[215,288],[218,275],[222,260],[224,250],[227,240],[231,228],[234,216],[236,204],[238,195],[239,189],[241,183],[243,175],[244,169],[245,163],[246,160],[247,156],[247,154],[248,151],[248,149],[248,147],[245,146],[242,146],[239,146],[235,146],[230,146],[224,146],[215,146],[205,146],[193,146],[180,146],[169,146],[161,146],[154,146],[147,146],[142,146],[138,145],[135,144],[133,143],[130,143],[127,142],[125,142],[123,142],[121,142],[118,142],[116,143]],[[89,250],[89,252],[89,255],[89,259],[89,265],[89,271],[89,278],[89,283],[89,287],[89,292],[89,297],[89,301],[89,304],[89,307],[89,309],[89,311],[89,314],[89,318],[89,320],[89,323],[89,326],[89,328],[89,333],[89,335],[89,338],[89,340],[90,342],[90,344],[91,347],[92,348],[94,349],[97,349],[99,349],[102,349],[106,350],[109,351],[111,352],[114,352],[118,353],[121,353],[124,354],[127,355],[130,356],[134,357],[137,357],[139,358],[142,358],[145,358],[145,361],[145,363],[145,366],[145,370],[145,375],[145,379],[145,384],[146,389],[146,393],[147,397],[148,401],[148,405],[149,407],[150,410],[150,412],[151,414],[152,417],[153,419],[153,421],[154,416],[155,414],[155,411],[155,409],[155,406],[155,403],[155,399],[156,396],[156,392],[157,389],[157,386],[157,382],[158,379],[158,376],[158,373],[159,371],[159,368],[159,366],[159,364],[159,361],[159,359],[159,357],[159,355],[159,353],[159,351],[159,346],[159,344],[159,340],[159,337],[159,335],[159,332],[159,329],[159,326],[159,324],[159,321],[159,319],[159,316],[159,313],[159,311],[159,309],[159,306],[159,302],[158,299],[158,296],[158,293],[158,291],[158,289],[158,286],[158,283],[158,280],[158,277],[157,275],[157,273],[155,272],[152,272],[150,272],[147,272],[142,272],[139,272],[135,272],[131,272],[126,271],[121,270],[117,268],[113,267],[108,266],[103,265],[99,265],[96,264],[94,264],[90,264],[87,264],[85,264],[83,264]],[[187,136],[187,139],[187,142],[187,144],[187,146],[187,149],[187,153],[187,157],[187,163],[187,170],[187,177],[187,184],[187,190],[187,194],[187,199],[187,202],[187,204],[187,207],[187,209],[187,211],[189,211],[191,211],[193,211],[195,210],[199,210],[204,210],[211,210],[219,210],[225,210],[230,210],[235,210],[240,210],[244,210],[247,210],[249,210],[252,210],[255,209],[258,208],[261,207],[265,207],[268,206],[271,205],[275,204],[278,203],[276,204],[275,207],[274,209],[274,211],[274,214],[274,216],[274,219],[274,223],[274,229],[274,236],[274,244],[274,253],[274,262],[274,269],[274,273],[274,278],[273,284],[273,289],[273,292],[273,295],[272,297],[272,300],[272,302],[272,299],[273,295],[275,292],[277,287],[279,282],[282,275],[284,268],[287,260],[290,252],[293,243],[295,234],[297,225],[299,216],[300,208],[301,199],[302,190],[303,182],[304,175],[305,168],[305,160],[306,151],[306,143],[306,136],[307,131],[307,126],[307,122],[307,119],[307,116],[304,116],[302,116],[300,117],[298,119],[294,120],[292,121],[288,122],[284,122],[280,123],[275,124],[269,125],[263,125],[256,126],[250,127],[243,128],[237,129],[232,130],[228,130],[223,131],[219,132],[216,132],[214,133],[210,134],[206,135],[204,136],[202,136]],[[120,72],[120,76],[120,80],[120,88],[120,96],[120,104],[120,117],[120,132],[120,147],[120,159],[120,171],[120,180],[120,187],[120,195],[120,199],[120,203],[120,206],[122,206],[124,205],[128,205],[132,205],[136,205],[142,207],[149,209],[158,212],[167,215],[173,216],[179,217],[185,219],[189,219],[192,220],[200,221],[202,221],[204,221],[206,221],[210,221],[213,220],[215,219],[213,222],[211,223],[209,227],[208,229],[207,233],[207,237],[207,242],[207,249],[207,257],[207,265],[207,274],[207,283],[207,292],[207,301],[207,307],[207,312],[207,318],[207,322],[207,324],[207,327],[207,330],[207,332],[207,329],[208,325],[209,321],[209,315],[210,309],[212,304],[214,297],[216,290],[219,278],[223,264],[226,251],[230,235],[234,218],[237,200],[240,185],[242,173],[245,158],[247,145],[249,134],[250,124],[252,118],[252,115],[253,110],[253,106],[254,102],[254,99],[254,96],[254,93],[254,91],[252,90],[250,90],[247,92],[245,93],[242,94],[239,95],[235,96],[230,96],[224,96],[218,96],[211,96],[205,96],[199,96],[195,96],[189,95],[184,94],[180,94],[176,93],[159,92],[156,92],[154,92],[150,92],[148,92],[145,91],[142,91],[139,91],[137,91],[135,91],[133,91],[130,91]],[[320,128],[320,133],[320,139],[320,144],[320,149],[320,156],[320,165],[320,175],[320,184],[320,192],[320,197],[320,201],[320,205],[320,208],[320,210],[320,213],[321,211],[323,209],[325,207],[327,205],[329,204],[331,203],[334,202],[336,201],[340,200],[343,200],[346,200],[351,200],[355,200],[359,201],[362,202],[366,203],[369,204],[372,206],[376,207],[379,208],[382,209],[384,209],[386,210],[388,210],[387,212],[386,217],[385,220],[385,223],[385,228],[385,234],[385,241],[385,248],[385,256],[385,262],[385,267],[385,273],[385,279],[385,283],[385,287],[385,290],[385,293],[385,295],[385,298],[386,294],[386,291],[387,287],[388,281],[389,274],[390,265],[391,252],[393,237],[394,226],[395,214],[396,199],[396,179],[396,162],[396,151],[396,140],[396,132],[396,124],[396,116],[396,108],[396,102],[396,96],[396,92],[396,89],[396,87],[396,85],[393,84],[390,84],[387,86],[383,88],[380,89],[376,89],[371,90],[365,92],[358,92],[351,93],[343,94],[334,95],[326,96],[318,97],[313,98],[308,98],[304,99],[300,100],[298,100]]],
  "enlarge": [[[259,113],[256,113],[251,113],[248,113],[244,113],[241,113],[239,113],[236,114],[233,116],[231,117],[229,118],[226,120],[224,123],[222,126],[221,129],[219,133],[218,137],[217,143],[215,147],[215,150],[214,155],[214,158],[214,162],[214,167],[213,171],[213,175],[213,180],[213,184],[214,188],[214,192],[218,204],[219,206],[221,207],[224,207],[227,208],[231,208],[233,209],[239,211],[246,212],[250,213],[253,214],[257,215],[259,215],[261,216],[264,216],[266,216],[268,213],[270,210],[271,208],[273,207],[274,205],[277,202],[280,199],[283,196],[285,194],[287,191],[289,189],[291,187],[292,185],[293,183],[295,179],[296,176],[297,174],[298,172],[300,169],[301,166],[303,163],[304,161],[305,159],[306,156],[308,156],[309,159],[309,162],[309,165],[309,168],[308,172],[308,176],[308,181],[308,188],[308,197],[308,206],[308,216],[308,227],[308,238],[308,249],[308,260],[308,269],[308,275],[308,280],[308,285],[308,289],[308,292],[308,295],[308,297]],[[119,263],[117,263],[114,263],[111,263],[109,266],[107,270],[104,275],[102,278],[100,282],[99,286],[97,290],[96,293],[95,295],[94,298],[93,302],[90,322],[89,330],[89,335],[89,338],[89,343],[89,348],[89,351],[89,356],[90,360],[92,363],[94,365],[98,367],[103,369],[108,371],[114,374],[120,375],[126,375],[136,375],[146,375],[152,375],[157,375],[164,373],[170,370],[173,368],[176,367],[178,366],[180,364],[182,363],[184,361],[184,359],[185,356],[185,354],[185,350],[185,347],[185,344],[185,342],[186,338],[186,335],[188,330],[189,328],[190,326],[192,325],[193,327],[193,329],[194,333],[194,336],[194,338],[194,340],[195,343],[195,345],[196,348],[197,352],[197,355],[198,357],[198,360],[199,363],[200,366],[200,368],[201,370],[201,372],[202,376],[202,378],[202,380],[203,383],[203,385],[204,387],[205,389],[205,392],[206,395],[207,397],[208,399]],[[298,122],[298,118],[298,116],[292,115],[285,115],[275,115],[263,115],[254,115],[245,115],[233,115],[225,115],[220,115],[215,115],[210,115],[207,115],[203,117],[201,119],[198,122],[195,125],[191,129],[186,135],[181,141],[176,148],[172,153],[170,157],[168,162],[166,165],[165,168],[164,171],[164,173],[164,177],[167,181],[170,184],[172,186],[174,188],[177,191],[182,195],[186,199],[189,201],[193,204],[197,206],[202,208],[205,209],[207,210],[211,210],[216,211],[218,211],[222,211],[227,211],[241,211],[245,210],[248,208],[251,207],[253,207],[255,206],[258,204],[259,202],[260,200],[261,198],[261,195],[262,193],[262,191],[262,189],[263,187],[263,183],[264,180],[264,176],[265,175],[266,172],[267,170],[268,168],[269,165],[271,163],[272,166],[272,169],[272,173],[272,176],[273,180],[273,182],[274,186],[274,190],[275,195],[276,201],[277,209],[278,218],[278,228],[278,239],[279,252],[279,264],[279,273],[279,279],[279,287],[279,292],[279,296],[279,298],[279,300]],[[189,44],[183,44],[176,44],[167,44],[154,44],[144,44],[136,44],[129,44],[126,44],[121,44],[118,44],[115,44],[112,44],[110,48],[109,53],[107,61],[105,71],[104,80],[102,88],[101,94],[99,101],[98,106],[98,111],[98,113],[98,116],[98,118],[98,120],[102,123],[104,125],[106,126],[108,128],[112,132],[118,135],[121,137],[128,141],[136,145],[139,146],[144,148],[148,149],[151,150],[154,150],[158,150],[161,150],[164,150],[167,148],[170,145],[173,142],[177,138],[181,135],[184,131],[187,127],[190,123],[192,120],[194,117],[195,115],[196,112],[197,109],[197,112],[197,116],[197,118],[197,120],[197,122],[197,126],[197,129],[197,131],[197,135],[198,140],[198,144],[199,149],[199,155],[200,162],[200,170],[201,177],[201,185],[201,192],[201,198],[201,202],[201,207],[201,209],[201,212],[201,214],[200,216]],[[312,226],[309,226],[307,226],[305,226],[303,226],[300,226],[295,226],[293,226],[288,226],[285,226],[282,226],[279,227],[277,229],[274,231],[271,235],[268,239],[266,242],[263,245],[260,250],[258,256],[255,261],[253,267],[252,273],[250,279],[250,284],[249,288],[248,293],[248,297],[248,300],[248,302],[248,305],[248,308],[248,310],[251,313],[254,316],[256,319],[260,322],[265,327],[270,330],[275,334],[279,336],[283,338],[286,339],[290,340],[293,340],[295,340],[297,340],[299,339],[301,335],[303,333],[304,331],[305,329],[306,326],[306,323],[307,319],[308,315],[308,310],[309,304],[309,298],[309,292],[310,288],[310,283],[310,279],[310,275],[311,273],[312,274],[312,276],[313,280],[314,283],[314,287],[315,291],[317,296],[320,304],[323,314],[327,324],[329,333],[331,342],[334,353],[336,360],[336,365],[337,370],[338,375],[339,379],[339,382],[339,385]],[[272,108],[268,108],[265,108],[262,108],[258,108],[255,108],[251,108],[247,108],[245,108],[242,108],[240,108],[238,109],[237,111],[235,114],[233,118],[231,124],[228,130],[225,137],[223,142],[221,147],[219,151],[218,156],[218,159],[217,162],[217,164],[217,168],[217,170],[221,176],[225,180],[228,183],[230,185],[232,188],[235,190],[237,192],[239,194],[241,195],[244,197],[247,198],[250,199],[254,201],[258,202],[261,203],[265,204],[273,205],[275,205],[276,203],[277,201],[278,198],[279,194],[281,190],[283,188],[284,186],[286,184],[288,181],[290,178],[292,176],[294,174],[295,172],[297,172],[298,174],[298,177],[299,181],[299,185],[299,187],[299,189],[299,191],[299,193],[299,197],[299,201],[299,206],[299,211],[299,218],[299,223],[298,228],[298,233],[298,237],[297,240],[297,243],[297,246],[297,248],[297,251],[297,253],[296,255],[296,258],[296,261]],[[207,171],[205,171],[201,171],[198,171],[195,171],[193,171],[190,171],[188,171],[185,171],[183,171],[181,173],[178,176],[177,178],[176,180],[175,183],[174,185],[174,187],[174,191],[174,193],[174,196],[174,200],[174,204],[175,210],[175,217],[176,225],[177,233],[178,240],[179,245],[179,251],[180,255],[181,259],[182,261],[184,264],[187,267],[189,269],[191,271],[193,272],[194,274],[197,275],[200,276],[202,277],[205,278],[208,279],[211,280],[214,280],[218,280],[221,280],[225,280],[229,279],[233,277],[238,274],[242,271],[246,268],[251,264],[255,261],[257,258],[259,255],[261,253],[264,249],[266,247],[268,244],[269,242],[271,239],[272,237],[273,240],[273,243],[273,246],[273,250],[273,254],[273,258],[274,263],[276,269],[278,276],[279,285],[281,294],[283,303],[285,313],[286,323],[287,332],[290,360],[290,363],[290,366],[290,368]],[[310,147],[307,147],[304,147],[300,147],[297,147],[294,147],[290,147],[288,147],[285,147],[282,147],[280,147],[277,149],[274,152],[271,155],[268,158],[265,161],[262,164],[259,168],[257,170],[255,173],[254,175],[254,177],[253,180],[253,183],[253,186],[253,189],[253,192],[256,216],[257,219],[258,223],[259,225],[260,228],[262,231],[263,233],[265,235],[266,237],[268,239],[270,241],[272,243],[274,245],[276,246],[278,246],[280,246],[283,246],[287,246],[289,246],[292,245],[294,244],[296,244],[298,243],[301,241],[303,240],[305,237],[306,235],[307,232],[308,230],[309,228],[310,225],[311,222],[313,220],[314,217],[315,214],[316,212],[316,209],[317,206],[318,204],[320,203],[320,206],[320,208],[321,211],[321,214],[321,218],[321,222],[322,225],[323,230],[323,236],[324,242],[325,247],[325,253],[326,260],[326,267],[326,275],[326,283],[326,291],[326,299],[326,306],[326,311],[326,316],[326,320],[326,323],[326,326],[326,328],[326,330]],[[217,256],[214,255],[211,255],[206,255],[204,255],[202,255],[199,255],[197,255],[194,255],[190,255],[184,256],[178,260],[169,266],[162,271],[159,274],[156,278],[152,283],[149,287],[147,290],[146,292],[146,297],[146,302],[146,306],[146,311],[147,318],[149,325],[152,330],[155,336],[159,344],[163,350],[167,355],[170,359],[173,362],[176,365],[179,367],[183,369],[186,370],[190,371],[194,371],[199,371],[204,371],[209,370],[213,369],[216,368],[220,365],[224,363],[225,362],[228,360],[237,348],[238,345],[240,343],[241,341],[243,338],[244,336],[246,335],[247,337],[248,340],[249,344],[249,346],[249,348],[249,350],[249,353],[249,356],[249,360],[249,364],[249,367],[249,371],[249,375],[249,378],[249,383],[250,386],[250,390],[250,393],[250,396]],[[254,258],[252,256],[250,254],[246,252],[241,251],[235,249],[229,247],[221,247],[214,246],[209,246],[206,246],[203,246],[200,246],[192,246],[189,246],[186,246],[182,247],[177,249],[171,251],[164,254],[157,258],[152,260],[147,263],[142,265],[137,269],[134,273],[131,276],[127,279],[125,283],[122,287],[120,292],[117,299],[114,304],[111,309],[109,314],[107,319],[105,323],[104,326],[104,329],[103,331],[103,334],[103,337],[103,339],[103,341],[105,343],[107,344],[109,346],[112,349],[113,351],[115,353],[117,355],[118,356],[121,359],[122,361],[125,362],[127,363],[130,363],[133,364],[135,364],[138,364],[141,362],[144,361],[147,358],[149,357],[151,355],[152,354],[154,351],[156,350],[155,352],[152,354],[151,358],[150,360],[150,364],[150,369],[150,374],[150,380],[150,386],[150,393],[150,398],[149,401],[149,404],[149,406],[148,408],[148,411],[147,413]],[[396,135],[393,135],[390,134],[387,133],[382,132],[376,132],[371,131],[368,131],[364,131],[361,131],[357,131],[353,131],[349,131],[345,131],[342,131],[340,132],[336,135],[332,138],[329,141],[326,145],[321,151],[316,158],[312,166],[307,174],[302,184],[299,193],[296,201],[292,210],[289,219],[288,225],[286,231],[284,238],[282,243],[281,247],[280,251],[280,253],[280,255],[280,258],[280,260],[280,263],[295,286],[298,289],[301,292],[308,298],[315,304],[318,306],[324,310],[330,313],[334,315],[337,316],[340,318],[344,319],[347,319],[351,319],[355,320],[357,320],[359,320],[362,319],[366,317],[370,316],[373,314],[376,313],[379,311],[383,309],[386,307],[389,305],[391,303],[393,301],[395,299],[396,297],[399,294],[401,291],[402,289],[403,286],[405,282],[407,277],[408,272],[409,268],[411,263],[412,259],[413,252],[413,246],[414,241],[415,238],[415,233],[415,229],[415,225],[415,222],[414,220],[414,218],[411,215],[409,213],[408,212],[406,210],[405,208],[403,206],[402,204],[400,201],[399,199],[399,197],[398,195],[397,192],[397,195],[398,197],[399,199],[400,201],[401,203],[402,206],[404,210],[405,213],[407,216],[410,219],[413,223],[416,228],[421,234],[425,241],[431,248],[436,257],[442,266],[447,275],[453,284],[458,294],[462,300],[464,305],[467,311],[469,315],[471,318],[472,320],[472,323],[473,325],[473,329]],[[235,141],[230,141],[226,141],[223,141],[219,141],[216,141],[212,141],[209,141],[207,141],[204,141],[200,141],[197,144],[192,150],[186,156],[180,162],[172,169],[164,176],[157,184],[152,190],[147,195],[142,201],[139,207],[136,211],[134,215],[133,243],[133,251],[133,263],[134,276],[135,285],[135,292],[136,299],[137,303],[137,308],[138,311],[139,314],[140,316],[142,317],[144,318],[147,318],[150,318],[153,318],[157,319],[160,319],[165,319],[169,320],[172,320],[175,320],[179,320],[181,320],[184,319],[186,316],[189,313],[191,310],[195,306],[199,301],[204,295],[209,289],[214,282],[218,277],[221,273],[224,268],[226,265],[228,262],[229,259],[230,255],[232,250],[232,247],[233,242],[234,235],[235,227],[235,218],[236,211],[237,204],[237,198],[238,193],[238,189],[238,187],[238,184],[238,187],[238,191],[238,193],[238,196],[238,199],[239,203],[240,207],[241,212],[244,219],[247,228],[251,239],[255,253],[259,271],[264,291],[268,310],[271,325],[273,338],[274,348],[275,355],[276,362],[276,367],[277,371],[277,374],[277,376],[277,378]],[[439,79],[436,77],[434,77],[430,77],[428,77],[425,77],[422,77],[420,77],[417,77],[415,77],[412,78],[409,79],[406,81],[402,82],[398,84],[395,86],[391,88],[386,92],[382,96],[379,99],[375,103],[372,108],[369,113],[366,119],[363,125],[361,130],[360,134],[359,138],[358,142],[357,146],[357,148],[357,151],[357,153],[357,156],[357,158],[358,161],[359,163],[361,166],[363,169],[366,172],[370,177],[373,181],[380,187],[383,189],[385,191],[388,192],[390,193],[392,193],[395,193],[397,191],[400,190],[402,190],[405,189],[408,188],[411,188],[414,187],[417,186],[421,185],[424,184],[426,183],[428,182],[431,180],[432,179],[434,178],[436,176],[437,174],[439,172],[440,170],[441,168],[442,166],[443,164],[445,161],[446,160],[447,158],[448,156],[449,154],[452,153],[453,155],[453,159],[453,161],[453,165],[453,167],[453,170],[453,173],[453,175],[454,178],[454,181],[455,183],[455,185],[456,189],[457,192],[458,195],[459,198],[459,200],[460,203],[460,206],[461,208],[462,210],[462,213],[463,216],[463,218],[463,216],[463,214]],[[364,198],[362,197],[360,197],[357,197],[353,197],[349,197],[344,197],[339,197],[335,197],[330,197],[327,197],[323,197],[321,197],[318,197],[316,199],[314,201],[312,204],[310,207],[308,210],[307,213],[307,218],[306,223],[305,230],[305,238],[305,245],[305,251],[305,256],[305,262],[305,267],[305,271],[306,274],[307,276],[310,278],[314,279],[317,280],[321,280],[325,280],[331,280],[336,279],[342,277],[347,274],[350,272],[354,270],[357,267],[359,266],[361,263],[362,261],[363,259],[364,261],[364,263],[364,265],[364,271],[364,274]],[[368,207],[368,205],[365,202],[362,200],[358,199],[353,197],[347,195],[342,194],[337,194],[334,194],[330,194],[327,194],[324,194],[321,193],[318,193],[315,193],[312,195],[308,198],[304,200],[300,204],[295,209],[290,214],[286,219],[281,224],[276,231],[272,236],[269,241],[265,246],[263,251],[260,255],[258,258],[257,261],[256,263],[256,266],[255,268],[255,270],[255,273],[255,275],[255,277],[255,279],[256,282],[258,285],[260,286],[262,288],[264,289],[266,290],[269,291],[271,291],[274,292],[276,292],[279,292],[283,293],[285,293],[288,293],[292,293],[295,293],[298,293],[300,293],[303,292],[306,290],[308,288],[310,285],[312,283],[314,279],[316,277],[317,274],[318,272],[319,270],[320,268],[322,265],[323,263],[324,261],[327,255],[328,253],[330,252],[331,255],[331,258],[331,260],[330,263],[330,265],[329,268],[329,271],[328,275],[328,280],[328,285],[327,291],[327,298],[327,307],[327,316],[327,323],[327,329],[327,335],[327,341],[327,345],[326,348],[326,350],[325,352],[323,354],[322,352]],[[141,133],[139,133],[136,133],[132,133],[128,133],[123,133],[118,133],[115,133],[112,133],[107,133],[104,133],[101,133],[97,133],[94,133],[91,133],[89,135],[85,139],[81,143],[76,149],[71,154],[67,160],[63,165],[61,168],[58,173],[56,178],[55,182],[54,185],[54,188],[53,191],[53,195],[53,199],[53,203],[53,207],[55,213],[57,219],[60,225],[63,232],[67,239],[71,246],[74,251],[78,256],[81,260],[84,264],[87,267],[89,269],[92,271],[94,272],[97,273],[100,273],[103,273],[106,273],[109,273],[112,273],[115,273],[118,272],[120,270],[122,268],[124,266],[125,264],[126,262],[127,259],[128,255],[128,251],[129,246],[130,241],[130,235],[131,230],[131,223],[131,217],[131,213],[131,209],[131,204],[131,200],[131,196],[131,194],[131,191],[126,190],[124,190],[123,192],[122,196],[122,199],[122,203],[122,205],[122,208],[122,210],[122,213],[122,215],[122,219],[122,221],[122,223],[122,226],[122,230],[122,233],[122,238],[122,242],[122,246],[123,250],[124,255],[125,261],[127,268],[130,277],[132,287],[134,297],[137,308],[139,319],[141,330],[142,340],[143,349],[144,356],[145,360],[145,365],[145,368],[145,371],[145,374],[145,370]],[[334,176],[334,174],[331,172],[329,171],[327,170],[324,170],[321,170],[317,170],[314,170],[310,170],[306,170],[302,170],[298,170],[293,170],[289,170],[285,171],[283,173],[280,176],[277,181],[274,186],[272,191],[270,198],[267,205],[266,211],[264,218],[263,223],[263,228],[262,233],[262,238],[262,241],[261,245],[262,250],[264,257],[266,263],[268,267],[272,273],[278,282],[281,288],[284,292],[287,297],[291,302],[293,304],[295,306],[297,308],[299,309],[303,310],[306,311],[309,311],[312,310],[313,309],[315,308],[317,306],[319,303],[322,301],[323,299],[325,296],[327,294],[328,292],[329,290],[329,287],[331,284],[331,281],[332,278],[332,276],[332,272],[333,268],[333,265],[333,261],[333,258],[333,256],[333,252],[331,251],[329,251],[326,251],[323,252],[321,253],[320,254],[319,256],[318,258],[318,261],[317,263],[316,265],[316,267],[316,269],[315,272],[315,275],[315,278],[315,282],[315,284],[315,286],[316,288],[322,304],[324,309],[326,315],[328,321],[330,328],[331,335],[333,342],[333,346],[334,350],[336,355],[337,358],[337,362],[338,365],[339,367],[339,369]],[[128,179],[126,180],[124,183],[123,185],[122,188],[120,192],[120,194],[120,197],[120,200],[120,202],[120,205],[120,208],[120,210],[120,214],[120,216],[124,224],[125,229],[127,232],[128,235],[130,238],[131,240],[132,243],[134,246],[136,248],[137,249],[140,251],[144,254],[146,255],[149,257],[152,259],[155,261],[158,262],[161,263],[164,264],[166,265],[169,265],[172,265],[174,264],[176,262],[178,259],[179,258],[180,256],[182,253],[184,250],[186,247],[188,244],[190,242],[192,238],[194,235],[196,232],[198,230],[199,227],[201,225],[200,227],[199,229],[198,232],[198,234],[198,237],[198,239],[198,243],[198,245],[198,247],[198,250],[198,254],[198,259],[198,264],[198,270],[198,274],[198,279],[198,284],[198,288],[198,292],[198,296],[198,298],[198,300],[198,303],[198,305]],[[300,189],[297,189],[294,189],[291,190],[289,192],[287,193],[286,194],[284,195],[283,197],[280,200],[278,203],[277,205],[276,209],[274,213],[273,217],[272,220],[271,224],[270,228],[269,232],[268,235],[268,238],[267,241],[267,243],[267,245],[267,248],[267,251],[267,253],[268,256],[270,258],[271,260],[273,262],[275,263],[277,265],[292,276],[295,277],[298,277],[301,277],[303,277],[305,276],[308,275],[311,275],[315,274],[317,274],[321,273],[324,273],[326,272],[329,272],[326,272],[325,274],[324,276],[323,279],[323,282],[323,285],[323,289],[323,291],[323,294],[323,299],[324,303],[324,308],[324,314],[324,320],[324,327],[324,336],[324,342],[324,347],[324,353],[324,357],[324,359],[324,363]],[[383,238],[380,237],[378,237],[375,237],[372,237],[368,237],[363,237],[359,237],[356,237],[353,237],[349,237],[345,237],[341,237],[338,238],[334,239],[332,241],[329,244],[324,248],[320,252],[318,256],[315,260],[314,265],[313,271],[312,277],[312,283],[312,289],[312,294],[312,300],[312,305],[312,310],[312,313],[312,316],[314,319],[315,321],[319,323],[324,325],[328,326],[330,327],[332,328],[336,329],[340,330],[350,331],[353,331],[355,331],[358,331],[359,329],[361,327],[362,330],[362,334],[362,338],[362,341],[362,346],[362,352],[362,358],[362,362],[362,365],[362,369],[362,373],[362,375],[362,379],[362,381],[362,384],[362,386],[362,389],[362,393]],[[132,76],[128,76],[126,77],[123,79],[119,83],[115,88],[112,93],[108,99],[105,106],[102,112],[100,118],[99,122],[98,127],[96,134],[95,139],[94,144],[94,148],[94,153],[93,161],[93,171],[93,179],[93,183],[93,188],[93,193],[94,197],[96,200],[97,202],[98,204],[100,205],[103,207],[107,209],[110,210],[112,211],[117,213],[121,213],[125,214],[131,215],[136,216],[140,216],[143,216],[146,216],[149,215],[152,213],[155,210],[157,207],[158,205],[160,202],[163,198],[165,194],[166,191],[167,188],[169,185],[170,182],[171,178],[172,176],[173,173],[174,171],[175,169],[176,166],[178,165],[178,167],[178,169],[178,173],[178,177],[178,180],[178,186],[178,191],[178,196],[179,203],[180,210],[180,218],[181,226],[182,236],[183,246],[184,254],[184,260],[184,266],[185,270],[185,274],[185,276]],[[239,206],[237,206],[234,206],[229,207],[222,208],[214,211],[208,214],[200,217],[191,221],[186,224],[182,227],[178,231],[175,233],[173,236],[172,239],[171,241],[171,243],[170,245],[170,249],[170,253],[170,258],[170,263],[170,268],[171,272],[176,286],[178,288],[180,290],[183,290],[186,291],[190,291],[195,291],[201,291],[207,291],[210,291],[213,291],[218,291],[222,290],[226,290],[230,289],[234,287],[237,285],[240,283],[242,282],[244,279],[246,277],[248,275],[249,272],[250,270],[248,272],[248,274],[247,277],[247,281],[247,285],[247,291],[247,297],[247,304],[248,312],[249,319],[250,325],[251,330],[253,335],[253,338],[254,341],[254,343]],[[307,136],[305,135],[302,134],[289,129],[284,129],[281,129],[278,129],[273,129],[269,129],[267,129],[265,129],[262,129],[260,131],[257,134],[255,137],[252,142],[250,147],[247,152],[244,159],[241,166],[239,175],[237,184],[236,194],[235,201],[235,207],[235,215],[235,220],[235,225],[235,228],[235,231],[236,233],[238,235],[244,238],[248,239],[252,240],[257,241],[263,242],[270,243],[278,244],[284,244],[289,244],[294,244],[299,244],[303,243],[306,242],[310,239],[313,235],[316,232],[319,228],[321,223],[323,218],[325,216],[327,212],[328,210],[329,208],[330,205],[331,209],[331,213],[331,219],[331,226],[331,234],[331,243],[331,252],[331,262],[332,271],[333,280],[334,286],[334,290],[335,297],[336,303],[337,308],[337,313],[338,318],[339,322],[339,327],[340,331],[340,335]],[[294,225],[292,225],[289,225],[285,225],[281,225],[279,225],[277,225],[274,225],[271,225],[268,225],[264,225],[261,225],[259,226],[256,228],[254,230],[253,232],[251,234],[250,236],[249,239],[248,242],[248,245],[247,248],[247,251],[247,254],[247,258],[247,261],[247,263],[247,267],[247,270],[247,273],[247,276],[247,278],[248,280],[249,282],[251,286],[254,293],[258,299],[260,303],[262,308],[265,313],[267,316],[273,324],[279,332],[282,333],[286,336],[291,338],[295,339],[300,339],[307,339],[315,339],[322,338],[330,335],[338,331],[346,325],[353,319],[358,313],[363,308],[366,303],[368,299],[370,295],[371,291],[372,287],[373,285],[373,282],[373,280],[373,278],[373,274],[373,271],[373,268],[372,266],[372,268],[372,272],[372,276],[372,282],[372,288],[372,294],[372,302],[372,311],[373,321],[374,332],[376,341],[377,347],[378,353],[378,359],[379,365],[380,369],[380,372],[380,374],[381,376]],[[179,197],[177,196],[174,196],[172,196],[168,196],[165,196],[161,196],[159,196],[156,196],[153,196],[149,196],[145,196],[141,197],[138,198],[136,199],[133,201],[130,203],[128,205],[126,209],[125,212],[123,215],[122,220],[120,226],[118,232],[116,237],[114,242],[113,247],[112,251],[111,265],[112,268],[114,271],[118,274],[120,277],[123,279],[129,284],[134,288],[136,290],[138,292],[141,293],[143,295],[147,296],[150,297],[153,297],[155,298],[159,298],[164,298],[167,298],[172,298],[175,297],[178,296],[181,294],[183,293],[184,292],[186,290],[187,287],[187,285],[187,283],[188,281],[190,281],[190,284],[191,287],[191,289],[191,292],[191,296],[191,301],[191,304],[191,308],[191,312],[191,318],[191,323],[191,328],[191,334],[191,338],[191,342],[191,347],[191,353],[190,359],[190,365],[190,370],[189,376]]],
  "enhance": [[[223,94],[223,99],[223,103],[223,109],[223,114],[223,117],[223,120],[223,122],[223,125],[223,129],[223,133],[223,140],[223,151],[223,166],[223,183],[223,197],[223,206],[223,215],[223,225],[223,232],[223,237],[223,240],[223,242],[223,244],[225,245],[227,245],[231,244],[246,244],[257,244],[267,244],[277,245],[289,245],[301,245],[311,245],[322,245],[331,245],[339,244],[346,243],[350,241],[355,239],[360,238],[365,236],[370,234],[373,233],[376,232],[379,230],[381,229]],[[147,98],[147,100],[147,103],[147,107],[147,114],[147,123],[147,130],[147,137],[147,146],[147,155],[147,162],[147,173],[147,183],[147,193],[147,215],[147,218],[147,221],[147,224],[147,227],[147,230],[148,232],[150,232],[155,232],[158,231],[164,230],[172,228],[180,226],[189,225],[199,222],[209,219],[218,217],[226,215],[235,213],[244,210],[250,208],[256,207],[263,205],[268,203],[273,202],[277,201],[279,200],[281,199],[284,198]],[[199,163],[199,165],[199,170],[199,174],[199,181],[199,191],[199,201],[199,212],[199,225],[199,240],[199,254],[199,263],[199,274],[199,284],[199,290],[199,298],[199,303],[199,307],[199,310],[199,313],[202,314],[204,314],[209,314],[213,314],[220,313],[229,312],[240,311],[255,310],[267,310],[278,309],[287,309],[295,308],[303,307],[309,306],[314,305],[317,304],[320,303],[321,301]],[[294,94],[294,98],[294,101],[294,105],[294,109],[294,114],[294,119],[294,124],[294,130],[294,135],[294,141],[294,146],[294,153],[294,159],[294,166],[294,174],[294,180],[294,184],[294,187],[294,191],[294,193],[294,196],[297,196],[300,196],[303,194],[307,193],[312,193],[317,192],[324,192],[332,192],[342,192],[350,192],[361,192],[369,192],[374,192],[381,192],[387,192],[392,192],[395,192],[398,192],[400,191]],[[210,57],[210,59],[210,62],[210,66],[210,71],[210,78],[210,87],[210,96],[210,107],[210,118],[210,131],[210,144],[210,155],[210,164],[210,177],[210,189],[210,198],[210,205],[210,209],[210,213],[210,216],[210,218],[210,221],[214,221],[217,220],[222,220],[227,218],[233,216],[243,212],[255,209],[265,206],[275,203],[287,200],[299,198],[311,195],[322,193],[333,192],[342,191],[349,190],[355,189],[361,188],[364,187],[367,187]],[[290,46],[290,51],[290,56],[290,60],[290,67],[290,74],[290,80],[290,89],[290,99],[290,110],[290,119],[290,128],[290,136],[290,143],[290,150],[290,154],[290,156],[290,160],[290,162],[290,164],[292,166],[296,165],[301,163],[308,161],[315,159],[323,157],[333,153],[343,149],[352,146],[359,143],[364,141],[370,139],[374,137],[377,135],[379,134],[381,133],[382,131]],[[142,60],[143,78],[143,87],[143,94],[143,101],[143,109],[143,118],[143,127],[143,134],[143,140],[143,145],[143,151],[143,156],[143,159],[143,164],[143,168],[143,171],[143,176],[143,180],[143,183],[143,185],[143,188],[143,191],[143,194],[143,196],[143,199],[144,201],[145,204],[147,206],[150,206],[152,206],[156,206],[160,206],[164,206],[170,205],[177,203],[186,202],[195,201],[205,201],[216,200],[228,200],[239,200],[251,200],[261,200],[267,200],[273,200],[281,200],[288,200],[292,200],[296,201],[299,201],[302,202]],[[190,75],[190,77],[190,80],[190,87],[190,93],[190,100],[190,110],[190,119],[190,129],[190,169],[190,180],[190,191],[190,201],[190,210],[190,219],[190,225],[190,229],[190,233],[190,236],[190,239],[190,241],[190,243],[193,242],[196,240],[199,238],[204,237],[209,236],[219,234],[228,233],[237,233],[246,233],[255,233],[266,233],[278,233],[287,233],[294,234],[302,234],[309,234],[314,234],[318,234],[320,234],[322,233]],[[274,104],[274,110],[274,114],[274,125],[274,141],[274,154],[274,167],[274,186],[274,204],[274,217],[274,227],[274,239],[274,244],[274,248],[274,252],[274,256],[274,260],[274,263],[274,266],[274,268],[277,270],[281,270],[288,270],[299,270],[312,270],[327,270],[343,269],[356,268],[369,267],[382,266],[392,265],[400,263],[408,262],[414,261],[419,260],[423,260],[426,259]],[[43,175],[43,177],[43,179],[43,184],[43,190],[43,197],[43,204],[43,210],[43,214],[43,220],[43,225],[43,227],[43,231],[45,232],[47,231],[50,230],[52,229],[54,228],[56,228],[58,228]],[[116,103],[116,107],[116,110],[116,115],[116,120],[116,130],[116,138],[116,146],[116,152],[116,157],[116,162],[116,165],[116,168],[116,170],[118,171],[118,173],[120,174],[122,173],[124,172],[126,171],[130,170],[133,169],[136,169],[138,169],[140,168],[142,166]],[[204,66],[204,78],[204,82],[204,87],[204,93],[204,97],[204,100],[204,103],[204,106],[204,108],[204,112],[204,116],[204,118],[204,120],[204,123],[204,127],[204,131],[204,135],[204,139],[204,142],[204,144],[204,147],[205,149],[207,149],[209,148],[211,147],[213,146],[216,146],[218,146],[222,146],[227,146],[233,146],[239,146],[246,146],[251,146],[257,147],[262,148],[267,149],[271,149],[275,150],[277,150],[280,150],[278,149]],[[30,234],[30,238],[30,240],[30,245],[30,251],[30,255],[30,258],[30,261],[30,263],[30,265],[32,265],[35,264],[39,264],[42,264],[46,264],[51,263],[58,263],[65,263],[72,264],[79,266],[85,267],[90,269],[97,270],[105,272],[111,273],[116,273],[122,274],[128,275],[135,275],[142,275],[150,275],[158,275],[164,275],[169,275],[174,275],[178,275],[181,275],[183,275],[185,275],[183,274]],[[157,102],[157,105],[157,109],[157,111],[157,113],[157,116],[157,118],[157,121],[157,123],[157,125],[157,127],[157,129],[157,131],[157,134],[157,137],[157,139],[157,141],[157,145],[157,147],[157,150],[157,152],[157,155],[159,155],[162,155],[164,155],[166,153],[169,152],[171,151],[173,150],[175,150]]],
  "split": [[[35,186],[38,188],[40,189],[42,191],[44,191],[48,191],[51,191],[55,190],[60,187],[65,184],[71,180],[76,177],[81,173],[86,170],[92,166],[96,162],[100,159],[104,155],[108,151],[111,148],[113,146],[122,137],[124,134],[126,131],[128,128],[130,126],[132,125],[134,124],[137,122],[139,122],[141,122],[143,124],[144,126],[145,129],[146,131],[147,133],[148,136],[149,139],[150,142],[151,145],[152,148],[153,153],[155,158],[156,162],[157,167],[158,172],[159,177],[160,181],[161,185],[162,189],[163,193],[164,195],[164,198],[164,200],[162,201],[159,202],[155,204],[153,204],[151,205],[149,205],[147,206],[145,206],[143,206],[140,206],[138,206],[136,206],[133,206],[131,205],[128,205],[125,204],[123,204],[121,203],[118,202],[115,201],[113,199],[110,198],[108,197],[107,196],[104,194],[103,191],[100,186],[99,182],[98,179],[97,175],[95,171],[94,168],[92,164],[90,160],[89,158],[87,155],[85,152],[83,149],[81,147],[79,144],[75,141],[72,138],[68,135],[65,132],[62,130],[60,128],[57,126],[55,124],[53,124],[50,123],[48,122],[45,121],[42,120],[39,119],[36,119],[34,119],[33,121],[30,126],[29,128],[28,130],[27,132],[25,135],[24,138],[23,140],[22,142],[21,144],[21,146],[21,149],[21,151],[21,154],[21,158],[21,160],[21,162],[21,165],[21,167],[21,169],[21,172],[21,174],[21,177],[21,179],[21,181],[21,184],[21,186],[21,189],[23,190],[25,190],[27,190],[30,189],[31,188],[33,186],[34,185],[36,184]],[[292,216],[293,212],[293,209],[293,205],[293,200],[293,194],[293,190],[292,187],[291,184],[291,182],[290,180],[287,179],[284,179],[280,181],[277,183],[275,184],[272,185],[269,187],[266,189],[263,191],[261,193],[258,195],[256,196],[254,198],[252,200],[250,203],[248,206],[247,208],[246,210],[244,212],[242,215],[241,217],[241,219],[239,221],[238,223],[238,225],[236,228],[234,231],[233,234],[231,236],[230,237],[229,239],[227,241],[226,242],[224,243],[222,245],[220,246],[218,246],[215,246],[209,244],[207,242],[205,240],[203,238],[201,235],[199,232],[198,229],[196,226],[194,223],[192,220],[190,217],[188,213],[186,210],[184,207],[182,204],[181,202],[179,200],[177,199],[175,198],[172,197],[169,196],[166,195],[164,194],[162,193],[158,193],[156,192],[152,192],[150,192],[148,192],[146,193],[143,195],[142,197],[140,198],[138,200],[137,203],[137,205],[136,208],[136,211],[136,215],[136,218],[136,223],[136,228],[135,233],[135,239],[135,245],[135,251],[134,258],[134,264],[134,268],[134,273],[134,277],[134,279],[134,281],[134,284],[135,286],[138,288],[141,290],[144,293],[146,295],[149,296],[151,298],[153,299],[156,300],[158,300],[160,300],[164,300],[167,300],[170,299],[173,298],[176,296],[179,295],[181,294],[184,292],[185,291],[188,289],[190,288],[192,285],[195,283],[197,280],[198,277],[200,275],[201,272],[203,269],[204,267],[205,266],[206,264],[207,261],[210,255],[211,253],[212,251],[213,249],[215,247],[217,245],[219,243],[220,242],[222,240],[224,239],[226,239],[228,239],[231,239],[233,241],[234,243],[236,245],[238,248],[240,249],[242,251],[244,253],[246,254],[248,256],[251,258],[254,259],[258,261],[261,263],[264,265],[266,266],[269,267],[271,268],[273,269],[275,269],[278,269],[280,269],[282,269],[293,269],[295,268],[297,266],[297,263],[297,261],[297,257],[297,255],[297,252],[297,249],[297,245],[297,241],[297,238],[297,234],[297,230],[297,226],[297,223],[297,221],[297,219],[297,215],[297,213],[297,211],[296,209],[295,207]],[[433,220],[434,217],[434,215],[434,212],[434,209],[434,205],[434,201],[434,198],[433,194],[433,191],[433,188],[432,186],[431,183],[430,181],[428,179],[426,178],[424,176],[420,175],[417,175],[414,175],[411,175],[409,176],[407,178],[405,180],[403,183],[401,187],[400,188],[399,190],[398,192],[397,193],[395,195],[393,198],[392,200],[390,203],[387,207],[385,211],[383,215],[381,218],[379,222],[377,225],[375,228],[374,231],[372,235],[370,238],[369,240],[368,243],[367,245],[366,246],[364,249],[362,251],[361,252],[359,254],[357,256],[355,258],[352,259],[350,261],[347,262],[345,263],[342,263],[340,263],[338,262],[336,260],[334,258],[332,256],[330,254],[329,252],[327,249],[325,247],[323,244],[322,241],[320,239],[319,236],[318,233],[317,229],[316,225],[316,221],[315,217],[314,211],[314,205],[313,198],[313,193],[313,188],[313,183],[313,179],[313,175],[313,173],[315,168],[317,168],[321,168],[324,169],[328,169],[332,170],[335,171],[339,171],[344,172],[350,173],[354,174],[358,175],[362,177],[365,179],[368,181],[370,183],[372,185],[373,186],[375,190],[376,192],[376,194],[377,197],[377,199],[378,203],[379,205],[380,207],[381,211],[382,213],[383,216],[384,218],[385,220],[387,223],[388,227],[390,229],[391,232],[392,234],[393,236],[395,239],[396,240],[398,241],[400,242],[403,242],[405,242],[407,242],[410,242],[412,241],[414,240],[416,238],[417,235],[418,232],[418,230],[418,228],[419,225],[420,222],[421,220],[422,218],[423,216],[424,214],[425,212],[427,211],[429,209],[431,208],[434,208]],[[360,101],[359,99],[359,96],[359,91],[359,86],[359,80],[359,77],[359,75],[359,72],[359,69],[359,66],[357,65],[355,65],[353,65],[350,65],[347,65],[343,65],[341,65],[339,65],[336,66],[334,66],[331,67],[328,68],[326,69],[324,70],[322,73],[318,79],[317,81],[316,83],[315,85],[313,87],[311,89],[310,91],[309,94],[308,96],[306,98],[304,98],[302,97],[300,95],[298,93],[296,90],[294,89],[292,87],[290,84],[287,82],[285,80],[283,78],[280,75],[277,73],[275,71],[273,69],[271,68],[269,66],[268,65],[266,63],[263,60],[261,57],[259,56],[256,52],[253,49],[250,46],[247,43],[243,39],[239,35],[236,32],[233,29],[230,27],[228,26],[226,25],[223,25],[221,25],[218,25],[215,25],[212,27],[208,29],[205,30],[202,32],[199,34],[197,35],[194,38],[191,40],[189,42],[188,44],[186,47],[184,49],[183,51],[181,54],[179,56],[177,59],[175,62],[173,64],[171,67],[169,70],[168,72],[167,74],[165,77],[164,79],[163,81],[162,85],[161,87],[161,89],[161,91],[161,94],[161,97],[160,101],[160,104],[160,109],[160,112],[160,117],[160,123],[160,126],[160,130],[162,143],[164,144],[167,145],[170,146],[172,148],[174,149],[178,151],[182,153],[185,155],[188,156],[191,157],[194,158],[197,159],[200,160],[204,161],[207,162],[209,162],[214,162],[217,162],[220,162],[224,162],[229,162],[234,162],[239,162],[243,162],[249,161],[255,160],[260,159],[267,156],[271,154],[276,151],[284,148],[288,145],[292,143],[297,140],[301,138],[304,136],[307,134],[309,133],[310,130],[311,128],[312,124],[313,120],[314,118],[315,116],[316,113],[316,110],[317,108],[318,106],[318,104],[319,101],[319,98],[319,96],[319,93],[317,92],[315,91],[313,90],[310,89],[309,88],[306,88],[304,87],[302,87],[300,87],[301,88],[303,89],[306,89],[311,89],[313,90],[316,92],[317,93],[318,95],[320,97],[322,99],[323,101],[325,102],[327,103],[329,104],[331,105],[333,105],[335,105],[337,105],[340,105],[342,105],[343,104],[345,102],[347,102],[350,101],[354,100],[356,98],[358,97],[359,95],[359,93]],[[296,299],[296,296],[296,293],[295,288],[293,283],[292,281],[288,275],[285,271],[283,268],[281,266],[279,264],[276,262],[274,262],[272,261],[267,263],[263,265],[258,269],[252,274],[245,280],[237,286],[229,293],[223,298],[219,303],[214,307],[211,311],[208,314],[206,317],[204,321],[203,324],[201,328],[200,334],[197,341],[195,349],[192,355],[190,360],[188,366],[187,370],[185,372],[184,374],[183,377],[181,378],[178,377],[176,377],[173,375],[169,373],[165,372],[161,370],[137,358],[131,355],[127,352],[123,349],[120,346],[117,343],[115,340],[114,338],[113,334],[113,331],[113,328],[113,326],[113,321],[113,317],[113,314],[113,311],[113,308],[113,304],[113,301],[114,298],[116,295],[117,292],[119,290],[121,287],[123,285],[125,283],[128,281],[131,279],[133,279],[136,279],[140,279],[143,279],[146,279],[149,279],[152,279],[155,279],[158,279],[161,279],[165,280],[168,281],[171,283],[175,285],[179,287],[182,289],[186,290],[188,292],[191,294],[193,295],[195,296],[197,299],[199,302],[202,305],[203,307],[205,309],[207,311],[208,313],[210,316],[211,318],[212,320],[214,323],[215,326],[217,329],[218,331],[220,335],[222,337],[223,338],[226,340],[229,340],[232,341],[234,342],[239,342],[242,343],[245,344],[248,344],[251,345],[253,345],[255,345],[259,345],[261,344],[264,344],[267,342],[271,341],[274,340],[277,338],[280,337],[282,336],[284,335],[286,334],[288,331],[288,329],[288,327],[288,325],[288,322],[289,311],[289,308],[290,306],[290,303],[290,300],[291,297],[291,294],[291,292],[291,290],[291,287]],[[415,237],[415,234],[416,232],[416,229],[416,227],[416,225],[416,222],[416,217],[416,213],[416,207],[416,203],[415,200],[414,195],[413,191],[411,187],[408,183],[405,179],[402,176],[400,174],[398,172],[395,170],[392,167],[389,165],[386,164],[384,163],[381,162],[379,161],[377,161],[374,161],[372,161],[369,161],[366,161],[363,161],[360,161],[357,162],[354,163],[350,165],[347,167],[345,168],[342,170],[339,172],[337,173],[334,176],[331,179],[327,182],[323,186],[318,190],[314,193],[309,198],[305,201],[302,204],[299,207],[296,209],[293,212],[291,214],[288,216],[286,218],[284,219],[282,220],[280,222],[278,223],[276,224],[274,225],[272,226],[269,227],[267,228],[265,228],[263,228],[261,228],[259,228],[256,228],[252,228],[248,228],[244,227],[239,225],[234,222],[228,219],[223,215],[218,212],[213,208],[209,204],[205,201],[203,199],[201,196],[198,192],[195,188],[193,185],[192,181],[190,176],[189,172],[189,169],[188,165],[188,161],[188,156],[188,153],[188,151],[188,148],[190,145],[192,142],[193,140],[195,138],[197,137],[200,134],[202,132],[204,131],[206,130],[220,126],[224,125],[228,125],[232,124],[235,124],[239,124],[241,124],[244,124],[246,124],[249,124],[251,124],[253,124],[256,124],[260,125],[263,126],[266,127],[268,128],[270,129],[272,130],[274,132],[276,133],[278,135],[280,136],[282,139],[285,143],[287,146],[289,149],[290,152],[291,155],[292,158],[293,160],[294,163],[295,166],[296,169],[296,171],[297,175],[298,181],[299,186],[299,190],[300,195],[301,198],[302,202],[302,205],[303,208],[304,211],[304,213],[305,217],[306,219],[307,221],[308,223],[310,228],[313,233],[314,236],[316,238],[317,240],[319,243],[320,244],[322,245],[324,246],[326,247],[329,249],[332,251],[337,253],[342,256],[346,259],[348,260],[351,261],[353,262],[356,264],[358,265],[361,265],[364,265],[366,266],[368,266],[370,266],[373,266],[376,266],[379,266],[381,265],[384,263],[385,261],[387,259],[389,257],[391,254],[393,250],[395,248],[397,245],[398,243],[399,241],[400,239],[400,237],[402,235],[403,234],[405,232],[407,231],[409,229],[411,227],[412,226],[414,224],[416,222],[419,221],[420,219]],[[240,368],[242,368],[244,368],[247,368],[248,364],[248,361],[248,357],[248,351],[248,345],[248,338],[248,332],[248,327],[247,321],[245,315],[243,309],[240,304],[236,300],[232,297],[227,293],[221,290],[216,288],[211,286],[206,284],[201,282],[198,281],[195,281],[192,280],[190,280],[187,280],[183,280],[180,281],[178,283],[174,285],[171,287],[168,289],[164,291],[161,293],[159,294],[156,296],[153,298],[150,300],[147,302],[143,305],[139,307],[135,310],[130,313],[125,316],[122,318],[119,320],[116,322],[113,323],[111,324],[108,325],[105,326],[102,326],[100,326],[97,325],[92,324],[87,323],[84,322],[80,320],[76,319],[73,317],[70,314],[66,312],[63,309],[61,307],[57,302],[53,297],[51,293],[47,288],[44,282],[41,277],[40,273],[38,269],[36,266],[35,258],[34,251],[34,247],[34,242],[34,236],[34,233],[34,229],[36,224],[39,220],[42,216],[47,211],[50,208],[53,206],[57,204],[61,202],[65,201],[69,199],[73,198],[76,197],[80,196],[85,196],[89,195],[93,195],[97,195],[101,195],[107,195],[111,195],[115,195],[131,195],[134,197],[135,200],[136,204],[137,207],[139,212],[141,216],[142,222],[144,226],[145,230],[147,235],[148,239],[149,243],[150,247],[151,250],[152,253],[152,255],[153,259],[153,263],[153,266],[153,271],[153,277],[153,281],[153,285],[153,289],[152,293],[152,296],[152,298],[151,301],[151,304],[151,306],[150,309],[150,312],[150,315],[150,320],[149,324],[149,327],[149,330],[149,332],[149,336],[149,339],[149,343],[149,346],[149,348],[149,352],[149,358],[149,361],[149,363],[150,365],[151,368],[153,371],[155,372],[158,374],[160,375],[162,376],[166,378],[170,380],[174,383],[178,386],[181,388],[184,390],[186,391],[189,393],[192,393],[195,393],[197,393],[200,393],[204,392],[208,391],[212,391],[216,389],[220,388],[224,387],[228,385],[231,384],[234,382],[237,381],[239,379],[241,377],[242,375],[243,372],[243,369],[243,367],[243,365],[243,362],[244,360]],[[409,293],[410,290],[410,288],[410,284],[411,281],[411,277],[412,275],[412,271],[413,268],[413,263],[414,259],[414,255],[414,251],[414,248],[414,245],[414,243],[414,239],[413,235],[411,230],[408,227],[405,224],[401,221],[397,219],[393,217],[389,216],[384,215],[378,215],[373,215],[367,215],[362,215],[357,217],[353,219],[348,223],[342,227],[338,230],[335,234],[332,237],[328,241],[324,245],[319,249],[314,254],[308,259],[302,264],[296,269],[289,273],[285,275],[280,277],[264,283],[262,283],[260,282],[258,280],[256,277],[253,273],[250,267],[246,259],[241,250],[236,241],[231,231],[226,223],[222,214],[218,206],[214,199],[211,192],[208,186],[205,179],[203,172],[200,165],[199,161],[198,157],[197,153],[197,150],[197,148],[197,145],[198,143],[200,142],[204,142],[208,141],[214,141],[219,141],[225,141],[232,141],[237,141],[243,142],[250,143],[257,146],[264,150],[271,155],[282,164],[293,173],[301,181],[307,189],[313,195],[316,200],[320,206],[323,211],[326,218],[329,225],[330,230],[331,235],[331,240],[331,245],[331,250],[331,256],[331,262],[331,267],[331,272],[330,277],[330,282],[330,286],[329,290],[328,292],[328,295],[328,297],[328,299],[329,301],[332,302],[334,302],[337,302],[340,302],[344,302],[347,302],[350,302],[354,302],[356,302],[359,303],[362,303],[364,303],[366,302],[370,300],[371,299],[373,298],[375,296],[377,295],[380,292],[382,290],[384,288],[386,287],[388,286],[391,286],[393,285],[396,285],[403,283]],[[489,116],[489,112],[489,109],[489,106],[489,102],[488,99],[486,95],[484,92],[483,91],[481,89],[479,88],[477,87],[475,87],[471,87],[468,87],[465,87],[463,90],[462,92],[460,94],[458,97],[456,100],[454,104],[452,108],[448,112],[435,127],[432,130],[429,133],[427,134],[424,136],[422,137],[420,138],[417,138],[415,138],[412,138],[408,136],[406,133],[403,131],[400,128],[398,124],[394,120],[390,115],[386,109],[383,105],[381,102],[378,98],[375,94],[374,91],[373,89],[372,86],[372,83],[372,81],[376,80],[379,80],[382,80],[385,80],[388,80],[391,80],[393,81],[395,82],[397,84],[400,86],[402,89],[404,91],[407,95],[410,99],[412,103],[415,106],[417,109],[419,113],[421,116],[424,119],[426,122],[427,125],[428,127],[430,129],[431,132],[432,133],[433,135],[435,138],[437,140],[439,142],[442,144],[444,145],[446,145],[449,144],[450,142],[451,141],[452,139],[454,137],[455,135],[458,133],[460,130],[463,128],[465,125],[468,123],[470,121],[473,119],[475,118],[476,116],[478,114],[480,111],[481,108],[481,106],[481,103],[481,101],[481,99],[481,96],[481,94]],[[384,189],[381,188],[378,188],[376,188],[373,188],[370,188],[368,188],[366,188],[363,188],[360,188],[358,188],[357,191],[357,194],[357,196],[356,199],[356,202],[355,205],[353,209],[351,214],[348,219],[344,226],[339,233],[335,240],[330,245],[327,250],[323,254],[320,257],[318,260],[316,261],[314,263],[312,264],[304,264],[300,265],[297,265],[295,265],[292,265],[289,265],[286,265],[283,264],[279,264],[276,261],[272,258],[269,256],[266,253],[263,251],[260,247],[257,244],[255,241],[252,238],[251,235],[249,232],[248,229],[248,227],[247,223],[247,221],[247,218],[247,215],[249,213],[250,211],[253,209],[257,207],[261,204],[265,202],[269,200],[272,199],[275,198],[278,198],[281,198],[283,198],[287,198],[290,198],[292,199],[295,202],[300,204],[305,208],[310,212],[317,217],[323,222],[330,227],[336,232],[343,237],[351,242],[358,246],[365,250],[370,254],[374,256],[382,262],[390,266],[395,269],[401,273],[408,276],[413,279],[418,281],[422,283],[425,285],[429,287],[432,288],[435,289],[437,289],[440,290],[442,290],[445,290],[448,290],[452,289],[455,287],[458,285],[460,283],[462,280],[464,277],[467,273],[469,269],[470,265],[471,260],[471,256],[472,251],[472,245],[472,238],[472,231],[472,225],[472,220],[471,214],[470,208],[468,203],[466,200],[464,197],[462,195],[460,194],[457,193],[455,192],[453,191],[449,190],[445,188],[440,187],[434,185],[428,183],[420,180],[410,177],[402,174],[391,171],[382,168],[375,166],[367,164],[361,162],[356,162],[353,161],[351,161],[349,161],[347,162],[347,167],[346,169]],[[222,243],[220,241],[218,241],[215,241],[213,241],[210,241],[208,242],[207,244],[206,247],[205,251],[205,256],[204,266],[203,274],[203,285],[203,296],[203,303],[203,308],[203,312],[203,316],[203,320],[203,323],[203,326],[206,328],[210,329],[214,330],[219,331],[225,332],[232,332],[241,332],[251,332],[261,330],[271,326],[281,321],[290,315],[298,309],[305,302],[312,295],[317,290],[322,283],[327,276],[330,272],[334,268],[336,265],[339,262],[342,261],[344,260],[348,259],[350,261],[350,264],[350,268],[350,272],[350,276],[350,279],[350,284],[350,291],[345,326],[343,334],[340,342],[337,350],[333,357],[329,364],[327,369],[324,372],[321,375],[319,378],[316,379],[314,380],[311,380],[308,380],[307,379],[305,377],[304,374],[302,372],[299,369],[296,365],[292,361],[288,355],[283,350],[277,344],[271,336],[264,328],[257,319],[250,309],[243,298],[236,288],[232,281],[229,275],[225,269],[222,264],[221,261],[219,258],[218,256],[218,254],[217,251],[216,248],[214,243],[212,240],[210,237],[208,233],[206,231],[204,228],[202,227],[199,226]],[[135,101],[135,103],[135,106],[135,109],[135,112],[135,114],[135,117],[135,121],[135,126],[135,131],[135,134],[135,137],[136,140],[138,144],[142,149],[147,153],[149,154],[154,157],[160,159],[165,160],[173,161],[182,161],[190,161],[199,160],[209,157],[217,153],[226,146],[236,137],[245,128],[253,118],[260,107],[267,97],[273,89],[276,84],[279,80],[282,75],[285,73],[289,69],[292,67],[295,65],[298,65],[301,64],[303,64],[306,63],[309,66],[310,68],[312,72],[313,77],[315,84],[318,92],[321,101],[324,110],[326,116],[328,121],[329,127],[330,131],[330,135],[331,139],[331,144],[331,148],[331,153],[331,157],[330,162],[328,166],[326,171],[323,174],[320,177],[317,179],[314,181],[311,182],[308,183],[305,183],[302,183],[300,183],[298,183],[295,182],[292,181],[290,179],[285,176],[281,172],[275,167],[268,161],[260,154],[251,146],[243,138],[235,131],[227,123],[219,116],[212,109],[205,103],[198,96],[192,89],[188,84],[185,81],[180,76],[177,73],[174,69],[170,64],[167,60],[164,57],[160,52],[156,47],[150,42],[145,36],[140,32],[136,29],[132,27],[128,24],[125,23],[123,22],[120,22],[118,24],[118,27]],[[97,266],[98,269],[98,271],[98,274],[98,278],[98,283],[98,290],[98,296],[98,303],[98,307],[98,311],[98,316],[98,319],[99,321],[100,324],[102,326],[105,327],[109,327],[115,328],[120,328],[126,328],[130,328],[132,328],[137,326],[142,323],[148,319],[153,315],[160,309],[169,301],[178,292],[185,284],[195,274],[204,264],[212,255],[218,249],[223,244],[228,240],[232,238],[235,236],[237,235],[240,235],[242,236],[243,238],[244,241],[248,258],[250,264],[252,269],[253,273],[254,278],[255,283],[255,288],[256,294],[257,298],[257,303],[257,309],[257,312],[256,316],[254,320],[253,323],[252,325],[250,327],[248,329],[246,330],[245,331],[241,332],[239,332],[237,332],[235,332],[233,332],[229,331],[226,330],[222,328],[217,326],[212,323],[207,320],[200,315],[194,311],[189,307],[183,302],[178,297],[174,293],[171,289],[167,284],[163,279],[159,274],[155,269],[151,264],[147,259],[144,256],[141,252],[138,248],[135,244],[131,240],[127,235],[124,232],[120,228],[116,224],[113,221],[110,219],[106,216],[104,214],[102,213],[99,211]],[[239,41],[239,45],[239,48],[239,52],[239,58],[239,63],[239,67],[239,71],[239,74],[239,77],[239,79],[239,82],[240,87],[243,92],[244,94],[247,97],[250,99],[253,102],[256,104],[259,106],[262,107],[265,108],[269,109],[274,109],[278,109],[284,109],[289,108],[295,106],[300,104],[307,100],[312,96],[316,93],[320,91],[322,88],[325,85],[326,83],[328,81],[331,81],[335,81],[338,81],[340,82],[343,84],[345,85],[347,87],[350,90],[352,92],[354,94],[355,96],[356,98],[357,100],[358,104],[358,106],[358,110],[358,113],[358,115],[358,118],[358,120],[358,123],[358,128],[357,132],[357,135],[356,138],[355,142],[352,146],[350,150],[347,153],[344,155],[341,156],[337,157],[334,158],[330,159],[326,159],[322,159],[319,159],[317,159],[315,159],[312,159],[303,149],[303,145],[301,139],[299,132],[296,125],[293,117],[289,108],[287,103],[285,98],[282,92],[280,88],[278,84],[277,82],[276,78],[276,75],[276,72],[276,70],[275,67],[275,65],[275,63],[274,61],[273,57],[272,53],[271,49],[269,47],[268,45],[267,43],[265,41],[263,40],[261,40],[258,40],[255,40],[251,40],[249,40],[247,40],[245,40],[242,40],[239,41],[236,41],[234,43],[232,44],[227,45]],[[149,94],[149,98],[149,102],[149,108],[149,115],[149,122],[149,126],[149,130],[149,133],[149,136],[149,139],[149,143],[149,146],[149,149],[149,151],[150,153],[152,155],[155,157],[159,158],[164,159],[171,160],[181,160],[193,159],[205,156],[219,149],[234,140],[250,129],[267,117],[284,104],[301,90],[319,75],[332,65],[342,59],[354,53],[366,47],[375,44],[382,42],[388,41],[393,41],[397,41],[400,43],[401,47],[402,51],[402,60],[402,72],[402,86],[400,103],[397,124],[392,146],[388,162],[383,175],[378,191],[374,200],[372,204],[369,210],[366,215],[362,219],[358,223],[355,225],[351,227],[347,228],[343,229],[339,230],[335,230],[331,230],[326,230],[320,230],[316,229],[311,226],[307,221],[303,215],[298,208],[294,200],[291,191],[288,184],[285,177],[282,168],[278,160],[275,152],[271,145],[267,138],[262,131],[256,125],[250,119],[242,112],[234,106],[226,100],[218,93],[208,87],[198,80],[188,74],[179,69],[169,64],[161,59],[155,57],[149,56],[145,54],[142,53],[138,52],[135,52],[132,51],[129,51],[126,51],[125,54],[124,57],[124,61],[124,66],[124,72],[124,80],[124,89],[123,97],[121,105],[118,117],[115,128],[111,138],[108,146],[105,153],[93,172],[90,174]],[[154,313],[154,310],[154,313],[154,316],[154,319],[154,321],[154,325],[155,329],[156,332],[158,336],[161,340],[165,344],[170,347],[175,349],[182,351],[190,352],[198,352],[208,352],[218,352],[227,351],[236,347],[242,343],[246,339],[250,336],[254,334],[258,330],[261,327],[263,324],[266,322],[268,319],[270,317],[272,315],[275,313],[292,308],[299,308],[305,308],[310,308],[316,308],[320,308],[324,308],[327,308],[329,308],[330,311],[330,315],[330,317],[329,320],[328,322],[327,324],[325,327],[323,329],[321,331],[318,332],[314,332],[312,332],[309,332],[306,332],[301,332],[298,332],[294,332],[290,332],[285,331],[279,330],[273,327],[267,324],[260,320],[253,316],[246,310],[239,305],[232,300],[225,294],[219,289],[213,285],[207,280],[201,276],[195,272],[187,268],[176,263],[162,258],[152,256],[144,254],[134,253],[125,251],[117,250],[109,249],[102,249],[97,249],[93,248],[91,248]],[[150,134],[149,137],[148,140],[147,145],[146,150],[145,155],[145,163],[144,171],[144,176],[144,180],[144,185],[144,189],[144,192],[144,195],[147,197],[153,199],[158,200],[168,201],[178,201],[184,201],[197,201],[212,199],[224,194],[235,185],[243,176],[252,163],[262,146],[267,133],[273,115],[277,99],[280,88],[283,79],[285,74],[289,67],[293,63],[295,63],[297,63],[299,63],[301,66],[303,71],[304,74],[305,77],[307,82],[309,88],[311,96],[315,107],[318,118],[321,132],[325,149],[327,169],[329,192],[330,210],[331,224],[331,235],[331,244],[331,252],[331,259],[330,262],[328,264],[325,265],[322,265],[320,265],[317,264],[314,262],[311,260],[306,257],[301,254],[295,250],[289,246],[282,241],[274,237],[246,216],[235,208],[225,200],[215,192],[201,179],[191,169],[183,160],[176,151],[169,144],[164,137],[159,132],[155,127],[151,123],[148,120],[145,118],[143,117],[140,115],[136,114],[132,113],[127,112],[122,111],[116,110],[112,110],[108,110],[104,110],[100,110],[97,110],[95,110],[93,111],[93,115],[93,117],[93,119],[94,123]],[[188,311],[188,314],[188,319],[187,324],[185,331],[184,337],[184,344],[183,349],[183,352],[183,356],[183,359],[183,362],[183,364],[187,364],[192,364],[197,364],[207,364],[220,364],[235,364],[248,364],[262,364],[276,363],[286,362],[294,361],[302,359],[307,359],[311,358],[313,358],[315,360],[315,364],[314,367],[313,369],[312,371],[310,372],[307,374],[304,375],[301,375],[297,375],[295,373],[292,370],[288,367],[283,364],[278,359],[273,355],[268,351],[260,346],[253,340],[245,334],[237,327],[229,321],[221,315],[214,310],[209,304],[203,299],[198,293],[193,288],[188,283],[183,278],[179,274],[176,271],[173,268],[170,265],[167,264],[165,263],[163,262]],[[201,130],[201,135],[201,140],[201,145],[201,151],[201,158],[201,182],[201,184],[201,186],[202,189],[206,192],[212,195],[216,198],[225,202],[236,207],[247,210],[258,213],[271,216],[286,219],[301,221],[314,221],[327,221],[339,221],[347,221],[352,221],[357,221],[362,221],[366,221],[369,221],[371,221],[373,223],[373,226],[373,228],[373,230],[372,233],[371,237],[369,241],[367,245],[365,249],[363,252],[361,255],[358,258],[355,260],[352,262],[350,263],[347,264],[344,264],[341,264],[338,264],[336,264],[333,264],[330,264],[328,262],[325,261],[323,258],[319,255],[316,252],[312,249],[309,245],[305,241],[300,235],[296,230],[292,224],[286,218],[282,211],[278,204],[274,198],[269,189],[264,180],[260,171],[255,161],[251,151],[247,143],[244,134],[241,127],[239,120],[236,114],[234,108],[232,103],[230,99],[227,95],[225,92],[223,90],[221,88],[218,87],[216,86],[213,86],[210,86],[208,86],[206,88]],[[150,92],[148,93],[146,93],[146,96],[146,99],[146,103],[146,110],[146,118],[146,127],[146,138],[146,150],[146,163],[146,173],[146,177],[146,180],[146,184],[146,188],[146,190],[148,191],[153,191],[162,191],[173,191],[184,191],[199,191],[218,190],[234,187],[254,181],[271,172],[287,160],[305,144],[324,125],[341,104],[354,90],[360,83],[368,75],[374,68],[379,64],[383,60],[387,58],[389,57],[392,56],[394,58],[396,61],[397,65],[399,72],[402,84],[405,94],[406,102],[407,110],[409,118],[410,128],[410,138],[410,144],[410,148],[410,151],[407,156],[404,160],[400,163],[395,167],[389,172],[381,176],[373,181],[363,185],[356,188],[350,190],[340,193],[330,194],[322,195],[315,195],[308,193],[301,189],[294,183],[287,177],[281,169],[275,162],[269,153],[264,145],[261,140],[257,135],[252,127],[248,122],[244,118],[239,112],[235,107],[231,104],[228,101],[225,99],[222,98],[219,96],[216,96],[213,96],[211,97],[208,97],[205,98],[200,98],[146,102],[137,102],[128,103],[120,103]],[[84,209],[84,215],[84,223],[84,232],[84,245],[84,259],[84,271],[84,277],[84,284],[84,291],[84,296],[84,303],[84,309],[84,313],[85,315],[90,318],[93,320],[95,321],[98,321],[101,321],[104,321],[108,321],[112,321],[118,320],[124,315],[132,308],[142,299],[153,287],[165,273],[179,258],[190,247],[198,238],[209,228],[218,220],[224,216],[229,213],[237,209],[242,208],[246,208],[249,208],[251,208],[254,208],[256,209],[257,211],[258,213],[258,215],[257,230],[256,235],[254,239],[252,243],[250,246],[248,250],[246,254],[243,258],[241,261],[237,264],[234,267],[232,268],[230,270],[227,271],[224,271],[220,272],[216,273],[212,273],[206,272],[199,270],[191,265],[180,257],[169,249],[157,239],[145,228],[131,216],[117,203],[105,189],[95,178],[87,168],[81,160],[76,154],[71,148],[67,143],[64,141],[62,139],[60,138],[57,137],[54,137],[51,141],[49,144],[47,148],[45,152],[43,165]],[[187,48],[187,53],[187,58],[187,62],[187,67],[187,74],[187,81],[187,85],[187,89],[187,92],[187,95],[187,98],[187,100],[187,102],[188,104],[190,106],[194,108],[201,111],[209,113],[220,116],[234,119],[244,119],[255,120],[268,120],[280,120],[291,119],[301,118],[310,116],[316,115],[320,114],[325,114],[329,114],[332,114],[334,115],[335,118],[335,120],[335,123],[334,127],[332,132],[331,137],[329,143],[327,148],[325,152],[321,158],[318,162],[314,167],[311,170],[308,172],[304,174],[301,176],[298,177],[294,177],[291,178],[288,178],[286,179],[283,179],[281,179],[279,179],[277,178],[274,176],[272,174],[270,171],[267,167],[265,164],[263,159],[261,153],[260,148],[258,141],[256,134],[254,127],[251,118],[248,112],[245,107],[242,100],[238,93],[233,86],[227,79],[222,73],[216,67],[209,61],[203,56],[196,50],[189,44],[181,38],[172,33],[165,28],[159,25],[155,23],[151,21],[147,19],[145,18],[142,18],[140,18]],[[132,244],[132,250],[132,257],[132,263],[132,270],[132,278],[132,283],[132,287],[132,291],[132,295],[132,298],[133,300],[136,301],[140,301],[145,301],[154,301],[164,301],[175,301],[188,300],[201,297],[215,291],[231,283],[243,276],[252,269],[263,261],[274,254],[284,248],[290,244],[298,242],[306,240],[311,240],[315,240],[317,240],[320,242],[323,244],[324,247],[325,249],[326,252],[326,254],[327,257],[327,259],[326,262],[323,264],[320,266],[316,267],[312,269],[306,272],[300,276],[293,280],[285,285],[277,290],[270,295],[265,298],[260,301],[256,303],[252,304],[248,306],[245,306],[241,307],[237,308],[234,308],[230,308],[227,307],[222,304],[217,301],[211,296],[202,287],[191,277],[180,267],[166,254],[152,241],[137,228],[121,216],[109,207],[98,200],[86,193],[76,188],[64,183],[55,179],[48,177],[41,175],[36,174],[32,173],[29,173],[26,173]],[[323,114],[322,116],[322,119],[321,122],[321,126],[320,131],[320,134],[320,136],[320,139],[320,141],[320,143],[320,146],[321,148],[324,149],[328,150],[336,153],[350,157],[363,160],[376,162],[389,164],[401,165],[412,167],[421,167],[429,168],[436,168],[441,168],[445,168],[447,168],[450,168],[450,171],[450,173],[448,176],[445,178],[442,179],[438,180],[435,180],[426,180],[422,180],[418,179],[414,178],[409,177],[404,175],[399,174],[395,172],[391,170],[387,168],[383,166],[380,163],[377,160],[375,158],[374,156],[373,153],[373,150],[373,147],[372,144],[372,138],[372,132],[371,126],[370,119],[367,113],[365,109],[361,103],[358,98],[355,96],[352,94],[349,93],[345,91],[342,91],[339,91],[336,90],[333,90],[329,90],[325,91]],[[240,124],[239,128],[239,133],[239,141],[239,150],[239,156],[239,162],[239,166],[239,169],[239,173],[239,176],[239,180],[239,184],[239,188],[239,191],[239,195],[239,199],[239,202],[239,205],[240,207],[240,209],[243,211],[262,212],[273,212],[282,212],[291,212],[303,212],[313,212],[321,212],[329,212],[336,212],[342,212],[347,212],[351,212],[354,213],[356,215],[358,217],[358,220],[358,223],[357,224],[354,225],[352,225],[350,223],[348,221],[345,218],[343,216],[339,213],[336,209],[331,205],[326,199],[321,193],[315,186],[308,177],[302,169],[295,159],[288,150],[283,141],[278,134],[275,128],[272,125],[270,121],[267,117],[264,113],[262,111],[261,110],[258,108],[254,108],[250,108],[247,108],[241,107]],[[156,233],[154,236],[152,238],[151,240],[150,243],[150,246],[150,249],[150,254],[150,261],[150,270],[150,279],[150,286],[150,295],[150,302],[150,308],[150,314],[150,318],[150,321],[150,323],[152,325],[155,326],[160,326],[166,327],[186,329],[191,329],[196,329],[201,329],[205,329],[210,328],[215,326],[220,323],[226,319],[232,314],[238,308],[243,304],[247,300],[251,297],[255,293],[258,291],[261,290],[263,289],[266,289],[269,289],[272,289],[277,290],[282,293],[285,296],[290,301],[297,310],[301,317],[302,320],[303,324],[304,329],[305,334],[306,340],[306,348],[306,355],[306,361],[304,368],[301,376],[297,383],[292,391],[286,398],[281,403],[277,407],[273,409],[269,411],[265,412],[262,413],[259,413],[255,413],[252,412],[249,410],[247,406],[244,402],[241,397],[238,391],[234,383],[229,376],[224,368],[219,359],[213,349],[205,335],[198,323],[192,313],[186,301],[180,290],[177,283],[175,278],[173,272],[172,267],[171,263],[170,258],[170,250],[169,244],[168,238],[166,226],[162,212],[159,204],[156,197],[152,187],[147,177],[144,171],[141,166],[139,162],[137,159],[135,158]],[[94,90],[91,89],[89,89],[86,89],[83,89],[82,91],[81,93],[81,95],[81,98],[81,105],[81,113],[81,120],[81,131],[81,144],[81,158],[81,169],[81,176],[81,183],[81,191],[81,196],[81,200],[81,202],[82,204],[88,204],[119,203],[128,202],[140,199],[153,194],[169,189],[181,184],[193,179],[204,173],[214,167],[223,161],[231,155],[237,149],[242,144],[247,138],[251,131],[256,125],[260,120],[264,116],[267,113],[271,110],[274,107],[277,106],[279,105],[281,104],[284,104],[287,104],[290,107],[291,110],[293,114],[295,120],[298,128],[300,135],[303,144],[307,154],[310,166],[314,178],[318,190],[321,202],[324,214],[326,225],[327,232],[327,238],[327,247],[327,254],[327,258],[325,263],[322,267],[319,271],[314,274],[309,277],[303,279],[297,281],[289,282],[282,283],[275,283],[269,284],[263,284],[258,284],[252,284],[246,283],[241,282],[235,279],[229,275],[220,268],[212,261],[204,252],[194,240],[183,225],[172,209],[160,191],[149,171],[137,151],[128,136],[121,123],[113,109],[106,96],[101,87],[95,77],[89,65],[85,57],[80,50],[76,43],[72,37],[70,32],[67,28],[64,23],[63,20],[61,17],[60,15],[59,13],[57,11]],[[334,194],[330,193],[327,192],[323,190],[320,189],[316,189],[312,189],[306,189],[303,189],[300,189],[296,189],[293,189],[289,189],[286,189],[283,189],[281,190],[278,191],[276,193],[275,194],[274,196],[273,198],[272,200],[272,203],[272,206],[272,208],[272,211],[272,213],[272,215],[272,217],[272,219],[272,222],[274,224],[277,226],[281,227],[285,228],[291,230],[300,234],[312,239],[325,244],[336,248],[347,253],[356,258],[365,261],[373,264],[380,266],[385,267],[389,268],[400,273],[402,275],[405,279],[408,282],[411,286],[413,290],[415,293],[416,296],[417,299],[417,301],[417,304],[416,305],[413,307],[409,309],[405,312],[400,316],[394,320],[387,325],[381,329],[374,333],[367,337],[361,339],[355,342],[350,343],[346,344],[343,345],[340,345],[337,345],[334,344],[331,341],[329,338],[327,335],[325,331],[322,326],[318,320],[316,315],[313,311],[310,305],[309,302],[307,299],[306,295],[305,292],[304,289],[304,287],[304,285],[304,281],[305,277],[307,273],[309,268],[311,265],[313,261],[317,252],[321,242],[324,234],[328,224],[332,215],[335,209],[337,204],[340,199],[342,196],[344,193],[346,191],[347,190],[349,188],[351,187],[351,185],[349,185]],[[203,97],[199,97],[195,97],[191,97],[186,97],[183,97],[180,98],[178,99],[176,100],[175,102],[174,104],[174,107],[174,110],[174,113],[175,116],[176,120],[177,122],[179,124],[182,130],[187,139],[190,147],[195,156],[199,165],[203,171],[207,178],[210,184],[216,194],[224,204],[228,209],[231,211],[234,214],[237,216],[241,219],[246,221],[256,223],[260,223],[263,222],[266,220],[270,217],[274,213],[279,208],[284,201],[290,194],[296,186],[302,177],[308,168],[315,158],[321,149],[324,143],[327,139],[331,134],[333,131],[335,128],[337,125],[339,123],[341,121],[343,120],[345,120],[348,119],[351,118],[355,118],[357,118],[361,118],[365,118],[369,118],[372,118],[375,118],[377,119],[379,120],[381,122],[383,124],[384,127],[385,129],[386,131],[387,134],[388,136],[389,139],[389,143],[390,147],[390,152],[390,158],[390,165],[390,170],[390,175],[389,180],[388,185],[386,189],[383,194],[380,197],[378,198],[374,200],[371,200],[366,201],[362,202],[359,202],[355,202],[350,202],[347,202],[343,202],[339,202],[335,201],[331,200],[326,198],[321,196],[317,194],[313,192],[309,190],[305,188],[300,185],[295,182],[289,178],[284,174],[279,171],[275,168],[271,165],[268,162],[265,160],[262,158],[259,156],[257,154],[255,153],[253,152],[249,151],[246,150],[243,149],[241,149],[237,148],[234,147],[231,146]],[[122,156],[120,158],[120,162],[120,165],[120,169],[120,174],[120,184],[120,194],[120,201],[120,208],[120,218],[120,229],[120,239],[120,244],[120,248],[120,252],[120,255],[120,258],[120,260],[124,260],[128,260],[133,260],[140,260],[148,260],[158,260],[167,260],[175,258],[180,257],[186,255],[193,252],[198,250],[202,248],[208,244],[216,241],[225,237],[233,234],[243,230],[251,227],[256,226],[263,224],[269,223],[274,222],[280,222],[286,222],[290,222],[294,224],[298,227],[301,230],[302,232],[304,235],[306,239],[306,241],[307,243],[307,245],[307,247],[307,251],[305,255],[303,258],[301,262],[298,266],[294,270],[290,275],[285,280],[281,284],[277,286],[272,289],[269,291],[265,292],[262,293],[260,293],[257,293],[253,293],[250,292],[247,290],[224,269],[218,262],[211,254],[205,245],[200,239],[195,231],[189,222],[184,215],[181,210],[179,206],[177,202],[175,200],[174,198],[172,195],[170,193],[167,191],[166,189],[163,187],[161,186],[158,185],[155,184],[152,184],[149,184],[146,184],[143,184],[140,184],[136,184],[132,184],[128,184],[123,184],[118,184]],[[93,250],[92,253],[91,255],[91,259],[91,264],[91,268],[91,273],[91,279],[91,284],[91,286],[91,289],[91,291],[92,293],[95,293],[110,293],[115,293],[119,293],[125,292],[131,290],[135,287],[144,279],[152,272],[161,263],[172,251],[178,242],[182,236],[188,227],[195,216],[201,206],[207,196],[213,187],[217,180],[222,173],[227,165],[232,159],[235,156],[239,153],[244,149],[250,145],[256,142],[260,140],[264,140],[269,139],[273,139],[276,139],[279,139],[281,139],[283,140],[285,143],[288,147],[290,151],[294,158],[299,167],[304,178],[311,191],[315,202],[318,208],[319,215],[321,222],[322,227],[322,231],[322,235],[322,238],[322,242],[320,245],[317,249],[312,254],[307,260],[299,267],[292,273],[286,278],[277,284],[267,289],[259,293],[250,296],[242,298],[234,299],[226,300],[219,300],[212,300],[206,299],[200,298],[193,295],[186,292],[175,286],[166,281],[156,273],[145,266],[137,260],[127,253],[120,248],[116,245],[111,241],[106,238],[101,236],[98,234],[95,232],[93,231],[90,231],[88,231],[85,231],[83,231]],[[148,44],[148,46],[148,50],[148,56],[148,62],[148,68],[148,74],[148,79],[148,84],[148,88],[148,91],[148,93],[154,94],[159,94],[168,94],[178,94],[191,94],[203,94],[210,94],[220,93],[228,92],[234,90],[241,88],[248,85],[253,83],[257,81],[260,78],[263,76],[266,75],[268,73],[271,72],[273,72],[274,75],[274,78],[274,81],[272,84],[270,85],[268,86],[267,87],[264,89],[262,92],[259,95],[256,99],[253,102],[251,105],[248,109],[245,112],[243,115],[241,118],[239,119],[237,121],[235,123],[233,123],[230,122],[228,120],[225,119],[222,116],[218,113],[214,110],[209,106],[204,101],[199,96],[193,91],[188,86],[185,82],[181,78],[176,74],[172,69],[167,64],[163,60],[160,57],[149,47],[146,46],[144,45],[142,45]],[[194,148],[194,151],[194,157],[194,166],[194,173],[194,176],[194,180],[194,186],[194,190],[194,193],[194,196],[194,202],[196,206],[197,208],[202,213],[208,218],[213,220],[218,222],[224,223],[230,223],[238,224],[246,222],[255,216],[264,208],[275,194],[287,179],[311,146],[317,138],[324,131],[329,126],[333,124],[335,123],[337,123],[340,124],[341,126],[343,131],[343,134],[344,139],[345,144],[345,149],[346,157],[347,168],[348,179],[348,189],[348,200],[347,210],[345,219],[342,225],[339,230],[336,236],[332,240],[329,243],[325,245],[322,246],[319,247],[316,247],[313,248],[309,248],[305,248],[301,247],[296,244],[290,240],[282,233],[274,226],[265,215],[256,205],[249,195],[241,184],[233,173],[225,162],[218,152],[211,145],[207,140],[204,136],[200,133],[196,131],[194,129],[190,129],[188,129],[186,130],[186,132]]],
};

// ###################################################################
// ### FILE: core/GameScreen.js
// ###################################################################
// =====================================================================
// core/GameScreen.js — the SCREEN space the HUD is drawn in.
//
// The canvas fills the whole window (no black bars). Screen space is
// always CONFIG.GAME_HEIGHT (720) units tall, and as wide as the
// window's shape allows: CONFIG.GAME_WIDTH is updated whenever the window
// changes (about 1280 on a 16:9 window, more on a wider one). The HUD,
// spell canvas and spell bar are laid out in these units, so they look
// the same size at any window size.
//
// The game WORLD (map pixels) is drawn inside this, through the Camera.
// =====================================================================

class GameScreen {
  constructor(screenHeight) {
    this.screenHeight = screenHeight;
    this.scale = 1; // window pixels per screen unit
  }

  // Recalculate for the window size. Call at startup and on resize.
  update(windowW, windowH) {
    this.scale = windowH / this.screenHeight;
    CONFIG.GAME_WIDTH = windowW / this.scale;
  }

  // Start drawing in screen units.
  beginGame() {
    push();
    scale(this.scale);
  }

  endGame() {
    pop();
  }

  // Convert a point in window pixels (like mouseX, mouseY) into screen units.
  toGame(windowX, windowY) {
    return { x: windowX / this.scale, y: windowY / this.scale };
  }
}

// ###################################################################
// ### FILE: core/Entity.js
// ###################################################################
// =====================================================================
// core/Entity.js — the base class for anything that exists in the world
// (players now; enemies and spells later).
//
// A "class" is a blueprint. `new Entity(...)` builds one object from it.
// Later, Player and Enemy will "extend" Entity: they get everything
// written here for free and add their own extras.
//
// IMPORTANT IDEA: x, y is the point at the entity's FEET (where it
// touches the ground), not the middle of its picture. In a top-down 3/4
// view, the feet decide who stands in front of whom (y-sorting) and
// where collisions happen, so tall art can overlap things behind it.
//
// Entities only hold plain data (numbers and strings). That keeps the
// game state easy to save or send over a network later.
// =====================================================================

// The 8 facing directions, in the order of their angles: starting at
// "E" (pointing right) and going clockwise (because y grows DOWNWARD
// on screens, angles go clockwise in p5).
const DIRECTIONS_8 = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];

class Entity {
  constructor(x, y, radius, visual) {
    this.x = x;             // feet position
    this.y = y;
    this.radius = radius;   // collision footprint size
    this.visual = visual;   // which entry in ASSETS to draw with
    this.facing = "S";      // which of the 8 directions it faces
  }

  // Turn a movement direction (dx, dy) into one of the 8 facing names.
  // Leaves facing unchanged if the entity isn't moving.
  setFacingFromVector(dx, dy) {
    if (dx === 0 && dy === 0) return;
    // Math.atan2 gives the angle of the vector in radians (-PI..PI).
    const angle = Math.atan2(dy, dx);
    // Each direction covers 1/8 of a full circle (2*PI / 8).
    // Rounding to the nearest slice picks the closest direction.
    const slice = Math.round(angle / (Math.PI / 4));
    // "% 8" wraps negative slices around (e.g. -1 becomes 7 = "NE").
    this.facing = DIRECTIONS_8[(slice + 8) % 8];
  }
}

// ###################################################################
// ### FILE: core/DrawUtils.js
// ###################################################################
// =====================================================================
// core/DrawUtils.js — small drawing helpers used in several places.
// =====================================================================

// textSize() for text drawn IN THE WORLD (labels, damage numbers). The
// camera zooms the world in, so world text is shrunk to stay readable.
function worldTextSize(size) {
  textSize(size * CONFIG.WORLD_TEXT_SCALE);
}

// Draw a stroke shrunk (or grown) to fit inside the box x, y, w, h,
// keeping its proportions and centring it. Points can be [x, y] pairs
// (how templates are saved) or {x, y} objects (how strokes are drawn).
// Uses whatever stroke() colour and strokeWeight() are already set.
function drawPointsFitted(points, x, y, w, h) {
  if (!points || points.length === 0) return;
  const px = (p) => (Array.isArray(p) ? p[0] : p.x);
  const py = (p) => (Array.isArray(p) ? p[1] : p.y);

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, px(p)); maxX = Math.max(maxX, px(p));
    minY = Math.min(minY, py(p)); maxY = Math.max(maxY, py(p));
  }
  const scale = Math.min(w / ((maxX - minX) || 1), h / ((maxY - minY) || 1));
  const ox = x + (w - (maxX - minX) * scale) / 2;
  const oy = y + (h - (maxY - minY) * scale) / 2;

  noFill();
  beginShape();
  for (const p of points) vertex(ox + (px(p) - minX) * scale, oy + (py(p) - minY) * scale);
  endShape();
}

// ###################################################################
// ### FILE: entities/Player.js
// ###################################################################
// =====================================================================
// entities/Player.js — the wizard.
//
// "extends Entity" means a Player IS an Entity, plus extra player stuff.
// "super(...)" runs Entity's constructor first to set x, y, etc.
//
// The player never reads the keyboard itself. Each frame it is handed an
// "intent" (what the controlling person WANTS to do) and acts on it.
// That way a second player — local or online — just means a second
// Player getting intents from somewhere else.
// =====================================================================

// Every symbol id in the game: elements first, then modifiers.
function allSymbolIds() {
  return [...Object.keys(ELEMENTS), ...Object.keys(MODIFIERS)];
}

// Every symbol a spell uses (its element and all its modifiers).
function spellSymbolIds(spell) {
  return [spell.element, ...spell.modifiers, ...(spell.noEffect || [])];
}

class Player extends Entity {
  constructor(id, x, y) {
    super(x, y, CONFIG.PLAYER_RADIUS, "player");
    this.id = id;                    // e.g. "p1"; used to match intents to players
    this.speed = CONFIG.PLAYER_SPEED;
    this.canHideBehind = true; // can go behind objects in teal areas (enemies can too)
    this.behind = false;       // true = drawn underneath the map's overlays

    // ---- How the sprite looks (drawing only; never affects gameplay) ----
    this.faceLeft = false;  // which pair of columns in player.png
    this.faceBack = false;  // false = front row (toward you), true = back row
    this.moving = false;    // trying to walk this frame (picks the walking frame)
    this.walkPhase = 0;     // counts hops: 0.5 = top of the first hop, 1 = landed…
    this.walkAmount = 0;    // 0 = standing upright, 1 = full hop/tilt (eases in and out)

    // ---- Mushroom bouncing (systems/Mushrooms.js) ----
    this.bounce = null;     // the bounce in progress (plain data), or null
    this.bounceLift = 0;    // how far above the ground to draw the sprite mid-bounce
    this.ignoreZone = 0;    // the orange zone we're standing in that shouldn't trigger (0 = none)

    // ---- Health ----
    this.maxHp = CONFIG.PLAYER_MAX_HP;
    this.hp = this.maxHp;
    this.invulnerableTimer = 0; // >0 = can't be hurt (just got hit)
    this.hurtTimer = 0;         // >0 = just lost health (screen shake + flash)
    this.dead = false;
    this.staffCooldown = 0;     // seconds until the next staff swing

    // ---- Magic ----
    this.maxMana = CONFIG.PLAYER_MAX_MANA;
    this.mana = this.maxMana;
    this.manaRegen = CONFIG.MANA_REGEN; // mana per second (grows each wave)
    this.readySpell = null;  // the spell "in hand" (a SpellBuilder spell object)
    this.freshCast = false;  // true = just drawn: the next cast costs the normal price
    this.castCooldown = 0;   // seconds until the next cast is allowed
    // Active Ice shields, OUTER first. Damage hits shields[0] first.
    this.shields = [];
    // Lightning + Enlarge effects:
    this.sizeScale = 1;      // 1 = normal; bigger also means a bigger hitbox
    this.growTimer = 0;      // seconds left at the bigger size
    this.empower = 0;        // next spell's main stats get +this (0.25 = +25%)

    // Symbols this player can use (element and modifier ids). The rest
    // are earned from reward cards after each wave.
    this.unlocked = CONFIG.START_WITH_ALL_SYMBOLS
      ? allSymbolIds()
      : [...CONFIG.STARTING_SYMBOLS];
  }

  // Get hit. Shields soak up damage first (outer shield first), and
  // whatever is left comes off health. After any hit you're briefly
  // invulnerable, so a crowd can't drain you all in one instant.
  takeDamage(amount, game) {
    if (this.dead || this.invulnerableTimer > 0) return;
    this.invulnerableTimer = CONFIG.PLAYER_INVULNERABLE_TIME;

    for (const sh of this.shields) {
      if (amount <= 0) break;
      const absorbed = Math.min(sh.absorb, amount);
      sh.absorb -= absorbed;
      amount -= absorbed;
    }
    const before = this.shields.length;
    this.shields = this.shields.filter((sh) => sh.absorb > 0);
    if (this.shields.length < before) game.addText(this, "Shield broke!");

    if (amount > 0) {
      this.hp -= amount;
      this.hurtTimer = CONFIG.HURT_FLASH_TIME;
      if (this.hp <= 0) {
        this.hp = 0;
        this.dead = true;
      }
    }
  }

  // What the spell in hand costs right now: normal if it was just drawn,
  // otherwise the quick-cast price.
  currentCost() {
    if (!this.readySpell) return 0;
    return this.freshCast ? this.readySpell.cost : SpellBuilder.quickCost(this.readySpell);
  }

  // Can this player cast this spell? (Every symbol in it must be unlocked.)
  canUse(spell) {
    return spellSymbolIds(spell).every((id) => this.unlocked.includes(id));
  }

  // Grow bigger for a while (Lightning + Enlarge).
  grow(scale, duration) {
    this.sizeScale = scale;
    this.growTimer = duration;
    this.radius = CONFIG.PLAYER_RADIUS * scale; // the hitbox grows too
  }

  // Which way the sprite faces, and the walk hop. (dx, dy) is the
  // normalised movement direction.
  updateLook(dx, dy, dt) {
    // FACING: left/right picks the columns, up/down picks the row.
    // Moving straight sideways keeps the last front/back, and moving
    // straight up or down keeps the last left/right. Stopping keeps both.
    if (dx < 0) this.faceLeft = true;
    if (dx > 0) this.faceLeft = false;
    if (dy > 0) this.faceBack = false; // down the screen = toward you = front
    if (dy < 0) this.faceBack = true;

    this.moving = dx !== 0 || dy !== 0;

    // walkAmount slides toward 1 while walking and back to 0 when you
    // stop, taking WALK_STOP_EASE_TIME seconds either way. The renderer
    // multiplies the tilt and hop by it, so stopping eases upright
    // instead of snapping.
    const change = dt / CONFIG.WALK_STOP_EASE_TIME;
    if (this.moving) {
      this.walkAmount = Math.min(1, this.walkAmount + change);
      this.walkPhase += CONFIG.WALK_STEPS_PER_SECOND * dt; // one hop = +1
    } else {
      this.walkAmount = Math.max(0, this.walkAmount - change);
      if (this.walkAmount === 0) this.walkPhase = 0; // next walk starts with a fresh step
    }
  }

  // dt     = seconds since the last frame (e.g. 0.0167 at 60 FPS)
  // intent = { moveX, moveY, ... } from the InputManager
  update(dt, intent) {
    let dx = intent.moveX;
    let dy = intent.moveY;

    // DIAGONAL FIX: holding W+D gives (1, 1), which is about 1.41 long,
    // so you'd move 41% faster diagonally. Dividing by the length
    // ("normalising") makes every direction length 1.
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length > 0) {
      dx /= length;
      dy /= length;
    }

    // FRAME-RATE FIX: speed is in pixels per SECOND. Multiplying by dt
    // (seconds this frame) gives how far to move THIS frame. At 30 FPS
    // dt is twice as big as at 60 FPS, so each step is twice as long and
    // the player covers the same distance per second either way.
    // We only work out where we WANT to go; Game.moveEntity() then moves
    // us, stopping at walls (main_movement.png).
    this.wantX = dx * this.speed * dt;
    this.wantY = dy * this.speed * dt;

    this.setFacingFromVector(dx, dy);
    this.updateLook(dx, dy, dt);

    // Mana slowly comes back, up to the maximum.
    this.mana = Math.min(this.maxMana, this.mana + this.manaRegen * dt);

    // Count timers down.
    if (this.castCooldown > 0) this.castCooldown -= dt;
    if (this.staffCooldown > 0) this.staffCooldown -= dt;
    if (this.invulnerableTimer > 0) this.invulnerableTimer -= dt;
    if (this.hurtTimer > 0) this.hurtTimer -= dt;
    for (const sh of this.shields) sh.timeLeft -= dt;
    this.shields = this.shields.filter((sh) => sh.timeLeft > 0); // drop worn-off shields
    if (this.growTimer > 0) {
      this.growTimer -= dt;
      if (this.growTimer <= 0) {
        // Back to normal size.
        this.sizeScale = 1;
        this.radius = CONFIG.PLAYER_RADIUS;
      }
    }
  }
}

// ###################################################################
// ### FILE: entities/Projectile.js
// ###################################################################
// =====================================================================
// entities/Projectile.js — a spell flying through the world (Fire).
//
// It moves in a straight line at its spell's speed and disappears after
// travelling its range or leaving the arena. Hitting enemies (and
// burning / exploding) is handled in systems/Combat.js.
//
// Like every Entity, x/y is its position ON THE GROUND (its shadow).
// It's drawn floating CONFIG.PROJECTILE_HEIGHT pixels above that, which
// makes it look like it's flying in the 3/4 view and keeps y-sorting
// correct.
// =====================================================================

class Projectile extends Entity {
  // owner: the player who cast it. angle: direction in radians.
  constructor(owner, spell, angle) {
    const stats = spell.stats;
    super(owner.x, owner.y, stats.size, spell.element + "Projectile");
    this.ownerId = owner.id;
    this.element = spell.element;
    this.stats = stats;             // damage, burn, explosion (see Combat.js)
    this.angle = angle;             // the renderer points the shape this way
    this.vx = Math.cos(angle) * stats.speed;
    this.vy = Math.sin(angle) * stats.speed;
    this.travelled = 0;
    this.dead = false;              // true = remove it at the end of the frame

    // Drawing hints for the renderer.
    this.facing = null;             // projectiles don't use 8-way facing
    this.drawSize = stats.size * 2; // diameter
    this.height = CONFIG.PROJECTILE_HEIGHT;
    this.age = 0;                   // seconds since cast (for its animation)
    this.reachedEnd = false;        // true = it ran out of range (Enhance explodes)
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.travelled += this.stats.speed * dt;
    this.age += dt;

    const offArena = this.x < -50 || this.x > CONFIG.WORLD_WIDTH + 50 ||
                     this.y < -50 || this.y > CONFIG.WORLD_HEIGHT + 50;
    if (this.travelled >= this.stats.range && !offArena) this.reachedEnd = true;
    if (this.travelled >= this.stats.range || offArena) this.dead = true;
  }
}

// ###################################################################
// ### FILE: entities/Clone.js
// ###################################################################
// =====================================================================
// entities/Clone.js — a copy of a player left behind by Lightning+Split.
//
// It stands still where the player teleported FROM. The next time its
// owner casts a FIRE (projectile) spell, the clone casts the same spell
// from its own position toward the same target, for free, and then
// disappears. If it isn't used within its lifetime, it fades away.
//
// (Shield and teleport spells don't use up the clone: a shield on a
// clone that's about to vanish wouldn't do anything.)
// =====================================================================

class Clone extends Entity {
  constructor(owner, x, y, lifetime) {
    super(x, y, CONFIG.PLAYER_RADIUS, "playerClone");
    this.ownerId = owner.id;   // which player it copies
    this.id = owner.id;        // spells it casts count as the owner's
    this.facing = owner.facing;
    this.timeLeft = lifetime;
    this.dead = false;
    // Look (set by SpellCaster): enhanced art, facing, size.
    this.enhanced = false;
    this.faceLeft = false;
    this.sizeScale = 1;
  }

  update(dt) {
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) this.dead = true;
  }
}

// ###################################################################
// ### FILE: entities/Enemy.js
// ###################################################################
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

// ###################################################################
// ### FILE: entities/Arrow.js
// ###################################################################
// =====================================================================
// entities/Arrow.js — an arrow shot by an Archer Goblin.
//
// Flies in a straight line; hurts the first player it touches (shields
// absorb it like any other hit), then disappears. Like spells, it's
// drawn floating above its shadow.
// =====================================================================

class Arrow extends Entity {
  // (x, y) = where it starts on the ground and height = how high above
  // that it flies (the archer's bow tip); default: from his feet. x, y is
  // always the arrow's TIP, so its small hitbox circle is at the tip.
  constructor(shooter, angle, x = shooter.x, y = shooter.y, height = CONFIG.PROJECTILE_HEIGHT) {
    super(x, y, 5, "arrow");
    this.damage = shooter.damage;
    this.speed = shooter.data.arrowSpeed;
    this.range = shooter.data.arrowRange;
    this.angle = angle;            // the renderer points the shape this way
    this.vx = Math.cos(angle) * this.speed;
    this.vy = Math.sin(angle) * this.speed;
    this.travelled = 0;
    this.dead = false;

    // Drawing hints for the renderer.
    this.facing = null;
    this.height = height;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.travelled += this.speed * dt;
    const offArena = this.x < -50 || this.x > CONFIG.WORLD_WIDTH + 50 ||
                     this.y < -50 || this.y > CONFIG.WORLD_HEIGHT + 50;
    if (this.travelled >= this.range || offArena) this.dead = true;
  }
}

// ###################################################################
// ### FILE: entities/Pickup.js
// ###################################################################
// =====================================================================
// entities/Pickup.js — a drop lying on the ground: a spell scroll, a
// mana potion or a health potion. Walk over it to collect it.
//
// It bobs gently above its shadow so it stands out, and blinks during
// its last few seconds before it disappears.
// =====================================================================

// kind → which entry in ASSETS draws it
const PICKUP_VISUALS = {
  spell: "pickupSpell",
  mana: "pickupMana",
  heal: "pickupHeal",
};

class Pickup extends Entity {
  // symbolId: for spell scrolls, which symbol it teaches.
  constructor(kind, x, y, lifetime = DROPS.lifetime, symbolId = null) {
    super(x, y, 12, PICKUP_VISUALS[kind]);
    this.kind = kind;            // "spell", "mana" or "heal"
    this.symbolId = symbolId;
    this.timeLeft = lifetime;
    // Scrolls show which symbol they teach, e.g. "SCROLL: ICE".
    if (symbolId) this.label = "SCROLL: " + (ELEMENTS[symbolId] || MODIFIERS[symbolId]).name.toUpperCase();
    this.age = 0;
    this.dead = false;
    this.facing = null;          // no facing arrow
    this.height = 12;            // floats a little above the ground
  }

  update(dt) {
    this.age += dt;
    this.timeLeft -= dt;
    this.height = 12 + Math.sin(this.age * 4) * 4; // gentle bob
    if (this.timeLeft <= 0) this.dead = true;
  }

  // True during the last 3 seconds, on alternating moments (for blinking).
  get blinkingOff() {
    return this.timeLeft < 3 && Math.floor(this.timeLeft * 6) % 2 === 0;
  }
}

// ###################################################################
// ### FILE: entities/Effects.js
// ###################################################################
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

// ###################################################################
// ### FILE: spells/BookArt.js
// ###################################################################
// =====================================================================
// spells/BookArt.js — the spell book's pictures: loading, placing and
// drawing them, and answering "is this point on the drawable page?".
//
// The book picture (718 x 344 "book pixels") is centred on screen and
// scaled to CONFIG.BOOK_HEIGHT_FRACTION of the screen height. Every
// other picture is placed in those same book pixels, so they all move
// and scale together.
//
// To test whether a point is on something, we look at the ALPHA
// (see-through-ness) of that picture's pixel under the point: 0 = clear,
// 255 = solid. That's why clicks follow the drawn shape exactly, not a
// rectangle around it.
// =====================================================================

class BookArt {
  // Load every picture and the font. Call once, with "await", in setup().
  async load() {
    this.book = await loadImage(BOOK_ART.book);
    this.drawArea = await loadImage(BOOK_ART.drawArea);
    this.tools = {};
    for (const [name, path] of Object.entries(BOOK_ART.tools)) {
      this.tools[name] = await loadImage(path);
    }
    // The font: your file first; if it's missing (e.g. a copy of the game
    // uploaded without it), the same font from a public font server; if
    // that can't be reached either, a plain built-in font.
    this.font = "monospace";
    for (const path of [BOOK_ART.font, BOOK_ART.fontOnline]) {
      try {
        this.font = await loadFont(path);
        break;
      } catch (err) {
        console.warn("Couldn't load the book font from " + path);
      }
    }
    this.symbols = {};
    for (const [id, path] of Object.entries(BOOK_ART.symbols)) {
      this.symbols[id] = await loadImage(path);
    }
    // Each symbol's solid part (its picture has see-through margins), so
    // it can be centred on its slot exactly.
    this.symbolBoxes = {};
    this.symbolsBlue = {};
    this.symbolsTrace = {}; // the tutorial's trace outlines (symbol ink colour)
    for (const [id, img] of Object.entries(this.symbols)) {
      const mask = this.alphaOf(img);
      this.symbolBoxes[id] = this.boxOf(mask);
      // A blue copy, for when you've drawn this symbol on the page.
      this.symbolsBlue[id] = this.stencil(mask, CONFIG.BOOK_SYMBOL_HIGHLIGHT);
      this.symbolsTrace[id] = this.stencil(mask, CONFIG.BOOK_INK_SYMBOL);
    }

    // Keep the alpha of the drawable-area picture, so isDrawable() can
    // look it up quickly, and find the rectangle around its white part.
    this.drawMask = this.alphaOf(this.drawArea);
    this.pageBox = this.boxOf(this.drawMask);
    // The rectangle around everything solid (the book plus the tools), so
    // the empty margins of book.png don't count when fitting it on screen.
    this.toolMasks = {};
    let box = this.boxOf(this.alphaOf(this.book));
    for (const [name, img] of Object.entries(this.tools)) {
      this.toolMasks[name] = this.alphaOf(img);
      const b = this.boxOf(this.toolMasks[name]);
      const at = CONFIG.BOOK_TOOLS[name];
      box = this.unionOf(box, { x: at.x + b.x, y: at.y + b.y, w: b.w, h: b.h });
    }
    this.contentBox = box;

    // The highlight outline for each pot, made once from its alpha.
    this.outlines = {
      potSymbol: this.makeOutline(this.toolMasks.potSymbol),
      potConnect: this.makeOutline(this.toolMasks.potConnect),
    };
    this.layout();
  }

  // A picture's alpha values as a plain list: alpha of pixel (x, y) is
  // alpha[y * width + x]. (p5's pixels list holds R, G, B, A for each
  // pixel in turn, so alpha is every 4th number.)
  alphaOf(img) {
    img.loadPixels();
    const w = img.width, h = img.height;
    // d = real pixels per image pixel (1 for a loaded PNG).
    const d = img.pixelDensity ? img.pixelDensity() : 1;
    const alpha = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = ((y * d) * (w * d) + x * d) * 4;
        alpha[y * w + x] = img.pixels[i + 3];
      }
    }
    return { w, h, alpha };
  }

  // The rectangle (book pixels) around a mask's solid part.
  boxOf(mask) {
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let y = 0; y < mask.h; y++) {
      for (let x = 0; x < mask.w; x++) {
        if (mask.alpha[y * mask.w + x] < 128) continue;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    }
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  // A picture of an outline around a mask's solid part: every see-through
  // pixel within BOOK_HIGHLIGHT_THICKNESS of a solid one is coloured.
  // It's thickness pixels bigger on every side than the mask.
  makeOutline(mask) {
    const t = CONFIG.BOOK_HIGHLIGHT_THICKNESS;
    const c = CONFIG.BOOK_HIGHLIGHT_COLOR;
    const w = mask.w + 2 * t, h = mask.h + 2 * t;
    const solid = (x, y) => x >= 0 && y >= 0 && x < mask.w && y < mask.h && mask.alpha[y * mask.w + x] >= 128;
    const img = createImage(w, h);
    img.loadPixels();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const mx = x - t, my = y - t; // the same spot in the mask
        if (solid(mx, my)) continue;
        let near = false;
        for (let dy = -t; dy <= t && !near; dy++) {
          for (let dx = -t; dx <= t && !near; dx++) {
            if (dx * dx + dy * dy <= t * t + t && solid(mx + dx, my + dy)) near = true;
          }
        }
        if (!near) continue;
        const i = (y * w + x) * 4;
        img.pixels[i] = c[0]; img.pixels[i + 1] = c[1]; img.pixels[i + 2] = c[2]; img.pixels[i + 3] = 255;
      }
    }
    img.updatePixels();
    return img;
  }

  // Recolour by STENCIL: a new picture where every pixel is colour c,
  // with the see-through-ness (alpha) copied from the mask. So the shape
  // is exactly the original's, in a solid new colour (unlike tint(),
  // which multiplies colours and would darken or muddy them).
  stencil(mask, c) {
    const img = createImage(mask.w, mask.h);
    img.loadPixels();
    for (let i = 0; i < mask.w * mask.h; i++) {
      img.pixels[i * 4] = c[0];
      img.pixels[i * 4 + 1] = c[1];
      img.pixels[i * 4 + 2] = c[2];
      img.pixels[i * 4 + 3] = mask.alpha[i];
    }
    img.updatePixels();
    return img;
  }

  // Which tool (if any) is under this screen point? Checks the alpha of
  // each tool's own picture, so only its drawn shape counts.
  // shown(name): optional test, false = that tool is hidden (tutorial).
  toolAt(gx, gy, shown = null) {
    const b = this.toBook(gx, gy);
    for (const [name, mask] of Object.entries(this.toolMasks)) {
      if (shown && !shown(name)) continue;
      const at = CONFIG.BOOK_TOOLS[name];
      if (this.alphaAt(mask, b.x, b.y, at.x, at.y) >= 128) return name;
    }
    return null;
  }

  // The smallest rectangle holding both rectangles a and b.
  unionOf(a, b) {
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    return {
      x, y,
      w: Math.max(a.x + a.w, b.x + b.w) - x,
      h: Math.max(a.y + a.h, b.y + b.h) - y,
    };
  }

  // Work out the book's scale and position for the current screen size,
  // so the solid part (contentBox) is centred and fills
  // BOOK_HEIGHT_FRACTION of the height. Call whenever the window changes.
  //
  // The scale is then rounded so each book pixel is a WHOLE number of
  // real screen pixels (2, 3, 4...), and the position lands on a real
  // pixel. Together with drawing the art without smoothing, every art
  // pixel comes out as an equal, sharp square. (So the book's size moves
  // in small steps as the window changes, staying close to the fraction.)
  layout() {
    const c = this.contentBox;
    const wanted = CONFIG.BOOK_HEIGHT_FRACTION * CONFIG.GAME_HEIGHT / c.h;
    const widest = CONFIG.BOOK_WIDTH_FRACTION * CONFIG.GAME_WIDTH / c.w;
    const k = this.realPixels();
    let n = Math.max(1, Math.round(Math.min(wanted, widest) * k)); // real px per book px
    if (n > 1 && n / k > widest) n--; // rounding up mustn't overflow the width
    this.scale = n / k;
    // x, y = where book pixel (0, 0) lands on screen.
    this.x = this.snap((CONFIG.GAME_WIDTH - c.w * this.scale) / 2 - c.x * this.scale);
    this.y = this.snap((CONFIG.GAME_HEIGHT - c.h * this.scale) / 2 - c.y * this.scale);
  }

  // Screen units → book pixels, and back.
  toBook(gx, gy) {
    return { x: (gx - this.x) / this.scale, y: (gy - this.y) / this.scale };
  }
  toScreen(bx, by) {
    return { x: this.x + bx * this.scale, y: this.y + by * this.scale };
  }

  // The drawable page's rectangle in screen units (where the spell
  // canvas puts its strokes).
  pageRect() {
    const b = this.pageBox;
    const p = this.toScreen(b.x, b.y);
    return { x: p.x, y: p.y, w: b.w * this.scale, h: b.h * this.scale };
  }

  // Alpha of a mask at book pixel (bx, by); ox, oy = where the mask's
  // top-left corner sits on the book. Outside the picture = 0.
  alphaAt(mask, bx, by, ox = 0, oy = 0) {
    const x = Math.floor(bx - ox), y = Math.floor(by - oy);
    if (x < 0 || y < 0 || x >= mask.w || y >= mask.h) return 0;
    return mask.alpha[y * mask.w + x];
  }

  // Is this screen point on the drawable part of the right page?
  isDrawable(gx, gy) {
    const b = this.toBook(gx, gy);
    return this.alphaAt(this.drawMask, b.x, b.y) >= 128;
  }

  // Real screen pixels per screen unit (the game's zoom x the screen's
  // pixel density, e.g. 2 on a Retina screen).
  realPixels() {
    return gameScreen.scale * pixelDensity();
  }

  // A crisp text size (screen units) near CONFIG.BOOK_TEXT_SIZES[name]
  // (book pixels, so it scales with the book; "hint" = the corner hint's
  // fixed size): one that makes each font pixel a whole number of real
  // pixels.
  fontSize(name) {
    const wanted = name === "hint" ? CONFIG.BOOK_HINT_TEXT_SIZE : CONFIG.BOOK_TEXT_SIZES[name] * this.scale;
    const k = this.realPixels();
    const fontPixel = Math.max(1, Math.round(wanted * CONFIG.BOOK_FONT_PIXEL * k)); // real pixels
    return fontPixel / (CONFIG.BOOK_FONT_PIXEL * k);
  }

  // Round a position to a whole real pixel, so the font's pixels line up
  // with the screen's (otherwise they'd fall between pixels and blur).
  snap(v) {
    const k = this.realPixels();
    return Math.round(v * k) / k;
  }

  // Draw the book, the tools and their labels (in screen units).
  // activePot: "potSymbol" or "potConnect", the pot to outline.
  // shown(name): optional test, false = don't draw that tool (tutorial).
  // glow: tool names the tutorial highlights (outlined, pulsing bigger).
  draw(activePot, shown = null, glow = []) {
    const isShown = (name) => !shown || shown(name);
    const s = this.scale;
    // No smoothing: each art pixel is stretched into a sharp square.
    drawingContext.imageSmoothingEnabled = false;
    image(this.book, this.x, this.y, this.book.width * s, this.book.height * s);

    // The active pot's outline (behind the pot; pixels kept square).
    const outline = this.outlines[activePot];
    if (outline && isShown(activePot)) {
      const t = CONFIG.BOOK_HIGHLIGHT_THICKNESS;
      const at = CONFIG.BOOK_TOOLS[activePot];
      const p = this.toScreen(at.x - t, at.y - t);
      image(outline, p.x, p.y, outline.width * s, outline.height * s);
    }
    for (const [name, img] of Object.entries(this.tools)) {
      if (!isShown(name)) continue;
      const at = CONFIG.BOOK_TOOLS[name];
      const p = this.toScreen(at.x, at.y);
      let r = { x: p.x, y: p.y, w: img.width * s, h: img.height * s };
      if (glow.includes(name)) {
        r = hud.grow(r.x, r.y, r.w, r.h, hud.pulseScale()); // bigger, around its middle
        hud.outlineImage(img, r.x, r.y, r.w, r.h);
        drawingContext.imageSmoothingEnabled = false;
      }
      image(img, r.x, r.y, r.w, r.h);
    }
    drawingContext.imageSmoothingEnabled = true; // back to normal

    // The words on the tools.
    push();
    textFont(this.font);
    textSize(this.fontSize("label"));
    textAlign(CENTER, CENTER);
    noStroke();
    fill(CONFIG.BOOK_INK);
    for (const [name, label] of Object.entries(CONFIG.BOOK_TOOL_LABELS)) {
      if (!isShown(name)) continue;
      const at = CONFIG.BOOK_TOOLS[name];
      const p = this.toScreen(at.x + label.x, at.y + label.y);
      text(label.text, this.snap(p.x), this.snap(p.y));
    }
    pop();
  }
}

// ###################################################################
// ### FILE: spells/DrawingCanvas.js
// ###################################################################
// =====================================================================
// spells/DrawingCanvas.js — the panel where you draw spells.
//
// It records what you draw as STROKES. A stroke is everything between
// pressing the mouse button and releasing it: a list of points.
//
//   Left-drag          → a SYMBOL stroke (one stroke = one symbol, for now)
//   Shift + left-drag  → a CONNECTING LINE stroke
//
// Points are stored RELATIVE TO THE PANEL'S TOP-LEFT corner, so it
// doesn't matter where the panel sits on screen. Each stroke looks like:
//   { type: "symbol", points: [ {x: 12, y: 40}, {x: 14, y: 42}, ... ] }
//
// It records strokes, asks the SymbolRecognizer what each symbol is
// (snapping recognised ones to clean icons), asks the SpellBuilder to
// build a spell from the drawing, and shows the result live.
//
// This is a "local" UI object: it lives on this computer and isn't part
// of the shared game state. In online co-op, each player has their own
// canvas, and only the finished spell would be sent to the game.
// =====================================================================

class DrawingCanvas {
  // options (all optional) let the template recorder reuse this class:
  //   x, y, w, h       panel position and size (default: centred spell panel)
  //   title            text in the top-left corner
  //   showHelp         draw the key help along the bottom
  //   allowConnectors  false = Shift+drag draws a normal symbol stroke
  //   recognizer       a SymbolRecognizer; if given, every symbol stroke
  //                    is recognised as soon as you finish drawing it
  //   buildSpells      true = after every change, try to build a spell
  //                    from the drawing and show the result live
  //   book             a loaded BookArt: draw the spell book around the
  //                    canvas, and only let strokes start on its right page
  constructor(options = {}) {
    this.isOpen = false;
    this.strokes = [];          // finished strokes
    // Book only: symbols it didn't recognise, shown grey for a moment and
    // then faded away (they never become part of the drawing):
    // [{ stroke, time }] (time = seconds since it was drawn).
    this.fadingStrokes = [];
    this.currentStroke = null;  // the stroke being drawn right now (or null)

    // A short message shown at the bottom of the panel ("Undid stroke").
    this.message = "";
    this.messageTimer = 0;      // seconds left to show it

    // Panel size and position (default: centred in the 1280x720 game).
    // "??" means "use the right side if the left side is missing".
    this.w = options.w ?? CONFIG.DRAW_PANEL_WIDTH;
    this.h = options.h ?? CONFIG.DRAW_PANEL_HEIGHT;
    // No position given = keep it centred (see layout()).
    this.autoCentre = options.x === undefined;
    this.x = options.x ?? 0;
    this.y = options.y ?? (CONFIG.GAME_HEIGHT - this.h) / 2;
    this.book = options.book ?? null;
    // The book's chosen pen: "symbol" (blue pot) or "connector" (purple
    // pot). Holding Shift uses the connector pen for as long as it's held.
    this.pen = "symbol";
    // Set when the quill is clicked; sketch.js treats it like Enter.
    this.buildRequested = false;
    // How far each unlocked spell on the left page has faded in (0 to 1),
    // by symbol id. A spell missing here hasn't been shown yet.
    this.listFade = {};
    this.title = options.title ?? "SPELL CANVAS";
    this.showHelp = options.showHelp ?? true;
    this.allowConnectors = options.allowConnectors ?? true;
    this.recognizer = options.recognizer ?? null;
    this.buildSpells = options.buildSpells ?? false;
    // Symbol ids the player has unlocked (null = all). sketch.js keeps
    // this up to date from the player.
    this.unlocked = null;

    // The latest SpellBuilder result (or null when the canvas is empty).
    this.buildResult = null;

    // Height of the area you can draw in. With spell building on, the
    // bottom of the panel is kept free for the spell preview and help.
    this.drawAreaH = this.buildSpells ? this.h - 120 : this.h;
    // With the book, the panel is the right page instead (set by layout()).
    this.layout();

    // Optional function called with each finished stroke. The template
    // recorder uses this to grab strokes as they're drawn.
    this.onStrokeFinished = null;
  }

  // ---------------- opening / closing ----------------

  toggle() {
    if (this.isOpen) this.hide();
    else this.open();
  }

  // Re-centre (if it's a centred panel). Called when the window changes.
  // The symbol legend sits to its left, so the pair is centred together.
  layout() {
    if (this.book) {
      // The panel = the rectangle around the book's drawable page.
      // (Stroke points stay relative to its top-left, as before.)
      this.book.layout();
      const r = this.book.pageRect();
      this.x = r.x; this.y = r.y; this.w = r.w; this.h = r.h;
      this.drawAreaH = r.h;
      return;
    }
    if (!this.autoCentre) return;
    const legendSpace = this.buildSpells ? 304 : 0;
    this.x = (CONFIG.GAME_WIDTH - this.w + legendSpace) / 2;
  }

  // Opening always starts with a BLANK canvas.
  open() {
    this.isOpen = true;
    this.fadingStrokes = [];
    this.pen = "symbol"; // every opening starts with the blue pot
    this.buildRequested = false;
    this.strokes = [];
    this.currentStroke = null;
    this.refreshSpell();
  }

  // Close the canvas. (The drawing is wiped next time it opens.)
  hide() {
    this.finishStroke();
    this.isOpen = false;
  }

  // Close AND throw the drawing away.
  cancel() {
    this.currentStroke = null;
    this.strokes = [];
    this.isOpen = false;
    this.refreshSpell();
  }

  // ---------------- editing ----------------

  undo() {
    if (this.strokes.length === 0) {
      this.showMessage("Nothing to undo");
      return;
    }
    // pop() removes the LAST item of a list.
    const removed = this.strokes.pop();
    this.showMessage("Removed last " + (removed.type === "symbol" ? "symbol" : "connecting line"));
    this.refreshSpell();
  }

  // quiet = true: no "Canvas cleared" message (the tutorial uses this).
  clear(quiet = false) {
    this.strokes = [];
    this.fadingStrokes = [];
    this.currentStroke = null;
    if (!quiet) this.showMessage("Canvas cleared");
    this.refreshSpell();
  }

  // Re-build the spell from the current drawing (cheap, so we simply
  // redo it after every change).
  refreshSpell() {
    if (!this.buildSpells) return;
    this.buildResult = this.strokes.length > 0 ? SpellBuilder.build(this.getDrawing(), this.unlocked) : null;
  }

  showMessage(text) {
    this.message = text;
    this.messageTimer = 2.5; // seconds
  }

  // Everything needed later to recognise and build the spell.
  // (filter() keeps only the items where the test is true.)
  getDrawing() {
    return {
      symbols: this.strokes.filter((s) => s.type === "symbol"),
      connectors: this.strokes.filter((s) => s.type === "connector"),
    };
  }

  // ---------------- mouse handling ----------------

  // Called with each mouse event from the InputManager.
  // ev = { type: "down" | "move" | "up", x, y, shift } in WINDOW pixels.
  handlePointer(ev, gameScreen) {
    // Window pixels → game coordinates → panel coordinates.
    const g = gameScreen.toGame(ev.x, ev.y);
    const px = g.x - this.x;
    const py = g.y - this.y;

    if (ev.type === "down" && this.book) {
      // A click on a tool does what that tool's key does.
      const tool = this.toolAt(g.x, g.y);
      if (tool) {
        this.useTool(tool);
        return;
      }
    }

    if (ev.type === "down") {
      // Only start a stroke if the click is inside the panel (with the
      // book: on the white part of draw_area.png).
      if (this.book ? !this.book.isDrawable(g.x, g.y) : !this.isInsidePanel(px, py)) return;
      if (this.strokes.length >= CONFIG.MAX_STROKES) {
        this.showMessage("Too many strokes — undo or clear first");
        return;
      }
      const connector = (ev.shift || this.pen === "connector") && this.toolAllowed("potConnect");
      this.currentStroke = {
        type: (connector && this.allowConnectors) ? "connector" : "symbol",
        points: [{ x: px, y: py }],
        length: 0, // total distance travelled, in pixels
      };
    } else if (ev.type === "move") {
      this.addPoint(px, py);
    } else if (ev.type === "up") {
      this.addPoint(px, py);
      this.finishStroke();
    }
  }

  // The book's tools: each does the same as its key.
  // ---------------- tutorial guides ----------------

  // The recognised symbol stroke with this id on the page (or null).
  strokeOf(id) {
    return this.strokes.find((s) => s.type === "symbol" && s.recognized && s.recognized.id === id) || null;
  }

  // Faint outlines of the symbols this tutorial step asks for (from the
  // book's symbol pictures, in the symbol ink colour). One symbol: in the
  // middle of the page; two: side by side. Each one disappears once
  // that symbol is drawn and recognised. Drawn in page units.
  drawTrace() {
    const ids = this.limits && this.limits.trace;
    if (!ids || ids.length === 0) return;
    const T = TUTORIAL, book = this.book;
    const xs = ids.length === 1 ? [0.5] : T.traceTwoX;
    ids.forEach((id, i) => {
      const img = book.symbolsTrace[id];
      if (!img || this.strokeOf(id)) return; // drawn already: gone
      const box = book.symbolBoxes[id];
      // As big as allowed (traceHeight tall, and no wider than its share
      // of the page), rounded DOWN to a whole number of book pixels per
      // art pixel (keeps the pixels square and even).
      const maxW = this.w * (ids.length === 1 ? T.traceOneWidth : T.traceTwoWidth);
      const wanted = Math.min((this.h * T.traceHeight) / box.h, maxW / box.w) / book.scale;
      const s = Math.max(1, Math.floor(wanted)) * book.scale;
      const cx = this.w * xs[i % xs.length], cy = this.h * T.traceY;
      const x = book.snap(cx - (box.x + box.w / 2) * s), y = book.snap(cy - (box.y + box.h / 2) * s);
      drawingContext.save();
      drawingContext.globalAlpha = T.traceOpacity;
      drawingContext.imageSmoothingEnabled = false;
      image(img, x, y, img.width * s, img.height * s);
      drawingContext.restore();
    });
  }

  // A faint dotted line (connecting ink purple) between the two symbols
  // the step wants linked, from edge to edge of where they were drawn.
  // Square dots, like the ink's pixels.
  drawGuideLine() {
    const ids = this.limits && this.limits.guideLine;
    if (!ids || ids.length < 2) return;
    const a = this.strokeOf(ids[0]), b = this.strokeOf(ids[1]);
    if (!a || !b || !a.icon || !b.icon) return;
    const A = a.icon, B = b.icon;
    const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy);
    const from = A.r, to = len - B.r; // start and end, outside each symbol
    if (to - from < 4) return;
    const T = TUTORIAL;
    const size = CONFIG.BOOK_INK_THICKNESS * CONFIG.BOOK_INK_PIXEL * this.book.scale;
    const c = CONFIG.BOOK_INK_CONNECT;
    noStroke();
    fill(c[0], c[1], c[2], 255 * T.guideOpacity);
    for (let d = from; d <= to; d += T.guideDotGap) {
      const x = A.x + (dx / len) * d, y = A.y + (dy / len) * d;
      rect(this.book.snap(x - size / 2), this.book.snap(y - size / 2), size, size);
    }
  }

  // ---------------- tutorial limits ----------------
  // this.limits (set by sketch.js every frame from the tutorial, or null):
  //   { tools: [book tool names] or null, spells: [...] or null, glow: [...] }
  // A tool that isn't allowed is hidden and does nothing (its key too).

  toolAllowed(name) {
    return !this.limits || !this.limits.tools || this.limits.tools.includes(name);
  }

  // The (allowed) tool under this screen point, or null.
  toolAt(gx, gy) {
    return this.book ? this.book.toolAt(gx, gy, (name) => this.toolAllowed(name)) : null;
  }

  useTool(tool) {
    if (tool === "potSymbol") this.pen = "symbol";
    else if (tool === "potConnect") this.pen = "connector";
    else if (tool === "hourglass") { this.undo(); this.undoUsed = true; }  // = Backspace
    else if (tool === "pageClear") { this.clear(); this.undoUsed = true; } // = C
    // (undoUsed tells the tutorial that undo / clear was used; sketch.js resets it.)
    else if (tool === "quill") this.buildRequested = true; // = Enter
  }

  // True once after the quill is clicked (then resets).
  takeBuildRequest() {
    const asked = this.buildRequested;
    this.buildRequested = false;
    return asked;
  }

  isInsidePanel(px, py) {
    return px >= 0 && px <= this.w && py >= 0 && py <= this.drawAreaH;
  }

  addPoint(px, py) {
    const stroke = this.currentStroke;
    if (!stroke) return; // not drawing right now

    // Keep the point inside the panel even if the mouse wanders out.
    px = constrain(px, 0, this.w);
    py = constrain(py, 0, this.drawAreaH);

    // Skip points that are almost on top of the previous one. The
    // browser sends LOTS of mouse events; most add nothing to the shape.
    const last = stroke.points[stroke.points.length - 1];
    const gap = dist(last.x, last.y, px, py); // p5 distance function
    if (gap < CONFIG.STROKE_MIN_POINT_GAP) return;

    if (stroke.points.length >= CONFIG.STROKE_MAX_POINTS) return;

    stroke.points.push({ x: px, y: py });
    stroke.length += gap;
  }

  finishStroke() {
    const stroke = this.currentStroke;
    if (!stroke) return;
    this.currentStroke = null;

    // A tiny stroke is almost certainly an accidental click: ignore it.
    if (stroke.length < CONFIG.STROKE_MIN_LENGTH) return;

    // Recognise symbol strokes straight away, so you get instant feedback.
    // (Recognition happens once per stroke, never every frame, so it
    // doesn't cost frame rate.)
    if (stroke.type === "symbol" && this.recognizer) {
      stroke.recognized = this.recognizer.recognize(stroke.points);
      // Recognised → SNAP it to a clean icon where you drew it.
      if (stroke.recognized.id) stroke.icon = this.makeIcon(stroke);
      if (!stroke.recognized.id) {
        // (The exact reason is in stroke.recognized.reason; the recorder's
        // TEST mode shows it.)
        this.showMessage(this.limits && this.limits.tryAgain
          ? this.limits.tryAgain // (tutorial: short and simple)
          : "Unknown symbol. Try again, or record more templates (title → T).");
        // In the book it turns grey, then fades away: it isn't kept.
        if (this.book) {
          this.fadingStrokes.push({ stroke, time: 0 });
          return;
        }
      } else if (this.book && this.unlocked && !this.unlocked.includes(stroke.recognized.id)) {
        // Recognised, but a spell you haven't found yet: in the book it
        // fades away too (and stays blank on the left page).
        this.showMessage(this.limits && this.limits.tryAgain ? this.limits.tryAgain : "You haven't found that spell yet.");
        this.fadingStrokes.push({ stroke, time: 0 });
        return;
      }
    }

    this.strokes.push(stroke);
    this.refreshSpell();
    if (this.onStrokeFinished) this.onStrokeFinished(stroke);
  }

  // The icon a recognised symbol snaps to: a round-cornered tile centred
  // where you drew, about the size you drew it (within limits).
  makeIcon(stroke) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of stroke.points) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    const size = Math.max(maxX - minX, maxY - minY) / 2;
    return {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
      r: constrain(size, CONFIG.ICON_MIN_RADIUS, CONFIG.ICON_MAX_RADIUS),
    };
  }

  // A short name for a recognised stroke, e.g. "FIRE 91%" or "UNKNOWN".
  strokeLabel(stroke) {
    const r = stroke.recognized;
    if (!r) return "SYMBOL";
    if (!r.id) return "UNKNOWN SYMBOL";
    const sym = this.recognizer.getSymbol(r.id);
    return sym.name.toUpperCase() + " " + Math.round(r.score * 100) + "%";
  }

  // ---------------- per-frame ----------------

  update(dt) {
    if (this.messageTimer > 0) this.messageTimer -= dt;
    // Unrecognised symbols: age them, drop the ones that have faded out.
    for (const f of this.fadingStrokes) f.time += dt;
    this.fadingStrokes = this.fadingStrokes.filter((f) => f.time < CONFIG.BOOK_UNKNOWN_SHOW + CONFIG.BOOK_UNKNOWN_FADE);
    // Newly unlocked spells fade in on the left page (only while the book
    // is open, so you actually see it happen).
    if (this.isOpen) {
      for (const id of Object.keys(this.listFade)) {
        this.listFade[id] = Math.min(1, this.listFade[id] + dt / CONFIG.BOOK_UNLOCK_FADE_TIME);
      }
    }
  }

  // Draws the panel. Call it inside gameScreen.beginGame()/endGame().
  // shiftHeld: is Shift held right now (to show which "pen" you're using)
  // timeSlowed: is the world currently slowed down because of drawing
  draw(shiftHeld, timeSlowed) {
    if (!this.isOpen) return;
    if (this.book) {
      this.drawBook(shiftHeld, timeSlowed);
      return;
    }

    push();
    translate(this.x, this.y); // from here on, (0,0) = panel's top-left

    // Panel background and border. Solid, so the world behind it can't be
    // mistaken for part of your drawing. (The world stays visible around it.)
    fill(235);
    stroke(30);
    strokeWeight(3);
    rect(0, 0, this.w, this.h, 8); // last number = rounded corners

    // Title.
    noStroke();
    fill(30);
    textAlign(LEFT, TOP);
    textSize(18);
    text(this.title, 12, 10);

    // Which pen is active.
    if (this.allowConnectors) {
      textAlign(RIGHT, TOP);
      textSize(14);
      text(shiftHeld ? "PEN: CONNECTING LINE (Shift)" : "PEN: SYMBOL", this.w - 12, 12);
    }

    if (timeSlowed) {
      fill(80);
      textAlign(CENTER, TOP);
      text("TIME SLOWED", this.w / 2, 12);
    }

    this.drawStrokes();

    if (this.buildSpells) this.drawSpellPreview();

    // Help text along the bottom.
    if (this.showHelp) {
      noStroke();
      fill(70);
      textAlign(CENTER, BOTTOM);
      textSize(13);
      text("Drag = symbol    Shift+drag = connecting line    Backspace = undo    C = clear",
        this.w / 2, this.h - 26);
      text("Enter = confirm spell    Q or Esc = close    (the canvas starts blank each time)",
        this.w / 2, this.h - 8);
    }

    // Temporary message, if any (just under the title).
    if (this.messageTimer > 0) {
      noStroke();
      fill(30);
      textAlign(CENTER, TOP);
      textSize(14);
      text(this.message, this.w / 2, 36);
    }

    // The symbol legend, to the left of the panel.
    if (this.buildSpells && this.recognizer) this.drawLegend();

    pop();
  }

  // The spell book version: the book and tools, the strokes on the right
  // page, and the spell preview in a strip under the book.
  drawBook(shiftHeld, timeSlowed) {
    const book = this.book;
    push();
    // The pot being used gets the outline (Shift = the purple one).
    const connectorPen = (shiftHeld || this.pen === "connector") && this.toolAllowed("potConnect");
    book.draw(connectorPen ? "potConnect" : "potSymbol", (name) => this.toolAllowed(name),
      this.limits ? this.limits.glow : []);
    textFont(book.font); // every bit of text in the book uses Pixelify Sans
    this.drawSpellList();
    this.drawControlsHint();

    push();
    translate(this.x, this.y); // (0,0) = top-left of the drawable page
    this.drawTrace();      // tutorial: faint symbols to trace over (under the ink)
    this.drawInk();
    this.drawGuideLine();  // tutorial: dotted line showing what to connect
    // Temporary message, if any, across the top of the page.
    if (this.messageTimer > 0) {
      noStroke();
      fill(CONFIG.BOOK_INK);
      textAlign(CENTER, TOP);
      textSize(book.fontSize("small"));
      // (22 down: the page's top edge curves, so the very top isn't paper.)
      text(this.message, 8, 22, this.w - 16); // wraps inside the page
    }
    pop();

    // The spell preview hint: a small dark box in the bottom-left corner.
    this.drawHint(timeSlowed);
    pop();
  }

  // ---------------- the left page: spell list ----------------

  // ELEMENTS then MODIFIERS, each spell in its own slot: symbol, name,
  // mana cost and description. A locked spell's slot is left completely
  // blank, so you can see something is missing.
  drawSpellList() {
    const book = this.book;
    const L = CONFIG.BOOK_SPELL_LIST;
    const textW = (L.rightX - L.textX) * book.scale;
    // Symbols recognised on the right page right now: those turn blue.
    // (Worked out from the strokes each frame, so undo, clear and closing
    // the book put them back automatically.)
    const drawn = new Set();
    for (const s of this.strokes) {
      if (s.type === "symbol" && s.recognized && s.recognized.id) drawn.add(s.recognized.id);
    }
    let lastKind = null;
    for (const sym of this.recognizer.symbols) {
      // Section heading when the kind changes.
      if (sym.kind !== lastKind) {
        lastKind = sym.kind;
        const h = book.toScreen(L.headingX, L.headings[sym.kind]);
        noStroke();
        fill(CONFIG.BOOK_INK_SOFT);
        textAlign(LEFT, CENTER);
        textSize(book.fontSize("heading"));
        text(sym.kind === "element" ? "ELEMENTS" : "MODIFIERS", book.snap(h.x), book.snap(h.y));
      }

      const id = sym.id;
      const known = !this.unlocked || this.unlocked.includes(id);
      if (!known) {
        delete this.listFade[id]; // locked again (new run): fade in next time
        continue;                 // blank slot
      }
      // First time we show it: starting spells appear at once, others
      // (unlocked from a drop) fade in.
      if (this.listFade[id] === undefined) {
        this.listFade[id] = CONFIG.STARTING_SYMBOLS.includes(id) ? 1 : 0;
      }

      drawingContext.globalAlpha = this.listFade[id];
      this.drawSpellSlot(sym, textW, drawn.has(id));
      drawingContext.globalAlpha = 1;
    }
  }

  // One known spell's slot. drawn = it's on the right page (blue symbol).
  drawSpellSlot(sym, textW, drawn) {
    const book = this.book;
    const L = CONFIG.BOOK_SPELL_LIST;
    const rowY = L.rows[sym.id];
    const data = sym.kind === "element" ? ELEMENTS[sym.id] : MODIFIERS[sym.id];

    // The symbol picture, centred on its slot, pixels kept square.
    const img = (drawn ? book.symbolsBlue : book.symbols)[sym.id];
    if (img) {
      const b = book.symbolBoxes[sym.id];
      const p = book.toScreen(L.symbolX - (b.x + b.w / 2), rowY - (b.y + b.h / 2));
      drawingContext.imageSmoothingEnabled = false;
      image(img, book.snap(p.x), book.snap(p.y), img.width * book.scale, img.height * book.scale);
      drawingContext.imageSmoothingEnabled = true;
    }

    // Name and mana on the first line; for elements, the description
    // under them (modifiers show just their name and cost).
    const nameSize = book.fontSize("normal");
    const smallSize = book.fontSize("small");
    const desc = sym.kind === "element" ? (data.short || "") : "";
    textSize(smallSize);
    const descLines = desc ? Math.max(1, Math.ceil(textWidth(desc) / textW)) : 0;
    const blockH = nameSize + (desc ? 2 + descLines * (smallSize + 2) : 0);
    const left = book.toScreen(L.textX, rowY);
    const right = book.toScreen(L.rightX, rowY);
    const top = book.snap(left.y - blockH / 2);
    const x = book.snap(left.x);

    noStroke();
    fill(CONFIG.BOOK_INK);
    textAlign(LEFT, TOP);
    textSize(nameSize);
    text(data.name.toUpperCase(), x, top);
    fill(CONFIG.BOOK_INK_SOFT);
    textAlign(RIGHT, TOP);
    textSize(smallSize);
    const mana = sym.kind === "element" ? data.baseCost + " mana" : "+" + data.cost + " mana";
    text(mana, book.snap(right.x), book.snap(top + (nameSize - smallSize)));
    if (desc) {
      textAlign(LEFT, TOP);
      text(desc, x, book.snap(top + nameSize + 2), textW); // wraps inside textW
    }
  }

  // The short controls hint along the bottom of the right page.
  drawControlsHint() {
    const book = this.book;
    const H = CONFIG.BOOK_CONTROLS_HINT;
    noStroke();
    fill(CONFIG.BOOK_INK_SOFT);
    textAlign(CENTER, CENTER);
    textSize(book.fontSize("heading"));
    for (const line of H.lines) {
      const p = book.toScreen(H.x, line.y);
      text(line.text, book.snap(p.x), book.snap(p.y));
    }
  }

  // The hint box's lines, sized to fit them, in the bottom-left corner.
  drawHint(timeSlowed) {
    const book = this.book;
    const lines = this.previewLines();
    if (timeSlowed) lines.push({ text: "TIME SLOWED", main: false });
    const size = book.fontSize("hint");
    const lineH = size + 4;
    const pad = 8;
    textSize(size);
    let w = 0;
    for (const l of lines) w = Math.max(w, textWidth(l.text));
    w = Math.min(w + pad * 2, CONFIG.GAME_WIDTH - 2 * CONFIG.BOOK_PREVIEW_MARGIN);
    const h = lines.length * lineH + pad * 2 - 4;
    const x = book.snap(CONFIG.BOOK_PREVIEW_MARGIN);
    const y = book.snap(CONFIG.GAME_HEIGHT - CONFIG.BOOK_PREVIEW_MARGIN - h);
    // White text with a black outline (no box behind it).
    textAlign(LEFT, TOP);
    lines.forEach((l, i) => {
      noFill();
      stroke(0);
      strokeWeight(Math.max(2, size * 0.2));
      strokeJoin(ROUND);
      text(l.text, x + pad, book.snap(y + pad + i * lineH));
      noStroke();
      fill(l.main ? 255 : 225);
      text(l.text, x + pad, book.snap(y + pad + i * lineH));
    });
  }

  // The spell preview as lines of text: { text, main } (main = the
  // first, brighter line). Same wording as the plain panel's preview.
  previewLines() {
    const r = this.buildResult;
    const lines = [];
    if (!r) {
      lines.push({ text: "Draw an element symbol, add modifiers, and connect them with Shift+drag lines.", main: false });
      return lines;
    }
    if (r.ok) {
      lines.push({ text: "SPELL: " + r.spell.name + "   —   " + r.spell.cost + " mana  (" +
        SpellBuilder.quickCost(r.spell) + " when quick-cast)", main: true });
      lines.push({ text: SpellBuilder.describeStats(r.spell), main: false });
    } else {
      lines.push({ text: "CAN'T CAST: " + r.errors[0], main: true });
      if (r.errors.length > 1) lines.push({ text: r.errors.slice(1).join("  •  "), main: false });
    }
    if (r.warnings.length > 0) lines.push({ text: "Note: " + r.warnings.join("  •  "), main: false });
    return lines;
  }

  // ---------------- the book's pixel ink ----------------

  // The book version of drawStrokes(). Two differences:
  //  1. Every stroke stays exactly as you drew it. Recognised symbols are
  //     NOT swapped for clean icons, and connecting lines aren't
  //     straightened. (The icon is still worked out, unseen, because the
  //     SpellBuilder uses its area to decide what a line touches.)
  //  2. Strokes are drawn as chunky square pixels, the same size as the
  //     book art's pixels, so they match its style.
  // The pixels are drawn into a small picture (one pixel per ink pixel),
  // which is then stretched up WITHOUT smoothing, so each pixel stays a
  // crisp square.
  drawInk() {
    const r = this.buildResult;
    const ink = this.inkLayer();
    const labels = []; // written as text after the pixels
    let lineNum = 0;
    for (const s of this.strokes) {
      if (s.type === "symbol") {
        const status = r ? r.symbolStatus.get(s) : "used";
        let label = this.strokeLabel(s);
        if (status === "ignored") label += " (IGNORED)";
        if (status === "problem") label = "PROBLEM: " + label;
        if (status === "locked") label = "LOCKED: " + label;
        this.inkStroke(ink, s, status);
        labels.push([s, label, status]);
      } else {
        const status = r ? r.connectorStatus.get(s) : "linked";
        const label = "LINE " + (++lineNum) + (status === "loose" ? " (LOOSE)" : "");
        this.inkStroke(ink, s, status);
        if (r) this.inkLineEnds(ink, s, r.connectorEnds.get(s));
        labels.push([s, label, status]);
      }
    }
    if (this.currentStroke) this.inkStroke(ink, this.currentStroke, "drawing");
    // Unrecognised symbols: grey, then fading out.
    for (const f of this.fadingStrokes) {
      const fade = Math.max(0, f.time - CONFIG.BOOK_UNKNOWN_SHOW) / CONFIG.BOOK_UNKNOWN_FADE;
      const alpha = Math.round(255 * Math.max(0, 1 - fade));
      this.inkPath(ink, f.stroke.points, CONFIG.BOOK_UNKNOWN_INK, CONFIG.BOOK_INK_THICKNESS, false, alpha);
    }

    // Stretch the ink picture over the page, pixels kept square.
    ink.g.updatePixels();
    drawingContext.imageSmoothingEnabled = false;
    image(ink.g, 0, 0, ink.w * ink.px, ink.h * ink.px);
    drawingContext.imageSmoothingEnabled = true;

    for (const [s, label, status] of labels) this.drawStrokeLabel(s, label, status);
  }

  // The (re-used) ink picture, cleared. px = screen units per ink pixel.
  inkLayer() {
    const px = CONFIG.BOOK_INK_PIXEL * this.book.scale;
    const w = Math.ceil(this.w / px), h = Math.ceil(this.h / px);
    if (!this.ink || this.ink.width !== w || this.ink.height !== h) {
      if (this.ink) this.ink.remove();
      this.ink = createGraphics(w, h);
      this.ink.pixelDensity(1); // exactly one real pixel per ink pixel
    }
    this.ink.loadPixels();
    this.ink.pixels.fill(0); // all see-through
    return { g: this.ink, px, w, h };
  }

  // Colour one ink pixel (x, y) with c = [r, g, b].
  inkDot(ink, x, y, c, alpha = 255) {
    if (x < 0 || y < 0 || x >= ink.w || y >= ink.h) return;
    const i = (y * ink.w + x) * 4;
    if (alpha < 255 && ink.g.pixels[i + 3] > alpha) return; // don't fade out other ink
    ink.g.pixels[i] = c[0];
    ink.g.pixels[i + 1] = c[1];
    ink.g.pixels[i + 2] = c[2];
    ink.g.pixels[i + 3] = alpha;
  }

  // One stroke in ink. Same shades as drawStroke(): pale = not part of
  // the spell, thicker = a problem, dashed = a connecting line.
  inkStroke(ink, s, status) {
    const faded = status === "ignored" || status === "loose" || status === "locked";
    let size = CONFIG.BOOK_INK_THICKNESS;
    if (s.type === "symbol" && status === "problem") size += 1;
    const ink0 = s.type === "symbol" ? CONFIG.BOOK_INK_SYMBOL : CONFIG.BOOK_INK_CONNECT;
    // Pale = mixed part of the way toward the paper colour.
    const c = faded ? ink0.map((v, i) => Math.round(lerp(v, CONFIG.BOOK_PAPER[i], CONFIG.BOOK_INK_FADE))) : ink0;
    this.inkPath(ink, s.points, c, size, s.type === "connector");
  }

  // Stamp a size x size square of pixels all along a list of points
  // (in panel units). dashed = leave gaps, like the old dashed lines.
  inkPath(ink, pts, c, size, dashed, alpha = 255) {
    const dash = 8 / ink.px, gap = 6 / ink.px; // in ink pixels
    const half = (size - 1) / 2;
    const stamp = (x, y) => {
      const x0 = Math.floor(x - half), y0 = Math.floor(y - half);
      for (let dy = 0; dy < size; dy++) {
        for (let dx = 0; dx < size; dx++) this.inkDot(ink, x0 + dx, y0 + dy, c, alpha);
      }
    };
    if (pts.length === 1) stamp(pts[0].x / ink.px, pts[0].y / ink.px);
    let along = 0; // distance walked so far (for the dashes)
    for (let i = 1; i < pts.length; i++) {
      const ax = pts[i - 1].x / ink.px, ay = pts[i - 1].y / ink.px;
      const bx = pts[i].x / ink.px, by = pts[i].y / ink.px;
      const len = Math.hypot(bx - ax, by - ay);
      const steps = Math.max(1, Math.ceil(len * 2)); // half-pixel steps
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        if (dashed && (along + len * t) % (dash + gap) >= dash) continue;
        stamp(ax + (bx - ax) * t, ay + (by - ay) * t);
      }
      along += len;
    }
  }

  // A connecting line's two ends: a solid dot = touching a symbol, a
  // ring = touching nothing (like drawLineEnds()).
  inkLineEnds(ink, s, ends) {
    if (!ends) return;
    const pts = [s.points[0], s.points[s.points.length - 1]];
    const r = 4.5 / ink.px; // ink pixels
    for (let i = 0; i < 2; i++) {
      const cx = pts[i].x / ink.px, cy = pts[i].y / ink.px;
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d <= r && (ends[i] || d >= r - 1)) this.inkDot(ink, x, y, CONFIG.BOOK_INK_CONNECT);
        }
      }
    }
  }

  // All finished strokes, then the one being drawn. When spell
  // building is on, each stroke gets a status from the build result,
  // which changes how it's drawn (e.g. greyed out = ignored).
  drawStrokes() {
    const r = this.buildResult;
    let lineNum = 0;
    for (const s of this.strokes) {
      if (s.type === "symbol") {
        const status = r ? r.symbolStatus.get(s) : "used";
        let label = this.strokeLabel(s);
        if (status === "ignored") label += " (IGNORED)";
        if (status === "problem") label = "PROBLEM: " + label;
        if (status === "locked") label = "LOCKED: " + label;
        if (s.icon) this.drawIcon(s, label, status);   // snapped
        else this.drawStroke(s, label, status);        // unrecognised scribble
      } else {
        const status = r ? r.connectorStatus.get(s) : "linked";
        const label = "LINE " + (++lineNum) + (status === "loose" ? " (LOOSE)" : "");
        const targets = r ? r.connectorTargets.get(s) : null;
        if (targets && targets[0] && targets[1] && targets[0].icon && targets[1].icon && status === "linked") {
          this.drawSnappedLine(targets[0].icon, targets[1].icon, label);
        } else {
          this.drawStroke(s, label, status);
          if (r) this.drawLineEnds(s, r.connectorEnds.get(s));
        }
      }
    }
    if (this.currentStroke) this.drawStroke(this.currentStroke, "", "drawing");
  }

  // ---------------- icons, snapped lines, legend ----------------

  // A recognised symbol: a clean tile showing the most typical example
  // of that symbol (from your own recordings), instead of your scribble.
  drawIcon(s, label, status) {
    const faded = status === "ignored" || status === "locked";
    const { x, y, r } = s.icon;
    rectMode(CENTER);
    fill(faded ? 228 : 252);
    stroke(faded ? 175 : 30);
    strokeWeight(status === "problem" || status === "locked" ? 4 : 2);
    rect(x, y, r * 2, r * 2, 8);
    rectMode(CORNER);

    stroke(faded ? 170 : 25);
    strokeWeight(2.5);
    const pad = r * 0.3;
    drawPointsFitted(this.recognizer.representative(s.recognized.id), x - r + pad, y - r + pad, (r - pad) * 2, (r - pad) * 2);

    noStroke();
    fill(faded ? 150 : 30);
    textAlign(CENTER, BOTTOM);
    textSize(11);
    text(label, x, Math.max(y - r - 4, 56));
  }

  // A linked connecting line, straightened: from the edge of one icon to
  // the edge of the other, with a dot at each end.
  drawSnappedLine(a, b, label) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    const x1 = a.x + ux * a.r, y1 = a.y + uy * a.r;
    const x2 = b.x - ux * b.r, y2 = b.y - uy * b.r;

    stroke(90);
    strokeWeight(3);
    drawingContext.setLineDash([8, 6]);
    line(x1, y1, x2, y2);
    drawingContext.setLineDash([]);
    fill(90);
    strokeWeight(2);
    circle(x1, y1, 8);
    circle(x2, y2, 8);

    noStroke();
    fill(90);
    textAlign(CENTER, BOTTOM);
    textSize(10);
    text(label, (x1 + x2) / 2, (y1 + y2) / 2 - 6);
  }

  // A panel to the LEFT of the canvas listing every symbol: its typical
  // drawing, name, cost and what it does.
  drawLegend() {
    const w = 290;
    const lx = -w - 14; // panel coordinates: left of the canvas
    const symbols = this.recognizer.symbols;
    const rowH = Math.min(72, (this.h - 70) / symbols.length);

    fill(235);
    stroke(30);
    strokeWeight(3);
    rect(lx, 0, w, this.h, 8);

    noStroke();
    fill(30);
    textAlign(LEFT, TOP);
    textSize(16);
    text("SYMBOLS", lx + 12, 10);
    textSize(11);
    fill(80);
    text("Draw one ELEMENT + any MODIFIERS, then link them", lx + 12, 30);

    let y = 52;
    let lastKind = null;
    for (const sym of symbols) {
      // A small heading when the kind changes.
      if (sym.kind !== lastKind) {
        fill(110);
        textSize(10);
        textAlign(LEFT, TOP);
        text(sym.kind === "element" ? "ELEMENTS (pick exactly one)" : "MODIFIERS (optional)", lx + 12, y);
        y += 14;
        lastKind = sym.kind;
      }
      const data = sym.kind === "element" ? ELEMENTS[sym.id] : MODIFIERS[sym.id];
      const box = rowH - 16;
      const locked = this.unlocked && !this.unlocked.includes(sym.id);

      // The symbol's typical drawing in a small tile.
      fill(locked ? 215 : 252);
      stroke(locked ? 150 : 30);
      strokeWeight(1.5);
      rect(lx + 12, y, box, box, 6);
      const rep = this.recognizer.representative(sym.id);
      if (rep) {
        stroke(locked ? 160 : 25);
        strokeWeight(2);
        drawPointsFitted(rep, lx + 18, y + 6, box - 12, box - 12);
      } else {
        noStroke();
        fill(130);
        textAlign(CENTER, CENTER);
        textSize(9);
        text("not\nrecorded", lx + 12 + box / 2, y + box / 2);
      }

      // Name, cost, short description.
      noStroke();
      fill(locked ? 140 : 25);
      textAlign(LEFT, TOP);
      textSize(14);
      text(data.name.toUpperCase(), lx + box + 22, y + 2);
      textAlign(RIGHT, TOP);
      textSize(11);
      fill(locked ? 110 : 70);
      text(locked ? "LOCKED" : (sym.kind === "element" ? data.baseCost + " mana" : "+" + data.cost + " mana"),
        lx + w - 12, y + 4);
      textAlign(LEFT, TOP);
      text(data.short || "", lx + box + 22, y + 22, w - box - 34); // wraps inside that width
      y += rowH;
    }
  }

  // The box at the bottom of the panel describing the spell so far.
  drawSpellPreview() {
    const top = this.drawAreaH;
    const r = this.buildResult;

    // A line separating the drawing area from the preview.
    stroke(150);
    strokeWeight(1);
    line(12, top, this.w - 12, top);

    noStroke();
    textAlign(LEFT, TOP);
    let y = top + 8;
    const line1 = (str) => { fill(20); textSize(16); text(str, 14, y); y += 22; };
    const lineSmall = (str) => { fill(70); textSize(13); text(str, 14, y); y += 18; };

    if (!r) {
      lineSmall("Draw an element symbol, add modifiers, and connect them with Shift+drag lines.");
      return;
    }
    if (r.ok) {
      line1("SPELL: " + r.spell.name + "   —   " + r.spell.cost + " mana  (" +
        SpellBuilder.quickCost(r.spell) + " when quick-cast)");
      lineSmall(SpellBuilder.describeStats(r.spell));
    } else {
      line1("CAN'T CAST: " + r.errors[0]);
      if (r.errors.length > 1) lineSmall(r.errors.slice(1).join("  •  "));
    }
    if (r.warnings.length > 0) lineSmall("Note: " + r.warnings.join("  •  "));
  }

  // Dots on each end of a connecting line: filled = touching a symbol,
  // hollow = touching nothing.
  drawLineEnds(s, ends) {
    if (!ends) return;
    const pts = [s.points[0], s.points[s.points.length - 1]];
    for (let i = 0; i < 2; i++) {
      stroke(80);
      strokeWeight(2);
      if (ends[i]) fill(80);
      else fill(235);
      circle(pts[i].x, pts[i].y, 9);
    }
  }

  // status changes the shade: "ignored" and "loose" strokes are pale,
  // so you can see at a glance what is NOT part of the spell.
  drawStroke(s, label, status) {
    const faded = status === "ignored" || status === "loose";
    noFill();
    if (s.type === "symbol") {
      stroke(faded ? 175 : 30);
      strokeWeight(status === "problem" ? 6 : 4);
    } else {
      // Connecting lines: lighter and dashed, so they look different.
      // drawingContext is the browser's own canvas, which p5 draws on;
      // setLineDash([dash, gap]) isn't in p5 itself but works through it.
      stroke(faded ? 185 : 110);
      strokeWeight(3);
      drawingContext.setLineDash([8, 6]);
    }

    beginShape();
    for (const p of s.points) vertex(p.x, p.y);
    endShape();
    drawingContext.setLineDash([]); // back to solid lines

    this.drawStrokeLabel(s, label, status);
  }

  // Small label just above the stroke, so it never covers the drawing.
  drawStrokeLabel(s, label, status) {
    const faded = status === "ignored" || status === "loose" || status === "locked";
    if (label) {
      let minX = Infinity, minY = Infinity;
      for (const p of s.points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
      }
      noStroke();
      fill(faded ? 150 : (s.type === "symbol" ? 30 : 110));
      textAlign(LEFT, BOTTOM);
      textSize(this.book ? this.book.fontSize("label") : 11);
      text(label, minX, Math.max(minY - 6, 56)); // stay below the title & message
    }
  }
}

// ###################################################################
// ### FILE: spells/PRecognizer.js
// ###################################################################
// =====================================================================
// spells/PRecognizer.js — the "$P Point-Cloud Recognizer".
//
// Based on the published algorithm by Vatavu, Anthony & Wobbrock (2012),
// "Gestures as Point Clouds: A $P Recognizer for User Interface
// Prototypes". Written fresh here in plain JavaScript, no libraries.
//
// THE IDEA, in plain words:
//   A drawing is turned into a "cloud" of 32 dots, spread evenly along
//   the line. Before comparing two clouds we make them the same SIZE
//   and move them to the same POSITION, so a small fire symbol in the
//   corner matches a big one in the middle. Then we pair up each dot in
//   one cloud with the closest unused dot in the other, and add up how
//   far apart the pairs are. Small total = similar shapes.
//
// Because it only looks at where the dots ARE (not the order they were
// drawn in), it doesn't matter which direction you draw a stroke, or
// (later, if we allow it) the order of several strokes.
//
// It DOES notice rotation: a "V" and a "<" are different symbols.
// =====================================================================

const PRecognizer = {
  NUM_POINTS: 32, // dots per cloud. More = slower but slightly more precise.

  // Turn raw points [{x, y}, ...] into a normalised 32-dot cloud.
  normalize(points) {
    let pts = this.resample(points, this.NUM_POINTS);
    pts = this.scale(pts);
    pts = this.translateToOrigin(pts);
    return pts;
  },

  // Compare two normalised clouds. Returns a distance: 0 = identical.
  distance(cloudA, cloudB) {
    // Try several starting dots and keep the best result (this is the
    // "greedy" shortcut from the paper; trying all would be slower).
    const n = cloudA.length;
    const step = Math.floor(Math.pow(n, 0.5));
    let best = Infinity;
    for (let start = 0; start < n; start += step) {
      // Compare both ways round, since pairing isn't symmetrical.
      best = Math.min(best, this.cloudDistance(cloudA, cloudB, start));
      best = Math.min(best, this.cloudDistance(cloudB, cloudA, start));
    }
    return best;
  },

  // Turn a distance into a score from 0 (no match) to 1 (perfect).
  // (Same conversion as the original paper.)
  scoreFromDistance(d) {
    return Math.max((2.0 - d) / 2.0, 0);
  },

  // ---------------- the steps, in detail ----------------

  // Spread exactly n dots evenly along the path.
  resample(points, n) {
    // Copy the points so we don't change the caller's list.
    const pts = points.map((p) => ({ x: p.x, y: p.y }));
    const interval = this.pathLength(pts) / (n - 1); // gap between dots
    const out = [{ x: pts[0].x, y: pts[0].y }];

    // A stroke with no length (all points the same): just repeat it.
    if (interval === 0) {
      while (out.length < n) out.push({ x: pts[0].x, y: pts[0].y });
      return out;
    }

    let travelled = 0; // distance since the last dot we placed
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (travelled + d >= interval) {
        // Place a new dot part-way between a and b.
        const t = (interval - travelled) / d;
        const q = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
        out.push(q);
        // Continue measuring FROM the new dot.
        pts.splice(i, 0, q);
        travelled = 0;
      } else {
        travelled += d;
      }
    }
    // Rounding errors can leave us one short (or one over).
    while (out.length < n) out.push({ ...pts[pts.length - 1] });
    return out.slice(0, n);
  },

  // Shrink/grow so the larger of width or height becomes 1.
  // Using the SAME factor for x and y keeps the shape's proportions,
  // so a tall thin symbol stays different from a wide flat one.
  scale(pts) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    const size = Math.max(maxX - minX, maxY - minY) || 1; // avoid dividing by 0
    return pts.map((p) => ({ x: (p.x - minX) / size, y: (p.y - minY) / size }));
  },

  // Move the cloud so its centre (average position) is at (0, 0).
  translateToOrigin(pts) {
    let cx = 0, cy = 0;
    for (const p of pts) { cx += p.x; cy += p.y; }
    cx /= pts.length;
    cy /= pts.length;
    return pts.map((p) => ({ x: p.x - cx, y: p.y - cy }));
  },

  // Pair each dot in A with its closest unused dot in B, starting from
  // dot "start". Early pairs count more (weight near 1) than late ones
  // (weight near 0), because the late ones only have leftovers to pick.
  cloudDistance(a, b, start) {
    const n = a.length;
    const used = new Array(n).fill(false);
    let sum = 0;
    let i = start;
    do {
      let bestJ = -1;
      let bestD = Infinity;
      for (let j = 0; j < n; j++) {
        if (used[j]) continue;
        const d = Math.hypot(a[i].x - b[j].x, a[i].y - b[j].y);
        if (d < bestD) { bestD = d; bestJ = j; }
      }
      used[bestJ] = true;
      const weight = 1 - ((i - start + n) % n) / n;
      sum += weight * bestD;
      i = (i + 1) % n;
    } while (i !== start);
    return sum;
  },

  pathLength(pts) {
    let d = 0;
    for (let i = 1; i < pts.length; i++) {
      d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return d;
  },
};

// ###################################################################
// ### FILE: spells/SymbolRecognizer.js
// ###################################################################
// =====================================================================
// spells/SymbolRecognizer.js — knows your recorded symbols and decides
// which one a new stroke is.
//
// It keeps a list of TEMPLATES: example drawings of each symbol. To
// recognise a stroke, it compares it with every template (using the $P
// recognizer) and picks the closest. If even the closest isn't close
// enough (score below CONFIG.RECOGNIZE_MIN_SCORE), the answer is
// "unknown" instead of a bad guess.
//
// Where templates come from:
//   1. Your browser's localStorage, if you've used the recorder before.
//   2. Otherwise data/templates.js (DEFAULT_TEMPLATES).
// =====================================================================

// The name under which templates are saved in the browser.
// ".v1" lets us change the format later without reading old data wrongly.
const TEMPLATE_STORAGE_KEY = CONFIG.STORAGE_PREFIX + "templates.v1";

class SymbolRecognizer {
  constructor() {
    // Every symbol the game knows about, built from the data files:
    // [{ id: "fire", name: "Fire", kind: "element" }, ...]
    this.symbols = [
      ...Object.keys(ELEMENTS).map((id) => ({ id, name: ELEMENTS[id].name, kind: "element" })),
      ...Object.keys(MODIFIERS).map((id) => ({ id, name: MODIFIERS[id].name, kind: "modifier" })),
    ];

    this.raw = {};        // { fire: [ [[x,y],...], ... ] } as recorded
    this.prepared = [];   // [{ id, cloud }] normalised, ready to compare
    this.representatives = {}; // cache for representative()
    this.load();
  }

  // Look up a symbol's info by id. Returns undefined if unknown.
  getSymbol(id) {
    return this.symbols.find((s) => s.id === id);
  }

  // ---------------- loading & saving ----------------

  load() {
    let data = null;
    // localStorage can fail (private windows, blocked storage), so
    // "try" it and carry on without it if it throws an error.
    try {
      const saved = localStorage.getItem(TEMPLATE_STORAGE_KEY);
      if (saved) data = JSON.parse(saved);
    } catch (err) {
      console.warn("Couldn't read saved templates:", err);
    }
    if (!data) data = DEFAULT_TEMPLATES;

    // Keep only templates for symbols that exist in the data files.
    this.raw = {};
    for (const s of this.symbols) {
      this.raw[s.id] = Array.isArray(data[s.id]) ? data[s.id] : [];
    }
    this.rebuild();
  }

  save() {
    try {
      localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(this.raw));
    } catch (err) {
      console.warn("Couldn't save templates:", err);
    }
  }

  // Re-normalise every template. Only needed when templates change.
  rebuild() {
    this.representatives = {}; // forget cached "typical" drawings
    this.prepared = [];
    for (const id in this.raw) {
      for (const stroke of this.raw[id]) {
        const points = stroke.map(([x, y]) => ({ x, y }));
        this.prepared.push({ id, cloud: PRecognizer.normalize(points) });
      }
    }
  }

  // The most TYPICAL drawing of a symbol: the template that is, on
  // average, closest to all the others. Used as the clean icon on the
  // canvas and in the legend. Returns [[x,y],...] or null if none.
  // Worked out once, then remembered until templates change.
  representative(id) {
    if (this.representatives[id] !== undefined) return this.representatives[id];
    const list = this.raw[id] || [];
    let best = null;
    if (list.length > 0) {
      const clouds = this.prepared.filter((t) => t.id === id).map((t) => t.cloud);
      // Compare against at most 8 others, so big template sets stay quick.
      const sample = clouds.slice(0, 8);
      let bestTotal = Infinity;
      clouds.forEach((c, i) => {
        let total = 0;
        for (const other of sample) total += PRecognizer.distance(c, other);
        if (total < bestTotal) { bestTotal = total; best = list[i]; }
      });
    }
    this.representatives[id] = best;
    return best;
  }

  // ---------------- editing templates ----------------

  count(id) {
    return this.raw[id] ? this.raw[id].length : 0;
  }

  // points: [{x, y}, ...] from a drawn stroke
  addTemplate(id, points) {
    // Store as compact whole-number [x, y] pairs.
    this.raw[id].push(points.map((p) => [Math.round(p.x), Math.round(p.y)]));
    this.rebuild();
    this.save();
  }

  removeLastTemplate(id) {
    if (this.count(id) === 0) return false;
    this.raw[id].pop();
    this.rebuild();
    this.save();
    return true;
  }

  // Text to paste into data/templates.js.
  exportText() {
    return "// Exported from the template recorder. Paste into data/templates.js\n" +
      "const DEFAULT_TEMPLATES = " + JSON.stringify(this.raw) + ";\n";
  }

  // ---------------- recognising ----------------

  // points: [{x, y}, ...]. Returns:
  //   { id: "fire" or null, score: 0..1, reason: "...", candidates: [...] }
  // candidates = every symbol's best score, best first (for testing).
  recognize(points) {
    if (this.prepared.length === 0) {
      return { id: null, score: 0, reason: "No templates recorded yet", candidates: [] };
    }

    const cloud = PRecognizer.normalize(points);

    // Best (smallest) distance for each symbol id.
    const bestById = {};
    for (const t of this.prepared) {
      const d = PRecognizer.distance(cloud, t.cloud);
      if (bestById[t.id] === undefined || d < bestById[t.id]) bestById[t.id] = d;
    }

    // Turn into a sorted list of { id, score }.
    const candidates = Object.keys(bestById)
      .map((id) => ({ id, score: PRecognizer.scoreFromDistance(bestById[id]) }))
      .sort((a, b) => b.score - a.score);

    const top = candidates[0];
    if (top.score < CONFIG.RECOGNIZE_MIN_SCORE) {
      return { id: null, score: top.score, reason: "Not close enough to any symbol", candidates };
    }
    return { id: top.id, score: top.score, reason: "", candidates };
  }
}

// ###################################################################
// ### FILE: spells/SpellBuilder.js
// ###################################################################
// =====================================================================
// spells/SpellBuilder.js — turns a drawing into a SPELL.
//
// Input: the recognised symbol strokes and the connecting-line strokes
// from the DrawingCanvas.
//
// Steps:
//   1. CONNECTIONS — for each connecting line, find which symbol each of
//      its two ends touches. Each line that touches two different
//      symbols links them together.
//   2. CHECK — exactly one element, no unrecognised symbols in the spell,
//      not too many modifiers.
//   3. WALK THE LINKS — start at the element and follow the links to
//      every symbol you can reach, directly or through other modifiers
//      (a "graph search"). Only those modifiers count. Everything else
//      is ignored and shown greyed out.
//   4. STATS & COST — start from the element's stats in elements.js and
//      apply each connected modifier's effects from modifiers.js.
//
// Output, a "build result":
//   {
//     ok: true/false,
//     spell: { element, modifiers, noEffect, stats, cost, name } or null,
//     errors:   ["..."]  why it can't be cast (when ok is false)
//     warnings: ["..."]  things that were ignored (spell still works)
//     symbolStatus:    Map(stroke → "used" | "ignored" | "problem")
//     connectorStatus: Map(stroke → "linked" | "loose")
//     connectorEnds:   Map(stroke → [touchesStart, touchesEnd])
//   }
// A spell is plain data, so it can be saved, sent over a network, or
// cast later by quick-draw without the drawing.
// =====================================================================

const SpellBuilder = {
  // unlocked: symbol ids the player may use (null/undefined = all).
  build(drawing, unlocked) {
    const symbols = drawing.symbols;
    const connectors = drawing.connectors;

    const result = {
      ok: false,
      spell: null,
      errors: [],
      warnings: [],
      symbolStatus: new Map(),
      connectorStatus: new Map(),
      connectorEnds: new Map(),
      connectorTargets: new Map(), // line → [symbol at start, symbol at end] (or null)
    };

    // ---------- 1. CONNECTIONS ----------
    // links[i] = list of symbol indexes connected to symbol i.
    const links = symbols.map(() => []);
    for (const line of connectors) {
      const first = line.points[0];
      const last = line.points[line.points.length - 1];
      const a = this.findTouchedSymbol(first, symbols);
      const b = this.findTouchedSymbol(last, symbols);
      result.connectorEnds.set(line, [a !== -1, b !== -1]);
      result.connectorTargets.set(line, [symbols[a] || null, symbols[b] || null]);

      if (a !== -1 && b !== -1 && a !== b) {
        links[a].push(b);
        links[b].push(a);
        result.connectorStatus.set(line, "linked");
      } else {
        result.connectorStatus.set(line, "loose");
      }
    }
    const looseLines = connectors.filter((c) => result.connectorStatus.get(c) === "loose").length;
    if (looseLines > 0) {
      result.warnings.push(looseLines + " connecting line(s) don't touch two symbols");
    }

    // ---------- 2. CHECK: exactly one element ----------
    // What kind is each symbol? "element", "modifier" or "unknown".
    const kinds = symbols.map((s) => this.kindOf(s));

    // Any LOCKED symbol (recognised, but not earned yet) stops the spell.
    if (unlocked) {
      const locked = symbols.filter((s) => s.recognized && s.recognized.id && !unlocked.includes(s.recognized.id));
      if (locked.length > 0) {
        const names = [...new Set(locked.map((s) => (ELEMENTS[s.recognized.id] || MODIFIERS[s.recognized.id]).name))];
        result.errors.push(names.join(", ") + " is locked: earn it from a reward card after a wave");
        symbols.forEach((s) => result.symbolStatus.set(s, locked.includes(s) ? "locked" : "ignored"));
        return result;
      }
    }

    const elementIndexes = [];
    kinds.forEach((k, i) => { if (k === "element") elementIndexes.push(i); });

    if (symbols.length === 0) {
      result.errors.push("Draw an element symbol to start a spell");
      return result;
    }
    if (elementIndexes.length === 0) {
      result.errors.push("No element: every spell needs one element (" + this.elementNames() + ")");
      symbols.forEach((s, i) => result.symbolStatus.set(s, kinds[i] === "unknown" ? "problem" : "ignored"));
      return result;
    }
    if (elementIndexes.length > 1) {
      result.errors.push("Too many elements: a spell can only have ONE (found " + elementIndexes.length + ")");
      symbols.forEach((s, i) => result.symbolStatus.set(s, kinds[i] === "element" ? "problem" : "ignored"));
      return result;
    }

    // ---------- 3. WALK THE LINKS from the element ----------
    // "Breadth-first search": visit the element, then everything linked
    // to it, then everything linked to THOSE, and so on.
    const start = elementIndexes[0];
    const reached = new Set([start]);
    const queue = [start];
    while (queue.length > 0) {
      const current = queue.shift(); // take the first item off the queue
      for (const next of links[current]) {
        if (!reached.has(next)) {
          reached.add(next);
          queue.push(next);
        }
      }
    }

    // Sort every symbol into used / ignored / problem.
    let ignoredCount = 0;
    const unknownConnected = [];
    const modifierIds = []; // connected modifiers, in the order reached
    symbols.forEach((s, i) => {
      if (!reached.has(i)) {
        result.symbolStatus.set(s, "ignored");
        ignoredCount++;
      } else if (kinds[i] === "unknown") {
        result.symbolStatus.set(s, "problem");
        unknownConnected.push(s);
      } else {
        result.symbolStatus.set(s, "used");
        if (kinds[i] === "modifier") modifierIds.push(s.recognized.id);
      }
    });
    if (ignoredCount > 0) {
      result.warnings.push(ignoredCount + " symbol(s) not connected to the element: ignored");
    }
    if (unknownConnected.length > 0) {
      result.errors.push("A connected symbol wasn't recognised. Redraw it or undo it (Backspace)");
    }
    if (modifierIds.length > CONFIG.MAX_MODIFIERS) {
      result.errors.push("Too many modifiers: " + modifierIds.length + " (max " + CONFIG.MAX_MODIFIERS + ")");
    }
    if (result.errors.length > 0) return result;

    // ---------- 4. STATS & COST ----------
    const elementId = symbols[start].recognized.id;
    result.spell = this.makeSpell(elementId, modifierIds);
    if (result.spell.noEffect.length > 0) {
      // Either the modifier does nothing for this element, or it's an
      // extra copy of a "set" modifier like Split.
      result.warnings.push("Had no effect, so free: " +
        result.spell.noEffect.map((id) => MODIFIERS[id].name).join(", "));
    }
    result.ok = true;
    return result;
  },

  // Build the spell data from an element id and a list of modifier ids.
  // Kept separate so the spell bar can rebuild a saved spell
  // without a drawing.
  makeSpell(elementId, modifierIds) {
    const element = ELEMENTS[elementId];
    // Copy the base stats, so changing them doesn't change elements.js.
    const stats = { ...element.stats };
    const applied = [];   // modifiers that changed something
    const noEffect = [];  // modifiers that changed nothing (not charged)
    const timesUsed = {}; // how many times each modifier has been applied

    for (const id of modifierIds) {
      const effect = MODIFIERS[id].effects[elementId];
      const n = (timesUsed[id] || 0) + 1; // this is copy number n
      let changedSomething = false;

      if (effect && effect.multiply) {
        for (const stat in effect.multiply) {
          // Diminishing returns: the bonus part shrinks with each copy.
          const bonus = (effect.multiply[stat] - 1) * Math.pow(CONFIG.REPEAT_EFFECT_FACTOR, n - 1);
          stats[stat] *= 1 + bonus;
          changedSomething = true;
        }
      }
      if (effect && effect.set && n === 1) {
        // "set" effects only work once; a second copy adds nothing.
        for (const stat in effect.set) stats[stat] = effect.set[stat];
        changedSomething = true;
      }

      timesUsed[id] = n;
      if (changedSomething) applied.push(id);
      else noEffect.push(id);
    }

    return {
      element: elementId,
      modifiers: applied,
      noEffect,
      stats,
      cost: this.manaCost(element.baseCost, applied),
      name: this.spellName(elementId, applied),
    };
  },

  // Base cost + each modifier's cost, each one 25% pricier than the last.
  // Cheapest first, so the total doesn't depend on drawing order.
  manaCost(baseCost, modifierIds) {
    const costs = modifierIds.map((id) => MODIFIERS[id].cost).sort((a, b) => a - b);
    let total = baseCost;
    costs.forEach((c, i) => { total += c * (1 + CONFIG.MODIFIER_COST_STEP * i); });
    return Math.round(total);
  },

  // e.g. "Fire + Enlarge x2 + Enhance". Modifiers are listed in the
  // order they appear in modifiers.js, so the same spell always gets
  // the same name however you drew it.
  spellName(elementId, modifierIds) {
    const parts = [ELEMENTS[elementId].name];
    for (const id of Object.keys(MODIFIERS)) {
      const n = modifierIds.filter((m) => m === id).length;
      if (n > 0) parts.push(MODIFIERS[id].name + (n > 1 ? " x" + n : ""));
    }
    return parts.join(" + ");
  },

  // A one-line summary of the important numbers, for the player.
  describeStats(spell) {
    const s = spell.stats;
    const r = (n) => Math.round(n * 10) / 10; // round to 1 decimal place
    const delivery = ELEMENTS[spell.element].delivery;
    if (delivery === "projectile") {
      let text = "Damage " + r(s.damage) + "  •  Burn " + r(s.burnDps) + "/s for " + r(s.burnDuration) +
        "s  •  Size " + r(s.size);
      if (s.count > 1) text += "  •  " + s.count + " projectiles";
      if (s.explosionRadius > 0) {
        text += "  •  Explodes (radius " + r(s.explosionRadius * (s.explosionScale ?? 1)) + ", " +
          Math.round(s.explosionDamageFactor * 100) + "% damage)";
      }
      return text;
    }
    if (delivery === "shield") {
      let text = "Absorbs " + r(s.absorb) + "  •  " + r(s.duration) + "s  •  Radius " +
        r(s.radius) + "  •  Slows " + Math.round(s.slowAmount * 100) + "%";
      if (s.innerShield) {
        text += "  •  + inner shield (absorbs " + r(s.absorb * s.innerAbsorbFactor) + ", " +
          r(s.duration * s.innerDurationFactor) + "s)";
      }
      return text;
    }
    if (delivery === "teleport") {
      let text = "Teleport range " + r(s.range);
      if (s.clone) text += "  •  Leaves a clone that copies your next fire spell";
      if (s.growScale > 1) {
        text += "  •  You grow " + s.growScale + "x for " + r(s.growDuration) + "s, next spell +" +
          Math.round(s.empowerNext * 100) + "%";
      }
      return text;
    }
    return "";
  },

  // What a spell costs when quick-cast (from the bar, or recast).
  quickCost(spell) {
    return Math.ceil(spell.cost * CONFIG.QUICK_CAST_MULTIPLIER);
  },

  // A copy of a spell with its main stats boosted, e.g. amount 0.25 →
  // +25%. Which stats count as "main" is set per element (empowerStats in
  // elements.js). The original spell isn't changed, so the spell in hand
  // stays normal for later casts.
  empower(spell, amount) {
    const stats = { ...spell.stats };
    for (const stat of ELEMENTS[spell.element].empowerStats) {
      stats[stat] *= 1 + amount;
    }
    return { ...spell, stats, empowered: amount };
  },

  // ---------------- helpers ----------------

  kindOf(stroke) {
    const id = stroke.recognized && stroke.recognized.id;
    if (id && ELEMENTS[id]) return "element";
    if (id && MODIFIERS[id]) return "modifier";
    return "unknown";
  },

  elementNames() {
    return Object.values(ELEMENTS).map((e) => e.name).join(", ");
  },

  // Which symbol does this point touch? Returns its index, or -1.
  // A point "touches" a symbol if it's within CONNECT_DISTANCE of it, or
  // inside it. Recognised symbols have snapped to round ICONS, so for them
  // we measure to the icon's edge; unrecognised scribbles use their line
  // and bounding box. If several match, the closest wins.
  findTouchedSymbol(point, symbols) {
    let best = -1;
    let bestDist = Infinity;
    symbols.forEach((s, i) => {
      let d, inside;
      if (s.icon) {
        const toCentre = Math.hypot(point.x - s.icon.x, point.y - s.icon.y);
        d = Math.max(0, toCentre - s.icon.r);
        inside = toCentre <= s.icon.r;
      } else {
        d = this.distanceToStroke(point, s.points);
        inside = this.insideBox(point, s.points, 0);
      }
      if ((d <= CONFIG.CONNECT_DISTANCE || inside) && d < bestDist) {
        best = i;
        bestDist = d;
      }
    });
    return best;
  },

  // Shortest distance from point p to a stroke (a chain of line pieces).
  distanceToStroke(p, pts) {
    let best = Infinity;
    for (let i = 1; i < pts.length; i++) {
      best = Math.min(best, this.distanceToSegment(p, pts[i - 1], pts[i]));
    }
    if (pts.length === 1) best = Math.hypot(p.x - pts[0].x, p.y - pts[0].y);
    return best;
  },

  // Distance from point p to the straight piece between a and b.
  distanceToSegment(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    // t = how far along a→b the closest point is (0 = at a, 1 = at b).
    let t = lengthSq === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  },

  insideBox(p, pts, margin) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const q of pts) {
      minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
      minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
    }
    return p.x >= minX - margin && p.x <= maxX + margin && p.y >= minY - margin && p.y <= maxY + margin;
  },
};

// ###################################################################
// ### FILE: spells/SpellCaster.js
// ###################################################################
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

// ###################################################################
// ### FILE: spells/SpellBook.js
// ###################################################################
// =====================================================================
// spells/SpellBook.js — your saved spells, shown as a SPELL BAR along
// the bottom of the screen.
//
// Each slot holds:
//   spell   — the spell data (what it does, its cost)
//   drawing — a copy of the strokes you drew, shown as a mini picture
//
//   Enter on the spell canvas  → saves the spell into the next free slot
//   Left-click a slot / keys 1–6 → that spell goes in hand
//   Right-click a slot          → deletes it
//
// The bar is saved in the browser (localStorage), so it survives reloads.
// Only the element and modifier ids are saved, not the numbers: when the
// game loads, each spell is REBUILT from the data files. So if you
// rebalance Fire in elements.js, your saved Fire spells change too.
//
// Like the drawing canvas, this is local UI: in co-op, each player has
// their own bar, and choosing a slot just sends "ready this spell".
// =====================================================================

const SPELLBOOK_STORAGE_KEY = CONFIG.STORAGE_PREFIX + "spellbook.v1";

class SpellBook {
  constructor() {
    this.slots = new Array(CONFIG.SPELL_SLOTS).fill(null); // null = empty
    this.selected = -1;  // index of the slot in hand, or -1 for none

    // Layout: a row of boxes centred along the bottom of the screen.
    this.box = 84;
    this.gap = 8;
    const total = CONFIG.SPELL_SLOTS * this.box + (CONFIG.SPELL_SLOTS - 1) * this.gap;
    this.layout();

    this.load();
  }

  // Centre the bar along the bottom. Re-done every frame, because the
  // screen's width changes with the window's shape.
  layout() {
    const total = CONFIG.SPELL_SLOTS * this.box + (CONFIG.SPELL_SLOTS - 1) * this.gap;
    this.x = (CONFIG.GAME_WIDTH - total) / 2;
    this.y = CONFIG.GAME_HEIGHT - this.box - 12;
  }

  get selectedSpell() {
    const slot = this.slots[this.selected];
    return slot ? slot.spell : null;
  }

  // ---------------- changing slots ----------------

  // Save a spell with a picture of its drawing. Returns the slot index,
  // or -1 if the bar is full. The same spell isn't saved twice: it just
  // gets selected.
  add(spell, drawing) {
    const existing = this.slots.findIndex((s) => s && s.spell.name === spell.name);
    if (existing !== -1) {
      this.selected = existing;
      this.save();
      return existing;
    }
    const free = this.slots.indexOf(null);
    if (free === -1) return -1;
    this.slots[free] = { spell, drawing };
    this.selected = free;
    this.save();
    return free;
  }

  // Can this slot be used? Every symbol in its spell must be unlocked.
  // (unlocked = null means everything is allowed.)
  usable(index, unlocked) {
    const slot = this.slots[index];
    if (!slot) return false;
    return !unlocked || spellSymbolIds(slot.spell).every((id) => unlocked.includes(id));
  }

  // Returns the spell in that slot (or null if it's empty or locked).
  select(index, unlocked = null) {
    if (!this.usable(index, unlocked)) return null;
    this.selected = index;
    this.save();
    return this.slots[index].spell;
  }

  // Move to the next usable slot (wrapping round to the start), skipping
  // empty and locked ones. Returns that spell, or null if there's none.
  next(unlocked = null) {
    const n = this.slots.length;
    for (let step = 1; step <= n; step++) {
      const i = (this.selected + step + n) % n;
      if (this.usable(i, unlocked)) return this.select(i, unlocked);
    }
    return null;
  }

  // Empty every slot (a new run starts with a clean bar).
  clearAll() {
    this.slots = new Array(CONFIG.SPELL_SLOTS).fill(null);
    this.selected = -1;
    this.save();
  }

  remove(index) {
    if (!this.slots[index]) return;
    this.slots[index] = null;
    if (this.selected === index) this.selected = -1;
    this.save();
  }

  // Turn the canvas strokes into a small, saveable picture: just the
  // points (rounded), the stroke type, and whether it was used/ignored.
  static snapshot(drawingCanvas) {
    const r = drawingCanvas.buildResult;
    return drawingCanvas.strokes.map((s) => ({
      type: s.type,
      status: r ? (s.type === "symbol" ? r.symbolStatus.get(s) : r.connectorStatus.get(s)) : "used",
      points: s.points.map((p) => [Math.round(p.x), Math.round(p.y)]),
    }));
  }

  // ---------------- saving & loading ----------------

  save() {
    const data = {
      selected: this.selected,
      slots: this.slots.map((s) => s && {
        element: s.spell.element,
        modifiers: [...s.spell.modifiers, ...s.spell.noEffect],
        drawing: s.drawing,
      }),
    };
    try {
      localStorage.setItem(SPELLBOOK_STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.warn("Couldn't save the spell bar:", err);
    }
  }

  load() {
    let data = null;
    try {
      data = JSON.parse(localStorage.getItem(SPELLBOOK_STORAGE_KEY));
    } catch (err) {
      console.warn("Couldn't read the saved spell bar:", err);
    }
    if (!data || !Array.isArray(data.slots)) return;

    data.slots.slice(0, CONFIG.SPELL_SLOTS).forEach((s, i) => {
      // Skip spells whose element no longer exists, and drop modifiers
      // that were removed from the game (like Pierce).
      if (!s || !ELEMENTS[s.element]) return;
      const mods = s.modifiers.filter((id) => MODIFIERS[id]);
      this.slots[i] = { spell: SpellBuilder.makeSpell(s.element, mods), drawing: s.drawing || [] };
    });
    this.selected = this.slots[data.selected] ? data.selected : -1;
  }

  // ---------------- mouse & drawing ----------------

  // Which slot is at this game-coordinate point? -1 = none.
  slotAt(gx, gy) {
    const art = this.artLayout();
    if (art) {
      for (let i = 0; i < art.slots.length; i++) {
        const r = art.slots[i];
        if (gx >= r.x && gx <= r.x + r.w && gy >= r.y && gy <= r.y + r.h) return i;
      }
      return -1;
    }
    this.layout();
    if (gy < this.y || gy > this.y + this.box) return -1;
    for (let i = 0; i < this.slots.length; i++) {
      const bx = this.x + i * (this.box + this.gap);
      if (gx >= bx && gx <= bx + this.box) return i;
    }
    return -1;
  }

  // player: the local player (for mana, to dim spells you can't afford).
  // ---------------- the art version (spell_slots.png) ----------------

  // Where the slot papers are on screen, or null without the art:
  //   { s (screen units per art pixel), x, y (image's top-left),
  //     box (its solid part on screen), slots: [{x, y, w, h}] }
  // Centred along the bottom, HUD_LAYOUT.margin above the screen edge.
  artLayout() {
    const img = hud && hud.art && hud.art.spellSlots;
    if (!img) return null;
    if (!this.slotsBox) this.slotsBox = hud.solidBox(img);
    const L = CONFIG.HUD_LAYOUT, b = this.slotsBox;
    const s = hud.bottomScale(); // smaller on narrow windows so the whole bar fits
    const solidW = (b.x1 - b.x0 + 1) * s, solidH = (b.y1 - b.y0 + 1) * s;
    const left = (CONFIG.GAME_WIDTH - solidW) / 2;
    const top = CONFIG.GAME_HEIGHT - L.margin - solidH;
    const x = hud.snap(left - b.x0 * s), y = hud.snap(top - b.y0 * s);
    const slots = L.slots.slice(0, CONFIG.SPELL_SLOTS).map((r) => ({ x: x + r.x * s, y: y + r.y * s, w: r.w * s, h: r.h * s }));
    return { s, x, y, box: { x: left, y: top, w: solidW, h: solidH }, slots };
  }

  // Each paper drawn from spell_slots.png (the one in hand lifted a
  // little), with its hotkey number and, if a spell is saved there, the
  // spell's symbols: the element big, its modifiers small underneath.
  // Locked spells are faded a lot, ones you can't afford a little.
  drawArt(player, art) {
    const img = hud.art.spellSlots;
    const L = CONFIG.HUD_LAYOUT, s = art.s;
    const ctx = drawingContext;
    // The controls hint above the slots (not during the tutorial: its
    // instructions sit there instead).
    textAlign(LEFT, BOTTOM);
    if (!game.tutorial) {
      hud.outlinedText("Space = next  ·  1–" + CONFIG.SPELL_SLOTS + " / click = choose  ·  right-click = delete",
        hud.snap(art.box.x), hud.snap(art.box.y - 8), 12, 255);
    }

    for (let i = 0; i < this.slots.length && i < L.slots.length; i++) {
      const r = L.slots[i];
      const lift = i === this.selected ? L.slotLift * s : 0;
      // The paper itself (2 art pixels of room around it). The one in hand
      // first gets a light outline around the paper's shape.
      const crop = { x: r.x - 2, y: r.y - 2, w: r.w + 4, h: r.h + 4 };
      const dx = art.x + crop.x * s, dy = art.y + crop.y * s - lift, dw = crop.w * s, dh = crop.h * s;
      if (i === this.selected) hud.shapeRing(img.canvas || img.elt, dx, dy, dw, dh, L.slotOutlineColour, L.slotOutline * s, crop);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img.canvas || img.elt, crop.x, crop.y, crop.w, crop.h, dx, dy, dw, dh);
      const px = art.x + r.x * s, py = art.y + r.y * s - lift, pw = r.w * s, ph = r.h * s;

      const slot = this.slots[i];
      if (slot) {
        const usable = this.usable(i, player.unlocked);
        ctx.globalAlpha = !usable ? 0.3 : (player.mana < SpellBuilder.quickCost(slot.spell) ? 0.55 : 1);
        this.drawSymbols(slot.spell, px, py, pw, ph, s);
        ctx.globalAlpha = 1;
      }
      ctx.imageSmoothingEnabled = true;

      // Hotkey number, top-left of the paper.
      push();
      if (bookArt && bookArt.font) textFont(bookArt.font);
      noStroke();
      fill(i === this.selected ? CONFIG.BOOK_INK_SYMBOL : CONFIG.BOOK_INK);
      textAlign(LEFT, TOP);
      textSize(hud.pixelFontSize(L.slotNumberSize));
      text(i + 1, hud.snap(px + 3 * s), hud.snap(py + 1 * s));
      pop();
    }
  }

  // A spell's symbols inside a paper (screen rect px, py, pw, ph): the
  // element symbol in the upper part, the modifiers in a row below it,
  // smaller (and squeezed to fit if there are many).
  drawSymbols(spell, px, py, pw, ph, s) {
    const sym = (id) => bookArt && bookArt.symbols[id];
    const drawSym = (id, cx, cy, scale) => {
      const img = sym(id);
      if (!img) return;
      const b = bookArt.symbolBoxes[id];
      drawingContext.drawImage(img.canvas || img.elt, b.x, b.y, b.w, b.h,
        cx - (b.w * scale) / 2, cy - (b.h * scale) / 2, b.w * scale, b.h * scale);
    };
    const mods = [...spell.modifiers, ...(spell.noEffect || [])];
    // Element: as big as fits in the top 60% of the paper.
    const eb = bookArt.symbolBoxes[spell.element];
    if (eb) {
      const fit = Math.min((pw * 0.6) / eb.w, (ph * (mods.length ? 0.42 : 0.6)) / eb.h, s);
      drawSym(spell.element, px + pw / 2, py + ph * (mods.length ? 0.42 : 0.55), fit);
    }
    if (mods.length === 0) return;
    // Modifiers: a row along the bottom.
    const cell = Math.min((pw * 0.9) / mods.length, ph * 0.32);
    mods.forEach((id, j) => {
      const b = bookArt.symbolBoxes[id];
      if (!b) return;
      const fit = Math.min((cell * 0.9) / b.w, (cell * 0.9) / b.h, s * 0.7);
      drawSym(id, px + pw / 2 + (j - (mods.length - 1) / 2) * cell, py + ph * 0.8, fit);
    });
  }

  draw(player) {
    const art = this.artLayout();
    if (art) {
      this.drawArt(player, art);
      return;
    }
    this.layout();
    const mana = player.mana;
    noStroke();
    fill(255);
    textAlign(LEFT, BOTTOM);
    textSize(12);
    text("SPELL BAR   Space = next  ·  1–" + CONFIG.SPELL_SLOTS + " / click = choose  ·  right-click = delete",
      this.x, this.y - 10);

    for (let i = 0; i < this.slots.length; i++) {
      const bx = this.x + i * (this.box + this.gap);
      const slot = this.slots[i];
      const isSel = i === this.selected;
      // The selected slot sits a little higher, so it stands out.
      const by = isSel ? this.y - 6 : this.y;

      fill(slot ? 230 : 140, 235);
      stroke(isSel ? 255 : 40);
      strokeWeight(isSel ? 4 : 1);
      rect(bx, by, this.box, this.box, 6);

      // Hotkey number.
      noStroke();
      fill(30);
      textAlign(LEFT, TOP);
      textSize(12);
      text(i + 1, bx + 5, by + 4);

      if (!slot) {
        fill(80);
        textAlign(CENTER, CENTER);
        textSize(11);
        text("EMPTY", bx + this.box / 2, by + this.box / 2);
        continue;
      }
      if (isSel) {
        fill(30);
        textAlign(RIGHT, TOP);
        textSize(9);
        text("IN HAND", bx + this.box - 5, by + 5);
      }

      // The mini drawing, between the number and the name.
      this.drawMini(slot.drawing, bx + 6, by + 16, this.box - 12, this.box - 40);

      // Name and cost. Casting from the bar is a quick-cast, so show that price.
      const quickCost = SpellBuilder.quickCost(slot.spell);
      fill(20);
      textAlign(CENTER, BOTTOM);
      textSize(9);
      text(this.shortName(slot.spell), bx + this.box / 2, by + this.box - 14);
      textSize(10);
      text(quickCost + " mana", bx + this.box / 2, by + this.box - 3);

      // Locked (uses a symbol you haven't earned this run)? Or can't
      // afford it right now? Dim the whole slot.
      if (!this.usable(i, player.unlocked)) {
        fill(40, 190);
        rect(bx, by, this.box, this.box, 6);
        fill(235);
        textAlign(CENTER, CENTER);
        textSize(12);
        text("LOCKED", bx + this.box / 2, by + this.box / 2);
      } else if (mana < quickCost) {
        fill(60, 140);
        rect(bx, by, this.box, this.box, 6);
      }
    }
  }

  // "Fire + Enlarge + Split" is too long for a slot: use initials for
  // the modifiers, e.g. "Fire +E+S".
  shortName(spell) {
    const mods = [...spell.modifiers].map((id) => MODIFIERS[id].name[0]);
    return ELEMENTS[spell.element].name + (mods.length ? " +" + mods.join("+") : "");
  }

  // Draw saved strokes shrunk to fit a box (keeping their proportions).
  drawMini(drawing, x, y, w, h) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of drawing) {
      for (const [px, py] of s.points) {
        minX = Math.min(minX, px); maxX = Math.max(maxX, px);
        minY = Math.min(minY, py); maxY = Math.max(maxY, py);
      }
    }
    if (minX === Infinity) return; // nothing to draw
    const scale = Math.min(w / ((maxX - minX) || 1), h / ((maxY - minY) || 1));
    const ox = x + (w - (maxX - minX) * scale) / 2;
    const oy = y + (h - (maxY - minY) * scale) / 2;

    noFill();
    for (const s of drawing) {
      const faded = s.status === "ignored" || s.status === "loose";
      if (s.type === "symbol") {
        stroke(faded ? 170 : 30);
        strokeWeight(1.5);
      } else {
        stroke(faded ? 185 : 110);
        strokeWeight(1);
        drawingContext.setLineDash([3, 2]);
      }
      beginShape();
      for (const [px, py] of s.points) vertex(ox + (px - minX) * scale, oy + (py - minY) * scale);
      endShape();
      drawingContext.setLineDash([]);
    }
  }
}

// ###################################################################
// ### FILE: spells/TemplateRecorder.js
// ###################################################################
// =====================================================================
// spells/TemplateRecorder.js — a tool screen for teaching the game YOUR
// symbols. Open it from the title screen with T.
//
// RECORD mode: pick a symbol on the left, draw it in the box. Every
//              stroke you finish is saved as one example ("template")
//              of that symbol. Aim for 5+ per symbol, drawn a little
//              differently each time (faster, slower, bigger, sloppier),
//              so the game learns how much variation to accept.
// TEST mode:   draw anything; the game says which symbol it thinks it is
//              and how sure it is. Use this to find symbols that get
//              mixed up, then record more examples of them.
//
// Templates save to the browser automatically. Press E to export them
// as text for data/templates.js.
// =====================================================================

class TemplateRecorder {
  constructor(recognizer) {
    this.recognizer = recognizer;
    this.selected = 0;           // index into recognizer.symbols
    this.mode = "record";        // "record" or "test"
    this.lastResult = null;      // last recognition result in test mode
    this.message = "";
    this.messageTimer = 0;

    // Reuse the spell drawing panel, without connectors or its help text.
    this.canvas = new DrawingCanvas({
      x: 360, y: 110, w: 540, h: 460,
      title: "DRAW HERE",
      showHelp: false,
      allowConnectors: false,
    });
    this.canvas.isOpen = true;
    // "=>" keeps "this" meaning the TemplateRecorder inside the function.
    this.canvas.onStrokeFinished = (stroke) => this.onStroke(stroke);
  }

  get selectedSymbol() {
    return this.recognizer.symbols[this.selected];
  }

  showMessage(text) {
    this.message = text;
    this.messageTimer = 3;
  }

  // ---------------- input ----------------

  // intent: this frame's intent. pointerEvents: mouse events this frame.
  handleInput(intent, pointerEvents, gameScreen) {
    const count = this.recognizer.symbols.length;
    // "+ count" before "% count" stops -1 becoming a negative index.
    if (intent.menuUp) this.selected = (this.selected - 1 + count) % count;
    if (intent.menuDown) this.selected = (this.selected + 1) % count;

    if (intent.recorderMode) {
      this.mode = this.mode === "record" ? "test" : "record";
      this.canvas.strokes = [];
      this.lastResult = null;
    }

    if (intent.undo && this.mode === "record") {
      const sym = this.selectedSymbol;
      if (this.recognizer.removeLastTemplate(sym.id)) {
        this.showMessage("Deleted the newest " + sym.name + " template");
      } else {
        this.showMessage(sym.name + " has no templates to delete");
      }
      this.canvas.strokes = [];
    }

    if (intent.exportTemplates) this.exportTemplates();

    for (const ev of pointerEvents) this.canvas.handlePointer(ev, gameScreen);
  }

  // Called by the canvas whenever a stroke is finished.
  onStroke(stroke) {
    // Only keep the latest stroke on screen.
    this.canvas.strokes = [stroke];

    if (this.mode === "record") {
      const sym = this.selectedSymbol;
      this.recognizer.addTemplate(sym.id, stroke.points);
      this.showMessage("Saved " + sym.name + " template #" + this.recognizer.count(sym.id));
    } else {
      this.lastResult = this.recognizer.recognize(stroke.points);
    }
  }

  exportTemplates() {
    const text = this.recognizer.exportText();
    console.log(text); // always available in the console as a backup
    // Copy to the clipboard. This is "asynchronous": it finishes a moment
    // later, then runs either the .then() or the .catch() part.
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text)
        .then(() => this.showMessage("Copied! Paste it into data/templates.js"))
        .catch(() => this.showMessage("Couldn't copy. Open the browser console and copy it from there."));
    } else {
      this.showMessage("Couldn't copy. Open the browser console and copy it from there.");
    }
  }

  update(dt) {
    if (this.messageTimer > 0) this.messageTimer -= dt;
    this.canvas.update(dt);
  }

  // ---------------- drawing ----------------

  draw() {
    // Background.
    noStroke();
    fill(90);
    rect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);

    // Title and mode.
    fill(255);
    textAlign(LEFT, TOP);
    textSize(26);
    text("SYMBOL TEMPLATE RECORDER", 40, 30);
    textSize(16);
    const modeText = this.mode === "record"
      ? "MODE: RECORD — every stroke you draw is saved as a " + this.selectedSymbol.name + " template"
      : "MODE: TEST — draw anything to see what it's recognised as";
    text(modeText, 40, 68);

    this.drawSymbolList();
    this.canvas.draw(false, false);
    if (this.mode === "record") this.drawThumbnails();
    else this.drawTestResult();

    // Message.
    if (this.messageTimer > 0) {
      fill(255);
      textAlign(CENTER, TOP);
      textSize(16);
      text(this.message, this.canvas.x + this.canvas.w / 2, this.canvas.y + this.canvas.h + 12);
    }

    // Help.
    fill(220);
    textAlign(LEFT, BOTTOM);
    textSize(14);
    text("↑/↓ or W/S = choose symbol     Tab = switch RECORD / TEST     Backspace = delete newest template" +
      "     E = export     T or Esc = back to title", 40, CONFIG.GAME_HEIGHT - 20);
  }

  drawSymbolList() {
    const x = 40;
    let y = 110;
    textAlign(LEFT, CENTER);
    for (let i = 0; i < this.recognizer.symbols.length; i++) {
      const s = this.recognizer.symbols[i];
      const n = this.recognizer.count(s.id);
      const isSel = i === this.selected;

      // Highlight box for the selected symbol.
      noStroke();
      fill(isSel ? 235 : 120);
      rect(x, y, 290, 44, 6);

      fill(isSel ? 20 : 240);
      textSize(17);
      text(s.name.toUpperCase(), x + 12, y + 15);
      textSize(12);
      text(s.kind.toUpperCase(), x + 12, y + 32);

      // How many templates, with a hint if there aren't enough yet.
      textAlign(RIGHT, CENTER);
      textSize(14);
      text(n + " template" + (n === 1 ? "" : "s") + (n < 3 ? "  (need 3+)" : ""), x + 278, y + 22);
      textAlign(LEFT, CENTER);

      y += 52;
    }
  }

  // Small previews of every template of the selected symbol, so you can
  // check they're consistent (and spot a bad one to delete).
  drawThumbnails() {
    const sym = this.selectedSymbol;
    const list = this.recognizer.raw[sym.id];
    const x0 = 930, y0 = 110, box = 96, gap = 8, cols = 3;

    fill(255);
    noStroke();
    textAlign(LEFT, BOTTOM);
    textSize(14);
    text(sym.name.toUpperCase() + " TEMPLATES (newest has a thick border)", x0, y0 - 6);

    // Show the newest 12.
    const start = Math.max(0, list.length - 12);
    for (let i = start; i < list.length; i++) {
      const k = i - start;
      const bx = x0 + (k % cols) * (box + gap);
      const by = y0 + Math.floor(k / cols) * (box + gap);
      const isNewest = i === list.length - 1;

      fill(235);
      stroke(30);
      strokeWeight(isNewest ? 4 : 1);
      rect(bx, by, box, box, 4);
      this.drawStrokeInBox(list[i], bx, by, box);
    }

    if (list.length === 0) {
      fill(220);
      noStroke();
      textAlign(LEFT, TOP);
      textSize(14);
      text("None yet. Draw " + sym.name + " in the box.", x0, y0 + 4);
    }
  }

  // Draw a stored stroke ([[x,y],...]) shrunk to fit inside a square box.
  drawStrokeInBox(points, bx, by, box) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [px, py] of points) {
      minX = Math.min(minX, px); maxX = Math.max(maxX, px);
      minY = Math.min(minY, py); maxY = Math.max(maxY, py);
    }
    const pad = 10;
    const size = Math.max(maxX - minX, maxY - minY) || 1;
    const s = (box - pad * 2) / size;
    // Centre the shape inside the box.
    const ox = bx + pad + ((box - pad * 2) - (maxX - minX) * s) / 2;
    const oy = by + pad + ((box - pad * 2) - (maxY - minY) * s) / 2;

    noFill();
    stroke(30);
    strokeWeight(2);
    beginShape();
    for (const [px, py] of points) vertex(ox + (px - minX) * s, oy + (py - minY) * s);
    endShape();
  }

  drawTestResult() {
    const x0 = 930;
    let y = 110;
    noStroke();
    fill(255);
    textAlign(LEFT, TOP);
    textSize(16);
    text("RESULT", x0, y);
    y += 30;

    const r = this.lastResult;
    if (!r) {
      fill(220);
      textSize(14);
      text("Draw something in the box.", x0, y);
      return;
    }

    textSize(22);
    if (r.id) {
      text(this.recognizer.getSymbol(r.id).name.toUpperCase() + "  " + Math.round(r.score * 100) + "%", x0, y);
    } else {
      text("UNKNOWN", x0, y);
      y += 28;
      textSize(13);
      text(r.reason, x0, y);
    }
    y += 40;

    // Every symbol's score, best first. If the top two are close, those
    // two symbols look too alike: make them more different, or record
    // more examples of both.
    textSize(14);
    text("All scores (minimum to count: " + Math.round(CONFIG.RECOGNIZE_MIN_SCORE * 100) + "%):", x0, y);
    y += 24;
    for (const c of r.candidates) {
      const name = this.recognizer.getSymbol(c.id).name;
      fill(220);
      text(name, x0, y);
      // A little bar for the score.
      fill(160);
      rect(x0 + 100, y + 2, 180, 12);
      fill(240);
      rect(x0 + 100, y + 2, 180 * c.score, 12);
      fill(220);
      text(Math.round(c.score * 100) + "%", x0 + 290, y);
      y += 22;
    }
  }
}

// ###################################################################
// ### FILE: systems/InputManager.js
// ###################################################################
// =====================================================================
// systems/InputManager.js — turns raw keyboard/mouse into "intents".
//
// An intent is a small object describing what the person wants to do,
// e.g. { moveX: 1, moveY: 0, pause: false } = "move right". Game logic
// only ever sees intents, never raw keys. This is what makes later
// multiplayer and key rebinding easy.
//
// Two kinds of input:
//   HELD    — "is W down right now?"  (walking: keeps going while held)
//   PRESSED — "was P pressed THIS frame?" (pausing: should happen ONCE
//             per press, not 60 times a second while the key is down)
//
// Why track keys ourselves instead of p5's keyIsDown()? In p5 2.3.4, if
// you switch to another window while holding a key, p5 can "forget" to
// release it and the player keeps walking. Listening to the browser's
// key events directly, and clearing everything on "blur" (window lost
// focus), avoids that.
// =====================================================================

class InputManager {
  constructor() {
    // A Set is a list with no duplicates.
    this.keysDown = new Set();      // keys held right now
    this.keysPressed = new Set();   // keys pressed since the last frame
    this.focusLost = false;         // did the window lose focus this frame?

    // Every mouse event since the last frame, in order:
    //   { type: "down" | "move" | "up", x, y, shift }  (window pixels)
    // We keep ALL of them (not just the latest position), because the
    // mouse can report many positions per frame, and using them all
    // makes drawn strokes smooth instead of jagged.
    this.pointerEvents = [];
    this.leftButtonHeld = false;

    // "=>" arrow functions keep "this" pointing at the InputManager.
    window.addEventListener("keydown", (e) => {
      // When you hold a key, the browser repeats "keydown" over and over.
      // e.repeat is true for those repeats; we only want the first one.
      if (!e.repeat) this.keysPressed.add(e.code);
      this.keysDown.add(e.code);
      // Stop arrow keys / space / backspace / tab doing browser things
      // (scrolling the page, going "back", jumping between buttons).
      if (e.code.startsWith("Arrow") || ["Space", "Backspace", "Tab"].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener("keyup", (e) => this.keysDown.delete(e.code));
    window.addEventListener("blur", () => {
      this.keysDown.clear();
      this.focusLost = true;
      // If the mouse button was held, pretend it was released, so a
      // stroke doesn't get stuck "drawing" forever.
      if (this.leftButtonHeld) {
        this.leftButtonHeld = false;
        const last = this.pointerEvents[this.pointerEvents.length - 1];
        this.pointerEvents.push({ type: "up", x: last ? last.x : 0, y: last ? last.y : 0, shift: false });
      }
    });

    // Mouse ("pointer" events cover mouse, pen and touch).
    // e.button === 0 means the LEFT button.
    // Stop the browser's right-click menu, so right-click can be a game button.
    window.addEventListener("contextmenu", (e) => e.preventDefault());

    window.addEventListener("pointerdown", (e) => {
      // e.button === 2 is the RIGHT button: used for the staff attack.
      if (e.button === 2) {
        this.recordPointer("rightdown", e);
        return;
      }
      if (e.button !== 0) return;
      this.leftButtonHeld = true;
      this.recordPointer("down", e);
    });
    window.addEventListener("pointermove", (e) => {
      if (!this.leftButtonHeld) return;
      // getCoalescedEvents() gives the extra in-between positions the
      // browser bundled into this one event. Not every browser has it,
      // and it can come back empty, so fall back to just this event.
      const coalesced = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      const all = coalesced.length > 0 ? coalesced : [e];
      for (const sub of all) this.recordPointer("move", sub, e.shiftKey);
    });
    window.addEventListener("pointerup", (e) => {
      if (e.button !== 0) return;
      this.leftButtonHeld = false;
      this.recordPointer("up", e);
    });
  }

  // Store one mouse event, converted to pixels relative to the canvas.
  recordPointer(type, e, shift = e.shiftKey) {
    const canvas = document.querySelector("canvas");
    const rect = canvas ? canvas.getBoundingClientRect() : { left: 0, top: 0 };
    this.pointerEvents.push({
      type,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      shift,
    });
  }

  isShiftHeld() {
    return this.keysDown.has("ShiftLeft") || this.keysDown.has("ShiftRight");
  }

  // Is ANY of the keys bound to this action (from CONFIG.KEYS) held?
  isActionDown(action) {
    return CONFIG.KEYS[action].some((code) => this.keysDown.has(code));
  }

  // Was ANY of the keys bound to this action pressed this frame?
  wasActionPressed(action) {
    return CONFIG.KEYS[action].some((code) => this.keysPressed.has(code));
  }

  // Build this frame's intent for the local player.
  getIntent() {
    // true counts as 1 and false as 0, so right-minus-left gives
    // -1 (left), 0 (neither or both) or 1 (right).
    const moveX = Number(this.isActionDown("right")) - Number(this.isActionDown("left"));
    const moveY = Number(this.isActionDown("down")) - Number(this.isActionDown("up"));
    const intent = { moveX, moveY };

    // Every other action in CONFIG.KEYS becomes true/false: "was it
    // pressed this frame?" e.g. intent.pause, intent.undo.
    // So adding a new key to CONFIG.KEYS needs no change here.
    for (const action in CONFIG.KEYS) {
      if (["up", "down", "left", "right"].includes(action)) continue;
      intent[action] = this.wasActionPressed(action);
    }
    return intent;
  }

  // Call once at the END of every frame, so "pressed" only lasts one frame.
  endFrame() {
    this.keysPressed.clear();
    this.pointerEvents = [];
    this.focusLost = false;
  }
}

// ###################################################################
// ### FILE: systems/Renderer.js
// ###################################################################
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

// ###################################################################
// ### FILE: systems/HUD.js
// ###################################################################
// =====================================================================
// systems/HUD.js — everything drawn ON TOP of the world: health and
// mana bars, the spell in hand, wave info, banners, the title / pause /
// game over screens, and the (hidden by default) debug info.
//
// Like the Renderer, it only READS the game; it never changes it.
// Everything is placeholder greyscale, laid out in fixed screen spots:
//
//   ┌ health / mana / spell ┐   WAVE 3 · 12 left    ┌ kills / best ┐
//   └ [shield] [empowered]  ┘
//                       (banners: WAVE 3, CLEARED…)
//
//                     [ spell bar along the bottom ]
// =====================================================================

class HUD {
  // ------------------------------------------------------------------
  // Loading the art (once, in setup)
  // ------------------------------------------------------------------
  async load() {
    this.art = {};
    for (const [name, path] of Object.entries(HUD_ART)) {
      try {
        this.art[name] = await loadImage(path);
      } catch (err) {
        console.warn("HUD art: couldn't load " + path);
      }
    }
    // The bars: wherever bars_full and bars_empty differ. Rows with
    // differences are grouped into bands; the top band is health, the
    // bottom one mana. Each band keeps a picture of JUST its bar pixels
    // (everything else see-through), so drawing it never covers the frame.
    if (this.art.barsFull && this.art.barsEmpty) this.bars = this.findBars(this.art.barsFull, this.art.barsEmpty);
    // Where each panel's solid part starts and ends (the PNGs have
    // see-through borders), so they can sit snugly in the corners.
    this.solid = {};
    for (const name of ["barsEmpty", "wavePanel", "spellSlots", "buttonDraw", "buttonStartWave", "title"]) {
      if (this.art[name]) this.solid[name] = this.solidBox(this.art[name]);
    }
    // The Skip Tutorial button: button_skip_tutorial.png if there is one
    // (then its words are part of the picture), otherwise made from the
    // Start Wave button with its words wiped off (the words are then
    // written on in Pixelify Sans when it's drawn).
    try {
      this.art.buttonSkip = await loadImage("assets/ui/hud/button_skip_tutorial.png");
      this.skipHasText = true;
    } catch (err) {
      if (this.art.buttonStartWave) this.art.buttonSkip = this.blankButton(this.art.buttonStartWave);
      this.skipHasText = false;
    }
    if (this.art.buttonSkip) this.solid.buttonSkip = this.solidBox(this.art.buttonSkip);
    // The bars as drawn: they slide down smoothly instead of jumping.
    this.shown = null;
  }

  findBars(fullImg, emptyImg) {
    const w = fullImg.width, h = fullImg.height;
    const read = (img) => {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(img.canvas || img.elt, 0, 0, w, h);
      return g.getImageData(0, 0, w, h);
    };
    const full = read(fullImg), empty = read(emptyImg);
    const differs = new Uint8Array(w * h);
    const rowHas = new Array(h).fill(false);
    for (let i = 0; i < w * h; i++) {
      const k = i * 4;
      const d = Math.abs(full.data[k] - empty.data[k]) + Math.abs(full.data[k + 1] - empty.data[k + 1]) +
        Math.abs(full.data[k + 2] - empty.data[k + 2]) + Math.abs(full.data[k + 3] - empty.data[k + 3]);
      if (d > 30) { differs[i] = 1; rowHas[(i / w) | 0] = true; }
    }
    // Bands = runs of rows that have differences.
    const bands = [];
    for (let y = 0; y < h; y++) {
      if (!rowHas[y]) continue;
      const last = bands[bands.length - 1];
      if (last && y <= last.y1 + 1) last.y1 = y;
      else bands.push({ y0: y, y1: y });
    }
    const make = (band) => {
      let x0 = w, x1 = -1;
      for (let y = band.y0; y <= band.y1; y++) for (let x = 0; x < w; x++) {
        if (differs[y * w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      }
      // A canvas with only this band's bar pixels from the full picture.
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const g = c.getContext("2d");
      const out = g.createImageData(w, h);
      for (let y = band.y0; y <= band.y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * w + x;
        if (!differs[i]) continue;
        for (let j = 0; j < 4; j++) out.data[i * 4 + j] = full.data[i * 4 + j];
      }
      g.putImageData(out, 0, 0);
      return { canvas: c, x: x0, y: band.y0, w: x1 - x0 + 1, h: band.y1 - band.y0 + 1 };
    };
    if (bands.length < 2) {
      console.warn("HUD art: couldn't find two bars in bars_full.png / bars_empty.png");
      return null;
    }
    return { health: make(bands[0]), mana: make(bands[bands.length - 1]) };
  }

  // A copy of a button picture without its words: the dark letter pixels
  // inside the button are replaced by the nearest glass pixel in the
  // same row (so the diagonal shine stripes carry on through), leaving
  // the outline and edges alone. Returns a plain canvas.
  blankButton(img) {
    const w = img.width, h = img.height;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img.canvas || img.elt, 0, 0, w, h);
    const data = g.getImageData(0, 0, w, h);
    const px = data.data;
    const box = this.solidBox(img);
    // Letters = much darker than the glass (and solid), and well inside
    // the button (not its dark rim).
    const brightness = (i) => px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2];
    const inset = 6;
    const isLetter = (x, y) => {
      if (x < box.x0 + inset || x > box.x1 - inset || y < box.y0 + inset || y > box.y1 - inset) return false;
      const i = y * w + x;
      return px[i * 4 + 3] > 200 && brightness(i) < 260; // (glass is 300+, letters 120–215)
    };
    const letter = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) letter[y * w + x] = isLetter(x, y) ? 1 : 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!letter[y * w + x]) continue;
        // Nearest non-letter pixel along the row (left or right).
        for (let d = 1; d < w; d++) {
          const xs = [x - d, x + d].filter((xx) => xx >= 0 && xx < w && !letter[y * w + xx]);
          if (xs.length === 0) continue;
          const j = (y * w + xs[0]) * 4, i = (y * w + x) * 4;
          for (let k = 0; k < 4; k++) px[i + k] = px[j + k];
          break;
        }
      }
    }
    g.putImageData(data, 0, 0);
    return c;
  }

  // The box around a picture's solid (not see-through) pixels.
  solidBox(img) {
    const w = img.width, h = img.height;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img.canvas || img.elt || img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let i = 0; i < w * h; i++) {
      if (d[i * 4 + 3] < 128) continue;
      const x = i % w, y = (i / w) | 0;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { x0, y0, x1, y1 };
  }

  // Screen units per art pixel: about HUD_LAYOUT.scale, rounded so each
  // art pixel covers a whole number of real screen pixels.
  artScale() {
    const k = gameScreen.scale * pixelDensity();
    return Math.max(1, Math.round(CONFIG.HUD_LAYOUT.scale * k)) / k;
  }

  // The scale for the bottom bar (Draw button + spell slots + Start Wave
  // button): the usual art scale, stepped down (still whole real pixels
  // per art pixel) until the whole row fits between the screen edges
  // with HUD_LAYOUT.margin to spare on each side. (Both buttons count even
  // when Start Wave is hidden, so the bar doesn't change size.)
  bottomScale() {
    const k = gameScreen.scale * pixelDensity();
    let n = Math.max(1, Math.round(CONFIG.HUD_LAYOUT.barScale * k));
    const width = (name) => this.solid[name] ? this.solid[name].x1 - this.solid[name].x0 + 1 : 0;
    const artW = width("spellSlots") + width("buttonDraw") + width("buttonStartWave");
    const room = CONFIG.GAME_WIDTH - 4 * CONFIG.HUD_LAYOUT.margin; // 2 edges + 2 gaps
    while (n > 1 && (artW * n) / k > room) n--;
    return n / k;
  }

  // Round a screen position to a whole real pixel (keeps pixel art sharp).
  snap(v) {
    const k = gameScreen.scale * pixelDensity();
    return Math.round(v * k) / k;
  }

  // A crisp Pixelify Sans size near `artPx` art pixels (each font pixel =
  // a whole number of real pixels, like the book's text).
  pixelFontSize(artPx) {
    const k = gameScreen.scale * pixelDensity();
    const wanted = artPx * this.artScale();
    const fontPixel = Math.max(1, Math.round(wanted * CONFIG.BOOK_FONT_PIXEL * k));
    return fontPixel / (CONFIG.BOOK_FONT_PIXEL * k);
  }

  // ------------------------------------------------------------------
  // During play (break, wave, and behind the pause screen).
  // ------------------------------------------------------------------
  drawPlay(game) {
    const p = game.players[0];
    const bottom = this.bars ? this.drawArtPlayerPanel(game, p) : this.drawPlayerPanel(game, p);
    this.drawStatusTags(game, p, bottom + 6);
    this.topBoxesBottom = bottom; // (the tutorial text stays below the boxes up top)
    if (this.art && this.art.wavePanel) {
      const waveBottom = this.drawArtWavePanel(game);
      this.drawScorePanel(game, waveBottom + 6);
      this.topBoxesBottom = Math.max(bottom, this.scoreBottom || 0);
      this.drawBanner(game);
    } else {
      this.drawScorePanel(game);
      this.drawWaveInfo(game);
    }
    this.drawHurtFlash(p);
  }

  // Top-left, with the art: bars_empty.png, then each bar cropped from
  // the left to the (smoothly shown) fraction. Under it: the spell in
  // hand. Returns the bottom of what it drew.
  drawArtPlayerPanel(game, p) {
    const L = CONFIG.HUD_LAYOUT;
    const img = this.art.barsEmpty;
    const s = this.artScale();
    // Top-left corner: the solid edge's first `edgeOverlap` columns and
    // rows hang just off the screen.
    const box = this.solid.barsEmpty;
    const x = this.snap(-(box.x0 + L.edgeOverlap) * s), y = this.snap(-(box.y0 + L.edgeOverlap) * s);

    // Shown values: slide DOWN smoothly (95% in barShrinkTime), jump up.
    const dt = Math.min(deltaTime / 1000, 0.1);
    if (!this.shown) this.shown = { hp: p.hp, mana: p.mana };
    const k = 1 - Math.exp((-3 * dt) / L.barShrinkTime);
    for (const [key, actual] of [["hp", p.hp], ["mana", p.mana]]) {
      if (actual < this.shown[key]) this.shown[key] += (actual - this.shown[key]) * k;
      else this.shown[key] = actual;
    }

    const ctx = drawingContext;
    ctx.imageSmoothingEnabled = false;
    image(img, x, y, img.width * s, img.height * s);
    // Health: below 25% it pulses, so you notice you're in danger.
    const low = p.hp / p.maxHp < 0.25;
    ctx.globalAlpha = low ? 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(millis() / 120)) : 1;
    this.drawBarArt(this.bars.health, x, y, s, this.shown.hp / p.maxHp);
    // Mana: dimmer when you can't afford the spell in hand.
    const cost = p.currentCost();
    const canAfford = !p.readySpell || p.mana >= cost;
    ctx.globalAlpha = canAfford ? 1 : 0.55;
    this.drawBarArt(this.bars.mana, x, y, s, this.shown.mana / p.maxMana);
    ctx.globalAlpha = 1;
    // Tutorial: the mana bar gets an outline (that pulses bigger) when a
    // step points at it.
    if (game.tutorial && game.tutorial.highlighted("mana")) {
      const m = this.bars.mana;
      this.outlineRect(x + m.x * s, y + m.y * s, m.w * s, m.h * s);
    }
    ctx.imageSmoothingEnabled = true;
    // "HEALTH" and "MANA" just above their bars.
    push();
    noStroke();
    fill(L.ink);
    textAlign(LEFT, BOTTOM);
    textSize(this.pixelFontSize(L.barLabelSize));
    for (const [bar, label] of [[this.bars.health, "HEALTH"], [this.bars.mana, "MANA"]]) {
      text(label, this.snap(x + bar.x * s), this.snap(y + (bar.y - L.barLabelGap) * s));
    }
    // How much mana you have ("37 / 100"), at the right end of the same line.
    const mb = this.bars.mana;
    textAlign(RIGHT, BOTTOM);
    text(Math.floor(p.mana) + " / " + p.maxMana,
      this.snap(x + (mb.x + mb.w) * s), this.snap(y + (mb.y - L.barLabelGap) * s));
    pop();

    // A tick on the mana bar: what the next cast costs.
    if (p.readySpell) {
      const m = this.bars.mana;
      const tickX = x + (m.x + m.w * Math.min(1, cost / p.maxMana)) * s;
      stroke(255);
      strokeWeight(2);
      line(tickX, y + (m.y - 2) * s, tickX, y + (m.y + m.h + 2) * s);
    }

    // The spell in hand, under the panel (its solid bottom edge), in a box
    // no wider than the panel: from `margin` to the panel's right edge.
    // Long lines wrap.
    this.panelWidth = (box.x1 + 1 - box.x0 - L.edgeOverlap) * s; // (also used by the KILLS box)
    const tx = L.margin;
    const ty = y + (box.y1 + 1) * s + 4;
    const tw = this.panelWidth - L.margin;
    const pad = 6, lineH = L.infoSize + 4;
    textSize(this.crisp(L.infoSize));
    const rows = []; // [text, reddish?]
    const add = (str, red = false) => {
      for (const l of this.wrapText(str, tw - 2 * pad)) rows.push([l, red]);
    };
    if (p.readySpell) {
      add("IN HAND: " + p.readySpell.name);
      add(cost + " mana (" + (p.freshCast ? "fresh" : "quick-cast") + ")");
      add(canAfford ? "left-click to cast" : "not enough mana", !canAfford); // reddish when you can't afford it
    } else {
      add("IN HAND: nothing");
      add("Q = draw a spell");
    }
    const th = rows.length * lineH + 2 * pad - 4;
    this.stoneBox(tx, ty, tw, th, L.stoneDark);
    noStroke();
    textAlign(LEFT, TOP);
    rows.forEach(([l, red], i) => {
      fill(red ? [110, 60, 50] : L.ink);
      text(l, this.snap(tx + pad), this.snap(ty + pad - 1 + i * lineH));
    });
    return ty + th;
  }

  // Split text into lines no wider than maxW (at the current text size).
  wrapText(str, maxW) {
    const lines = [];
    let line = "";
    for (const word of str.split(" ")) {
      const tryLine = line ? line + " " + word : word;
      if (line && textWidth(tryLine) > maxW) {
        lines.push(line);
        line = word;
      } else {
        line = tryLine;
      }
    }
    lines.push(line);
    return lines;
  }

  // One bar from the full picture, the left `fraction` of it.
  drawBarArt(bar, x, y, s, fraction) {
    const f = constrain(fraction, 0, 1);
    if (f <= 0) return;
    const sw = bar.w * f;
    drawingContext.drawImage(bar.canvas, bar.x, bar.y, sw, bar.h, x + bar.x * s, y + bar.y * s, sw * s, bar.h * s);
  }

  // Top-right: wave_panel.png with the wave number and, during a break,
  // the time until the next wave / during a wave, the enemies left.
  // Returns its bottom edge.
  drawArtWavePanel(game) {
    const L = CONFIG.HUD_LAYOUT, T = L.waveText;
    const img = this.art.wavePanel;
    const s = this.artScale();
    // Top-right corner: the solid edge's last `edgeOverlap` columns and
    // first rows hang just off the screen.
    const box = this.solid.wavePanel;
    const x = this.snap(CONFIG.GAME_WIDTH - (box.x1 + 1 - L.edgeOverlap) * s);
    const y = this.snap(-(box.y0 + L.edgeOverlap) * s);
    drawingContext.imageSmoothingEnabled = false;
    image(img, x, y, img.width * s, img.height * s);
    drawingContext.imageSmoothingEnabled = true;

    const w = game.waves;
    const state = game.state === STATES.PAUSED ? game.stateBeforePause : game.state;
    const onBreak = state === STATES.BREAK;
    const title = "WAVE " + (onBreak ? w.waveNumber + 1 : w.waveNumber);
    // (During the tutorial the countdown is hidden: it isn't running.)
    const info = game.tutorial ? "TUTORIAL"
      : onBreak ? "STARTS IN " + Math.ceil(w.breakTimeLeft) + "s" : w.enemiesLeft(game) + " ENEMIES LEFT";
    push();
    if (bookArt && bookArt.font) textFont(bookArt.font);
    noStroke();
    fill(CONFIG.BOOK_INK);
    textAlign(CENTER, CENTER);
    textSize(this.pixelFontSize(T.titleSize));
    text(title, this.snap(x + T.x * s), this.snap(y + T.titleY * s));
    textSize(this.pixelFontSize(T.infoSize));
    text(info, this.snap(x + T.x * s), this.snap(y + T.infoY * s));
    pop();

    return y + (box.y1 + 1) * s;
  }

  // ---------------- a new spell's reveal paper ----------------

  // Called every frame before the game updates. Follows the first spell
  // in game.revealQueue: times its pop-up, waits (after a short guard)
  // for any click or key, fades it out, then removes it from the queue
  // (the next one, if any, pops up after). Returns true while a paper is
  // showing, so sketch.js can keep other input away from the game.
  updateReveal(game, input, camera) {
    if (game.revealQueue.length === 0) {
      this.reveal = null;
      return false;
    }
    const L = CONFIG.REVEAL_LOOK;
    const dt = Math.min(deltaTime / 1000, 0.1);
    const item = game.revealQueue[0];
    if (!this.reveal || this.reveal.item !== item) {
      // Where the scroll is on screen right now (the paper grows from there).
      const z = camera.zoom;
      this.reveal = {
        item, t: 0, out: -1,
        fromX: (item.x - camera.snapWorld(camera.x)) * z,
        fromY: (item.y - camera.snapWorld(camera.y)) * z,
      };
    }
    const r = this.reveal;
    r.t += dt;
    const pressed = input.keysPressed.size > 0 ||
      input.pointerEvents.some((e) => e.type === "down" || e.type === "rightdown");
    if (r.out < 0 && r.t >= L.inputGuard && pressed) r.out = 0; // start fading out
    if (r.out >= 0) {
      r.out += dt;
      if (r.out >= L.fadeTime) {
        game.revealQueue.shift(); // done: the game carries on (or the next paper)
        this.reveal = null;
      }
    }
    return true;
  }

  // The paper: growing from the scroll's spot to the middle of the
  // screen (fast, then slowing down), the game behind darkened a little;
  // fading out once closed. Only the paper itself, no text.
  drawReveal(game) {
    const r = this.reveal;
    if (!r) return;
    const img = REVEAL_IMAGES[r.item.id];
    if (!img) return;
    const L = CONFIG.REVEAL_LOOK;
    const pop = constrain(r.t / L.popTime, 0, 1);
    const grow = 1 - Math.pow(1 - pop, 3); // ease-out
    const fade = r.out >= 0 ? constrain(1 - r.out / L.fadeTime, 0, 1) : 1;
    const ctx = drawingContext;

    noStroke();
    fill(0, 255 * L.dim * grow * fade);
    rect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);

    const k = gameScreen.scale * pixelDensity();
    const full = Math.max(1, Math.round(L.scale * k)) / k; // whole real pixels per art pixel
    const s = full * (0.1 + 0.9 * grow);
    const cx = lerp(r.fromX, CONFIG.GAME_WIDTH / 2, grow);
    const cy = lerp(r.fromY, CONFIG.GAME_HEIGHT / 2, grow);
    ctx.globalAlpha = fade;
    ctx.imageSmoothingEnabled = false;
    const w = img.width * s, h = img.height * s;
    image(img, pop >= 1 ? this.snap(cx - w / 2) : cx - w / 2, pop >= 1 ? this.snap(cy - h / 2) : cy - h / 2, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;

    // Above the paper, once it has popped up: what kind of spell it is
    // and its name.
    if (pop >= 1) {
      const id = r.item.id;
      const isElement = !!ELEMENTS[id];
      const name = (ELEMENTS[id] || MODIFIERS[id]).name.toUpperCase();
      const a = 255 * fade;
      const top = cy - h / 2;
      textAlign(CENTER, BOTTOM);
      this.outlinedText(isElement ? "NEW ELEMENT" : "NEW MODIFIER", this.snap(cx), this.snap(top - 46), 18, [230, 220, 190, a], a);
      this.outlinedText(name, this.snap(cx), this.snap(top - 6), 40, [255, 255, 255, a], a);
    }
  }

  // ---------------- the Draw / Start Wave buttons ----------------

  // The two buttons' screen rectangles (their solid part), next to the
  // spell slots along the bottom: Draw to the left, Start Wave to the
  // right, HUD_LAYOUT.margin apart. Start Wave only during a break.
  // During the tutorial, Skip Tutorial takes Start Wave's place (until
  // the tutorial's last step brings Start Wave back).
  // Neither while the spell book is open (the spell bar is hidden then).
  buttons(game) {
    const art = spellBook && spellBook.artLayout();
    if (!art || !this.art.buttonDraw || drawingCanvas.isOpen) return [];
    const L = CONFIG.HUD_LAYOUT, s = this.bottomScale();
    if (!this.buttonBoxes) {
      this.buttonBoxes = { draw: this.solid.buttonDraw };
      if (this.art.buttonStartWave) this.buttonBoxes.start = this.solid.buttonStartWave;
    }
    const bottom = CONFIG.GAME_HEIGHT - L.margin;
    const place = (name, img, box, rightEdge, leftEdge) => {
      const w = (box.x1 - box.x0 + 1) * s, h = (box.y1 - box.y0 + 1) * s;
      const x = rightEdge !== undefined ? rightEdge - w : leftEdge;
      return { name, img, box, x, y: bottom - h, w, h, s };
    };
    const list = [place("draw", this.art.buttonDraw, this.buttonBoxes.draw, art.box.x - L.margin)];
    const state = game.state;
    const right = art.box.x + art.box.w + L.margin;
    if (game.tutorial && !game.tutorial.showStartButton()) {
      if (this.art.buttonSkip) list.push(place("skip", this.art.buttonSkip, this.solid.buttonSkip, undefined, right));
    } else if (state === STATES.BREAK && this.buttonBoxes.start) {
      list.push(place("start", this.art.buttonStartWave, this.buttonBoxes.start, undefined, right));
    }
    return list;
  }

  // Which button (name) is at this screen point, or null.
  buttonAt(game, gx, gy) {
    for (const b of this.buttons(game)) {
      if (gx >= b.x && gx <= b.x + b.w && gy >= b.y && gy <= b.y + b.h) return b.name;
    }
    return null;
  }

  // Draw them. Under the mouse: a little bigger and brighter; held down:
  // a little smaller (pressed in). Scaled around their middle.
  drawButtons(game) {
    const L = CONFIG.HUD_LAYOUT;
    const m = gameScreen.toGame(mouseX, mouseY);
    const ctx = drawingContext;
    for (const b of this.buttons(game)) {
      const over = m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;
      // Tutorial: the button a step points at gets an outline and grows
      // and shrinks with the pulse.
      const glowName = { draw: "drawButton", start: "startButton" }[b.name];
      const lit = game.tutorial && glowName && game.tutorial.highlighted(glowName);
      const k = (over ? (mouseIsPressed ? L.buttonPressScale : L.buttonHoverScale) : 1) * (lit ? this.pulseScale() : 1);
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const img = b.img;
      const src = img.canvas || img.elt || img; // (a p5 image or a plain canvas)
      const fullW = img.width * b.s * k, fullH = img.height * b.s * k;
      // The picture's top-left, so its solid part stays centred on (cx, cy).
      const ix = cx - ((b.box.x0 + (b.box.x1 - b.box.x0 + 1) / 2) * b.s * k);
      const iy = cy - ((b.box.y0 + (b.box.y1 - b.box.y0 + 1) / 2) * b.s * k);
      if (lit) this.outlineImage(img, ix, iy, fullW, fullH);
      ctx.imageSmoothingEnabled = false;
      // The book can't be opened in this tutorial step: Draw looks faded.
      const locked = b.name === "draw" && game.tutorial && !game.tutorial.bookAllowed();
      if (locked) ctx.globalAlpha = 0.45;
      ctx.drawImage(src, ix, iy, fullW, fullH);
      ctx.globalAlpha = 1;
      if (b.name === "skip" && !this.skipHasText) {
        // The words, in the middle of the button's solid part.
        push();
        noStroke();
        fill(TUTORIAL.skipTextColour);
        textAlign(CENTER, CENTER);
        textSize(this.pixelFontSize(TUTORIAL.skipTextSize) * (b.s / this.artScale()) * k);
        text(TUTORIAL.skipText, this.snap(cx), this.snap(cy));
        pop();
      }
      if (over && !mouseIsPressed && !locked) {
        // Brighter: the same picture again, added on top faintly.
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.15;
        ctx.drawImage(src, ix, iy, fullW, fullH);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
      ctx.imageSmoothingEnabled = true;
    }
  }

  // The big banner in the middle ("WAVE 3", "WAVE 3 CLEARED"), fading out.
  drawBanner(game) {
    const w = game.waves;
    const cx = CONFIG.GAME_WIDTH / 2;
    let bannerText = null;
    let alpha = 255;
    if (w.isIncoming(game)) {
      bannerText = "WAVE " + (w.waveNumber + 1) + " INCOMING  " + Math.ceil(w.breakTimeLeft);
    } else if (w.banner) {
      bannerText = w.banner.text;
      alpha = 255 * Math.min(1, w.banner.timeLeft / 0.5);
    }
    if (!bannerText) return;
    textAlign(CENTER, CENTER);
    this.outlinedText(bannerText, cx, 182, 40, [255, 255, 255, alpha], alpha);
  }

  // Top-left (placeholder version, used if the art is missing): health,
  // mana, spell in hand. Returns its bottom edge.
  drawPlayerPanel(game, p) {
    const x = 12, y = 12, w = 410, h = 96;
    this.panel(x, y, w, h);

    // ---- HEALTH ----
    // Below 25% the bar pulses, so you notice you're in danger.
    const low = p.hp / p.maxHp < 0.25;
    const pulse = low ? 150 + 105 * (0.5 + 0.5 * Math.sin(millis() / 120)) : 245;
    this.bar(x + 70, y + 12, 200, 16, p.hp / p.maxHp, pulse);
    this.label("HEALTH", x + 10, y + 20);
    this.value(Math.ceil(p.hp) + " / " + p.maxHp + (low ? "  LOW!" : ""), x + 278, y + 20);

    // ---- MANA ----
    // If you can't afford the spell in hand, the bar dims; a tick mark
    // shows how much the next cast costs.
    const cost = p.currentCost();
    const canAfford = !p.readySpell || p.mana >= cost;
    this.bar(x + 70, y + 36, 200, 16, p.mana / p.maxMana, canAfford ? 200 : 120);
    if (p.readySpell) {
      const tickX = x + 70 + 200 * Math.min(1, cost / p.maxMana);
      stroke(255);
      strokeWeight(2);
      line(tickX, y + 33, tickX, y + 55);
    }
    this.label("MANA", x + 10, y + 44);
    this.value(Math.floor(p.mana) + " / " + p.maxMana + "  +" + p.manaRegen + "/s", x + 278, y + 44);

    // ---- SPELL IN HAND ----
    noStroke();
    textAlign(LEFT, CENTER);
    textSize(13);
    if (p.readySpell) {
      fill(255);
      const how = p.freshCast ? "freshly drawn" : "quick-cast";
      text("IN HAND: " + p.readySpell.name, x + 10, y + 68);
      fill(canAfford ? 210 : 150);
      textSize(11);
      text(cost + " mana (" + how + ")" + (canAfford ? "  —  left-click to cast" : "  —  not enough mana"),
        x + 10, y + 84);
    } else {
      fill(210);
      text("IN HAND: nothing  —  press Q to draw a spell", x + 10, y + 74);
    }
    return y + h;
  }

  // Small "pill" tags under the player panel for anything active.
  drawStatusTags(game, p, y = 114) {
    const tags = [];
    p.shields.forEach((sh, i) => {
      tags.push((i === 0 ? "SHIELD " : "INNER SHIELD ") + Math.ceil(sh.absorb) + " · " + sh.timeLeft.toFixed(1) + "s");
    });
    if (p.empower > 0) tags.push("NEXT SPELL +" + Math.round(p.empower * 100) + "%");
    if (p.growTimer > 0) tags.push("GROWN · " + p.growTimer.toFixed(1) + "s");
    const clone = game.clones.find((c) => c.ownerId === p.id);
    if (clone) tags.push("CLONE READY · " + clone.timeLeft.toFixed(1) + "s");
    if (game.timeScale < 1) tags.push("TIME SLOWED");

    let x = 12;
    textSize(11);
    for (const t of tags) {
      const w = textWidth(t) + 16;
      noStroke();
      fill(230, 220);
      rect(x, y, w, 20, 10);
      fill(30);
      textAlign(CENTER, CENTER);
      text(t, x + w / 2, y + 10);
      x += w + 6;
    }
  }

  // Top-right: kills and best wave.
  // (With the art: no wider than the health/mana panel, the same size
  // text as the IN HAND box.)
  drawScorePanel(game, y = 12) {
    const L = CONFIG.HUD_LAYOUT;
    const art = this.panelWidth > 0;
    const lineH = art ? L.infoSize + 4 : 20;
    const w = art ? this.panelWidth - L.margin : 200, h = 2 * lineH + 8;
    const x = CONFIG.GAME_WIDTH - w - L.margin;
    this.stoneBox(x, y, w, h, L.stoneDark);
    this.scoreBottom = y + h;
    // Under it, reminders: sound off, debug mode on.
    textAlign(RIGHT, TOP);
    if (sounds && sounds.muted) {
      this.outlinedText("SOUND OFF (M)", this.snap(x + w), this.snap(this.scoreBottom + 4), 11, 255);
      this.scoreBottom += 18;
    }
    if (game.debugMode) {
      this.outlinedText("DEBUG KEYS ON", this.snap(x + w), this.snap(this.scoreBottom + 4), 11, 255);
      this.scoreBottom += 18;
    }
    noStroke();
    fill(L.ink);
    textSize(this.crisp(art ? L.infoSize : 12));
    const row1 = y + 4 + lineH / 2, row2 = row1 + lineH;
    textAlign(LEFT, CENTER);
    text("KILLS", this.snap(x + 6), this.snap(row1));
    text("BEST WAVE", this.snap(x + 6), this.snap(row2));
    textAlign(RIGHT, CENTER);
    text(String(game.kills), this.snap(x + w - 6), this.snap(row1));
    text(String(Math.max(game.bestWave, game.waves.waveNumber)), this.snap(x + w - 6), this.snap(row2));
  }

  // Top-centre: wave number / break countdown. Middle: big banners
  // ("WAVE 3", "WAVE 3 CLEARED", "WAVE 4 INCOMING").
  drawWaveInfo(game) {
    const w = game.waves;
    // Centred, but on a narrow window pushed right so it never overlaps
    // the player panel on the left (which ends at x = 422).
    const cx = Math.max(CONFIG.GAME_WIDTH / 2, 600);
    const state = game.state === STATES.PAUSED ? game.stateBeforePause : game.state;

    noStroke();
    fill(255);
    textAlign(CENTER, TOP);
    textSize(24);
    if (state === STATES.BREAK) {
      text("BREAK  ·  wave " + (w.waveNumber + 1) + " in " + Math.ceil(w.breakTimeLeft) + "s", cx, 12);
      textSize(13);
      fill(220);
      text("Draw and test spells freely  ·  N = start the wave now", cx, 42);
    } else {
      text("WAVE " + w.waveNumber, cx, 12);
      textSize(14);
      fill(220);
      text("Enemies left: " + w.enemiesLeft(game), cx, 42);
    }

    // Big banner, fading out.
    let bannerText = null;
    let alpha = 255;
    if (w.isIncoming(game)) {
      bannerText = "WAVE " + (w.waveNumber + 1) + " INCOMING  " + Math.ceil(w.breakTimeLeft);
    } else if (w.banner) {
      bannerText = w.banner.text;
      alpha = 255 * Math.min(1, w.banner.timeLeft / 0.5); // fade over the last half second
    }
    if (bannerText) {
      fill(0, alpha * 0.5);
      rectMode(CENTER);
      rect(cx, 180, 540, 70, 10);
      rectMode(CORNER);
      fill(255, alpha);
      textAlign(CENTER, CENTER);
      textSize(40);
      text(bannerText, cx, 182);
    }
  }

  // A white flash around the screen edges right after you lose health.
  drawHurtFlash(p) {
    if (p.hurtTimer <= 0) return;
    const a = 140 * (p.hurtTimer / CONFIG.HURT_FLASH_TIME);
    noFill();
    stroke(255, a);
    strokeWeight(24);
    rect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);
  }

  // ------------------------------------------------------------------
  // Full-screen states: title, pause, game over.
  // ------------------------------------------------------------------
  drawScreens(game, recognizer) {
    if (![STATES.TITLE, STATES.PAUSED, STATES.GAME_OVER].includes(game.state)) return;
    // These screens are designed 1000 units wide. On a narrower window,
    // shrink them (around the top-centre) so nothing runs off the sides.
    const fit = Math.min(1, CONFIG.GAME_WIDTH / 1000);
    this.dimScreen(game.state === STATES.GAME_OVER ? 185 : 175);
    push();
    translate(CONFIG.GAME_WIDTH / 2, 0);
    scale(fit);
    const cx = 0; // centre line (after the translate above)
    const cy = CONFIG.GAME_HEIGHT / 2;

    if (game.state === STATES.TITLE) {
      // The title card (title.png), or the words if it didn't load.
      // Everything below is pushed down by `y` so it sits under the card.
      let y = 0;
      if (this.art.title) {
        y = this.drawTitleCard(cx, 24) - 150;
      } else {
        this.bigText("WACKY WIZARDZ", cx, 150, 72);
      }
      this.smallText("Draw spells. Survive the waves.", cx, y + 205, 18);
      this.smallText("ENTER = start     T = record your spell symbols", cx, y + 250, 20);
      this.smallText("DEBUG:   U = start with every symbol  [" + (CONFIG.START_WITH_ALL_SYMBOLS ? "ON" : "OFF") +
        "]      [ / ] = start at wave  [" + CONFIG.DEBUG_START_WAVE + "]", cx, y + 280, 15);
      if (game.bestWave > 0) this.smallText("Best: wave " + game.bestWave, cx, y + 304, 15);
      this.drawControls(cx, y + 340);
    } else if (game.state === STATES.PAUSED) {
      this.bigText("PAUSED", cx, 130, 56);
      this.smallText("P, Esc or H to resume", cx, 178, 18);
      // DEBUG mode (L): its state, and while on, the keys and the next wave.
      const next = game.waves.waveNumber + (game.stateBeforePause === STATES.WAVE ? 0 : 1);
      this.smallText("DEBUG:   L = debug keys anytime  [" + (game.debugMode ? "ON" : "OFF") + "]" +
        (game.debugMode ? "      [ / ] = change wave  (" + (game.stateBeforePause === STATES.WAVE ? "now in wave " : "next: wave ") + next +
          ")      U = unlock every symbol" : ""), cx, 212, 15);
      this.drawControls(cx, 250);
    } else if (game.state === STATES.GAME_OVER) {
      this.bigText("GAME OVER", cx, cy - 70, 64);
      this.smallText("You reached wave " + game.waves.waveNumber + "   ·   Enemies defeated: " + game.kills, cx, cy, 20);
      this.smallText(game.newBest ? "NEW BEST!" : "Best: wave " + game.bestWave, cx, cy + 34, 20);
      this.smallText("R = restart", cx, cy + 90, 20);
    }
    pop();
  }

  // The title card: only its solid part (the PNG has a lot of see-through
  // space around the words), CONFIG.HUD_LAYOUT.titleScale screen units
  // per art pixel, centred on cx with its top at `top`. Pixels stay sharp.
  // Returns where its bottom ends up.
  drawTitleCard(cx, top) {
    const img = this.art.title, b = this.solid.title;
    const k = CONFIG.HUD_LAYOUT.titleScale;
    // (2 pixels of room, so soft see-through edges aren't cut off.)
    const x0 = Math.max(0, b.x0 - 2), y0 = Math.max(0, b.y0 - 2);
    const w = Math.min(img.width, b.x1 + 3) - x0, h = Math.min(img.height, b.y1 + 3) - y0;
    const ctx = drawingContext;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img.canvas || img.elt, x0, y0, w, h, this.snap(cx - (w * k) / 2), this.snap(top), w * k, h * k);
    ctx.imageSmoothingEnabled = true;
    return top + h * k;
  }

  // Every control, in two columns, centred on cx.
  drawControls(cx, top) {
    const left = [
      ["WASD / arrows", "move"],
      ["Left-click", "cast the spell in hand"],
      ["Right-click", "staff swing"],
      ["Q", "open / hide the spell canvas"],
      ["Drag", "draw a symbol"],
      ["Shift + drag", "draw a connecting line"],
      ["Enter", "confirm spell (saves it to the bar)"],
      ["Walk over a drop", "pick it up (spell scroll / mana / health)"],
    ];
    const right = [
      ["Backspace / C", "undo / clear (canvas)"],
      ["Space", "next saved spell"],
      ["1–6 or click slot", "choose a saved spell"],
      ["Right-click slot", "delete a saved spell"],
      ["N", "start the next wave (in a break)"],
      ["P / Esc / H", "pause and show controls"],
      ["M", "sound on / off"],
      ["` (backtick)", "debug info on / off"],
      ["U", "debug: unlock every symbol"],
      ["[ / ]", "debug: start / next wave (tutorial: step)"],
      ["L (paused)", "debug: [ / ] and U anytime"],
    ];
    const L = CONFIG.HUD_LAYOUT;
    this.stoneBox(cx - 470, top - 14, 940, Math.max(left.length, right.length) * 26 + 28, L.stoneLight); // tall enough for the longer column
    const drawColumn = (rows, x) => {
      rows.forEach(([key, what], i) => {
        const y = top + i * 26;
        noStroke();
        fill(L.ink);
        textAlign(RIGHT, TOP);
        textSize(this.crisp(14));
        text(key, x + 150, y);
        fill(L.stoneEdge);
        textAlign(LEFT, TOP);
        text(what, x + 166, y);
      });
    };
    drawColumn(left, cx - 460);
    drawColumn(right, cx + 10);
  }

  // ------------------------------------------------------------------
  // Debug info (toggle with the ` key).
  // ------------------------------------------------------------------
  drawDebug(game) {
    const p = game.players[0];
    const lines = [
      "DEBUG  (` to hide)",
      "FPS: " + Math.round(frameRate()),
      "State: " + game.state + "  " + game.stateTime.toFixed(1) + "s",
      "Player: (" + Math.round(p.x) + ", " + Math.round(p.y) + ") facing " + p.facing +
        "   ground: " + (gameMap.movement ? TERRAIN_NAMES[gameMap.movement.codeAt(p.x, p.y)] : "?") +
        (p.onStairs ? " (ON STAIRS)" : "") + (p.behind ? "  BEHIND" : ""),
      "Enemies: " + game.enemies.length + "   drawn: " + (renderer.enemiesDrawn ?? 0) +
        "   chasing: " + game.enemies.filter((e) => e.mode === "chase").length,
      "Spells: " + game.projectiles.length +
        "   Arrows: " + game.enemyProjectiles.length + "   Effects: " + game.effects.length,
      "Test keys: G = spawn goblin   B = spawn brute",
    ];
    const x = CONFIG.GAME_WIDTH - 372, y = 150;
    textAlign(LEFT, TOP);
    lines.forEach((l, i) => this.outlinedText(l, x + 10, y + 8 + i * 17, 12, 255));
  }

  // ------------------------------------------------------------------
  // Little drawing helpers.
  // ------------------------------------------------------------------
  // The tutorial
  // ------------------------------------------------------------------

  // How much bigger a highlighted thing is right now (1 = normal size).
  // It grows and shrinks back smoothly over pulseTime seconds, then stays
  // at normal size for pulseRest seconds, and again.
  pulseScale() {
    const T = TUTORIAL;
    const u = ((millis() / 1000) % (T.pulseTime + T.pulseRest)) / T.pulseTime; // 0 → 1 while pulsing
    return u < 1 ? 1 + T.pulseGrow * Math.sin(u * Math.PI) : 1;
  }

  // A rectangle (x, y, w, h) made k times bigger around its middle.
  grow(x, y, w, h, k) {
    return { x: x + (w - w * k) / 2, y: y + (h - h * k) / 2, w: w * k, h: h * k };
  }

  // A solid one-colour copy of a picture (same shape), made once per
  // picture and colour, then kept (a WeakMap forgets it if the picture
  // goes away).
  silhouette(source, colour) {
    if (!this.silhouettes) this.silhouettes = new WeakMap();
    let byColour = this.silhouettes.get(source);
    if (!byColour) this.silhouettes.set(source, (byColour = {}));
    const key = colour.join(",");
    if (!byColour[key]) {
      const c = document.createElement("canvas");
      c.width = source.width; c.height = source.height;
      const g = c.getContext("2d");
      g.drawImage(source, 0, 0);
      g.globalCompositeOperation = "source-in"; // keep the shape, change the colour
      g.fillStyle = "rgb(" + key + ")";
      g.fillRect(0, 0, c.width, c.height);
      byColour[key] = c;
    }
    return byColour[key];
  }

  // A solid ring r thick around a picture's shape (draw it BEFORE the
  // picture, which then covers the middle): the one-colour copy, drawn
  // nudged r away in 16 directions (and half as far, for thick rings, so
  // there are no gaps).
  // crop: {x, y, w, h} in the picture's pixels, to use only that part.
  shapeRing(source, x, y, w, h, colour, r, crop = null) {
    const shape = this.silhouette(source, colour);
    const ctx = drawingContext;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const d of r > 3 ? [r, r / 2] : [r]) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
        if (crop) ctx.drawImage(shape, crop.x, crop.y, crop.w, crop.h, x + dx, y + dy, w, h);
        else ctx.drawImage(shape, x + dx, y + dy, w, h);
      }
    }
    ctx.restore();
  }

  // The tutorial's highlight around a picture: a big outline in
  // outlineColour (draw it BEFORE the picture).
  outlineImage(img, x, y, w, h) {
    const T = TUTORIAL, source = img.canvas || img.elt || img;
    this.shapeRing(source, x, y, w, h, T.outlineColour, T.outlineSize);
  }

  // The tutorial's highlight around a rectangle (e.g. the mana bar),
  // growing and shrinking with the pulse.
  outlineRect(x, y, w, h) {
    const T = TUTORIAL, ctx = drawingContext;
    const g = this.grow(x, y, w, h, this.pulseScale());
    const r = T.outlineSize;
    ctx.save();
    ctx.strokeStyle = "rgb(" + T.outlineColour.join(",") + ")";
    ctx.lineWidth = r;
    ctx.strokeRect(g.x - r / 2, g.y - r / 2, g.w + r, g.h + r); // just outside the bar
    ctx.restore();
  }

  // The current tutorial instruction, outlined like the banners. Words
  // marked {blue:…} / {purple:…} in data/tutorial.js are coloured; long
  // messages wrap onto more lines.
  // Where: book closed → just above the spell slots (its last line ends
  // messageGap above them). Book open → just above the book (but below
  // the IN HAND / KILLS boxes); if it doesn't fit there, the text shrinks
  // (not below messageMinSize).
  drawTutorial(game) {
    const t = game.tutorial;
    if (!t || game.state === STATES.PAUSED || game.state === STATES.GAME_OVER) return;
    const T = TUTORIAL;
    const W = CONFIG.GAME_WIDTH, maxW = Math.min(W * 0.9, T.messageMaxWidth);
    const slots = spellBook && spellBook.artLayout();
    // (Leaving room for the slot in hand, which sits higher, with its outline.)
    const L = CONFIG.HUD_LAYOUT;
    const slotsTop = slots ? slots.box.y - (L.slotLift + L.slotOutline) * slots.s : CONFIG.GAME_HEIGHT - 110;
    const continueH = t.waitingForClick() ? T.continueSize + 4 : 0;

    let area; // { top, bottom } the message must fit in
    if (drawingCanvas.isOpen && bookArt) {
      // (book.png has see-through space above the book itself: measure
      // where the solid part starts, once.)
      if (!this.bookSolid) this.bookSolid = this.solidBox(bookArt.book);
      const top = Math.max(T.messageTop, (this.topBoxesBottom || 0) + T.messageGap); // below the IN HAND / KILLS boxes
      area = { top, bottom: bookArt.y + this.bookSolid.y0 * bookArt.scale - T.messageGap };
    } else {
      area = { top: 0, bottom: slotsTop - T.messageGap };
    }

    push();
    // The biggest size (up to messageSize) whose lines fit in the area.
    let size = T.messageSize, lines, lineH;
    for (;;) {
      textSize(this.crisp(size));
      lines = this.wrapColouredWords(this.colouredWords(t.step.message), maxW);
      lineH = size * T.messageLineGap;
      if (lines.length * lineH + continueH <= area.bottom - area.top || size <= T.messageMinSize) break;
      size -= 2;
    }
    const totalH = lines.length * lineH + continueH;
    // Book open or closed: sitting just above the book / the slots.
    const top = area.bottom - totalH;

    textAlign(LEFT, TOP);
    lines.forEach((line, row) => {
      const width = line.reduce((sum, w) => sum + w.width, 0);
      let x = W / 2 - width / 2;
      const y = top + row * lineH;
      for (const w of line) {
        this.outlinedText(w.text, this.snap(x), this.snap(y), size, w.colour ? T.colours[w.colour] : 255);
        x += w.width;
      }
    });
    // "click to continue" under steps that wait for a click.
    if (continueH) {
      textAlign(CENTER, TOP);
      this.outlinedText(T.continueText, W / 2, this.snap(top + lines.length * lineH + 2), T.continueSize, 210);
    }
    pop();
  }

  // "Draw an {blue:element}." → a list of words (each with its trailing
  // space and colour), ready to be wrapped into lines.
  colouredWords(message) {
    const words = [];
    const parts = message.split(/(\{[a-z]+:[^}]*\})/); // keep the {…} pieces
    for (const part of parts) {
      const marked = part.match(/^\{([a-z]+):([^}]*)\}$/);
      const colour = marked ? marked[1] : null;
      const str = marked ? marked[2] : part;
      // Split into words, keeping the spaces with the word before them.
      for (const piece of str.match(/\S+\s*|\s+/g) || []) words.push({ text: piece, colour });
    }
    return words;
  }

  // Put words into lines no wider than maxW (uses the current text size).
  wrapColouredWords(words, maxW) {
    // p5 measures a space at the END of some text as 0 wide, so spaces
    // are measured separately: "x x" minus "xx" = one space.
    // The black outline (outlinedText) eats into the gaps between words,
    // so each space is also widened by the outline's thickness.
    const spaceW = textWidth("x x") - textWidth("xx") + textSize() * CONFIG.HUD_LAYOUT.outline;
    const widthOf = (str) => textWidth(str.trimEnd()) + (str.length - str.trimEnd().length) * spaceW;
    const lines = [[]];
    let lineW = 0;
    for (const w of words) {
      w.width = widthOf(w.text);
      const line = lines[lines.length - 1];
      if (line.length > 0 && lineW + textWidth(w.text.trimEnd()) > maxW && /\s$/.test(line[line.length - 1].text)) {
        lines.push([w]);
        lineW = w.width;
      } else {
        line.push(w);
        lineW += w.width;
      }
    }
    // A line's last space shouldn't count when centring it.
    for (const line of lines) {
      const last = line[line.length - 1];
      if (last) last.width = textWidth(last.text.trimEnd());
    }
    return lines;
  }

  // ------------------------------------------------------------------
  // A solid stone-grey box (colours from the health/mana panel's art)
  // with a thin darker edge.
  stoneBox(x, y, w, h, colour) {
    stroke(CONFIG.HUD_LAYOUT.stoneEdge);
    strokeWeight(2);
    fill(colour);
    rect(this.snap(x), this.snap(y), w, h, 2);
    noStroke();
  }

  // A crisp Pixelify Sans size near `size` screen units (each font pixel
  // a whole number of real pixels).
  crisp(size) {
    const k = gameScreen.scale * pixelDensity();
    const fontPixel = Math.max(1, Math.round(size * CONFIG.BOOK_FONT_PIXEL * k));
    return fontPixel / (CONFIG.BOOK_FONT_PIXEL * k);
  }

  // Text with a black outline (for titles): the outline is drawn first
  // as a thick black stroke, then the letters on top. colour: a grey or
  // [r, g, b(, a)]. alpha fades the outline too. Uses the current textAlign.
  outlinedText(str, x, y, size, colour = 255, alpha = 255) {
    textSize(this.crisp(size));
    noFill();
    stroke(0, alpha);
    strokeWeight(Math.max(2, size * CONFIG.HUD_LAYOUT.outline));
    strokeJoin(ROUND);
    text(str, x, y);
    noStroke();
    fill(colour);
    text(str, x, y);
  }

  // A dark see-through box behind HUD text. alpha 255 = solid.
  // (Only the placeholder panels still use it.)
  panel(x, y, w, h, alpha = 120) {
    noStroke();
    fill(0, alpha);
    rect(x, y, w, h, 8);
  }

  // A bar from 0 to 1 full. shade = colour of the filled part.
  bar(x, y, w, h, amount, shade) {
    noStroke();
    fill(45);
    rect(x, y, w, h, 3);
    fill(shade);
    rect(x, y, w * constrain(amount, 0, 1), h, 3);
  }

  label(str, x, y) {
    noStroke();
    fill(200);
    textAlign(LEFT, CENTER);
    textSize(11);
    text(str, x, y);
  }

  value(str, x, y, align = LEFT) {
    noStroke();
    fill(255);
    textAlign(align, CENTER);
    textSize(12);
    text(str, x, y);
  }

  dimScreen(alpha) {
    noStroke();
    fill(0, alpha);
    rect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);
  }

  // Titles: big, white, outlined in black.
  bigText(str, x, y, size) {
    textAlign(CENTER, CENTER);
    this.outlinedText(str, x, y, size, 255);
  }

  smallText(str, x, y, size = 18) {
    noStroke();
    fill(220);
    textAlign(CENTER, CENTER);
    textSize(this.crisp(size));
    text(str, x, y);
  }
}

// ###################################################################
// ### FILE: systems/Combat.js
// ###################################################################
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

// ###################################################################
// ### FILE: systems/WaveManager.js
// ###################################################################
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

// ###################################################################
// ### FILE: systems/Tutorial.js
// ###################################################################
// =====================================================================
// systems/Tutorial.js — runs the steps in data/tutorial.js.
//
// A Tutorial exists only while the tutorial is running (game.tutorial;
// null the rest of the time). It's started by Game.startRun() at the
// beginning of every new game, and ends when the Start Wave button is
// clicked in the last step, or when Skip Tutorial is pressed
// (Game.endTutorial). Nothing about it is saved: a new game always
// starts again from step 1.
//
// HOW A STEP FINISHES
// Every frame, Game.update calls tutorial.update(dt, game, intent).
// The intent carries what happened in the spell book this frame
// (intent.book, filled in by sketch.js, because the book is local UI):
//   open        is the book open right now?
//   closed      was it closed this frame?
//   symbols     ids of the symbols recognised on the page
//   spell       the spell the page builds right now (or null)
//   undid       undo or clear was used this frame
//   saved       the spell was saved this frame
//   continued   a "click to continue" click happened this frame
// and the Game adds its own events (a spell was cast) with note().
// The step's `doneWhen` says which of these finishes it.
//
// The rest of the game asks the tutorial questions instead of reading
// the steps itself: bookAllowed(), toolAllowed(), spellShown(),
// highlighted(), showStartButton().
// =====================================================================

// The tool names used in data/tutorial.js → the spell book's own names
// for them (BOOK_TOOLS in config.js).
const TUTORIAL_TOOL_NAMES = {
  symbolPot: "potSymbol",
  connectPot: "potConnect",
  undo: "hourglass",
  clear: "pageClear",
  save: "quill",
};

class Tutorial {
  constructor(game) {
    this.index = 0;     // which step (position in TUTORIAL_STEPS)
    this.time = 0;      // seconds spent in this step
    this.events = [];   // things the Game saw this frame, e.g. "cast"
    this.traced = [];   // the symbols of the latest step that had a trace
    this.seen = new Set(); // ids of steps already shown (for `once` steps)
    this.goblin = game.spawnTutorialGoblin();
    this.enter(game, 0);
  }

  // The current step's data.
  get step() {
    return TUTORIAL_STEPS[this.index];
  }

  // Step number for people (1, 2, 3…).
  get number() {
    return this.index + 1;
  }

  // The position of the step with this id (or -1).
  indexOf(id) {
    return TUTORIAL_STEPS.findIndex((s) => s.id === id);
  }

  // Start step number `index`. back = true when going back to it (book
  // closed / undo): then its clearPage doesn't apply, so an undo in a
  // later step doesn't wipe the rest of the drawing.
  enter(game, index, back = false) {
    this.index = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, index));
    this.time = 0;
    const s = this.step;
    if (s.id) this.seen.add(s.id);
    // Spells learned in this step (for every player).
    for (const id of s.unlock || []) {
      for (const p of game.players) if (!p.unlocked.includes(id)) p.unlocked.push(id);
    }
    if (s.trace) this.traced = s.trace;
    if (s.wakeGoblin && this.goblin) this.goblin.asleep = false;
    // Ask the spell book (sketch.js) to start on a blank page.
    if (s.clearPage && !back) game.uiRequests.push("clearPage");
    console.log("Tutorial step " + this.number + ": " + (s.id || ""));
  }

  // Jump to the step with this id (used by ifBookClosed / ifUndo).
  goBackTo(game, id, clearPage) {
    const i = this.indexOf(id);
    if (i === -1) {
      console.warn("Tutorial: no step with id " + id);
      return;
    }
    if (clearPage) game.uiRequests.push("clearPage");
    this.enter(game, i, true);
  }

  // The Game saw something happen (e.g. note("cast", spell)).
  note(kind, data = null) {
    this.events.push({ kind, data });
  }

  // Called by Game.update every frame while the tutorial runs (after the
  // world has moved, so this frame's casts are already noted).
  update(dt, game, intent) {
    const s = this.step;
    const book = intent.book || {};
    this.time += dt;

    if (this.isDone(s, game, book, intent)) {
      this.events = [];
      if (s.doneWhen === "waveStarted") {
        game.endTutorial(true);
        return;
      }
      // On to the next step, skipping `once` steps already shown.
      let next = this.index + 1;
      while (next < TUTORIAL_STEPS.length - 1 && TUTORIAL_STEPS[next].once && this.seen.has(TUTORIAL_STEPS[next].id)) next++;
      this.enter(game, next);
      return;
    }
    this.events = [];

    // Going back: closing the book in the middle of a drawing step, or
    // undoing in a step that needs the drawing as it was.
    if (s.ifBookClosed && book.closed) this.goBackTo(game, s.ifBookClosed, true);
    else if (s.ifUndo && book.undid) this.goBackTo(game, s.ifUndo, false);
  }

  // Has step s just been completed?
  isDone(s, game, book, intent) {
    switch (s.doneWhen) {
      case "bookOpened":
        return !!book.open;
      case "symbols":
        return !!book.open && (s.trace || []).every((id) => (book.symbols || []).includes(id));
      case "connected": {
        const spell = book.spell;
        if (!spell) return false;
        const used = [spell.element, ...spell.modifiers];
        return this.traced.every((id) => used.includes(id));
      }
      case "saved":
        return !!book.saved;
      case "cast":
        return this.events.some((e) => e.kind === "cast" &&
          (!s.spellHas || [e.data.element, ...e.data.modifiers].includes(s.spellHas)));
      case "continue":
        return !!book.continued || this.time >= (s.wait ?? 4);
      case "goblinDead":
        return !this.goblin || this.goblin.dead;
      case "waveStarted":
        return !!intent.startWave;
    }
    console.warn("Tutorial: unknown doneWhen " + s.doneWhen);
    return false;
  }

  // DEBUG ([ and ] during the tutorial): move one step back or forward.
  jump(game, by) {
    this.enter(game, this.index + by);
  }

  // ---------------- questions the rest of the game asks ----------------

  // May the spell book be opened right now?
  bookAllowed() {
    return !this.step.noBook;
  }

  // Is this book tool usable ("symbolPot", "connectPot", "undo", "clear", "save")?
  toolAllowed(tool) {
    const b = this.step.book;
    return !b || b.tools.includes(tool);
  }

  // Is this spell's entry shown in the book (and may it be drawn)?
  spellShown(id) {
    const b = this.step.book;
    return !b || b.spells.includes(id);
  }

  // What the spell book may show during this step, in the book's own
  // tool names (BOOK_TOOLS in config.js), or null = everything as normal:
  //   { tools: [...], spells: [...], glow: [...], trace: [...], guideLine, tryAgain }
  // sketch.js hands this to the DrawingCanvas every frame.
  bookLimits() {
    const b = this.step.book;
    const s = this.step;
    const glow = (s.highlight || []).filter((h) => TUTORIAL_TOOL_NAMES[h]).map((h) => TUTORIAL_TOOL_NAMES[h]);
    if (!b) return glow.length ? { tools: null, spells: null, glow } : null;
    return {
      tools: b.tools.map((t) => TUTORIAL_TOOL_NAMES[t]),
      spells: b.spells,
      glow,
      trace: s.trace || [],                     // faint outlines to trace over
      guideLine: s.guideLine ? this.traced : null, // dotted line between these symbols
      tryAgain: TUTORIAL.tryAgainText,          // message for a drawing that isn't recognised
    };
  }

  // Should this thing glow ("drawButton", "save", "mana"…)?
  highlighted(name) {
    return (this.step.highlight || []).includes(name);
  }

  // Start Wave button instead of Skip Tutorial?
  showStartButton() {
    return !!this.step.showStart;
  }

  // Is this step waiting for a "click to continue"?
  waitingForClick() {
    return this.step.doneWhen === "continue";
  }
}

// ###################################################################
// ### FILE: systems/SoundManager.js
// ###################################################################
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

// ###################################################################
// ### FILE: systems/MovementMap.js
// ###################################################################
// =====================================================================
// systems/MovementMap.js — where things can walk, read from
// main_movement.png.
//
// Reading pixels from an image is slow, so it's done ONCE at load: every
// pixel becomes one number in a big list (a "Uint8Array", one byte per
// pixel). After that, "what's under this point?" is instant.
//
// Legend (colours in CONFIG.MOVEMENT_LEGEND):
//   green  WALK            walkable
//   red    BLOCKED         walls, water, cliffs
//   blue   STAIRS          only entered/left through pink
//   pink   STAIR_ENTRANCE  the ends of each staircase
//   yellow MUSHROOM        bouncy mushroom tops (only reached by bouncing)
//   orange BOUNCE          bounce trigger zones (walkable; step E)
// Anti-aliased edge pixels snap to the nearest legend colour, and any
// pixel that's see-through in main_ground.png (or in the movement map)
// is BLOCKED.
//
// It also reads main_depth.png, where only two colours matter:
//   teal   BEHIND        walkable area behind an object: walkable even where
//                        the movement map is red, and used for drawing
//   purple STAIRS_BEHIND the right staircase passing UNDER the log. In the
//                        movement map that's green (the walkway on top of
//                        the log), so whether you're on the stairs or on
//                        the walkway depends on your "on stairs" state.
//
// THE "ON STAIRS" STATE (entity.onStairs):
//   • You're on the stairs while on blue, and you STAY on them while
//     going through purple (under the log).
//   • Blue is entered only from pink (or from more stairs).
//   • While on the stairs you can only move onto blue, pink or purple:
//     no stepping off sideways. Pink takes you off the stairs.
// =====================================================================

const DEPTH = { NONE: 0, BEHIND: 1, STAIRS_BEHIND: 2 };

const TERRAIN = {
  BLOCKED: 0,
  WALK: 1,
  STAIRS: 2,
  STAIR_ENTRANCE: 3,
  MUSHROOM: 4,
  BOUNCE: 5,
};
const TERRAIN_NAMES = ["blocked", "walk", "stairs", "stair entrance", "mushroom", "bounce zone"];

class MovementMap {
  // movementImg, groundImg, depthImg, overlayImg: p5.Images of the same size.
  constructor(movementImg, groundImg, depthImg, overlayImg) {
    this.width = movementImg.width;
    this.height = movementImg.height;
    this.codes = new Uint8Array(this.width * this.height);
    this.depth = new Uint8Array(this.width * this.height);
    this.overlay = new Uint8Array(this.width * this.height); // 1 = an overlay covers this pixel
    this.offMap = new Uint8Array(this.width * this.height);  // 1 = see-through in the map art
    this.build(movementImg, groundImg);
    // The mushroom tops as painted (kept before teal can change them: the
    // bouncing in step E lands on these).
    this.mushroomMask = this.codes.map((c) => (c === TERRAIN.MUSHROOM ? 1 : 0));
    if (depthImg) {
      this.buildDepth(depthImg);
      this.tealIsWalkable();
    }
    if (overlayImg) this.buildOverlayMask(overlayImg);
  }

  // Which pixels main_overlays.png covers (anything not see-through).
  buildOverlayMask(overlayImg) {
    overlayImg.loadPixels();
    const op = overlayImg.pixels;
    for (let i = 0, k = 3; i < this.overlay.length; i++, k += 4) {
      if (op[k] >= 128) this.overlay[i] = 1;
    }
  }

  // ---------------- shading from main_shadows.png ----------------
  //
  // The shadow layer is kept as its raw pixels (read once) so we can ask
  // "how much shade is at this spot?" every frame without get().
  setShadowLayer(shadowImg) {
    shadowImg.loadPixels();
    this.shadowPixels = shadowImg.pixels; // 4 numbers per pixel: r, g, b, alpha
  }

  // How a character standing at (x, y) should be tinted, as a MULTIPLY
  // colour: 255 = unchanged, lower = darker. A shadow pixel of colour c
  // and opacity a darkens each channel to 255 - a·(255 - c), exactly like
  // the map's own multiplied shadow. Also returns that pixel's opacity
  // (0–255), used to fade the player's own shadow.
  shadeAt(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (!this.shadowPixels || x < 0 || y < 0 || x >= this.width || y >= this.height) {
      return { r: 255, g: 255, b: 255, a: 0 };
    }
    const k = (y * this.width + x) * 4;
    const sp = this.shadowPixels;
    const a = sp[k + 3] / 255;
    return {
      r: 255 - a * (255 - sp[k]),
      g: 255 - a * (255 - sp[k + 1]),
      b: 255 - a * (255 - sp[k + 2]),
      a: sp[k + 3],
    };
  }

  overlayAt(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    return this.overlay[y * this.width + x] === 1;
  }

  // ---------------- behind objects ----------------
  //
  // entity.behind = true means "drawn underneath the overlays".
  //
  // TEAL: you only go behind if you step into teal from plain green
  // ground (not orange, not purple, not stairs) at a spot the overlay
  // doesn't cover yet: i.e. you were in teal BEFORE reaching the object.
  // Walking straight into the overlay's area from outside teal keeps you
  // in front. Once behind, you stay behind until you leave teal.
  // Only entities with canHideBehind (the player and enemies) do this;
  // anything else passes through teal normally.
  //
  // PURPLE: behind the log only while on the stairs (onStairs).
  updateBehind(entity) {
    const x = entity.x, y = entity.y;
    const depth = this.depthAt(x, y);
    const inTeal = depth === DEPTH.BEHIND;

    if (!inTeal || !entity.canHideBehind) {
      entity.behindTeal = false;
    } else if (!entity.wasInTeal) {
      // Just stepped into teal this frame. Characters move several pixels
      // per frame, and the strip of teal before an overlay can be thinner
      // than that, so trace the path we moved along, pixel by pixel, to
      // find the FIRST teal pixel we crossed and what was just before it.
      entity.behindTeal = this.enteredTealBehind(entity, x, y);
    } // (else: still in teal — keep whatever it was)
    const behindLog = !!entity.onStairs && depth === DEPTH.STAIRS_BEHIND;
    entity.behind = entity.behindTeal || behindLog;

    // Remember this frame's spot for next time.
    entity.wasInTeal = inTeal;
    entity.lastX = x;
    entity.lastY = y;
    entity.lastOnStairs = !!entity.onStairs;
  }

  // Walking from (lastX, lastY) to (x, y) took us into teal. Did we get
  // there from plain green ground, at a teal pixel the overlay doesn't
  // cover? (That's "in teal before reaching the object" → behind.)
  enteredTealBehind(entity, x, y) {
    if (entity.lastX === undefined || entity.lastOnStairs) return false; // placed here, or came off the stairs
    const dist = Math.hypot(x - entity.lastX, y - entity.lastY);
    const steps = Math.max(1, Math.ceil(dist)); // one sample per pixel
    let px = entity.lastX, py = entity.lastY;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = entity.lastX + (x - entity.lastX) * t;
      const sy = entity.lastY + (y - entity.lastY) * t;
      if (this.depthAt(sx, sy) === DEPTH.BEHIND) {
        // (px, py) is the last point before teal: was it plain green?
        const fromPlainGround = this.codeAt(px, py) === TERRAIN.WALK &&
          this.depthAt(px, py) === DEPTH.NONE;
        return fromPlainGround && !this.overlayAt(sx, sy);
      }
      px = sx;
      py = sy;
    }
    return false;
  }

  // main_depth.png → DEPTH codes. It also contains the movement colours;
  // those (and anything else) snap to NONE.
  buildDepth(depthImg) {
    depthImg.loadPixels();
    const dp = depthImg.pixels;
    const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const legend = [
      { code: DEPTH.BEHIND, rgb: toRgb(CONFIG.DEPTH_LEGEND.BEHIND) },
      { code: DEPTH.STAIRS_BEHIND, rgb: toRgb(CONFIG.DEPTH_LEGEND.STAIRS_BEHIND) },
      ...Object.values(CONFIG.MOVEMENT_LEGEND).map((hex) => ({ code: DEPTH.NONE, rgb: toRgb(hex) })),
    ];
    const cache = new Map();
    for (let i = 0, k = 0; i < this.depth.length; i++, k += 4) {
      if (dp[k + 3] < 128) continue; // see-through = NONE (already 0)
      const key = (dp[k] << 16) | (dp[k + 1] << 8) | dp[k + 2];
      let code = cache.get(key);
      if (code === undefined) {
        let best = Infinity;
        for (const c of legend) {
          const d = (dp[k] - c.rgb[0]) ** 2 + (dp[k + 1] - c.rgb[1]) ** 2 + (dp[k + 2] - c.rgb[2]) ** 2;
          if (d < best) { best = d; code = c.code; }
        }
        cache.set(key, code);
      }
      this.depth[i] = code;
    }
  }

  // Teal = "walkable area behind an object". The movement map often has
  // that ground painted red (it's behind the object's base), so teal
  // overrides it: red or mushroom under teal becomes walkable. (Never
  // where the map art itself is see-through.)
  tealIsWalkable() {
    for (let i = 0; i < this.codes.length; i++) {
      if (this.depth[i] !== DEPTH.BEHIND || this.offMap[i]) continue;
      const c = this.codes[i];
      if (c === TERRAIN.BLOCKED || c === TERRAIN.MUSHROOM) this.codes[i] = TERRAIN.WALK;
    }
  }

  depthAt(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return DEPTH.NONE;
    return this.depth[y * this.width + x];
  }

  build(movementImg, groundImg) {
    movementImg.loadPixels();
    groundImg.loadPixels();
    const mp = movementImg.pixels;
    const gp = groundImg.pixels;
    const legend = Object.entries(CONFIG.MOVEMENT_LEGEND).map(([name, hex]) => ({
      code: TERRAIN[name],
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16),
    }));
    // Most pixels are an exact legend colour, so remember answers by
    // colour to avoid recalculating ("cache").
    const cache = new Map();

    for (let i = 0, k = 0; i < this.codes.length; i++, k += 4) {
      // See-through in either image → never walkable.
      if (gp[k + 3] < 128 || mp[k + 3] < 128) {
        this.codes[i] = TERRAIN.BLOCKED;
        this.offMap[i] = 1; // see-through: never walkable, not even if teal
        continue;
      }
      const key = (mp[k] << 16) | (mp[k + 1] << 8) | mp[k + 2];
      let code = cache.get(key);
      if (code === undefined) {
        // Snap to the nearest legend colour (smallest colour difference).
        let best = Infinity;
        for (const c of legend) {
          const d = (mp[k] - c.r) ** 2 + (mp[k + 1] - c.g) ** 2 + (mp[k + 2] - c.b) ** 2;
          if (d < best) { best = d; code = c.code; }
        }
        cache.set(key, code);
      }
      this.codes[i] = code;
    }
  }

  // What's at this map point? Outside the map counts as BLOCKED.
  codeAt(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return TERRAIN.BLOCKED;
    return this.codes[y * this.width + x];
  }

  // Never stand on these.
  isSolid(code) {
    return code === TERRAIN.BLOCKED || code === TERRAIN.MUSHROOM;
  }

  // `state` = where the feet are coming from: { code, onStairs }.
  // May they move onto the point (x, y)? (The stair rules above.)
  canEnter(state, x, y) {
    const code = this.codeAt(x, y);
    if (this.isSolid(code)) return false;
    // Behind an object, teal-covered stair pixels are just ground UNDER
    // the staircase (e.g. walking behind the left staircase).
    if (state.behind && this.isStairCode(code) && this.depthAt(x, y) === DEPTH.BEHIND) return true;
    if (code === TERRAIN.STAIRS) return state.onStairs || state.code === TERRAIN.STAIR_ENTRANCE;
    if (state.onStairs) {
      return code === TERRAIN.STAIR_ENTRANCE || this.depthAt(x, y) === DEPTH.STAIRS_BEHIND;
    }
    return true;
  }

  // The state after arriving at (x, y) from `state`.
  stateAt(state, x, y) {
    let code = this.codeAt(x, y);
    // (see canEnter) behind an object, teal stair pixels count as ground
    if (state.behind && this.isStairCode(code) && this.depthAt(x, y) === DEPTH.BEHIND) code = TERRAIN.WALK;
    const onStairs = code === TERRAIN.STAIRS ||
      (state.onStairs && code !== TERRAIN.STAIR_ENTRANCE && this.depthAt(x, y) === DEPTH.STAIRS_BEHIND);
    return { code, onStairs, behind: state.behind };
  }

  isStairCode(code) {
    return code === TERRAIN.STAIRS || code === TERRAIN.STAIR_ENTRANCE;
  }

  // An entity's current state (worked out fresh if it has none yet).
  stateOf(entity) {
    if (entity.terrain === undefined) {
      return { code: this.codeAt(entity.x, entity.y), onStairs: this.codeAt(entity.x, entity.y) === TERRAIN.STAIRS, behind: !!entity.behind };
    }
    return { code: entity.terrain, onStairs: !!entity.onStairs, behind: !!entity.behind };
  }

  setState(entity, state) {
    entity.terrain = state.code;
    entity.onStairs = state.onStairs;
  }

  // Can feet coming from `state` stand at (x, y)? The feet point must
  // follow the stair rules, and a few points around it (CONFIG.FOOT_RADIUS)
  // must not be inside a wall, so characters don't poke into walls.
  canStand(x, y, state) {
    if (!this.canEnter(state, x, y)) return false;
    const r = CONFIG.FOOT_RADIUS;
    return !this.isSolid(this.codeAt(x + r, y)) && !this.isSolid(this.codeAt(x - r, y)) &&
           !this.isSolid(this.codeAt(x, y + r)) && !this.isSolid(this.codeAt(x, y - r));
  }

  // Is the straight line between two points free of red / mushroom
  // (checked every few pixels)? Used for archers' line of sight.
  lineClear(x1, y1, x2, y2) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 6));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.isSolid(this.codeAt(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t))) return false;
    }
    return true;
  }

  // A good fresh spot (spawning, landing): plain ground, not stairs.
  isOpenGround(x, y) {
    const code = this.codeAt(x, y);
    return (code === TERRAIN.WALK || code === TERRAIN.BOUNCE) &&
      this.canStand(x, y, { code: TERRAIN.WALK, onStairs: false });
  }

  // Move an entity by (dx, dy), stopping at walls. If the full move is
  // blocked, try just the x part, then just the y part, so walking into
  // a wall at an angle SLIDES along it.
  tryMove(entity, dx, dy) {
    const state = this.stateOf(entity);
    const tries = [[dx, dy], [dx, 0], [0, dy]];
    for (const [mx, my] of tries) {
      if (mx === 0 && my === 0) continue;
      const nx = entity.x + mx, ny = entity.y + my;
      if (this.canStand(nx, ny, state)) {
        entity.x = nx;
        entity.y = ny;
        this.setState(entity, this.stateAt(state, nx, ny));
        return true;
      }
    }
    return false; // completely blocked
  }

  // The closest open ground to (x, y), searching outward in rings up to
  // maxRadius pixels. Returns {x, y} or null.
  nearestOpenGround(x, y, maxRadius = 200) {
    if (this.isOpenGround(x, y)) return { x, y };
    for (let r = 6; r <= maxRadius; r += 6) {
      const steps = Math.max(8, Math.round(r / 3));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (this.isOpenGround(px, py)) return { x: px, y: py };
      }
    }
    return null;
  }

  // For teleports: the furthest open-ground point along the line from
  // (x0, y0) toward (x1, y1). Walks back from the far end until it finds
  // somewhere you could stand. Returns {x, y} (the start if nothing works).
  landingAlong(x0, y0, x1, y1) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    for (let d = dist; d > 0; d -= 4) {
      const t = d / dist;
      const px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
      if (this.isOpenGround(px, py)) return { x: px, y: py };
    }
    return { x: x0, y: y0 };
  }
}

// ###################################################################
// ### FILE: systems/Mushrooms.js
// ###################################################################
// =====================================================================
// systems/Mushrooms.js — bouncy mushrooms (yellow) and their bounce
// trigger zones (orange) in main_movement.png.
//
// AT LOAD (once):
//   • Each yellow shape becomes one MUSHROOM: its centre (where you land)
//     and its size (how many pixels it covers).
//     Some yellow shapes touch each other, which would make two mushrooms
//     look like one. So we first SHRINK all yellow shapes by
//     CONFIG.MUSHROOM_SPLIT_RADIUS pixels ("erode": a pixel survives only
//     if everything around it is yellow too). Thin joins between
//     mushrooms disappear, the shapes come apart, and we number them.
//     Then we GROW each numbered shape back over the original yellow, so
//     every yellow pixel belongs to exactly one mushroom.
//   • Each orange shape becomes one ZONE. Big ones (at least
//     CONFIG.BOUNCE_TOP_ZONE_MIN_AREA pixels) are TOP zones, at the top
//     of a mushroom climb. Small ones are the BOTTOM circles.
//
// WHILE PLAYING (player only; enemies just walk over orange):
//   Step onto an orange zone → bouncing starts, with no control until it
//   ends. The first bounce goes to the closest mushroom. Then:
//     from a BOTTOM circle (going UP): each bounce goes to the closest
//       LARGER mushroom; when there's none, the last bounce lands in the
//       nearest TOP zone, and you walk on from there.
//     from a TOP zone (going DOWN): each bounce goes to the closest
//       SMALLER mushroom; when there's none, you bounce onto the nearest
//       BOTTOM circle, then one small hop onto the nearest plain ground.
//   The zone you land in is ignored until you step out of it and back in
//   (otherwise you'd bounce straight back the way you came).
//
// The bounce itself (player.bounce) is plain data: where from, where to,
// how far along. The player's x, y (the ground point, used for
// collisions, sorting and shading) slides straight along the ground;
// player.bounceLift is how high above it to DRAW the sprite (an arc).
// =====================================================================

class Mushrooms {
  constructor(terrain) {
    this.terrain = terrain;
    this.width = terrain.width;
    this.height = terrain.height;
    this.mushrooms = this.findMushrooms(terrain.mushroomMask); // [{ id, x, y, area }]
    this.zoneMap = new Uint8Array(this.width * this.height);   // orange zone id per pixel (0 = none)
    this.zones = this.findZones();                              // [{ id, x, y, area, top, spots }]
  }

  // ---------------- finding mushrooms and zones (load time) ----------------

  findMushrooms(mask) {
    const W = this.width;
    const box = this.boundingBox(mask);
    if (!box) return [];
    const r = CONFIG.MUSHROOM_SPLIT_RADIUS;
    const shrunk = this.erode(mask, box, r);

    // Number the shrunk shapes: label[i] = mushroom number (0 = none).
    const label = new Int32Array(mask.length);
    let count = 0;
    for (let y = box.y0; y <= box.y1; y++) {
      for (let x = box.x0; x <= box.x1; x++) {
        const i = y * W + x;
        if (shrunk[i] && !label[i]) this.fill(i, ++count, label, (k) => shrunk[k] === 1);
      }
    }

    // Grow them back over the original yellow. This is a "flood fill from
    // many starts at once" (a queue): every labelled pixel spreads its
    // number to yellow neighbours that don't have one yet, ring by ring,
    // so each mushroom reclaims the edge pixels nearest to it.
    let queue = [];
    for (let y = box.y0; y <= box.y1; y++) {
      for (let x = box.x0; x <= box.x1; x++) {
        if (label[y * W + x]) queue.push(y * W + x);
      }
    }
    while (queue.length > 0) {
      const next = [];
      for (const i of queue) {
        for (const k of [i - 1, i + 1, i - W, i + W]) {
          if (mask[k] && !label[k]) {
            label[k] = label[i];
            next.push(k);
          }
        }
      }
      queue = next;
    }

    // Size and centre of each mushroom.
    const sums = [];
    for (let n = 1; n <= count; n++) sums[n] = { area: 0, sx: 0, sy: 0 };
    for (let y = box.y0; y <= box.y1; y++) {
      for (let x = box.x0; x <= box.x1; x++) {
        const n = label[y * W + x];
        if (!n) continue;
        sums[n].area++;
        sums[n].sx += x;
        sums[n].sy += y;
      }
    }
    const result = [];
    for (let n = 1; n <= count; n++) {
      const s = sums[n];
      if (s.area < CONFIG.MUSHROOM_MIN_AREA) continue; // a speck, not a mushroom
      result.push({ id: result.length + 1, x: s.sx / s.area, y: s.sy / s.area, area: s.area });
    }
    return result;
  }

  findZones() {
    const W = this.width;
    const codes = this.terrain.codes;
    const isOrange = (k) => codes[k] === TERRAIN.BOUNCE;
    const box = this.boundingBox(codes.map((c) => (c === TERRAIN.BOUNCE ? 1 : 0)));
    if (!box) return [];
    const label = new Int32Array(codes.length);
    const zones = [];
    let count = 0;
    for (let y = box.y0; y <= box.y1; y++) {
      for (let x = box.x0; x <= box.x1; x++) {
        const i = y * W + x;
        if (!isOrange(i) || label[i]) continue;
        const pixels = this.fill(i, ++count, label, isOrange);
        if (pixels.length < CONFIG.MUSHROOM_MIN_AREA || zones.length >= 255) continue; // a speck
        const id = zones.length + 1;
        let sx = 0, sy = 0;
        for (const k of pixels) {
          this.zoneMap[k] = id;
          sx += k % W;
          sy += Math.floor(k / W);
        }
        zones.push({ id, x: sx / pixels.length, y: sy / pixels.length, area: pixels.length,
          top: pixels.length >= CONFIG.BOUNCE_TOP_ZONE_MIN_AREA, spots: [] });
      }
    }
    // Landing spots: points well inside each zone (so you don't land
    // on its edge), every 3 pixels.
    const inset = CONFIG.BOUNCE_LAND_INSET;
    for (let y = box.y0; y <= box.y1; y += 3) {
      for (let x = box.x0; x <= box.x1; x += 3) {
        const id = this.zoneAt(x, y);
        if (!id) continue;
        const inside = this.zoneAt(x + inset, y) === id && this.zoneAt(x - inset, y) === id &&
          this.zoneAt(x, y + inset) === id && this.zoneAt(x, y - inset) === id;
        if (inside) zones[id - 1].spots.push({ x, y });
      }
    }
    return zones;
  }

  // The smallest rectangle holding every pixel where mask is 1 (so the
  // slow steps only look there, not at the whole map). null = none.
  boundingBox(mask) {
    const W = this.width;
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue;
      const x = i % W, y = Math.floor(i / W);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    if (x1 < 0) return null;
    // One pixel of margin, but never past the map's edge.
    return { x0: Math.max(1, x0 - 1), y0: Math.max(1, y0 - 1),
      x1: Math.min(W - 2, x1 + 1), y1: Math.min(this.height - 2, y1 + 1) };
  }

  // Shrink the shapes in `mask` by r pixels (inside `box`). A pixel stays
  // only if the whole (2r+1) x (2r+1) square around it is in the mask.
  // Done in two passes (rows, then columns) using "how many in a row so
  // far" counts, so it's fast even for big r.
  erode(mask, box, r) {
    const W = this.width;
    const across = new Uint8Array(mask.length);
    for (let y = box.y0; y <= box.y1; y++) {
      let run = 0;
      const runs = [];
      for (let x = box.x0; x <= box.x1; x++) {
        run = mask[y * W + x] ? run + 1 : 0;
        runs.push(run);
      }
      // Pixel x survives if the run ending at x + r is at least 2r + 1 long.
      for (let x = box.x0 + r; x <= box.x1 - r; x++) {
        if (runs[x + r - box.x0] >= 2 * r + 1) across[y * W + x] = 1;
      }
    }
    const out = new Uint8Array(mask.length);
    for (let x = box.x0; x <= box.x1; x++) {
      let run = 0;
      const runs = [];
      for (let y = box.y0; y <= box.y1; y++) {
        run = across[y * W + x] ? run + 1 : 0;
        runs.push(run);
      }
      for (let y = box.y0 + r; y <= box.y1 - r; y++) {
        if (runs[y + r - box.y0] >= 2 * r + 1) out[y * W + x] = 1;
      }
    }
    return out;
  }

  // Flood fill: give number n to pixel `start` and every touching pixel
  // where test(pixel) is true. Returns the list of pixels filled.
  fill(start, n, label, test) {
    const W = this.width;
    const stack = [start];
    const filled = [];
    label[start] = n;
    while (stack.length > 0) {
      const i = stack.pop();
      filled.push(i);
      for (const k of [i - 1, i + 1, i - W, i + W]) {
        if (k < 0 || k >= label.length || label[k] || !test(k)) continue;
        label[k] = n;
        stack.push(k);
      }
    }
    return filled;
  }

  zoneAt(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
    return this.zoneMap[y * this.width + x];
  }

  // ---------------- bouncing (every frame) ----------------

  // Called after the player walks. Starts bouncing when they step into a
  // zone that isn't being ignored. Leaving every zone clears the ignore.
  checkStart(player) {
    const zone = this.zoneAt(player.x, player.y);
    if (!zone) {
      player.ignoreZone = 0;
      return;
    }
    if (zone === player.ignoreZone) return;
    const dir = this.zones[zone - 1].top ? "down" : "up";
    const first = this.closestMushroom(player.x, player.y, () => true);
    if (!first) return; // no mushroom in range: just walk on it
    player.ignoreZone = zone; // (so we don't restart while still standing in it)
    player.walkAmount = 0;    // the walk hop/tilt is off while bouncing
    player.walkPhase = 0;
    player.behind = false;    // in the air: always in front of objects
    this.startHop(player, dir, first, null);
  }

  // Begin one hop toward a mushroom (target = a mushroom) or a final
  // landing spot (target = { x, y }, with final = "top" / "bottom" / "ground").
  startHop(player, dir, target, final, zone = 0) {
    const distance = Math.hypot(target.x - player.x, target.y - player.y);
    player.bounce = {
      dir,                                     // "up" or "down"
      fromX: player.x, fromY: player.y,
      toX: target.x, toY: target.y,
      mushroom: final ? null : target.id,      // which mushroom we'll land on
      final,                                   // null = more hops to come
      zone,                                    // the zone a final hop lands in
      time: 0,
      duration: Math.max(CONFIG.BOUNCE_MIN_TIME, distance / CONFIG.BOUNCE_SPEED),
      height: final === "ground" ? CONFIG.BOUNCE_GROUND_HOP_HEIGHT : CONFIG.BOUNCE_HEIGHT,
    };
    // Face the way we're jumping (same rules as walking).
    const dx = target.x - player.x, dy = target.y - player.y;
    if (dx < 0) player.faceLeft = true;
    if (dx > 0) player.faceLeft = false;
    if (dy > 0) player.faceBack = false;
    if (dy < 0) player.faceBack = true;
  }

  // Move a bouncing player along their hop; when a hop ends, pick the next.
  update(player, dt, game) {
    const b = player.bounce;
    b.time = Math.min(b.duration, b.time + dt);
    const t = b.time / b.duration; // 0 = take-off, 1 = landing
    // The ground point slides in a straight line…
    player.x = b.fromX + (b.toX - b.fromX) * t;
    player.y = b.fromY + (b.toY - b.fromY) * t;
    // …and the sprite rises and falls in an arc above it. 4·t·(1 − t) is
    // 0 at take-off, 1 halfway, 0 at landing: a smooth hill shape.
    player.bounceLift = b.height * 4 * t * (1 - t);
    if (t < 1) return;

    player.bounceLift = 0;
    if (b.final) {
      this.finish(player, b, game);
      return;
    }
    this.nextHop(player, b);
  }

  // Just landed on mushroom b.mushroom: where next?
  nextHop(player, b) {
    const here = this.mushrooms[b.mushroom - 1];
    const next = b.dir === "up"
      ? this.closestMushroom(here.x, here.y, (m) => m.area > here.area)
      : this.closestMushroom(here.x, here.y, (m) => m.area < here.area);
    if (next) {
      this.startHop(player, b.dir, next, null);
      return;
    }
    // No bigger (going up) / smaller (going down) mushroom left: jump to
    // the nearest top zone / bottom circle.
    const wantTop = b.dir === "up";
    const landing = this.closestZoneSpot(here.x, here.y, wantTop);
    if (landing) {
      this.startHop(player, b.dir, landing, wantTop ? "top" : "bottom", landing.zone);
    } else {
      // (A map with no zone to land in: hop down onto plain ground.)
      const ground = this.groundNear(here.x, here.y);
      this.startHop(player, b.dir, ground || { x: b.fromX, y: b.fromY }, "ground");
    }
  }

  finish(player, b, game) {
    if (b.final === "bottom") {
      // On the small circle: one more small hop onto plain ground.
      const ground = this.groundNear(player.x, player.y);
      if (ground) {
        this.startHop(player, b.dir, ground, "ground");
        return;
      }
    }
    player.bounce = null;
    game.placeEntity(player, player.x, player.y); // back to normal walking from here
    // Ignore the zone we landed in until we step out and back in.
    player.ignoreZone = this.zoneAt(player.x, player.y);
  }

  // The closest mushroom to (x, y), within CONFIG.BOUNCE_RANGE, among
  // those where allowed(mushroom) is true. null = none.
  closestMushroom(x, y, allowed) {
    let best = null, bestDist = CONFIG.BOUNCE_RANGE;
    for (const m of this.mushrooms) {
      const d = Math.hypot(m.x - x, m.y - y);
      if (d < bestDist && d > 1 && allowed(m)) {
        best = m;
        bestDist = d;
      }
    }
    return best;
  }

  // The closest landing spot in a top zone (wantTop) or bottom circle.
  // Bottom circles land at their middle; top zones at the spot nearest
  // to you. Returns { x, y, zone } or null.
  closestZoneSpot(x, y, wantTop) {
    let best = null, bestDist = Infinity;
    for (const z of this.zones) {
      if (z.top !== wantTop || z.spots.length === 0) continue;
      // For a circle, aim at the spot nearest its centre.
      const aimX = wantTop ? x : z.x, aimY = wantTop ? y : z.y;
      let spot = z.spots[0], spotDist = Infinity;
      for (const s of z.spots) {
        const d = Math.hypot(s.x - aimX, s.y - aimY);
        if (d < spotDist) { spot = s; spotDist = d; }
      }
      const d = Math.hypot(spot.x - x, spot.y - y);
      if (d < bestDist) {
        best = { x: spot.x, y: spot.y, zone: z.id };
        bestDist = d;
      }
    }
    return best;
  }

  // The nearest plain green ground to (x, y) that you can stand on with
  // no orange under or right next to your feet (so landing there doesn't
  // start another bounce). Searches outward in rings.
  groundNear(x, y) {
    const t = this.terrain;
    const gap = CONFIG.FOOT_RADIUS + 4;
    const ok = (px, py) => t.codeAt(px, py) === TERRAIN.WALK && t.isOpenGround(px, py) &&
      !this.zoneAt(px, py) && !this.zoneAt(px + gap, py) && !this.zoneAt(px - gap, py) &&
      !this.zoneAt(px, py + gap) && !this.zoneAt(px, py - gap);
    for (let r = 4; r <= CONFIG.BOUNCE_RANGE; r += 4) {
      const steps = Math.max(8, Math.round(r / 2));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (ok(px, py)) return { x: px, y: py };
      }
    }
    return null;
  }

  // DEBUG (with the movement map shown): mushroom centres and sizes, and
  // each zone's kind.
  drawDebug() {
    textAlign(CENTER, CENTER);
    worldTextSize(11);
    for (const m of this.mushrooms) {
      noStroke();
      fill(0);
      ellipse(m.x, m.y, 8, 8);
      text("mushroom " + m.id + " (" + m.area + ")", m.x, m.y - 12);
    }
    for (const z of this.zones) {
      fill(0);
      text(z.top ? "TOP ZONE" : "bottom circle", z.x, z.y);
    }
  }
}

// ###################################################################
// ### FILE: systems/FlowField.js
// ###################################################################
// =====================================================================
// systems/FlowField.js — how enemies find their way to a player around
// walls, water and stairs.
//
// THE IDEA (a "flow field"): split the map into small square CELLS
// (CONFIG.FLOW_CELL_SIZE pixels). Starting at the player's cell, work out
// for every cell nearby how far you'd have to WALK from there to reach the
// player (not as the crow flies: around walls). That's one number per
// cell, like a height map that slopes down toward the player. An enemy
// then just steps into whichever neighbouring cell has the smallest
// number: it slides "downhill" along the shortest path, and walls are
// never in the way because cells behind a wall have bigger numbers.
// One field serves every enemy chasing that player, so 100 enemies cost
// no more than one.
//
// STAIRS: a cell can be stood on in two ways, "on the ground" or "on the
// stairs" (layer 0 and layer 1), with the same rules as walking
// (systems/MovementMap.js):
//   • blue stairs are entered only from pink, and are always layer 1
//   • on the stairs you can only move onto blue, pink (back to the
//     ground) or the purple bit under the log (still on the stairs)
//   • on the ground, purple is just the walkway on top of the log
// So the field is worked out for both layers. canStep() below copies
// MovementMap.canEnter/stateAt: if the stair rules there change, change
// them here too.
//
// It's rebuilt when the player moves to a new cell, at most every
// CONFIG.FLOW_REBUILD_TIME seconds, and only CONFIG.FLOW_RANGE pixels
// around the player (enemies further away just walk straight at you).
//
// The "shortest distance" search is DIJKSTRA'S ALGORITHM: always expand
// the closest not-yet-finished cell next (kept in a "heap", a list that
// can hand back its smallest item quickly). Straight steps cost 1 and
// diagonal steps √2, so paths aren't zig-zaggy.
// =====================================================================

class FlowField {
  constructor(terrain) {
    this.terrain = terrain;
    this.size = CONFIG.FLOW_CELL_SIZE;
    this.cols = Math.ceil(terrain.width / this.size);
    this.rows = Math.ceil(terrain.height / this.size);
    const n = this.cols * this.rows;

    // What's at each cell, read once (so building a field never has to
    // look at the map's pixels again).
    this.code = new Uint8Array(n);     // TERRAIN code at the cell's centre
    this.purple = new Uint8Array(n);   // 1 = the stairs-under-the-log purple
    this.foot = new Uint8Array(n);     // 1 = feet fit here: no wall pixel within FOOT_RADIUS
    this.nearWall = new Uint8Array(n); // 1 = a wall is close by (paths try to keep off these)

    // To check EVERY pixel around a cell (even walls 1 pixel thin, which
    // a few sample points would miss), we use a "summed-area table":
    // sum[y][x] = how many wall pixels are above-left of (x, y). Then the
    // number of wall pixels in any rectangle is just 4 lookups.
    const W = terrain.width, H = terrain.height, SW = W + 1;
    const sum = new Int32Array(SW * (H + 1));
    for (let y = 0; y < H; y++) {
      let rowCount = 0;
      for (let x = 0; x < W; x++) {
        if (terrain.isSolid(terrain.codes[y * W + x])) rowCount++;
        sum[(y + 1) * SW + (x + 1)] = sum[y * SW + (x + 1)] + rowCount;
      }
    }
    // Wall pixels in the square of half-size h around (x, y) (off the map counts as wall).
    const wallsAround = (x, y, h) => {
      const x0 = Math.floor(x - h), y0 = Math.floor(y - h), x1 = Math.floor(x + h) + 1, y1 = Math.floor(y + h) + 1;
      if (x0 < 0 || y0 < 0 || x1 > W || y1 > H) return 1;
      return sum[y1 * SW + x1] - sum[y0 * SW + x1] - sum[y1 * SW + x0] + sum[y0 * SW + x0];
    };
    const r = CONFIG.FOOT_RADIUS;
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const c = row * this.cols + col;
        const x = (col + 0.5) * this.size, y = (row + 0.5) * this.size;
        this.code[c] = terrain.codeAt(x, y);
        this.purple[c] = terrain.depthAt(x, y) === DEPTH.STAIRS_BEHIND ? 1 : 0;
        this.foot[c] = wallsAround(x, y, r) === 0 ? 1 : 0;
        this.nearWall[c] = wallsAround(x, y, r + this.size) > 0 ? 1 : 0;
      }
    }

    // dist[layer * n + cell] = walking distance to the player, in cells
    // (Infinity = can't get there, or too far away to have looked).
    this.dist = new Float32Array(n * 2).fill(Infinity);
    this.heapNodes = new Int32Array(n * 2 * 4); // big enough for every push
    this.heapCosts = new Float32Array(n * 2 * 4);
    this.touched = [];   // which entries of dist were set last time (to reset quickly)
    this.builtFor = -1;  // the node the last build started from
    this.timer = 0;      // seconds since the last build
  }

  cellAt(x, y) {
    const col = Math.floor(x / this.size), row = Math.floor(y / this.size);
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return -1;
    return row * this.cols + col;
  }

  centreOf(c) {
    return { x: ((c % this.cols) + 0.5) * this.size, y: (Math.floor(c / this.cols) + 0.5) * this.size };
  }

  // Can a cell be stood on in this layer at all?
  isNode(c, layer) {
    const code = this.code[c];
    if (!this.foot[c] || this.terrain.isSolid(code)) return false;
    if (layer === 1) return code === TERRAIN.STAIRS || (this.purple[c] === 1 && code !== TERRAIN.STAIR_ENTRANCE);
    return code !== TERRAIN.STAIRS;
  }

  // Stepping from ground of type fromCode (in layer fromLayer) onto cell
  // `to`: which layer do you end up in? -1 = you can't step there.
  // (The same rules as MovementMap.canEnter + stateAt; see the top.)
  canStep(fromCode, fromLayer, to) {
    const code = this.code[to];
    if (!this.foot[to] || this.terrain.isSolid(code)) return -1;
    if (code === TERRAIN.STAIRS) {
      return fromLayer === 1 || fromCode === TERRAIN.STAIR_ENTRANCE ? 1 : -1;
    }
    if (fromLayer === 1) {
      if (code === TERRAIN.STAIR_ENTRANCE) return 0; // off the stairs
      return this.purple[to] ? 1 : -1;               // under the log, still on the stairs
    }
    return 0;
  }

  // Count time; rebuild if the player has moved to another cell (and
  // the last build was long enough ago), or if there's no field yet.
  update(dt, player) {
    this.timer += dt;
    const seed = this.seedFor(player);
    if (seed === this.builtFor) return;
    if (this.builtFor !== -1 && this.timer < CONFIG.FLOW_REBUILD_TIME) return;
    this.build(player);
  }

  // The node (layer × cells + cell) the player is standing on. Mid-bounce
  // on a mushroom (where nobody can walk) it's their last safe spot.
  seedFor(player) {
    const x = player.bounce ? player.safeX : player.x;
    const y = player.bounce ? player.safeY : player.y;
    const c = this.cellAt(x, y);
    if (c < 0) return -1;
    return (player.onStairs && !player.bounce ? 1 : 0) * this.code.length + c;
  }

  build(player) {
    const n = this.code.length;
    for (const i of this.touched) this.dist[i] = Infinity; // forget the old field
    this.touched = [];
    this.timer = 0;
    let seed = this.seedFor(player);
    this.builtFor = seed;
    if (seed < 0) return;
    // The player may stand where a cell's CENTRE is in a wall (right next
    // to one): start from the nearest usable cell instead.
    if (!this.isNode(seed % n, Math.floor(seed / n))) seed = this.nearestNode(seed % n);
    if (seed < 0) return;

    const maxCost = CONFIG.FLOW_RANGE / this.size;
    const dist = this.dist, hn = this.heapNodes, hc = this.heapCosts;
    let heapSize = 0;
    const push = (node, cost) => {
      if (heapSize >= hn.length) return; // (never happens in practice: just a safety net)
      // Add to the end, then move it up while it's smaller than its parent.
      let i = heapSize++;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (hc[parent] <= cost) break;
        hn[i] = hn[parent]; hc[i] = hc[parent];
        i = parent;
      }
      hn[i] = node; hc[i] = cost;
    };
    const pop = () => {
      // Take the first (smallest); move the last item down into its place.
      const top = hn[0];
      const node = hn[--heapSize], cost = hc[heapSize];
      let i = 0;
      while (true) {
        let child = 2 * i + 1;
        if (child >= heapSize) break;
        if (child + 1 < heapSize && hc[child + 1] < hc[child]) child++;
        if (hc[child] >= cost) break;
        hn[i] = hn[child]; hc[i] = hc[child];
        i = child;
      }
      hn[i] = node; hc[i] = cost;
      return top;
    };

    dist[seed] = 0;
    this.touched.push(seed);
    push(seed, 0);
    const cols = this.cols;
    while (heapSize > 0) {
      const cost0 = hc[0];
      const u = pop();
      if (cost0 > dist[u]) continue; // an old, longer entry for a cell already done
      const cu = u % n, lu = Math.floor(u / n);
      const col = cu % cols, row = Math.floor(cu / cols);
      // We search BACKWARD from the player: for each neighbour v, can an
      // enemy standing on v step onto u (and land in u's layer)?
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nc = col + dx, nr = row + dy;
          if (nc < 0 || nr < 0 || nc >= cols || nr >= this.rows) continue;
          const cv = nr * cols + nc;
          // Diagonal: don't cut through a wall's corner.
          if (dx !== 0 && dy !== 0 && (!this.foot[row * cols + nc] || !this.foot[nr * cols + col])) continue;
          // Diagonal steps are √2 long. Steps onto a cell next to a wall
          // cost extra, so paths keep a little away from walls instead
          // of scraping along them (and catching on their corners).
          let step = dx !== 0 && dy !== 0 ? Math.SQRT2 : 1;
          if (this.nearWall[cv]) step *= 1 + CONFIG.FLOW_WALL_PENALTY;
          const cost = cost0 + step;
          if (cost > maxCost) continue;
          for (let lv = 0; lv <= 1; lv++) {
            const v = lv * n + cv;
            if (cost >= dist[v] || !this.isNode(cv, lv)) continue;
            if (this.canStep(this.code[cv], lv, cu) !== lu) continue;
            if (dist[v] === Infinity) this.touched.push(v);
            dist[v] = cost;
            push(v, cost);
          }
        }
      }
    }
  }

  // The nearest cell to c (either layer) that can be stood on, within a
  // few cells. Returns a node, or -1.
  nearestNode(c) {
    const n = this.code.length, cols = this.cols;
    const col = c % cols, row = Math.floor(c / cols);
    for (let r = 1; r <= 4; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; // just the ring
          const nc = col + dx, nr = row + dy;
          if (nc < 0 || nr < 0 || nc >= cols || nr >= this.rows) continue;
          const cv = nr * cols + nc;
          if (this.isNode(cv, 0)) return cv;
          if (this.isNode(cv, 1)) return n + cv;
        }
      }
    }
    return -1;
  }

  // Walking distance (map pixels, a bit more near walls) from (x, y) on
  // the ground to the player, or Infinity. Used to pick reachable spawn
  // points.
  groundDistanceAt(x, y) {
    const c = this.cellAt(x, y);
    return c < 0 ? Infinity : this.dist[c] * this.size;
  }

  // Which way should `entity` walk to follow the field? Returns a
  // direction { x, y } (not normalised), or null if it's off the field
  // (too far away, or somewhere the player can't be reached from).
  directionFor(entity) {
    const n = this.code.length, cols = this.cols;
    const c = this.cellAt(entity.x, entity.y);
    if (c < 0) return null;
    const layer = entity.onStairs ? 1 : 0;
    // What the feet are on. The cell's centre can differ from the feet:
    // standing on a thin pink entrance whose cell centre is already blue,
    // or on green in a cell whose centre is pink. Either way, if the feet
    // OR the cell centre is pink, count it as pink (an entrance), so the
    // way onto the stairs is found; the walk there crosses the pink.
    const feetCode = entity.terrain ?? this.code[c];
    const fromCode = feetCode === TERRAIN.STAIR_ENTRANCE || this.code[c] === TERRAIN.STAIR_ENTRANCE
      ? TERRAIN.STAIR_ENTRANCE : feetCode;
    let best = -1;
    let bestDist = this.dist[layer * n + c];
    const col = c % cols, row = Math.floor(c / cols);
    // Look at the 8 neighbouring cells we could step onto from here and
    // pick the one closest to the player.
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nc = col + dx, nr = row + dy;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= this.rows) continue;
        const cv = nr * cols + nc;
        if (dx !== 0 && dy !== 0 && (!this.foot[row * cols + nc] || !this.foot[nr * cols + col])) continue;
        const lv = this.canStep(fromCode, layer, cv);
        if (lv < 0) continue;
        const d = this.dist[lv * n + cv];
        if (d < bestDist) {
          bestDist = d;
          best = cv;
        }
      }
    }
    if (best < 0) return null; // already at the bottom (the player's cell), or lost
    // Heading onto the stairs, but the feet aren't on pink yet (only the
    // cell's centre is): walk to the centre of this cell first, which IS
    // pink, and step onto the stairs from there.
    const ontoStairs = layer === 0 && this.code[best] === TERRAIN.STAIRS;
    const target = ontoStairs && feetCode !== TERRAIN.STAIR_ENTRANCE ? this.centreOf(c) : this.centreOf(best);
    // Aim at that cell's centre from where we actually are, which also
    // gently pulls enemies back to the middle of narrow paths.
    return { x: target.x - entity.x, y: target.y - entity.y };
  }
}

// ###################################################################
// ### FILE: systems/GameMap.js
// ###################################################################
// =====================================================================
// systems/GameMap.js — loads your map art and draws it.
//
// All map files are the same size and perfectly aligned. To keep drawing
// fast, two layers are PRE-RENDERED once at load (combined into one image
// each), so every frame draws just two images:
//
//   base = main_ground  ×  main_shadows   (shadows applied with MULTIPLY)
//   top  = main_overlays × main_shadows   (overlays drawn in front of
//                                           characters, shadowed the same way)
//
// Each frame only the part of the map the camera can see is drawn.
// (Movement and depth colour maps are read in later steps.)
// =====================================================================

class GameMap {
  // Load every image, then build the two combined layers. "async" means
  // it can wait ("await") for the files to arrive before carrying on.
  async load() {
    const p = CONFIG.MAP_FILES;
    this.ground = await loadImage(p.ground);
    this.shadows = await loadImage(p.shadows);
    this.overlays = await loadImage(p.overlays);
    this.movementImage = await loadImage(p.movement);
    const depthImage = await loadImage(p.depth);

    // Where things can walk, and the depth zones (read once into fast
    // lookup grids).
    this.movement = new MovementMap(this.movementImage, this.ground, depthImage, this.overlays);
    // Characters are tinted by the shadow under their feet.
    this.movement.setShadowLayer(this.shadows);
    // The bouncy mushrooms and their orange trigger zones.
    this.movement.mushrooms = new Mushrooms(this.movement);

    this.width = this.ground.width;
    this.height = this.ground.height;

    this.base = this.combine(this.ground, this.shadows);
    this.top = this.combine(this.overlays, this.shadows);
  }

  // Make a new image: `art`, with `shadow` multiplied on top, cut back to
  // the shape of `art` (so shadows never appear where there's no art).
  combine(art, shadow) {
    const g = createGraphics(this.width, this.height);
    g.pixelDensity(1); // 1 = real size. (On a Retina screen the default 2 would use 4x the memory.)
    g.image(art, 0, 0);
    g.blendMode(MULTIPLY);
    g.image(shadow, 0, 0);
    g.blendMode(BLEND);
    // Keep only the pixels where `art` exists. ("destination-in" is a
    // browser canvas mode: keep what's there, but only inside the new shape.)
    g.drawingContext.globalCompositeOperation = "destination-in";
    g.image(art, 0, 0);
    g.drawingContext.globalCompositeOperation = "source-over";
    return g;
  }

  // Draw the ground + shadows layer (call inside camera.begin()/end()).
  drawBase(camera) {
    this.drawVisible(this.base, camera);
  }

  // Draw the overlays layer, in front of characters.
  drawTop(camera) {
    this.drawVisible(this.top, camera);
  }

  // DEBUG: the movement map, see-through, over the world.
  drawMovementDebug(camera) {
    push();
    tint(255, 90); // 90 of 255 = mostly see-through
    this.drawVisible(this.movementImage, camera);
    pop();
    if (this.movement.mushrooms) this.movement.mushrooms.drawDebug();
  }

  // Draw only the rectangle of `layer` that the camera can see. p5's
  // image() can copy part of an image: (img, where x, y, w, h, from x, y, w, h).
  drawVisible(layer, camera) {
    const v = camera.visibleRect(this.width, this.height);
    if (v.w <= 0 || v.h <= 0) return;
    // No smoothing: the camera shows each map pixel as a whole number of
    // screen pixels, so every map pixel comes out as an even, sharp square.
    drawingContext.imageSmoothingEnabled = false;
    image(layer, v.x, v.y, v.w, v.h, v.x, v.y, v.w, v.h);
    drawingContext.imageSmoothingEnabled = true;
  }
}

// ###################################################################
// ### FILE: systems/Camera.js
// ###################################################################
// =====================================================================
// systems/Camera.js — which part of the map is on screen.
//
// The camera always shows CONFIG.CAMERA_VIEW_HEIGHT map pixels of height
// (about 450). The width follows the window's shape: on a 16:9 window
// that's about 800 map pixels. It follows the player smoothly and never
// shows past the edges of the map.
//
// Coordinates:
//   world  = map pixels (where everything in the game lives)
//   screen = the HUD's space: 720 units tall, width set by the window
//   zoom   = how many screen units one map pixel takes up (720 / 450 = 1.6)
// =====================================================================

class Camera {
  constructor() {
    this.x = 0; // top-left corner of the view, in map pixels
    this.y = 0;
  }

  // zoom = screen units per map pixel. It's set so that one map pixel is
  // a WHOLE number of real screen pixels (2, 3...), which keeps pixel art
  // (the player) sharp and even: the whole number nearest the planned
  // zoom, unless that would show more than CAMERA_VIEW_MAX_STRETCH times
  // the planned height (enemies spawn only a little outside the view),
  // in which case it zooms in one step instead.
  get zoom() {
    const k = this.realPixels();
    const wanted = CONFIG.GAME_HEIGHT / CONFIG.CAMERA_VIEW_HEIGHT * k; // real px per map px
    let n = Math.max(1, Math.round(wanted));
    if (CONFIG.GAME_HEIGHT * k / n > CONFIG.CAMERA_VIEW_HEIGHT * CONFIG.CAMERA_VIEW_MAX_STRETCH) n++;
    return n / k;
  }
  get viewH() { return CONFIG.GAME_HEIGHT / this.zoom; }
  get viewW() { return this.viewH * CONFIG.GAME_WIDTH / CONFIG.GAME_HEIGHT; }

  // Real screen pixels per screen unit (window zoom x the screen's pixel
  // density, e.g. 2 on a Retina screen).
  realPixels() {
    return gameScreen.scale * pixelDensity();
  }

  // Round a world position to the nearest real screen pixel.
  snapWorld(v) {
    const n = this.zoom * this.realPixels(); // real pixels per map pixel
    return Math.round(v * n) / n;
  }

  // Where the camera WANTS to be: the player in the middle of the view.
  // (Centred a little above the feet, on the body.)
  targetFor(player) {
    return {
      x: player.x - this.viewW / 2,
      y: player.y - CONFIG.CAMERA_FOCUS_HEIGHT - this.viewH / 2,
    };
  }

  // Jump straight to the player (at the start of a run).
  snapTo(player) {
    const t = this.targetFor(player);
    this.x = t.x;
    this.y = t.y;
    this.clamp();
  }

  // Glide toward the player. Using 1 - e^(-speed * dt) makes the glide
  // feel the same at any frame rate.
  follow(player, dt) {
    const t = this.targetFor(player);
    const k = 1 - Math.exp(-CONFIG.CAMERA_SMOOTHING * dt);
    this.x += (t.x - this.x) * k;
    this.y += (t.y - this.y) * k;
    this.clamp();
  }

  // Never show past the map edges. (If the map is smaller than the view
  // in one direction, centre it instead.)
  clamp() {
    const mw = CONFIG.WORLD_WIDTH, mh = CONFIG.WORLD_HEIGHT;
    this.x = this.viewW >= mw ? (mw - this.viewW) / 2 : constrain(this.x, 0, mw - this.viewW);
    this.y = this.viewH >= mh ? (mh - this.viewH) / 2 : constrain(this.y, 0, mh - this.viewH);
  }

  // Start drawing in world coordinates (call inside gameScreen.beginGame()).
  begin() {
    push();
    scale(this.zoom);
    // Moved by whole real pixels, so sprites drawn on whole pixels stay sharp.
    translate(-this.snapWorld(this.x), -this.snapWorld(this.y));
  }

  end() {
    pop();
  }

  // Convert a screen point (e.g. the mouse) to a world point.
  toWorld(sx, sy) {
    return { x: sx / this.zoom + this.x, y: sy / this.zoom + this.y };
  }

  // The part of a w×h image the camera can see, in whole pixels (with a
  // 1-pixel margin so there are no gaps at the edges).
  visibleRect(w, h) {
    const x0 = Math.max(0, Math.floor(this.x) - 1);
    const y0 = Math.max(0, Math.floor(this.y) - 1);
    const x1 = Math.min(w, Math.ceil(this.x + this.viewW) + 1);
    const y1 = Math.min(h, Math.ceil(this.y + this.viewH) + 1);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
}

// ###################################################################
// ### FILE: Game.js
// ###################################################################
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

// ###################################################################
// ### FILE: sketch.js
// ###################################################################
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

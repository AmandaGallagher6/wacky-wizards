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

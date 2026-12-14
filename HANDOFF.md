# Hand-off — wizard game (p5.js 2.3.4)

Paste this into the new chat. The project's full technical notes are in
`wizard-game/CLAUDE.md` — read that first; this is the short version.

## Who / how we work
- I'm a beginner: explain non-obvious things in plain words, keep the heavy
  explanatory comments in the code.
- Work **one step at a time**: for bigger requests, split into numbered steps,
  confirm open choices first, do one step, test it, then wait for my go-ahead.
- Keep `CLAUDE.md` up to date after every change.

## Running and testing
- No build step. Serve `wizard-game/` over HTTP. Claude's preview: the
  `wizard-game` config in `Vibe coding/.claude/launch.json` (port 5511; if an
  old server already holds 5511, use `wizard-game-2` on port 5512).
- **Test only at `http://localhost:5511/?test`** (separate save data,
  `wizardGame.TEST.*`). Never remove non-TEST localStorage keys.
- The preview pane is often in the background (low frame rate): drive the game
  with `noLoop()` + `game.update(dt, { p1: {...} }, false)`, wait for
  `game.state === "break"` after pressing Enter before testing, and copy canvas
  regions into an enlarged overlay `<img>` to inspect small details.

## Derived copies (keep in sync)
- **Web Editor bundle**: `p5-web-editor/sketch.js` — rebuild after every code
  change with `python3 "Vibe coding/.claude/build_web_editor.py"` (also
  refreshes the artifact page's script list). Its `index.html` needs the
  `<!-- noprotect -->` line. The header lists every image to upload.
- **Published link**: https://claude.ai/artifact/SdmaBDYt4vTF2DFJsSLrYF —
  **out of date** (last published 2026-12-07). Everything since (enemy art,
  enemy movement/roaming, HUD/drop art, reveal papers, pixel font, lightning/
  ice art, new maps' colours, the tutorial…) still needs republishing. Republish with
  `publish_files` (list_files first; send changed + new files). The font TTF is
  deliberately not uploaded (the game falls back to Pixelify Sans online).

## What's done (most recent first)
- Sound (2026-12-14): p5.sound from jsDelivr, `systems/SoundManager.js`,
  settings in `AUDIO` (data/config.js). Music loops at 25% after the first
  click/key, pauses with the game / spell reveal; fire/ice/lightning on
  cast (once, even with Split), boing per mushroom hop, ±5% pitch, max 3
  copies of a sound; M = mute.
- Tutorial at the start of every new game (2026-12-13): steps are data in
  `data/tutorial.js` (text, order, highlights, book tools/spells, traces);
  `systems/Tutorial.js` runs them. Sleeping goblin until "Defeat the goblin",
  hidden wave timer, Skip Tutorial button (made from the Start Wave art),
  big outline highlights that pulse bigger, trace outlines, dotted connect guide, "Try again",
  mana step, the undo step shown only once. Full play-through tested.
- Lightning flashes + split clone art, ice bubble art with pop (2026-12-13).
- Book tweaks: modifiers show only name + cost; unrecognised OR locked symbols
  turn grey then fade away; brighter blue highlight; HEALTH/MANA bar labels.
- All text in Pixelify Sans; titles/banners outlined in black, no black boxes;
  IN HAND / KILLS boxes darker stone grey, pause/title controls box stone grey.
- HUD art: health/mana panel (bars found by diffing full/empty images, smooth
  shrink), wave panel, spell slots with symbols, Draw / Start Wave buttons,
  drop art (bobbing + generated shadow), scroll reveal paper (pauses the game,
  shows NEW ELEMENT/MODIFIER + name).
- Enemy movement: whole-map flow field, spacing, max 3 melee attackers +
  circling, archer posts with line of sight, sneak picks empty side, spawn
  points, roam/chase/alert/give-up, chase share per wave, stall timer,
  draw culling + far enemies think 5×/s, debug counts (` key).
- Spells hit enemies where they visibly overlap the body (hitWidth/hitHeight).
- Enemy art (frames, walk, facing, attacks, archer arrow, generated shadows,
  hiding behind overlays); fire art; spell book reskin; sharp pixel art; maps.

## Known open items / ideas
- Republish the link (see above).
- Archer arrows still hit the player with the old ground-circle check (I was
  offered the visual-body check for arrows too; not decided).
- Occasionally an enemy gets stuck in the mushroom area (~1250–1400, 780–880),
  with or without the new rules.
- No boss exists yet (the spec mentioned "stolen" spell slots).
- The template recorder screen (T on the title) keeps its old layout.

## Useful debug keys
- `` ` `` debug panel (+ G/B spawn goblin/brute), U unlock all symbols,
  [ / ] start wave (title), tutorial step (tutorial) or next wave (break),
  N start the wave now. (M = mute is a normal key, not debug.)
  L on the pause screen: debug keys anytime ([ / ] change the wave even
  mid-wave or mid-tutorial, and [ / ] / U work on the pause screen).

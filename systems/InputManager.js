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

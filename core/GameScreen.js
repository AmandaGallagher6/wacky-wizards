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

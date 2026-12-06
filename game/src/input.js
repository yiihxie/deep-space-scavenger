// Keyboard & Mouse Input Controller with Screen-Space UI Button Hit-Testing

export class InputController {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.clickQueue = [];
    this.uiRegions = []; // Populated each frame by HUD renderer for interactive buttons

    this.onKeyDown = (e) => {
      const code = e.code;
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        this.justPressed.add(code);
      }
      this.keys.add(code);
    };

    this.onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this.onBlur = () => {
      this.keys.clear();
    };

    this.onPointerMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - rect.left) / rect.width) * this.canvas.logicalWidth;
      this.mouseY = ((e.clientY - rect.top) / rect.height) * this.canvas.logicalHeight;
    };

    this.onPointerDown = (e) => {
      if (e.button !== 0) return;
      this.onPointerMove(e);
      this.clickQueue.push({ x: this.mouseX, y: this.mouseY });
    };

    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerDown);
  }

  isDown(code) {
    return this.keys.has(code);
  }

  consumePress(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  consumeClicks() {
    if (this.clickQueue.length === 0) return [];
    const copy = this.clickQueue.slice();
    this.clickQueue.length = 0;
    return copy;
  }

  clearFrameEdges() {
    this.justPressed.clear();
  }

  setUiRegions(regions) {
    this.uiRegions = regions;
  }

  hitTestUi(x, y) {
    for (let i = this.uiRegions.length - 1; i >= 0; i--) {
      const r = this.uiRegions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return r;
      }
    }
    return null;
  }

  getFlightInput() {
    const up = this.isDown('KeyW') || this.isDown('ArrowUp');
    const down = this.isDown('KeyS') || this.isDown('ArrowDown');
    const left = this.isDown('KeyA') || this.isDown('ArrowLeft');
    const right = this.isDown('KeyD') || this.isDown('ArrowRight');
    const mine = this.isDown('KeyE');
    return {
      thrust: up ? 1 : down ? -0.45 : 0,
      turn: (right ? 1 : 0) - (left ? 1 : 0),
      mine,
    };
  }
}

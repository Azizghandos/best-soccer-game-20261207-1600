// Senja Cup — keyboard and mouse state, kept separate from the game logic
// so the match code only ever asks "what is the player doing right now?".

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 640, y: 360, inside: false, used: false };
    // One-shot actions, consumed by the game loop each frame.
    this.pressedPass = false;
    this.pressedShoot = false;
    this.pressedSwitch = false;
    this.pressedStart = false;
    this.pressedRestart = false;
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.keys.add(event.code);
      if (event.code === 'Space') { this.pressedPass = true; event.preventDefault(); }
      if (event.code === 'KeyJ') this.pressedShoot = true;
      if (event.code === 'KeyQ') this.pressedSwitch = true;
      if (event.code === 'Enter') this.pressedStart = true;
      if (event.code === 'KeyR') this.pressedRestart = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
      this.mouse.inside = true;
      this.mouse.used = true;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (event.button === 0) { this.pressedPass = true; this.pressedStart = true; }
      if (event.button === 2) this.pressedShoot = true;
      event.preventDefault();
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  // Movement vector from WASD or the arrow keys, normalised to length 1.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len };
  }

  sprinting() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  // Clear the one-shot flags at the end of a frame.
  consume() {
    this.pressedPass = false;
    this.pressedShoot = false;
    this.pressedSwitch = false;
    this.pressedStart = false;
    this.pressedRestart = false;
  }
}

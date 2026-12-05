// Deep Space Scavenger: keyboard and mouse, nothing else.
// Reads WASD/arrows for thrust, E to harvest, Space to scan, click to mark a
// navigation target, and the one-shot keys (Enter, R, P, M).

/** The live input state the loop polls every frame. */
export function createInput() {
  return {
    keys: new Set(),
    thrustX: 0,
    thrustY: 0,
    harvest: false,
    scan: false,
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    clickX: 0,
    clickY: 0,
    pressed: new Set(),
  };
}

const THRUST_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/** Poll the held keys into thrustX/thrustY/harvest for this frame. */
export function pollInput(input) {
  let x = 0;
  let y = 0;
  for (const [code, dir] of Object.entries(THRUST_KEYS)) {
    if (input.keys.has(code)) {
      x += dir[0];
      y += dir[1];
    }
  }
  input.thrustX = x;
  input.thrustY = y;
  input.harvest = input.keys.has('KeyE');
  input.scan = input.pressed.has('Space');
}

/** Clear the one-shot presses after the frame has consumed them. */
export function clearPressed(input) {
  input.pressed.clear();
}

/** Wire the canvas and window listeners; returns a detach function. */
export function attachInput(input, canvas) {
  const onKeyDown = (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  };
  const onKeyUp = (event) => {
    input.keys.delete(event.code);
  };
  const onBlur = () => {
    input.keys.clear();
  };
  const onMouseMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  };
  const onClick = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.clickY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.clicked = true;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('click', onClick);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('click', onClick);
  };
}

/** True while a one-shot key pressed this frame is still unconsumed. */
export function wasPressed(input, code) {
  return input.pressed.has(code);
}

/** Keyboard and mouse state for Emberwild: held keys, pressed-once keys, mouse clicks. */

export function makeInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, down: false };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyE: 'gather',
    KeyQ: 'eat',
    Space: 'swing',
    Digit1: 'buildFire',
    Digit2: 'buildShelter',
    KeyR: 'restart',
    KeyH: 'help',
  };

  function onKeyDown(e) {
    const action = KEYMAP[e.code];
    if (action === undefined) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!held.has(action)) pressed.add(action);
    held.add(action);
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action !== undefined) held.delete(action);
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  }
  function onMouseDown(e) {
    onMouseMove(e);
    mouse.down = true;
    mouse.clicked = true;
  }
  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    held,
    mouse,
    /** True while the key is held down. */
    isHeld(action) {
      return held.has(action);
    },
    /** True only on the frame the key was first pressed. */
    wasPressed(action) {
      return pressed.has(action);
    },
    /** The movement direction from the held keys, normalised. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    /** Clear the one-frame edges; call once per frame after the game has read them. */
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}

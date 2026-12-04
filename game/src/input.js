// Keyboard and mouse: thrust keys, action keys, and click-to-fly. The game reads
// this every frame; clicks are translated from screen pixels to world points by
// the caller, which knows the camera.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HELP = 4;
export const ACTION_RESTART = 8;
export const ACTION_MUTE = 16;
export const ACTION_INTERACT = 32;
export const ACTION_BRAKE = 64;

const KEY_ACTIONS = {
  Space: ACTION_CONFIRM, Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE, Escape: ACTION_PAUSE,
  KeyH: ACTION_HELP, KeyR: ACTION_RESTART, KeyM: ACTION_MUTE,
  KeyE: ACTION_INTERACT,
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null; // { x, y } in canvas CSS pixels, consumed by the game
  let clickCount = 0;

  function keyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (KEY_ACTIONS[e.code] && !e.repeat) actions |= KEY_ACTIONS[e.code];
    keys.add(e.code);
  }
  function keyUp(e) {
    keys.delete(e.code);
  }
  function mouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    clickCount += 1;
    actions |= ACTION_CONFIRM;
  }
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousedown', mouseDown);

  // Thrust vector from the held keys, normalised.
  function thrust() {
    let tx = 0;
    let ty = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) tx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) tx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) ty -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) ty += 1;
    const mag = Math.hypot(tx, ty);
    if (mag === 0) return { tx: 0, ty: 0 };
    return { tx: tx / mag, ty: ty / mag };
  }

  function takeActions() {
    const a = actions;
    actions = 0;
    return a;
  }

  function takeClick() {
    const c = click;
    click = null;
    return c;
  }

  function brakeHeld() {
    return keys.has('Space');
  }

  return { thrust, takeActions, takeClick, brakeHeld, get clicks() { return clickCount; } };
}

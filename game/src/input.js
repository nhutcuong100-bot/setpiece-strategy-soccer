// Keyboard and mouse input, reduced to the few facts the match needs:
// which way the controlled player runs, whether sprint is held, and which
// action button was pressed since the last frame.
export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_TACKLE = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_PAUSE = 16;
export const ACTION_NEXT_FORMATION = 32;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  w: [0, -1],
  s: [0, 1],
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, clicked: false, inside: false };

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  function onKeyDown(event) {
    const key = keyName(event);
    if (key === ' ' || key === 'ArrowUp' || key === 'ArrowDown') event.preventDefault();
    if (event.repeat) return;
    held.add(key);
    if (key === ' ') actions |= ACTION_PASS;
    if (key === 'j' || key === 'k') actions |= key === 'j' ? ACTION_SHOOT : ACTION_TACKLE;
    if (key === 'Enter') actions |= ACTION_CONFIRM;
    if (key === 'p' || key === 'Escape') actions |= ACTION_PAUSE;
    if (key === 'Tab') {
      event.preventDefault();
      actions |= ACTION_NEXT_FORMATION;
    }
  }

  function onKeyUp(event) {
    held.delete(keyName(event));
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    mouse.inside = true;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouse.clicked = true;
    // A click is a shoot/confirm gesture; pass stays on the keyboard.
    actions |= ACTION_SHOOT;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });

  function moveDirection() {
    let x = 0;
    let y = 0;
    for (const key of held) {
      const dir = MOVE_KEYS[key];
      if (dir) {
        x += dir[0];
        y += dir[1];
      }
    }
    const length = Math.hypot(x, y);
    if (length === 0) return { x: 0, y: 0 };
    return { x: x / length, y: y / length };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function takeClick() {
    const clicked = mouse.clicked;
    mouse.clicked = false;
    return clicked;
  }

  function sprinting() {
    return held.has('Shift');
  }

  return { moveDirection, takeActions, takeClick, sprinting, mouse };
}

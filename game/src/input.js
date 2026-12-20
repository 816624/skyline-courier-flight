// Keyboard, mouse and touch input. Arrows/WASD fly, Shift/Ctrl work the
// throttle, Space drops the crate, Enter starts, R restarts, P pauses.
// Holding the mouse and moving it steers toward the pointer; on touch,
// the left/right halves bank and the top/bottom halves pitch.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const pointer = { down: false, x: 0, y: 0 };

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(code);
    if (code === 'Enter') hooks.onStart();
    if (code === 'KeyR') hooks.onRestart();
    if (code === 'KeyP') hooks.onPause();
    if (code === 'Space') hooks.onDrop();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    pointer.down = true;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    hooks.onStart();
  });
  canvas.addEventListener('pointermove', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });
  const release = () => { pointer.down = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', release);

  // One frame of control intent for the flight model.
  function read() {
    let pitch = 0, roll = 0, throttleDelta = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) throttleDelta += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight')) throttleDelta -= 1;
    if (pointer.down) {
      const nx = (pointer.x / window.innerWidth - 0.5) * 2;
      const ny = (pointer.y / window.innerHeight - 0.5) * 2;
      if (Math.abs(nx) > 0.12) roll = Math.max(-1, Math.min(1, nx * 1.5));
      if (Math.abs(ny) > 0.12) pitch = Math.max(-1, Math.min(1, -ny * 1.4));
    }
    return { pitch, roll, throttleDelta, drop: false };
  }

  return { read };
}

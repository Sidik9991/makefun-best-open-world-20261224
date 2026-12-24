// Keyboard and mouse: WASD/arrows travel, E interacts, Shift
// sprints or boosts, Space brakes (or flaps the glider), F acts
// on a job, M opens the map, Q tracks the next job. Clicking the
// world sets a stroll target; the mouse wheel leans the camera.

export function makeInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    moveX: 0, moveY: 0, throttle: 0, steer: 0,
    sprint: false, brake: false, clickTarget: null, zoomPulse: 0,
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'KeyE') hooks.onInteract();
      if (e.code === 'KeyF') hooks.onAct();
      if (e.code === 'KeyM') hooks.onMap();
      if (e.code === 'KeyQ') hooks.onNextJob();
      if (e.code === 'KeyR') hooks.onReset();
    }
    keys.add(e.code);
    hooks.onAnyKey();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clickTarget = {
      sx: ((e.clientX - rect.left) / rect.width) * canvas.width,
      sy: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
    hooks.onAnyKey();
  });
  canvas.addEventListener('wheel', (e) => {
    input.zoomPulse += e.deltaY < 0 ? 0.08 : -0.08;
  }, { passive: true });

  input.poll = (player, cam) => {
    const left = keys.has('KeyA') || keys.has('ArrowLeft');
    const right = keys.has('KeyD') || keys.has('ArrowRight');
    const up = keys.has('KeyW') || keys.has('ArrowUp');
    const down = keys.has('KeyS') || keys.has('ArrowDown');
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.brake = keys.has('Space');
    if (player.mode === 'foot') {
      input.moveX = (right ? 1 : 0) - (left ? 1 : 0);
      input.moveY = (down ? 1 : 0) - (up ? 1 : 0);
      if (input.clickTarget && !input.moveX && !input.moveY) {
        const wx = cam.x + (input.clickTarget.sx - cam.w / 2) / cam.zoom;
        const wy = cam.y + (input.clickTarget.sy - cam.h / 2) / cam.zoom;
        const dx = wx - player.x;
        const dy = wy - player.y;
        const d = Math.hypot(dx, dy);
        if (d > 26) { input.moveX = dx / d; input.moveY = dy / d; }
        else input.clickTarget = null;
      }
      const len = Math.hypot(input.moveX, input.moveY);
      if (len > 1) { input.moveX /= len; input.moveY /= len; }
      input.throttle = 0;
      input.steer = 0;
    } else {
      input.throttle = (up ? 1 : 0) - (down ? 0.65 : 0);
      input.steer = (right ? 1 : 0) - (left ? 1 : 0);
      input.moveX = 0;
      input.moveY = 0;
    }
    return input;
  };
  return input;
}

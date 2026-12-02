// Unified input: WASD / arrow keys move, the mouse aims, mouse button or Space fires,
// Shift or right-click dashes, B drops a bomb, P or Esc pauses, M mutes. Touch uses two
// virtual sticks: left half of the screen moves, right half aims and fires.

export function createInput(canvas, field) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    aimX: field.width / 2,
    aimY: field.height / 3,
    firing: false,
    dashPressed: false,
    bombPressed: false,
    startPressed: false,
    pausePressed: false,
    mutePressed: false,
    helpPressed: false,
    usingTouch: false,
  };
  const touchMove = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  const touchAim = { id: null, ox: 0, oy: 0, x: 0, y: 0 };

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * field.width,
      y: ((clientY - rect.top) / rect.height) * field.height,
    };
  }

  function refreshMove() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (touchMove.id !== null) {
      const dx = touchMove.x - touchMove.ox;
      const dy = touchMove.y - touchMove.oy;
      const len = Math.hypot(dx, dy);
      if (len > 8) {
        x = dx / Math.max(len, 46);
        y = dy / Math.max(len, 46);
      }
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    state.moveX = x;
    state.moveY = y;
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === 'shift' || key === ' ') state.dashPressed = true;
    if (key === 'b' || key === 'e') state.bombPressed = true;
    if (key === 'enter') state.startPressed = true;
    if (key === 'p' || key === 'escape') state.pausePressed = true;
    if (key === 'm') state.mutePressed = true;
    if (key === 'h') state.helpPressed = true;
    refreshMove();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
    refreshMove();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    state.firing = false;
    refreshMove();
  });

  canvas.addEventListener('mousemove', (event) => {
    const pos = toField(event.clientX, event.clientY);
    state.aimX = pos.x;
    state.aimY = pos.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const pos = toField(event.clientX, event.clientY);
    state.aimX = pos.x;
    state.aimY = pos.y;
    if (event.button === 0) {
      state.firing = true;
      state.startPressed = true;
    }
    if (event.button === 2) state.dashPressed = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) state.firing = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function touchStart(event) {
    state.usingTouch = true;
    for (const touch of event.changedTouches) {
      const pos = toField(touch.clientX, touch.clientY);
      const stick = pos.x < field.width / 2 ? touchMove : touchAim;
      if (stick.id === null) {
        stick.id = touch.identifier;
        stick.ox = pos.x;
        stick.oy = pos.y;
        stick.x = pos.x;
        stick.y = pos.y;
      }
    }
    state.startPressed = true;
    event.preventDefault();
  }
  function touchMoveHandler(event) {
    for (const touch of event.changedTouches) {
      const pos = toField(touch.clientX, touch.clientY);
      for (const stick of [touchMove, touchAim]) {
        if (stick.id === touch.identifier) {
          stick.x = pos.x;
          stick.y = pos.y;
        }
      }
    }
    if (touchAim.id !== null) {
      state.aimX = touchAim.x;
      state.aimY = touchAim.y;
      state.firing = Math.hypot(touchAim.x - touchAim.ox, touchAim.y - touchAim.oy) > 14;
    }
    refreshMove();
    event.preventDefault();
  }
  function touchEnd(event) {
    for (const touch of event.changedTouches) {
      if (touchMove.id === touch.identifier) touchMove.id = null;
      if (touchAim.id === touch.identifier) {
        touchAim.id = null;
        state.firing = false;
      }
    }
    refreshMove();
    event.preventDefault();
  }
  canvas.addEventListener('touchstart', touchStart, { passive: false });
  canvas.addEventListener('touchmove', touchMoveHandler, { passive: false });
  canvas.addEventListener('touchend', touchEnd, { passive: false });
  canvas.addEventListener('touchcancel', touchEnd, { passive: false });

  return {
    state,
    sticks: { move: touchMove, aim: touchAim },
    /** One-frame button edges are read by the game, then cleared here. */
    consumeEdges() {
      const edges = {
        dash: state.dashPressed,
        bomb: state.bombPressed,
        start: state.startPressed,
        pause: state.pausePressed,
        mute: state.mutePressed,
        help: state.helpPressed,
      };
      state.dashPressed = false;
      state.bombPressed = false;
      state.startPressed = false;
      state.pausePressed = false;
      state.mutePressed = false;
      state.helpPressed = false;
      return edges;
    },
  };
}

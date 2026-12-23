// SAMBAL GP - input-controls.js
// Input state: keyboard, mouse, touch
// Exposes global Input

(function () {
  'use strict';

  const CANVAS_W = 1280;
  const CANVAS_H = 800;

  const Input = {
    left: false,
    right: false,
    up: false,
    down: false,
    drift: false,
    item: false,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    pressed: {},
  };

  const KEY_MAP = {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowUp: 'up',
    ArrowDown: 'down',
    KeyA: 'left',
    KeyD: 'right',
    KeyW: 'up',
    KeyS: 'down',
    ShiftLeft: 'drift',
    ShiftRight: 'drift',
    Space: 'item',
    KeyE: 'item',
    Enter: 'item',
    KeyP: 'pause',
    Escape: 'pause',
    KeyR: 'reset',
    KeyM: 'mute',
    KeyC: 'camera',
    Digit1: 'camera1',
    Digit2: 'camera2',
    Digit3: 'camera3',
  };

  function getCanvas() {
    return document.getElementById('game');
  }

  function updateMousePos(e) {
    const canvas = getCanvas();
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;

    Input.mouseX = (e.clientX - rect.left) * scaleX;
    Input.mouseY = (e.clientY - rect.top) * scaleY;

    Input.mouseX = Math.max(0, Math.min(CANVAS_W, Input.mouseX));
    Input.mouseY = Math.max(0, Math.min(CANVAS_H, Input.mouseY));
  }

  function updateTouchPos(e) {
    const canvas = getCanvas();
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;

    const touch = e.touches[0] || e.changedTouches[0];
    if (!touch) return;

    Input.mouseX = (touch.clientX - rect.left) * scaleX;
    Input.mouseY = (touch.clientY - rect.top) * scaleY;

    Input.mouseX = Math.max(0, Math.min(CANVAS_W, Input.mouseX));
    Input.mouseY = Math.max(0, Math.min(CANVAS_H, Input.mouseY));
  }

  function handleKeyDown(e) {
    const action = KEY_MAP[e.code];
    if (!action) return;

    if (action === 'pause' || action === 'reset' || action === 'mute' || action === 'camera' ||
        action === 'camera1' || action === 'camera2' || action === 'camera3') {
      Input.pressed[action] = true;
      e.preventDefault();
      return;
    }

    Input[action] = true;
    Input.pressed[action] = true;
    e.preventDefault();
  }

  function handleKeyUp(e) {
    const action = KEY_MAP[e.code];
    if (!action) return;

    if (action === 'pause' || action === 'reset' || action === 'mute' || action === 'camera' ||
        action === 'camera1' || action === 'camera2' || action === 'camera3') {
      Input.pressed[action] = false;
      return;
    }

    Input[action] = false;
    Input.pressed[action] = false;
  }

  function handleMouseDown(e) {
    if (e.button !== 0) return;
    Input.mouseDown = true;
    updateMousePos(e);
    e.preventDefault();
  }

  function handleMouseUp(e) {
    if (e.button !== 0) return;
    Input.mouseDown = false;
    e.preventDefault();
  }

  function handleMouseMove(e) {
    updateMousePos(e);
  }

  function handleTouchStart(e) {
    Input.mouseDown = true;
    updateTouchPos(e);

    const canvas = getCanvas();
    if (canvas && e.target === canvas) {
      e.preventDefault();
    }

    handleTouchSteer(e);
  }

  function handleTouchEnd(e) {
    Input.mouseDown = false;
    Input.left = false;
    Input.right = false;

    if (e.touches.length > 0) {
      handleTouchSteer(e);
    }
  }

  function handleTouchMove(e) {
    updateTouchPos(e);
    handleTouchSteer(e);
    e.preventDefault();
  }

  function handleTouchSteer(e) {
    const canvas = getCanvas();
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;

    for (let i = 0; i < e.touches.length; i++) {
      const touch = e.touches[i];
      const touchX = touch.clientX;

      if (touchX < centerX) {
        Input.left = true;
        Input.right = false;
      } else {
        Input.left = false;
        Input.right = true;
      }
      break;
    }
  }

  function handleContextMenu(e) {
    e.preventDefault();
  }

  function clearPressed() {
    for (const key in Input.pressed) {
      if (Input.pressed[key]) {
        Input.pressed[key] = false;
      }
    }
  }

  function wasPressed(action) {
    return Input.pressed[action] === true;
  }

  function consumePress(action) {
    if (Input.pressed[action]) {
      Input.pressed[action] = false;
      return true;
    }
    return false;
  }

  function init() {
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    const canvas = getCanvas();
    if (canvas) {
      canvas.addEventListener('mousedown', handleMouseDown);
      canvas.addEventListener('mouseup', handleMouseUp);
      canvas.addEventListener('mousemove', handleMouseMove);
      canvas.addEventListener('contextmenu', handleContextMenu);
      canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
      canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
      canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    }

    window.addEventListener('blur', () => {
      Input.left = false;
      Input.right = false;
      Input.up = false;
      Input.down = false;
      Input.drift = false;
      Input.item = false;
      Input.mouseDown = false;
    });
  }

  window.Input = Input;
  window.Input.init = init;
  window.Input.clearPressed = clearPressed;
  window.Input.wasPressed = wasPressed;
  window.Input.consumePress = consumePress;
})();
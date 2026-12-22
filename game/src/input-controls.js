// SAMBAL GP - keyboard + mouse input: arrows/WASD drive, Shift drifts,
// Space/E fires the held item, P pauses, R restarts, M mutes, Enter starts.
// Mouse: click menu cards/buttons, hold left/right side of the road to steer,
// click the item slot to use the item. Pointer position is tracked for menus.
'use strict';
(function () {
  var SG = window.SG = window.SG || {};

  SG.Input = {
    keys: {},
    mouseX: 0, mouseY: 0, mouseDown: false,
    itemPressed: false,       // edge-triggered, consumed by the main loop
    pausePressed: false,
    restartPressed: false,
    startPressed: false,
    colorPressed: false,
    trackPressed: 0,          // 1..3 when number keys pick a track on the menu

    attachInputHandlers: function (canvas, onFirstGesture, onCanvasClick) {
      var input = SG.Input;
      window.addEventListener('keydown', function (e) {
        var k = e.key.toLowerCase();
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) >= 0) e.preventDefault();
        if (onFirstGesture) onFirstGesture();
        if (e.repeat) return;
        input.keys[k] = true;
        if (k === ' ' || k === 'e') input.itemPressed = true;
        if (k === 'p' || k === 'escape') input.pausePressed = true;
        if (k === 'r') input.restartPressed = true;
        if (k === 'enter') input.startPressed = true;
        if (k === 'c') input.colorPressed = true;
        if (k === '1' || k === '2' || k === '3') input.trackPressed = parseInt(k, 10);
        if (k === 'm' && SG.AudioEngine) SG.AudioEngine.toggleMute();
      });
      window.addEventListener('keyup', function (e) {
        input.keys[e.key.toLowerCase()] = false;
      });
      function toCanvasCoords(e) {
        var rect = canvas.getBoundingClientRect();
        return {
          x: (e.clientX - rect.left) * (SG.W / rect.width),
          y: (e.clientY - rect.top) * (SG.H / rect.height)
        };
      }
      canvas.addEventListener('mousemove', function (e) {
        var p = toCanvasCoords(e); input.mouseX = p.x; input.mouseY = p.y;
      });
      canvas.addEventListener('mousedown', function (e) {
        var p = toCanvasCoords(e);
        input.mouseX = p.x; input.mouseY = p.y; input.mouseDown = true;
        if (onFirstGesture) onFirstGesture();
        if (onCanvasClick) onCanvasClick(p.x, p.y);
      });
      window.addEventListener('mouseup', function () { input.mouseDown = false; });
      canvas.addEventListener('touchstart', function (e) {
        var t = e.touches[0];
        if (!t) return;
        var p = toCanvasCoords(t);
        input.mouseX = p.x; input.mouseY = p.y; input.mouseDown = true;
        if (onFirstGesture) onFirstGesture();
        if (onCanvasClick) onCanvasClick(p.x, p.y);
        e.preventDefault();
      }, { passive: false });
      canvas.addEventListener('touchend', function () { input.mouseDown = false; });
    },

    // Driving intents read once per frame by the physics step.
    steerDirection: function () {
      var k = SG.Input.keys, dir = 0;
      if (k['arrowleft'] || k['a']) dir -= 1;
      if (k['arrowright'] || k['d']) dir += 1;
      // Holding the mouse on the left/right third of the screen also steers.
      if (dir === 0 && SG.Input.mouseDown) {
        if (SG.Input.mouseX < SG.W * 0.36) dir = -1;
        else if (SG.Input.mouseX > SG.W * 0.64) dir = 1;
      }
      return dir;
    },
    wantsAccelerate: function () {
      var k = SG.Input.keys;
      return !!(k['arrowup'] || k['w'] || (SG.Input.mouseDown && SG.Input.mouseY < SG.H * 0.45));
    },
    wantsBrake: function () {
      var k = SG.Input.keys;
      return !!(k['arrowdown'] || k['s']);
    },
    wantsDrift: function () {
      var k = SG.Input.keys;
      return !!(k['shift'] || k['x']);
    },
    // Edge flags are cleared after the main loop reads them.
    consumeEdgeFlags: function () {
      var input = SG.Input;
      var flags = {
        item: input.itemPressed, pause: input.pausePressed,
        restart: input.restartPressed, start: input.startPressed,
        color: input.colorPressed, track: input.trackPressed
      };
      input.itemPressed = input.pausePressed = input.restartPressed = false;
      input.startPressed = input.colorPressed = false;
      input.trackPressed = 0;
      return flags;
    }
  };
})();

// SAMBAL GP - boot, game state, main loop, menu/pause/finish flow, mouse clicks
// and the built-in autotest (?autotest=1) that proves lap, position, item, rocket,
// drift and championship logic without any input. ?shot=1..4 renders staged frames.
'use strict';
(function () {
  var SG = window.SG = window.SG || {};

  SG.createGameState = function () {
    var state = {
      mode: 'menu', prevMode: 'race',
      selectedTrack: 0, selectedColor: 0, trackIdx: 0,
      track: null, racers: [], player: null,
      position: SG.START_Z, playerX: 0, speed: 0,
      raceTime: 0, animTime: 0, countdownT: 0, countdownStage: 4,
      skyOffset: 0, hillOffset: 0,
      particles: [], projectiles: [], hazards: [],
      banner: '', bannerUntil: 0, cameraShake: 0, offroad: false,
      drift: { active: false, dir: 0, charge: 0 },
      championship: {}, championshipRaces: 0,
      finishOrderCount: 0, pointsAwarded: false,
      bestLap: 0, lapStartTime: 0, lastLapTime: 0,
      rand: SG.makeSeededRandom(13579)
    };
    SG.resetRace(state, 0);
    state.mode = 'menu';
    return state;
  };

  function startRaceFromMenu(state) {
    SG.AudioEngine.ensureAudioContext();
    SG.AudioEngine.startEngineSound();
    SG.AudioEngine.playMenuClick();
    SG.resetRace(state, state.selectedTrack);
  }
  function backToMenu(state) {
    SG.AudioEngine.stopMusicLoop();
    SG.AudioEngine.stopEngineSound();
    SG.resetRace(state, state.selectedTrack);
    state.mode = 'menu';
  }

  // Mouse: menu cards/swatches/start button, item slot fires the held item.
  function handleCanvasClick(state, x, y) {
    if (state.mode === 'menu') {
      for (var i = 0; i < 3; i++) {
        var cx = SG.W / 2 - 480 + i * 330;
        if (x >= cx && x <= cx + 300 && y >= 196 && y <= 364) {
          state.selectedTrack = i;
          SG.resetRace(state, i);
          state.mode = 'menu';
          SG.AudioEngine.ensureAudioContext();
          SG.AudioEngine.playMenuClick();
          return;
        }
      }
      for (var c = 0; c < SG.PLAYER_COLORS.length; c++) {
        var sx = SG.W / 2 - 225 + c * 90;
        if (x >= sx && x <= sx + 72 && y >= 428 && y <= 474) {
          state.selectedColor = c;
          SG.resetRace(state, state.selectedTrack);
          state.mode = 'menu';
          SG.AudioEngine.ensureAudioContext();
          SG.AudioEngine.playMenuClick();
          return;
        }
      }
      if (x >= SG.W / 2 - 190 && x <= SG.W / 2 + 190 && y >= 632 && y <= 704) {
        startRaceFromMenu(state);
      }
    } else if (state.mode === 'race') {
      if (x >= 18 && x <= 214 && y >= SG.H - 150 && y <= SG.H - 18) {
        SG.useItem(state, state.player);
      }
    } else if (state.mode === 'finish') {
      startRaceFromMenu(state);
    }
  }

  function handleEdgeFlags(state, flags) {
    if (state.mode === 'menu') {
      if (flags.track >= 1 && flags.track <= 3) {
        state.selectedTrack = flags.track - 1;
        SG.resetRace(state, state.selectedTrack);
        state.mode = 'menu';
      }
      if (flags.color) {
        state.selectedColor = (state.selectedColor + 1) % SG.PLAYER_COLORS.length;
        SG.resetRace(state, state.selectedTrack);
        state.mode = 'menu';
      }
      if (flags.start) startRaceFromMenu(state);
    } else if (state.mode === 'race' || state.mode === 'countdown') {
      if (flags.pause) { state.prevMode = state.mode; state.mode = 'paused'; }
      if (flags.restart) startRaceFromMenu(state);
    } else if (state.mode === 'paused') {
      if (flags.pause) state.mode = state.prevMode;
      else if (flags.restart) startRaceFromMenu(state);
      else if (flags.start) backToMenu(state);
    } else if (state.mode === 'finish') {
      if (flags.start || flags.restart) startRaceFromMenu(state);
      else if (flags.pause) backToMenu(state);
    }
  }

  function renderFrame(ctx, state) {
    ctx.save();
    if (state.cameraShake > 0.01 && (state.mode === 'race' || state.mode === 'finish')) {
      ctx.translate((Math.random() - 0.5) * state.cameraShake * 16,
        (Math.random() - 0.5) * state.cameraShake * 12);
    }
    if (state.mode === 'menu') {
      SG.drawMenuScreen(ctx, state);
    } else {
      SG.drawRoadWorld(ctx, state);
      SG.drawPlayerKart(ctx, state);
      SG.drawRaceHud(ctx, state);
      if (state.mode === 'finish') SG.drawResultsScreen(ctx, state);
      if (state.mode === 'paused') SG.drawPauseOverlay(ctx, state);
    }
    ctx.restore();
  }
  SG.renderFrame = renderFrame;

  // ---- autotest: pure logic + a headless simulated race, no input needed ----
  SG.runAutotest = function () {
    var results = [];
    function check(name, pass, detail) {
      results.push({ name: name, pass: !!pass, detail: detail || '' });
    }
    var state = SG.createGameState();
    check('three tracks build with segments and minimap',
      SG.TRACKS.every(function (def) {
        var track = SG.buildTrackSegments(def);
        return track.segments.length > 700 && track.length > 140000 && track.minimap.length > 80;
      }));
    check('item-box rows exist on every track',
      SG.TRACKS.every(function (def) {
        return SG.buildTrackSegments(def).segments.some(function (s) { return s.itemBoxes; });
      }));
    check('lap counter 1->2->3 across the race distance',
      SG.lapForDistance(SG.START_Z, state.track.length) === 1
      && SG.lapForDistance(SG.START_Z + state.track.length + 10, state.track.length) === 2
      && SG.lapForDistance(SG.START_Z + 2 * state.track.length + 10, state.track.length) === 3);
    check('finish line is exactly start + 3 laps',
      !SG.hasFinishedRace(SG.START_Z + 3 * state.track.length - 1, state.track.length)
      && SG.hasFinishedRace(SG.START_Z + 3 * state.track.length, state.track.length));
    check('championship points 15/12/10/8/6/4/2/1',
      [1, 2, 3, 4, 5, 6, 7, 8].map(SG.awardChampionshipPoints).join(',') === '15,12,10,8,6,4,2,1');
    var rand = SG.makeSeededRandom(42);
    var seen = {};
    for (var i = 0; i < 400; i++) seen[SG.chooseItemForPosition(1 + (i % 8), rand)] = true;
    check('item roulette covers all 6 items', Object.keys(seen).length === 6,
      Object.keys(seen).sort().join(','));

    // Simulated race: countdown, acceleration, AI movement, positions.
    SG.resetRace(state, 0);
    var input = { steer: 0, accelerate: true, brake: false, drift: false, item: false };
    var steps = 0;
    while (state.mode === 'countdown' && steps++ < 400) SG.updateRaceSimulation(state, 1 / 60, input);
    check('countdown reaches GO', state.mode === 'race');
    var startTotal = state.player.total;
    for (var s = 0; s < 600; s++) {
      // Simple centre-line steering, like a player holding the road.
      input.steer = state.playerX > 0.12 ? -1 : state.playerX < -0.12 ? 1 : 0;
      SG.updateRaceSimulation(state, 1 / 60, input);
    }
    input.steer = 0;
    check('player accelerates and covers distance',
      state.player.speed > SG.MAX_SPEED * 0.7 && state.player.total > startTotal + 60000,
      'speed=' + Math.round(state.player.speed) + ' dist=' + Math.round(state.player.total - startTotal));
    check('all 7 AI rivals drive forward',
      state.racers.slice(1).every(function (r) { return r.total > SG.START_Z + 40000 && r.speed > 3000; }));
    check('live position is within 1..8',
      SG.positionOfRacer(state.racers, state.player) >= 1
      && SG.positionOfRacer(state.racers, state.player) <= 8,
      'pos=' + SG.positionOfRacer(state.racers, state.player));

    // Items: pickup grant, chili boost, rocket homing spin, shield block, durian.
    state.player.item = null;
    var granted = SG.giveRandomItem(state, state.player);
    check('item box grant fills the slot', !!granted && !!state.player.item, granted);
    state.player.item = 'chili';
    var speedBefore = state.player.speed;
    SG.useItem(state, state.player);
    for (var b = 0; b < 90; b++) {
      input.steer = state.playerX > 0.12 ? -1 : state.playerX < -0.12 ? 1 : 0;
      SG.updateRaceSimulation(state, 1 / 60, input);
    }
    input.steer = 0;
    check('chili boost raises speed past cruising', state.player.speed > speedBefore,
      Math.round(speedBefore) + '->' + Math.round(state.player.speed));
    var rival = state.racers[1];
    state.racers.slice(2).forEach(function (r, idx) { r.total = state.player.total - 3000 - idx * 800; });
    rival.total = state.player.total + 5000;
    rival.offset = state.player.offset;
    rival.shieldUntil = 0; rival.starUntil = 0; rival.spinUntil = 0;
    var target = SG.fireSambalRocket(state, state.player);
    check('sambal rocket locks the kart ahead', target === rival);
    for (var r2 = 0; r2 < 240 && state.raceTime >= rival.spinUntil; r2++) {
      state.raceTime += 1 / 60;
      SG.updateProjectiles(state, 1 / 60);
    }
    check('rocket impact spins the target', state.raceTime < rival.spinUntil);
    rival.shieldUntil = state.raceTime + 8;
    rival.spinUntil = 0;
    var blocked = SG.hitRacerWithSpin(state, rival, 'TEST');
    check('coconut shield blocks one hit', blocked === 'shield-blocked' && rival.shieldUntil === 0);
    state.hazards = [];
    SG.dropDurianHazard(state, state.player);
    check('durian drop leaves a hazard behind',
      state.hazards.length === 1 && state.hazards[0].total < state.player.total);

    // Drift charge -> mini-turbo on release.
    SG.resetRace(state, 0);
    state.mode = 'race';
    state.raceTime = 5;
    state.player.speed = SG.MAX_SPEED * 0.9;
    var driftInput = { steer: 1, accelerate: true, brake: false, drift: true, item: false };
    for (var d = 0; d < 70; d++) SG.updatePlayerKart(state, 1 / 60, driftInput);
    var charged = state.drift.active && state.drift.charge > 0.65;
    driftInput.drift = false; driftInput.steer = 0;
    SG.updatePlayerKart(state, 1 / 60, driftInput);
    check('drift charges and releases a mini-turbo',
      charged && state.raceTime < state.player.boostUntil,
      'charge release boostUntil=' + state.player.boostUntil.toFixed(2));

    // Full-race finish: teleport near the line, cross it, points get banked.
    SG.resetRace(state, 0);
    state.mode = 'race';
    state.raceTime = 90;
    state.player.total = SG.START_Z + 3 * state.track.length - 300;
    state.player.speed = SG.MAX_SPEED;
    state.racers.slice(1).forEach(function (r, idx) { r.total = state.player.total - 2000 - idx * 900; });
    for (var f = 0; f < 30 && state.mode !== 'finish'; f++) {
      SG.updateRaceSimulation(state, 1 / 60, input);
    }
    check('crossing the line finishes the race in 1st with points banked',
      state.mode === 'finish' && SG.positionOfRacer(state.racers, state.player) === 1
      && state.championship.YOU === 15,
      'mode=' + state.mode + ' pts=' + state.championship.YOU);

    var passed = results.filter(function (r) { return r.pass; }).length;
    return { passed: passed, total: results.length, results: results };
  };

  function boot() {
    var canvas = document.getElementById('game');
    var ctx = canvas.getContext('2d');
    var state = SG.createGameState();
    window.SAMBAL = { SG: SG, state: state };
    var params = new URLSearchParams(window.location.search);

    if (params.has('autotest')) {
      var report = SG.runAutotest();
      window.SAMBAL.autotest = report;
      document.title = 'AUTOTEST ' + report.passed + '/' + report.total;
      var pre = document.createElement('pre');
      pre.id = 'autotest-results';
      pre.textContent = 'SAMBAL GP AUTOTEST ' + report.passed + '/' + report.total + '\n'
        + report.results.map(function (r) {
          return (r.pass ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? ' [' + r.detail + ']' : '');
        }).join('\n');
      document.body.appendChild(pre);
      SG.setupStagedShot(state, 2);
      renderFrame(ctx, state);
      return;
    }
    if (params.has('shot')) {
      var shot = SG.clamp(parseInt(params.get('shot'), 10) || 1, 1, 4);
      SG.setupStagedShot(state, shot);
      renderFrame(ctx, state);
      document.title = 'SAMBAL GP shot ' + shot;
      return;
    }

    SG.Input.attachInputHandlers(canvas,
      function () { SG.AudioEngine.ensureAudioContext(); },
      function (x, y) { handleCanvasClick(state, x, y); });

    var lastTime = performance.now();
    function frame(now) {
      var dt = Math.min(1 / 30, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      state.animTime += dt;
      var flags = SG.Input.consumeEdgeFlags();
      handleEdgeFlags(state, flags);
      var input = {
        steer: SG.Input.steerDirection(),
        accelerate: SG.Input.wantsAccelerate(),
        brake: SG.Input.wantsBrake(),
        drift: SG.Input.wantsDrift(),
        item: flags.item
      };
      if (state.mode !== 'menu' && state.mode !== 'paused') {
        SG.updateRaceSimulation(state, dt, input);
      } else if (state.mode === 'menu') {
        state.skyOffset = (state.skyOffset + dt * 0.004) % 1;
        SG.updateParticles(state, dt);
      }
      renderFrame(ctx, state);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

// SAMBAL GP — shared race state, simulation, boot and deterministic logic tests.
(function (root) {
  'use strict';
  const COLORS = ['#fff1d5', '#ff685c', '#5ed9bf', '#70a9ff', '#ffc75e'];
  const DRIVE_SCALE = 26;
  function sound(name) { if (root.AudioSys) AudioSys.sfx(name); }
  function rank(state) {
    state.standings = state.racers.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishOrder - b.finishOrder;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.total - a.total || a.id - b.id;
    });
    state.standings.forEach((r, i) => { r.rank = i + 1; });
  }
  function createState() {
    const state = {
      selectedTrack: 0, selectedColor: 0, colors: COLORS, championship: {},
      animTime: 0, staged: false, mode: 'menu'
    };
    reset(state, 0); state.mode = 'menu';
    return state;
  }
  function reset(state, trackId) {
    state.track = TRACKS[clamp(trackId | 0, 0, TRACKS.length - 1)];
    state.selectedTrack = state.track.id;
    state.rng = seededRandom(713 + state.track.id * 57);
    state.racers = Array.from({ length: CFG.TOTAL_KARTS }, (_, i) => ({
      id: i, name: i === 0 ? 'Player' : RACER_NAMES[i - 1],
      color: i === 0 ? COLORS[state.selectedColor] : RACER_COLORS[i - 1],
      total: i === 0 ? 0 : 500 + i * 670, x: i === 0 ? 0 : (i % 2 ? -0.36 : 0.36),
      speed: 0, steer: 0, lap: 1, rank: 8 - i,
      item: null, roulette: 0, boost: 0, star: 0, rain: 0, shield: false, spin: 0,
      drifting: false, driftCharge: 0, offroad: false,
      aiUse: 2 + i * 0.7, finished: false, finishOrder: Infinity
    }));
    state.player = state.racers[0];
    state.raceTime = 0; state.lapStart = 0; state.bestLap = 0;
    state.countdown = 3; state.mode = 'countdown'; state.previousMode = 'race';
    state.banner = ''; state.bannerTime = 0; state.awarded = false; state.finishCount = 0;
    state.boxes = [];
    for (let z = 9000; z < state.track.totalLength; z += 18000) {
      [-0.6, 0, 0.6].forEach(x => state.boxes.push({ z, x, cooldown: 0 }));
    }
    state.rockets = []; state.durians = []; state.staged = false;
    rank(state);
    return state;
  }
  function banner(state, message) { state.banner = message; state.bannerTime = 2; }
  function grantItem(state, racer) {
    if (racer.item != null || racer.roulette > 0) return false;
    const weights = ITEM_TYPES.map(d => d.weight[8 - clamp(racer.rank, 1, 8)]);
    racer.item = pickWeightedItem(weights, state.rng); racer.roulette = 0.7;
    if (racer === state.player) sound('pickup');
    return true;
  }
  function hit(state, racer) {
    if (racer.star > 0) return false;
    if (racer.shield) { racer.shield = false; if (racer === state.player) sound('shield'); return false; }
    racer.spin = 0.8; racer.speed *= 0.42;
    if (racer === state.player) { sound('spin'); banner(state, 'SPUN OUT!  /  KEEP RACING'); }
    return true;
  }
  function fireItem(state, racer) {
    if (racer.item == null || racer.roulette > 0) return false;
    const item = racer.item; racer.item = null;
    switch (item) {
      case 0: racer.boost = 1.8; break;
      case 1: {
        const target = state.racers.filter(r => r !== racer && r.total > racer.total && !r.finished)
          .sort((a, b) => a.total - b.total)[0];
        state.rockets.push({ total: racer.total + 240, x: racer.x, owner: racer, target, life: 4 });
        break;
      }
      case 2: racer.shield = true; break;
      case 3: state.durians.push({ total: racer.total - 300, x: racer.x, owner: racer, life: 8 }); break;
      case 4: racer.star = 5; break;
      case 5: state.racers.forEach(r => { if (r !== racer && !r.shield && r.star <= 0) r.rain = 7; }); break;
    }
    if (racer === state.player) {
      sound(item === 1 ? 'rocket' : item === 2 ? 'shield' : 'boost');
      banner(state, ITEM_DEFS[item].name.toUpperCase());
    }
    return true;
  }
  function finishRace(state) {
    if (state.awarded) return;
    rank(state); state.awarded = true;
    state.standings.forEach((r, i) => { state.championship[r.id] = (state.championship[r.id] || 0) + CFG.POINTS[i]; });
    state.mode = 'finish'; sound('finish');
    if (root.AudioSys) AudioSys.stopEngine();
  }
  function driftStep(racer, active, dt) {
    if (active) {
      racer.drifting = true; racer.driftCharge += dt;
    } else {
      if (racer.drifting && racer.driftCharge >= 0.5) racer.boost = Math.max(racer.boost, racer.driftCharge >= 1.2 ? 1.5 : 0.8);
      racer.drifting = false; racer.driftCharge = 0;
    }
  }
  function updateWeapons(state, dt) {
    state.rockets = state.rockets.filter(rocket => {
      const before = rocket.total;
      rocket.life -= dt; rocket.total += 15000 * dt;
      if (rocket.target && !rocket.target.finished) {
        const target = rocket.target;
        rocket.x += (target.x - rocket.x) * Math.min(1, dt * 6);
        if (before <= target.total + 250 && rocket.total >= target.total - 250 && Math.abs(rocket.x - target.x) < 0.28) {
          hit(state, target); return false;
        }
      }
      return rocket.life > 0;
    });
    state.durians = state.durians.filter(hazard => {
      hazard.life -= dt;
      for (const r of state.racers) {
        const separation = Math.abs(((r.total - hazard.total + state.track.totalLength * 1.5) % state.track.totalLength) - state.track.totalLength / 2);
        if (r !== hazard.owner && separation < 280 && Math.abs(r.x - hazard.x) < 0.2) { hit(state, r); return false; }
      }
      return hazard.life > 0;
    });
  }
  function update(state, dt, input) {
    if (state.mode === 'countdown') {
      const old = Math.ceil(state.countdown);
      state.countdown -= dt;
      if (Math.ceil(state.countdown) !== old && root.AudioSys) AudioSys.beep(state.countdown <= 0 ? 1320 : 880, 0.12);
      if (state.countdown <= 0) { state.mode = 'race'; banner(state, 'GO!  /  TURN UP THE HEAT'); }
      return;
    }
    if (state.mode !== 'race') return;
    const controls = input || {}, length = state.track.totalLength;
    state.raceTime += dt; state.bannerTime = Math.max(0, state.bannerTime - dt);
    if (controls.fire) fireItem(state, state.player);
    state.boxes.forEach(b => { b.cooldown = Math.max(0, b.cooldown - dt); });
    state.racers.forEach(r => {
      const previous = r.total;
      ['boost', 'star', 'rain', 'spin', 'roulette'].forEach(key => { r[key] = Math.max(0, r[key] - dt); });
      const segment = getSegment(state.track, Math.floor(r.total / CFG.SEG_LEN));
      let steer, accelerating = true, braking = false;
      if (r === state.player) {
        steer = clamp(Number(controls.steer) || 0, -1, 1);
        accelerating = !!controls.accelerate; braking = !!controls.brake;
        driftStep(r, !!controls.drift && Math.abs(steer) > 0.1 && r.speed > CFG.DRIFT_MIN_SPEED, dt);
      } else {
        const lane = Math.sin(state.raceTime * 0.4 + r.id * 2) * 0.48;
        steer = clamp((lane - r.x) * 3.4 + segment.curve * 0.06, -1, 1);
        r.aiUse -= dt;
        if (r.aiUse <= 0) { fireItem(state, r); r.aiUse = 2 + state.rng() * 3; }
      }
      r.steer = steer;
      const boost = r.boost > 0 || r.star > 0;
      let target = CFG.MAX_SPEED * (boost ? 1.35 : 1) * (r.rain > 0 ? 0.65 : 1);
      if (r !== state.player) {
        target *= (0.84 + r.id * 0.012) * (1 - Math.abs(segment.curve) * 0.013);
        target += clamp((state.player.total - r.total) / 700, -22, 25);
      }
      r.offroad = Math.abs(r.x) > 1.03;
      if (r.offroad) target = Math.min(target, CFG.OFFROAD_SPEED_CAP);
      if (r.spin > 0) target *= 0.4;
      if (braking) r.speed -= CFG.BRAKE * 2.5 * dt;
      else if (accelerating) r.speed += (boost ? 125 : CFG.ACCEL * 1.8) * dt;
      else r.speed -= 42 * dt;
      if (r.speed > target) r.speed = Math.max(target, r.speed - (r.offroad ? 240 : 95) * dt);
      r.speed = Math.max(0, r.speed);
      const ratio = r.speed / CFG.MAX_SPEED;
      r.x += steer * ratio * dt * (r.drifting ? 1.35 : 1.05) - segment.curve * ratio * ratio * dt * 0.075;
      r.x = clamp(r.x, -1.8, 1.8);
      r.total += r.speed * DRIVE_SCALE * dt;
      const oldLap = r.lap;
      r.lap = clamp(Math.floor(Math.max(0, r.total) / length) + 1, 1, CFG.LAPS);
      if (r === state.player && oldLap !== r.lap) {
        const lapTime = state.raceTime - state.lapStart;
        state.bestLap = state.bestLap ? Math.min(state.bestLap, lapTime) : lapTime;
        state.lapStart = state.raceTime; banner(state, r.lap === 3 ? 'FINAL LAP  /  ALL OR NOTHING' : 'LAP 2  /  KEEP IT SPICY');
      }
      if (!r.finished && r.total >= length * CFG.LAPS) {
        r.finished = true; r.finishOrder = state.finishCount++;
      }
      for (const b of state.boxes) {
        const nextBox = b.z + Math.ceil((previous - b.z) / length) * length;
        if (b.cooldown <= 0 && nextBox >= previous && nextBox <= r.total + 180 && Math.abs(r.x - b.x) < 0.22 && grantItem(state, r)) b.cooldown = 12;
      }
    });
    for (let i = 0; i < state.racers.length; i++) {
      for (let j = i + 1; j < state.racers.length; j++) {
        const a = state.racers[i], b = state.racers[j];
        if (Math.abs(a.total - b.total) < 220 && Math.abs(a.x - b.x) < 0.19) {
          const direction = a.x > b.x ? 1 : -1;
          a.x = clamp(a.x + direction * dt * 0.8, -1.8, 1.8);
          b.x = clamp(b.x - direction * dt * 0.8, -1.8, 1.8);
        }
      }
    }
    updateWeapons(state, dt); rank(state);
    if (state.player.finished) finishRace(state);
  }
  function render(ctx, state) {
    ctx.save();
    const frame = RenderRoad.draw(ctx, state);
    RenderHud.drawWorld(ctx, state, frame);
    if (state.mode === 'menu') RenderHud.menu(ctx, state);
    else {
      RenderHud.draw(ctx, state);
      if (state.mode === 'paused') RenderHud.pause(ctx, state);
      if (state.mode === 'finish') RenderHud.podium(ctx, state);
    }
    ctx.restore();
  }
  function runAutotest() {
    const results = [];
    function test(name, fn) {
      try { const pass = !!fn(); results.push({ name, pass }); }
      catch (error) { results.push({ name, pass: false, error: error.message }); }
    }
    function fresh() { const s = createState(); s.mode = 'race'; return s; }
    test('Three complete segment tracks', () => TRACKS.length === 3 && TRACKS.every(t => t.segments.length === 520 && t.totalLength === 104000));
    test('Eight racers start with player eighth', () => { const s = fresh(); return s.racers.length === 8 && s.player.rank === 8; });
    test('Countdown reaches GO', () => { const s = createState(); reset(s, 0); for (let i = 0; i < 181; i++) update(s, 1 / 60, {}); return s.mode === 'race'; });
    test('Acceleration and all seven AI advance', () => {
      const s = fresh(); for (let i = 0; i < 300; i++) update(s, 1 / 60, { accelerate: true, steer: -s.player.x });
      return s.player.speed > 200 && s.player.total > 10000 && s.racers.slice(1).every(r => r.total > 10000);
    });
    test('Brake reduces speed', () => { const s = fresh(); s.player.speed = 240; update(s, 0.1, { brake: true }); return s.player.speed < 240; });
    test('Offroad limits speed', () => { const s = fresh(); s.player.x = 1.7; s.player.speed = 300; for (let i = 0; i < 120; i++) update(s, 1 / 60, { accelerate: true }); return s.player.speed <= 145 && s.player.offroad; });
    test('Lap boundaries 1 → 2 → 3', () => {
      const s = fresh(); s.player.total = s.track.totalLength - 1; s.player.speed = 200; update(s, 0.01, {});
      const second = s.player.lap === 2;
      s.player.total = s.track.totalLength * 2 - 1; update(s, 0.01, {}); return second && s.player.lap === 3;
    });
    test('Standings sort by distance', () => { const s = fresh(); s.player.total = 90000; rank(s); return s.player.rank === 1 && s.standings[0] === s.player; });
    test('Seeded roulette covers all six items', () => {
      const s = fresh(), seen = new Set();
      for (let i = 0; i < 500; i++) { s.player.item = null; s.player.roulette = 0; s.player.rank = i % 8 + 1; grantItem(s, s.player); seen.add(s.player.item); }
      return seen.size === 6;
    });
    test('Crossing item box grants held item', () => {
      const s = fresh(); s.player.total = 8950; s.player.speed = 200;
      update(s, 0.05, { accelerate: true }); return s.player.item != null && s.boxes.some(b => b.cooldown > 0);
    });
    test('Chili, starfruit and rain effects', () => {
      const s = fresh(), p = s.player;
      p.item = 0; fireItem(s, p); const chili = p.boost > 0;
      p.item = 4; fireItem(s, p); const star = p.star > 0;
      p.item = 5; fireItem(s, p); return chili && star && s.racers.slice(1).every(r => r.rain === 7);
    });
    test('Rocket homes and hits target', () => {
      const s = fresh(), p = s.player, rival = s.racers[1];
      rival.total = 1400; rival.x = 0; p.item = 1; fireItem(s, p);
      for (let i = 0; i < 20; i++) updateWeapons(s, 0.01);
      return rival.spin > 0 && s.rockets.length === 0;
    });
    test('Coconut blocks exactly one hit', () => { const s = fresh(), p = s.player; p.item = 2; fireItem(s, p); return !hit(s, p) && !p.shield && hit(s, p); });
    test('Durian drop trips a following rival', () => {
      const s = fresh(); s.player.total = 1500; s.player.item = 3; fireItem(s, s.player);
      s.racers[1].total = 1200; s.racers[1].x = s.player.x; updateWeapons(s, 0.01);
      return s.racers[1].spin > 0 && s.durians.length === 0;
    });
    test('Drift release grants super mini-turbo', () => {
      const s = fresh(); driftStep(s.player, true, 1.5); driftStep(s.player, false, 0.01);
      return s.player.boost >= 1.5 && !s.player.drifting;
    });
    test('Finish awards championship points only once', () => {
      const s = fresh(); s.player.total = s.track.totalLength * 3 - 1; s.player.speed = 240;
      update(s, 0.01, {}); const first = s.championship[0]; finishRace(s);
      return s.mode === 'finish' && first === 15 && s.championship[0] === first && CFG.POINTS.join(',') === '15,12,10,8,6,4,2,1';
    });
    test('Pause freezes timer and distance', () => { const s = fresh(); s.mode = 'paused'; update(s, 1, { accelerate: true }); return s.raceTime === 0 && s.player.total === 0; });
    test('All four staged scenes are repeatable', () => {
      for (let i = 1; i <= 4; i++) {
        const a = fresh(), b = fresh(); StagedShots.apply(a, i); StagedShots.apply(b, i);
        if (JSON.stringify(a) !== JSON.stringify(b)) return false;
      }
      return true;
    });
    const pass = results.every(r => r.pass);
    root.__autotest = { pass, results };
    if (typeof document !== 'undefined') {
      let panel = document.getElementById('autotest-results');
      if (!panel) { panel = document.createElement('pre'); panel.id = 'autotest-results'; document.body.appendChild(panel); }
      panel.textContent = `SAMBAL GP AUTOTEST: ${pass ? 'PASS' : 'FAIL'}\n` + results.map(r => `${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.error ? ': ' + r.error : ''}`).join('\n');
      panel.dataset.status = pass ? 'PASS' : 'FAIL';
    }
    console.log(`SAMBAL GP AUTOTEST ${pass ? 'PASS' : 'FAIL'}`, results);
    return root.__autotest;
  }
  root.RaceGame = { createState, reset, update, rank, grantItem, fireItem, hit, finishRace, render, runAutotest };
  function boot() {
    const canvas = document.getElementById('game');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = CFG.CANVAS_W; canvas.height = CFG.CANVAS_H;
    const state = root.gameState = createState();
    const params = new URLSearchParams(root.location.search);
    Input.init();
    let audioReady = false;
    function unlockAudio() {
      if (!audioReady && root.AudioSys && (root.AudioContext || root.webkitAudioContext)) {
        try { AudioSys.init(); audioReady = true; } catch (error) { console.warn('Audio unavailable', error); }
      }
    }
    document.addEventListener('pointerdown', unlockAudio, { once: true });
    document.addEventListener('keydown', unlockAudio, { once: true });
    function start() { reset(state, state.selectedTrack); }
    function menu() { state.mode = 'menu'; if (root.AudioSys) AudioSys.stopEngine(); }
    function pause() {
      if (state.mode === 'paused') state.mode = state.previousMode;
      else if (state.mode === 'race' || state.mode === 'countdown') { state.previousMode = state.mode; state.mode = 'paused'; }
      else if (state.mode === 'finish') menu();
    }
    canvas.addEventListener('pointerdown', event => {
      if (state.staged) return;
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) * canvas.width / rect.width;
      const y = (event.clientY - rect.top) * canvas.height / rect.height;
      if (state.mode === 'menu') {
        for (let i = 0; i < 3; i++) {
          if (x >= 130 + i * 345 && x <= 460 + i * 345 && y >= 252 && y <= 424) { reset(state, i); state.mode = 'menu'; }
        }
        for (let i = 0; i < COLORS.length; i++) {
          if (x >= 440 + i * 80 && x <= 501 + i * 80 && y >= 486 && y <= 526) { state.selectedColor = i; state.player.color = COLORS[i]; }
        }
        if (x >= 450 && x <= 830 && y >= 561 && y <= 619) start();
      } else if (state.mode === 'paused') pause();
      else if (state.mode === 'finish') start();
      else if (x < 264 && y > 652) { fireItem(state, state.player); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && (state.mode === 'race' || state.mode === 'countdown')) pause(); });
    root.addEventListener('blur', () => { if (state.mode === 'race' || state.mode === 'countdown') pause(); });
    if (params.get('autotest') === '1') runAutotest();
    if (/^[1-4]$/.test(params.get('shot') || '')) {
      StagedShots.apply(state, Number(params.get('shot'))); render(ctx, state); root.__shotReady = true; return;
    }
    let previous = null, accumulator = 0, pendingFire = false;
    function frame(now) {
      const dt = previous == null ? 0 : Math.min(0.1, Math.max(0, (now - previous) / 1000)); previous = now;
      const press = action => Input.consumePress(action);
      if (press('mute') && root.AudioSys) AudioSys.toggleMute();
      if (press('pause')) pause();
      if (press('reset') && state.mode !== 'menu') start();
      if (state.mode === 'menu') {
        for (let i = 1; i <= 3; i++) if (press('camera' + i)) { reset(state, i - 1); state.mode = 'menu'; }
        if (press('camera')) { state.selectedColor = (state.selectedColor + 1) % COLORS.length; state.player.color = COLORS[state.selectedColor]; }
      }
      if (press('item')) {
        if (state.mode === 'menu' || state.mode === 'finish') start();
        else if (state.mode === 'paused') menu();
        else pendingFire = true;
      }
      if (state.mode === 'race' || state.mode === 'countdown') {
        accumulator += dt;
        let steps = 0;
        while (accumulator >= 1 / 60 && steps++ < 7) {
          const mouseSteer = Input.mouseDown && Input.mouseY < 650 ? (Input.mouseX < 640 ? -1 : 1) : 0;
          update(state, 1 / 60, {
            steer: Input.left ? -1 : Input.right ? 1 : mouseSteer,
            accelerate: Input.up || Input.mouseDown, brake: Input.down,
            drift: Input.drift, fire: pendingFire
          });
          pendingFire = false; accumulator -= 1 / 60;
        }
      } else { accumulator = 0; pendingFire = false; }
      if (state.mode !== 'paused') state.animTime += dt;
      if (root.AudioSys) {
        if (state.mode === 'race' && audioReady) AudioSys.setEngine(clamp(state.player.speed / CFG.MAX_SPEED, 0, 1));
        else AudioSys.stopEngine();
      }
      render(ctx, state); Input.clearPressed(); root.requestAnimationFrame(frame);
    }
    root.requestAnimationFrame(frame);
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
    else boot();
  }
})(window);

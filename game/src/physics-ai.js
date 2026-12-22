// SAMBAL GP - race simulation: player driving physics (steer, centrifugal push,
// offroad rumble, drift + mini-turbo), 7 AI rivals with racing lines and item use,
// kart-vs-kart collisions, lap/finish detection, particles, championship banking.
'use strict';
(function () {
  var SG = window.SG = window.SG || {};

  SG.showBanner = function (state, text, seconds) {
    state.banner = text;
    state.bannerUntil = state.raceTime + (seconds || 1.6);
  };

  // Fresh racer objects on the start grid: player last (POS 8/8), rivals staggered ahead.
  SG.createRacers = function (playerColorIdx) {
    var paint = SG.PLAYER_COLORS[playerColorIdx % SG.PLAYER_COLORS.length];
    return SG.RACER_DEFS.map(function (def, i) {
      var isPlayer = i === 0;
      return {
        name: def.name, isPlayer: isPlayer,
        color: isPlayer ? paint.color : def.color,
        dark: isPlayer ? paint.dark : def.dark,
        helmet: isPlayer ? paint.helmet : def.helmet,
        skill: def.skill, lane: def.lane,
        total: isPlayer ? SG.START_Z : SG.START_Z + 500 + (7 - i) * 420, // grid stagger ahead
        offset: isPlayer ? 0 : def.lane,
        speed: 0, item: null, itemAge: 0, aiItemTimer: 2 + i,
        boostUntil: 0, shieldUntil: 0, starUntil: 0, spinUntil: 0, rainUntil: 0,
        lap: 1, finished: false, finishOrder: 0, finishTime: 0,
        steerVisual: 0, wobbleSeed: i * 1.37
      };
    });
  };

  // Reset all race state for a chosen track (menu -> countdown -> race).
  SG.resetRace = function (state, trackIdx) {
    state.trackIdx = trackIdx;
    state.track = SG.buildTrackSegments(SG.TRACKS[trackIdx]);
    state.racers = SG.createRacers(state.selectedColor);
    state.player = state.racers[0];
    state.position = SG.START_Z - SG.PLAYER_Z;
    state.playerX = 0;
    state.speed = 0;
    state.raceTime = 0;
    state.countdownT = 3.6;
    state.countdownStage = 4;
    state.skyOffset = 0;
    state.hillOffset = 0;
    state.particles = [];
    state.projectiles = [];
    state.hazards = [];
    state.banner = '';
    state.bannerUntil = 0;
    state.cameraShake = 0;
    state.drift = { active: false, dir: 0, charge: 0 };
    state.finishOrderCount = 0;
    state.pointsAwarded = false;
    state.bestLap = 0;
    state.lapStartTime = 0;
    state.lastLapTime = 0;
    state.rand = SG.makeSeededRandom(987654 + trackIdx * 131);
    state.mode = 'countdown';
  };

  function segmentAt(state, total) {
    var z = ((total % state.track.length) + state.track.length) % state.track.length;
    return SG.findSegment(state.track.segments, z);
  }
  SG.segmentAtDistance = segmentAt;

  function effectiveMaxSpeed(state, racer) {
    var max = SG.MAX_SPEED;
    if (state.raceTime < racer.boostUntil || state.raceTime < racer.starUntil) max *= SG.BOOST_MULT;
    if (state.raceTime < racer.rainUntil) max *= 0.82;
    return max;
  }
  SG.effectiveMaxSpeed = effectiveMaxSpeed;

  // ---- particles: drift sparks, offroad dust, pickup stars, confetti, explosions ----
  SG.spawnParticles = function (state, racer, kind, count) {
    var colors = {
      drift: ['#ffd23f', '#ff8c1a', '#ffffff'], dust: ['#c9a86a', '#a98a52', '#e3cf9f'],
      pickup: ['#ffe45e', '#ffffff', '#ffb020'], spin: ['#ffffff', '#ffe45e', '#ff4d9d'],
      shield: ['#7bd88f', '#ffffff', '#00e5ff'], explosion: ['#ff3b1f', '#ffb020', '#555555'],
      confetti: ['#ff3b1f', '#ffd23f', '#37c978', '#2e9be6', '#ff4d9d', '#ffffff']
    }[kind] || ['#ffffff'];
    for (var i = 0; i < count; i++) {
      state.particles.push({
        kind: kind, total: racer.total + 380, offset: racer.offset + (Math.random() - 0.5) * 0.35,
        vx: (Math.random() - 0.5) * 1.6, vy: Math.random() * 1.8 + 0.4,
        life: 0.55 + Math.random() * 0.6, maxLife: 1.1,
        size: 7 + Math.random() * 15,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2
      });
    }
    if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
  };
  SG.updateParticles = function (state, dt) {
    for (var i = state.particles.length - 1; i >= 0; i--) {
      var p = state.particles[i];
      p.life -= dt;
      p.offset += p.vx * dt * 0.35;
      p.vy -= dt * (p.kind === 'confetti' ? 0.7 : 2.4);
      p.rise = (p.rise || 0) + p.vy * dt;
      p.rot += dt * 7;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
  };

  // ---- player driving: accelerate/brake, steering, curves, offroad, drift ----
  SG.updatePlayerKart = function (state, dt, input) {
    var player = state.player;
    var seg = segmentAt(state, player.total + SG.PLAYER_Z);
    var speedPercent = player.speed / SG.MAX_SPEED;
    var maxSpeed = effectiveMaxSpeed(state, player);
    var steer = input.steer;
    player.steerVisual = SG.lerp(player.steerVisual, steer, Math.min(1, dt * 9));

    var dx = dt * 2.15 * Math.max(0.25, speedPercent);
    if (state.raceTime < player.spinUntil) {
      player.speed = Math.max(0, player.speed - SG.BRAKING * -0.55 * dt);
      state.playerX += Math.sin(state.raceTime * 22) * dt * 0.7;
    } else {
      // Drift: hold Shift while steering at speed to slide and charge a mini-turbo.
      var wantDrift = input.drift && steer !== 0 && player.speed > SG.MAX_SPEED * 0.52;
      if (wantDrift && !state.drift.active) {
        state.drift.active = true; state.drift.dir = steer; state.drift.charge = 0;
      }
      if (state.drift.active) {
        if (!input.drift || steer === 0 || player.speed < SG.MAX_SPEED * 0.35) {
          if (state.drift.charge > 1.5) {
            SG.applyChiliBoost(state, player, 1.7);
            SG.showBanner(state, 'SUPER MINI-TURBO!', 1.1);
          } else if (state.drift.charge > 0.65) {
            SG.applyChiliBoost(state, player, 1.0);
            SG.showBanner(state, 'MINI-TURBO!', 1.0);
          }
          state.drift.active = false; state.drift.charge = 0;
        } else {
          state.drift.charge += dt;
          state.playerX += steer * dx * 1.45;
          player.speed = Math.max(SG.MAX_SPEED * 0.45, player.speed - SG.MAX_SPEED * 0.10 * dt);
          if (Math.random() < 0.9) SG.spawnParticles(state, player, 'drift', 3);
        }
      }
      if (!state.drift.active) state.playerX += steer * dx;
      // Centrifugal push: fast curves throw the kart toward the outside kerb.
      state.playerX = state.playerX - (dx * speedPercent * seg.curve * SG.CENTRIFUGAL);

      if (input.accelerate) player.speed += SG.ACCEL * dt * (state.raceTime < player.boostUntil ? 1.7 : 1);
      else if (input.brake) player.speed += SG.BRAKING * dt;
      else player.speed += SG.DECEL * dt;
    }

    // Offroad: grass/container apron slows hard and rattles the camera.
    var offroad = Math.abs(state.playerX) > 1.02;
    state.offroad = offroad && player.speed > 600;
    if (offroad && player.speed > SG.OFFROAD_LIMIT) {
      player.speed += SG.OFFROAD_DECEL * dt;
      state.cameraShake = Math.max(state.cameraShake, 0.22);
      if (Math.random() < 0.8) SG.spawnParticles(state, player, 'dust', 2);
    }
    player.speed = SG.clamp(player.speed, 0, maxSpeed);
    state.playerX = SG.clamp(state.playerX, -2.35, 2.35);
    player.offset = state.playerX;
    state.speed = player.speed;

    var startPosition = state.position;
    state.position = SG.increaseWrap(state.position, dt * player.speed, state.track.length);
    player.total += dt * player.speed;
    state.skyOffset = SG.increaseWrap(state.skyOffset, 0.0011 * seg.curve * (state.position - startPosition) / SG.SEG_LEN, 1);
    state.hillOffset = SG.increaseWrap(state.hillOffset, 0.0022 * seg.curve * (state.position - startPosition) / SG.SEG_LEN, 1);

    SG.checkItemBoxPickup(state, player);
    SG.checkLapAndFinish(state, player);
  };

  // ---- one AI rival: racing line, curve braking, rubber-banding, item use ----
  SG.updateAiRacer = function (state, racer, dt) {
    if (racer.finished) { racer.speed = Math.max(0, racer.speed - SG.MAX_SPEED * 0.4 * dt); return; }
    var seg = segmentAt(state, racer.total + 900);
    var maxSpeed = effectiveMaxSpeed(state, racer) * racer.skill;
    // Brake for sharp curves ahead, more when the road bends hard.
    var curveSlow = 1 - Math.min(0.34, Math.abs(seg.curve) * 0.055);
    // Gentle rubber-banding keeps the pack honest but beatable.
    var gapToPlayer = racer.total - state.player.total;
    var rubber = SG.clamp(1 - gapToPlayer / 260000, 0.94, 1.055);
    var target = maxSpeed * curveSlow * rubber;
    if (state.raceTime < racer.spinUntil) target = SG.MAX_SPEED * 0.16;
    if (racer.speed < target) racer.speed = Math.min(target, racer.speed + SG.ACCEL * 0.92 * dt);
    else racer.speed = Math.max(target, racer.speed + SG.BRAKING * 0.55 * dt);

    // Racing line: hug the inside of curves, wander around a home lane, dodge durians.
    var line = SG.clamp(-seg.curve * 0.16, -0.62, 0.62) + racer.lane * 0.45
      + Math.sin(state.raceTime * 0.55 + racer.wobbleSeed) * 0.13;
    if (state.raceTime < racer.rainUntil) line += Math.sin(state.raceTime * 6 + racer.wobbleSeed) * 0.22;
    for (var i = 0; i < state.hazards.length; i++) {
      var h = state.hazards[i];
      var ahead = h.total - racer.total;
      if (ahead > 0 && ahead < 2600 && Math.abs(h.offset - racer.offset) < 0.5) {
        line = h.offset + (racer.offset <= h.offset ? -0.75 : 0.75);
      }
    }
    var steerRate = dt * (0.85 + racer.skill * 0.5);
    racer.steerVisual = SG.clamp((line - racer.offset) * 2.2, -1, 1);
    racer.offset += SG.clamp(line - racer.offset, -steerRate, steerRate);
    racer.offset = SG.clamp(racer.offset, -0.92, 0.92);
    racer.total += racer.speed * dt;

    SG.checkItemBoxPickup(state, racer);
    // AI uses held items on a timer: rockets when a target is in range, else soon.
    if (racer.item) {
      racer.itemAge += dt;
      racer.aiItemTimer -= dt;
      var rocketReady = racer.item !== 'rocket' || SG.findRocketTarget(state.racers, racer, 13000);
      if (racer.aiItemTimer <= 0 && rocketReady && state.raceTime > 4) {
        SG.useItem(state, racer);
        racer.aiItemTimer = 2.5 + state.rand() * 3.5;
      }
    }
    SG.checkLapAndFinish(state, racer);
  };

  // Kart-vs-kart contact: shove apart, scrub speed, star surge spins victims.
  SG.applyKartCollisions = function (state) {
    var racers = state.racers;
    for (var i = 0; i < racers.length; i++) {
      for (var j = i + 1; j < racers.length; j++) {
        var a = racers[i], b = racers[j];
        var gap = Math.abs(a.total - b.total);
        if (gap > 380 || Math.abs(a.offset - b.offset) > 0.36) continue;
        var push = (a.offset <= b.offset ? -1 : 1) * 0.045;
        a.offset = SG.clamp(a.offset + push, -1.15, 1.15);
        b.offset = SG.clamp(b.offset - push, -1.15, 1.15);
        if (a.isPlayer) state.playerX = a.offset;
        if (b.isPlayer) state.playerX = b.offset;
        var faster = a.speed > b.speed ? a : b;
        var slower = faster === a ? b : a;
        if (state.raceTime < faster.starUntil && state.raceTime >= slower.starUntil) {
          SG.hitRacerWithSpin(state, slower, 'STARFRUIT SURGE');
        } else if (faster.speed - slower.speed > 900) {
          faster.speed = slower.speed + 500;
          if (faster.isPlayer || slower.isPlayer) {
            SG.AudioEngine.playKartBump();
            state.cameraShake = Math.max(state.cameraShake, 0.3);
          }
        }
      }
    }
  };

  // Lap counting, final-lap banner, finish order, championship points banking.
  SG.checkLapAndFinish = function (state, racer) {
    var newLap = SG.lapForDistance(racer.total, state.track.length);
    if (newLap > racer.lap && !racer.finished) {
      racer.lap = newLap;
      if (racer.isPlayer) {
        var lapTime = state.raceTime - state.lapStartTime;
        state.lastLapTime = lapTime;
        if (!state.bestLap || lapTime < state.bestLap) state.bestLap = lapTime;
        state.lapStartTime = state.raceTime;
        if (newLap === SG.TOTAL_LAPS) {
          SG.showBanner(state, 'FINAL LAP!', 2.0);
          SG.AudioEngine.playLapChime();
        } else {
          SG.showBanner(state, 'LAP ' + newLap + ' / ' + SG.TOTAL_LAPS, 1.6);
          SG.AudioEngine.playLapChime();
        }
      }
    }
    if (!racer.finished && SG.hasFinishedRace(racer.total, state.track.length)) {
      racer.finished = true;
      racer.finishOrder = ++state.finishOrderCount;
      racer.finishTime = state.raceTime;
      if (racer.isPlayer) SG.finishPlayerRace(state);
    }
  };

  SG.finishPlayerRace = function (state) {
    state.mode = 'finish';
    state.finishBannerAt = state.raceTime;
    var position = SG.positionOfRacer(state.racers, state.player);
    SG.showBanner(state, 'FINISH ' + SG.ordinal(position).toUpperCase() + '!', 999);
    SG.spawnParticles(state, state.player, 'confetti', 90);
    SG.AudioEngine.playFinishJingle();
    SG.AudioEngine.stopMusicLoop();
    SG.AudioEngine.stopEngineSound();
    if (!state.pointsAwarded) {
      state.pointsAwarded = true;
      SG.sortStandings(state.racers).forEach(function (racer, idx) {
        state.championship[racer.name] = (state.championship[racer.name] || 0)
          + SG.awardChampionshipPoints(idx + 1);
      });
      state.championshipRaces = (state.championshipRaces || 0) + 1;
    }
  };

  // One full simulation step for countdown / race / finish modes.
  SG.updateRaceSimulation = function (state, dt, input) {
    state.cameraShake = Math.max(0, state.cameraShake - dt * 1.8);
    if (state.mode === 'countdown') {
      state.countdownT -= dt;
      var stage = Math.ceil(state.countdownT - 0.6);
      if (stage !== state.countdownStage && stage >= 0) {
        state.countdownStage = stage;
        SG.AudioEngine.playCountdownBeep(stage === 0);
      }
      // Rivals rev and creep on the grid; the player can rev but not move.
      state.racers.forEach(function (r) { r.steerVisual = Math.sin(state.raceTime * 9 + r.wobbleSeed) * 0.08; });
      state.raceTime += 0; // race clock starts at GO
      if (state.countdownT <= 0.6) {
        state.mode = 'race';
        state.raceTime = 0;
        state.lapStartTime = 0;
        SG.showBanner(state, 'GO!', 1.1);
        SG.AudioEngine.startMusicLoop();
      }
      SG.updateParticles(state, dt);
      return;
    }
    if (state.mode !== 'race' && state.mode !== 'finish') return;
    state.raceTime += dt;
    if (state.mode === 'race') {
      SG.updatePlayerKart(state, dt, input);
      for (var i = 1; i < state.racers.length; i++) SG.updateAiRacer(state, state.racers[i], dt);
      SG.applyKartCollisions(state);
      SG.updateProjectiles(state, dt);
      SG.updateHazards(state, dt);
      SG.respawnItemBoxes(state);
      if (input.item) SG.useItem(state, state.player);
    } else {
      // Finish: player coasts through confetti while rivals complete the order.
      state.player.speed = Math.max(0, state.player.speed - SG.MAX_SPEED * 0.25 * dt);
      state.position = SG.increaseWrap(state.position, dt * state.player.speed, state.track.length);
      state.player.total += dt * state.player.speed;
      for (var j = 1; j < state.racers.length; j++) SG.updateAiRacer(state, state.racers[j], dt);
      if (Math.random() < 0.25) SG.spawnParticles(state, state.player, 'confetti', 4);
    }
    SG.updateParticles(state, dt);
    SG.AudioEngine.updateEngineSound(
      state.player.speed / SG.MAX_SPEED, state.drift.active,
      state.raceTime < state.player.boostUntil);
  };
})();

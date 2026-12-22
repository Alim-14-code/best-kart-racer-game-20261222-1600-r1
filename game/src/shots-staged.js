// SAMBAL GP - staged deterministic screenshot states (?shot=1..4). Each shot is a
// real frame rendered by the game's own road/kart/HUD code with racers, items,
// particles and banners placed by hand: start grid, mid-race item pickup moment,
// crossing the finish first, and the neon night track with shield + surge active.
'use strict';
(function () {
  var SG = window.SG = window.SG || {};

  function placeRivals(state, gapsAhead, offsets) {
    // gapsAhead[i] is rival i's distance ahead of the player (negative = behind).
    for (var i = 1; i < state.racers.length; i++) {
      var racer = state.racers[i];
      racer.total = state.player.total + gapsAhead[i - 1];
      racer.offset = offsets[i - 1];
      racer.speed = SG.MAX_SPEED * racer.skill * 0.96;
      racer.lap = SG.lapForDistance(racer.total, state.track.length);
      racer.steerVisual = (i % 2 ? -0.35 : 0.35);
    }
  }
  function scatterParticles(state, kind, count, aheadMin, aheadMax, colors) {
    var rand = SG.makeSeededRandom(31337 + count * 17);
    for (var i = 0; i < count; i++) {
      state.particles.push({
        kind: kind,
        total: state.player.total + aheadMin + rand() * (aheadMax - aheadMin),
        offset: (rand() - 0.5) * 1.7,
        vx: (rand() - 0.5) * 1.4, vy: rand() * 1.6,
        rise: rand() * 1.5,
        life: 0.9, maxLife: 1.0,
        size: 7 + rand() * 12,
        color: colors[Math.floor(rand() * colors.length)],
        rot: rand() * Math.PI * 2
      });
    }
  }
  function syncCameraToPlayer(state) {
    state.position = (((state.player.total - SG.PLAYER_Z) % state.track.length) + state.track.length) % state.track.length;
    state.playerX = state.player.offset;
    state.speed = state.player.speed;
  }

  SG.setupStagedShot = function (state, shotNumber) {
    state.animTime = 4.2;
    state.particles = [];
    state.projectiles = [];
    state.hazards = [];
    state.cameraShake = 0;
    state.offroad = false;
    state.drift = { active: false, dir: 0, charge: 0 };

    if (shotNumber === 1) {
      // COVER: start grid on Volcano Sambal, 8 karts, countdown lights, arch,
      // grandstands and billboards, HUD at LAP 1/3 POS 8/8.
      SG.resetRace(state, 0);
      state.mode = 'countdown';
      state.countdownT = 2.4;
      state.raceTime = 0;
      state.player.total = SG.START_Z - 5200;
      state.player.offset = 0;
      state.player.speed = 0;
      placeRivals(state,
        [4600, 4000, 3450, 2950, 2500, 2100, 1750],
        [-0.40, 0.38, -0.22, 0.48, -0.50, 0.24, -0.12]);
      state.racers.forEach(function (r) { r.speed = 0; r.lap = 1; });
      SG.showBanner(state, 'SAMBAL GP', 999);
      syncCameraToPlayer(state);
    } else if (shotNumber === 2) {
      // MID-RACE: lap 2/3, POS 3/8, drifting toward an item-box row with a
      // sambal rocket already held, rivals ahead, rocket trail in flight.
      SG.resetRace(state, 0);
      state.mode = 'race';
      var itemRowZ = 58 * 2 * SG.SEG_LEN; // second item-box row around the lap
      state.player.total = state.track.length + itemRowZ - 2050;
      state.player.offset = -0.18;
      state.player.speed = SG.MAX_SPEED * 0.94;
      state.player.lap = 2;
      state.player.item = 'rocket';
      state.player.steerVisual = -0.85;
      state.raceTime = 38.4;
      placeRivals(state,
        [3300, 2300, -900, -1700, -2600, -3500, -4500],
        [0.38, -0.42, 0.45, -0.5, 0.2, -0.25, 0.55]);
      state.drift = { active: true, dir: -1, charge: 1.12 };
      state.projectiles.push({
        total: state.player.total + 2900, offset: -0.05,
        owner: state.racers[3], target: state.racers[1], speed: SG.MAX_SPEED * 1.75, life: 3
      });
      state.hazards.push({ total: state.player.total + 5200, offset: -0.62, owner: state.racers[2], age: 3 });
      scatterParticles(state, 'drift', 44, 650, 1500, ['#ffd23f', '#ff8c1a', '#ffffff']);
      SG.showBanner(state, 'DRIFT!', 999);
      syncCameraToPlayer(state);
    } else if (shotNumber === 3) {
      // FINISH: crossing the checkered line first on lap 3/3, confetti falling,
      // boost flames lit, FINISH 1ST banner, rivals behind in the standings.
      SG.resetRace(state, 0);
      state.mode = 'race';
      state.player.total = SG.START_Z + SG.TOTAL_LAPS * state.track.length - 780;
      state.player.offset = 0.05;
      state.player.speed = SG.MAX_SPEED * 1.22;
      state.player.lap = 3;
      state.player.item = 'chili';
      state.raceTime = 96.7;
      state.player.boostUntil = state.raceTime + 2.0;
      placeRivals(state,
        [-1150, -1900, -2700, -3600, -4600, -5600, -6700],
        [-0.42, 0.4, -0.2, 0.55, -0.55, 0.25, -0.35]);
      scatterParticles(state, 'confetti', 110, 150, 4200,
        ['#ff3b1f', '#ffd23f', '#37c978', '#2e9be6', '#ff4d9d', '#ffffff']);
      SG.showBanner(state, 'FINISH 1ST!', 999);
      syncCameraToPlayer(state);
    } else if (shotNumber === 4) {
      // NIGHT: Neon Harbor under lamps and cranes, coconut shield + starfruit
      // surge glowing, lap 2/3 POS 2/8 chasing the leader past containers.
      SG.resetRace(state, 2);
      state.mode = 'race';
      state.player.total = SG.START_Z + state.track.length + 34000;
      state.player.offset = 0.22;
      state.player.speed = SG.MAX_SPEED * 1.08;
      state.player.lap = 2;
      state.player.item = 'coconut';
      state.player.steerVisual = 0.45;
      state.raceTime = 44.9;
      state.player.shieldUntil = state.raceTime + 6.4;
      state.player.starUntil = state.raceTime + 4.8;
      state.player.boostUntil = state.raceTime + 4.8;
      placeRivals(state,
        [2700, -1000, -1850, -2750, -3700, -4700, -5800],
        [-0.36, 0.46, -0.5, 0.18, -0.28, 0.52, -0.12]);
      state.racers[1].shieldUntil = state.raceTime + 5;
      scatterParticles(state, 'pickup', 26, 120, 1500, ['#ffe45e', '#00e5ff', '#ffffff']);
      SG.showBanner(state, 'NEON HARBOR', 999);
      syncCameraToPlayer(state);
    }
    state.bannerUntil = 99999;
    return state;
  };
})();

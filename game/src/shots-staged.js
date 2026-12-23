// Frozen, deterministic scenes. This script is loaded before RaceGame boots.
(function (root) {
  'use strict';
  function apply(state, number) {
    const game = root.RaceGame;
    const n = clamp(Math.floor(Number(number) || 1), 1, 4);
    game.reset(state, n === 4 ? 2 : n === 2 ? 1 : 0);
    state.staged = true; state.animTime = 4.25;
    state.mode = n === 1 ? 'countdown' : n === 3 ? 'finish' : 'race';
    const p = state.player, length = state.track.totalLength;
    p.total = n === 1 ? 0 : n === 2 ? length + 19400 : n === 3 ? 3 * length : length + 61000;
    p.x = n === 2 ? -0.2 : n === 4 ? 0.25 : 0;
    p.speed = n === 1 ? 0 : n === 3 ? 342 : 296;
    p.lap = n === 1 ? 1 : n === 3 ? 3 : 2;
    p.item = n === 2 ? 1 : n === 4 ? 4 : null;
    p.drifting = n === 2; p.driftCharge = n === 2 ? 1.6 : 0;
    p.steer = n === 2 ? -0.8 : 0;
    p.shield = n === 4; p.boost = n === 3 ? 2 : 0;
    state.countdown = 1.2;
    state.raceTime = [0, 0, 48.36, 109.27, 73.45][n];
    state.bestLap = n === 1 ? 0 : 35.72;
    const gaps = n === 1 ? [1250, 1850, 2450, 3100, 3900, 4900, 6100] :
      n === 2 ? [3800, 2200, -1000, -1800, -2700, -3600, -4700] :
      n === 3 ? [-200, -1400, -2500, -3200, -3900, -4600, -5100] :
      [3100, -900, -1400, -2300, -3100, -3800, -4700];
    state.racers.slice(1).forEach((r, i) => {
      r.total = p.total + gaps[i]; r.x = [-0.43, 0.4, -0.1, 0.52, -0.55, 0.2, 0.05][i];
      r.speed = n === 1 ? 0 : 280; r.lap = clamp(Math.floor(Math.max(0, r.total) / length) + 1, 1, 3);
    });
    if (n === 2 || n === 4) {
      state.boxes = [-0.6, 0, 0.6].map(x => ({ z: (p.total + 4500) % length, x, cooldown: 0 }));
    }
    if (n === 2) state.rockets.push({ total: p.total + 3200, x: 0.05, owner: p, life: 3, target: state.racers[1] });
    if (n === 3) p.finished = true;
    game.rank(state);
    state.banner = ['', 'ISLAND CUP  /  LIGHTS OUT SOON', 'DRIFT CHARGED  /  RELEASE SHIFT', 'FINISH!  /  1ST PLACE', 'NEON HARBOR  /  AFTER DARK'][n];
    state.bannerTime = 999;
    return state;
  }
  root.StagedShots = { apply };
})(window);

// SAMBAL GP — vector kart sprites and canvas UI. Plain-script global.
(function (root) {
  'use strict';
  const W = CFG.CANVAS_W, H = CFG.CANVAS_H;
  const INK = '#10192e', CREAM = '#fff1d5', GOLD = '#ffce61';
  function box(ctx, x, y, w, h, color, radius) {
    ctx.fillStyle = color; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius || 12);
    else ctx.rect(x, y, w, h);
    ctx.fill();
  }
  function text(ctx, value, x, y, size, color, align, weight) {
    ctx.font = `${weight || 800} ${size}px Arial, sans-serif`;
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color || CREAM; ctx.fillText(String(value), x, y);
  }
  function kart(ctx, x, y, size, color, steer, effects, time) {
    const fx = effects || {};
    ctx.save(); ctx.translate(x, y); ctx.scale(size / 180, size / 180);
    ctx.rotate((fx.spin > 0 ? Math.sin(time * 24) * 0.5 : steer * 0.065));
    ctx.fillStyle = '#050b1870'; ctx.beginPath(); ctx.ellipse(0, -4, 94, 18, 0, 0, Math.PI * 2); ctx.fill();
    if (fx.boost > 0 || fx.star > 0) {
      [-44, 44].forEach(px => {
        RenderRoad.poly(ctx, '#ff7847', [[px - 17, -17], [px, 36 + Math.sin(time * 35) * 10], [px + 17, -17]]);
        RenderRoad.poly(ctx, '#fff2a6', [[px - 9, -17], [px, 21], [px + 9, -17]]);
      });
    }
    box(ctx, -90, -61, 33, 62, '#0a1020', 9); box(ctx, 57, -61, 33, 62, '#0a1020', 9);
    box(ctx, -76, -112, 26, 43, '#0a1020', 7); box(ctx, 50, -112, 26, 43, '#0a1020', 7);
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = '#3a4252'; ctx.fillRect(-87, -51 + j * 12, 26, 3); ctx.fillRect(61, -51 + j * 12, 26, 3);
    }
    RenderRoad.poly(ctx, fx.star > 0 ? '#fff18a' : color, [[-61, -15], [-70, -54], [-46, -102], [46, -102], [70, -54], [61, -15]]);
    box(ctx, -64, -47, 128, 26, color, 9);
    box(ctx, -56, -24, 112, 16, '#2e3348', 5);
    box(ctx, -47, -22, 27, 9, '#ff7470', 3); box(ctx, 20, -22, 27, 9, '#ff7470', 3);
    box(ctx, -26, -98, 52, 42, '#20273c', 10);
    ctx.fillStyle = '#f8bb85'; ctx.beginPath(); ctx.arc(steer * 7, -119, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(steer * 7, -128, 31, Math.PI, Math.PI * 2); ctx.fill();
    box(ctx, -31 + steer * 7, -133, 62, 18, color, 6);
    box(ctx, -22 + steer * 7, -126, 44, 13, '#17243b', 5);
    ctx.fillStyle = '#ffffff66'; ctx.fillRect(-17 + steer * 7, -124, 17, 3);
    box(ctx, -36, -64, 72, 11, '#fff2d6', 3);
    if (fx.shield || fx.star > 0) {
      ctx.strokeStyle = fx.shield ? '#8ef4ff' : '#ffe97b'; ctx.lineWidth = 3;
      ctx.fillStyle = fx.shield ? '#6aefff13' : '#ffdc4915';
      ctx.beginPath(); ctx.ellipse(0, -76, 111, 108, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    if (fx.drifting) {
      for (let i = 0; i < 18; i++) {
        const side = i % 2 ? -1 : 1, d = (i * 19 + time * 130) % 80;
        ctx.fillStyle = fx.driftCharge > 1.2 ? '#ffbb53' : '#71e6ff';
        ctx.fillRect(side * (73 + d * 0.7), -12 + d * 0.4, 5 + i % 3, 3);
      }
    }
    ctx.restore();
  }
  function drawWorld(ctx, state, frame) {
    const entities = [];
    state.racers.forEach(r => {
      if (r === state.player) return;
      let gap = r.total - state.player.total;
      if (gap < -state.track.totalLength / 2) gap += state.track.totalLength;
      if (gap > 0 && gap < 18500) entities.push({ kind: 'kart', total: state.player.total + gap, x: r.x, racer: r });
    });
    state.boxes.filter(b => b.cooldown <= 0).forEach(b => {
      const camera = frame.cameraZ;
      const total = b.z + Math.ceil((camera - b.z) / state.track.totalLength) * state.track.totalLength;
      entities.push({ kind: 'box', total, x: b.x });
    });
    state.rockets.forEach(r => entities.push({ kind: 'rocket', total: r.total, x: r.x }));
    state.durians.forEach(r => entities.push({ kind: 'durian', total: r.total, x: r.x }));
    entities.sort((a, b) => b.total - a.total).forEach(e => {
      const p = RenderRoad.project(frame, e.total, e.x);
      if (!p || p.y > H + 200) return;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, p.clip); ctx.clip();
      const size = clamp(p.scale * 430, 2, 400);
      if (e.kind === 'kart') {
        kart(ctx, p.x, p.y, size, e.racer.color, e.racer.steer || 0, e.racer, state.animTime);
        if (size > 35) {
          box(ctx, p.x - 37, p.y - size * 0.99 - 22, 74, 22, '#10192ecc', 6);
          text(ctx, e.racer.name.toUpperCase(), p.x, p.y - size * 0.99 - 7, 11, CREAM, 'center');
        }
      } else if (e.kind === 'box') {
        ctx.translate(p.x, p.y - size * 0.6 - Math.sin(state.animTime * 3 + e.total) * size * 0.07);
        ctx.rotate(0.12 * Math.sin(state.animTime));
        box(ctx, -size * 0.3, -size * 0.6, size * 0.6, size * 0.6, '#8debec', 5);
        ctx.strokeStyle = '#fff4b7'; ctx.lineWidth = Math.max(1, size * 0.025); ctx.strokeRect(-size * 0.3, -size * 0.6, size * 0.6, size * 0.6);
        text(ctx, '?', 0, -size * 0.12, size * 0.48, '#24365b', 'center');
      } else {
        text(ctx, e.kind === 'rocket' ? '🚀' : '🍈', p.x, p.y, size * 0.6, GOLD, 'center');
      }
      ctx.restore();
    });
    const player = state.player;
    kart(ctx, W / 2 + player.x * 55, H - 63 + Math.sin(state.animTime * 23) * Math.min(2, player.speed / 100),
      215, player.color, player.steer || 0, player, state.animTime);
    if (state.mode === 'finish') {
      for (let i = 0; i < 85; i++) {
        ctx.fillStyle = ['#ffcf66', '#ff6781', '#71e6dc', '#fff1d5'][i % 4];
        ctx.fillRect((i * 179 + 19) % W, (i * 73 + state.animTime * 36) % H, 5, 10);
      }
    }
  }
  function minimap(ctx, state) {
    const x = 1080, y = 565;
    box(ctx, 988, 442, 262, 225, '#10192ed9');
    text(ctx, 'CIRCUIT MAP', 1010, 471, 12, '#a9b8cc');
    function point(t) {
      const a = t / state.track.totalLength * Math.PI * 2 - Math.PI / 2;
      const shape = 1 + Math.sin(a * 3 + state.track.id) * 0.13;
      return [x + 38 + Math.cos(a) * 88 * shape, y + Math.sin(a) * 70 * shape];
    }
    ctx.strokeStyle = '#526075'; ctx.lineWidth = 9; ctx.beginPath();
    for (let i = 0; i <= 120; i++) { const p = point(i / 120 * state.track.totalLength); i ? ctx.lineTo(...p) : ctx.moveTo(...p); }
    ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = '#b2c0ce'; ctx.lineWidth = 2; ctx.stroke();
    state.racers.slice().reverse().forEach(r => {
      const p = point(r.total % state.track.totalLength);
      ctx.fillStyle = r === state.player ? '#fff0af' : r.color;
      ctx.beginPath(); ctx.arc(p[0], p[1], r === state.player ? 6 : 4, 0, Math.PI * 2); ctx.fill();
      if (r === state.player) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
    });
  }
  function hud(ctx, state) {
    const player = state.player, standings = state.standings;
    box(ctx, 28, 25, 265, 100, '#10192ee8');
    text(ctx, 'POS', 47, 55, 13, '#b5c2d5'); text(ctx, player.rank, 45, 105, 51, GOLD);
    text(ctx, '/ 8', 83, 103, 21, '#b5c2d5');
    ctx.fillStyle = '#435068'; ctx.fillRect(135, 43, 1, 64);
    text(ctx, 'LAP', 156, 55, 13, '#b5c2d5'); text(ctx, Math.min(3, player.lap), 153, 105, 51);
    text(ctx, '/ 3', 197, 103, 21, '#b5c2d5');
    box(ctx, 427, 25, 426, 58, '#10192ee8');
    text(ctx, 'SAMBAL', 448, 63, 27, CREAM); text(ctx, 'GP', 576, 63, 27, GOLD);
    text(ctx, state.track.name.toUpperCase(), 834, 60, 13, '#c4d3df', 'right');
    box(ctx, 1000, 25, 250, 94, '#10192ee8');
    text(ctx, 'RACE TIME', 1020, 52, 12, '#b5c2d5'); text(ctx, formatTime(state.raceTime * 1000), 1230, 84, 29, CREAM, 'right');
    text(ctx, state.bestLap ? `BEST  ${formatTime(state.bestLap * 1000)}` : 'THREE LAPS. FULL HEAT.', 1230, 105, 11, GOLD, 'right');
    box(ctx, 28, 149, 203, 286, '#10192ed9'); text(ctx, 'LIVE STANDINGS', 46, 176, 12, '#b5c2d5');
    standings.forEach((r, i) => {
      if (r === player) box(ctx, 38, 186 + i * 29, 183, 27, '#ffffff17', 4);
      text(ctx, String(i + 1).padStart(2, '0'), 47, 206 + i * 29, 13, r === player ? GOLD : '#8b9bb1');
      ctx.fillStyle = r.color; ctx.fillRect(77, 194 + i * 29, 4, 13);
      text(ctx, r === player ? 'YOU' : r.name.toUpperCase(), 91, 206 + i * 29, 13, r === player ? GOLD : CREAM);
      if (r.finished) text(ctx, '✓', 204, 206 + i * 29, 13, GOLD, 'right');
    });
    minimap(ctx, state);
    box(ctx, 28, 652, 236, 117, '#10192eee');
    text(ctx, 'ITEM  /  SPACE', 45, 678, 11, '#aebdd1');
    const held = player.item == null ? null : ITEM_DEFS[player.item];
    text(ctx, player.roulette > 0 ? ' ? ' : held ? held.icon : '—', 67, 731, 39, GOLD, 'center');
    text(ctx, player.roulette > 0 ? 'ROLLING…' : held ? held.name.toUpperCase().split(' ')[0] : 'FIND A BOX', 105, 713, 14);
    text(ctx, held ? 'READY TO FIRE' : 'ON THE RACING LINE', 105, 736, 10, '#9eb0c8');
    box(ctx, 1000, 688, 250, 81, '#10192eee');
    text(ctx, Math.round(player.speed), 1168, 743, 45, CREAM, 'right'); text(ctx, 'KM/H', 1180, 741, 13, GOLD);
    box(ctx, 1020, 754, 210, 4, '#35415a', 2); box(ctx, 1020, 754, 210 * Math.min(1, player.speed / CFG.MAX_SPEED), 4, GOLD, 2);
    text(ctx, 'WASD / ARROWS  DRIVE    SHIFT  DRIFT    SPACE  ITEM    P  PAUSE    M  SOUND', W / 2, 782, 11, '#fff1d5bb', 'center');
    if (player.drifting) {
      const charged = player.driftCharge > 1.2;
      text(ctx, charged ? 'SUPER MINI-TURBO READY' : 'DRIFT  /  CHARGE', W / 2, 558, 18, charged ? GOLD : '#91ecff', 'center');
      box(ctx, 530, 572, 220, 6, '#10192ebb', 3); box(ctx, 530, 572, 220 * Math.min(1, player.driftCharge / 1.5), 6, charged ? GOLD : '#91ecff', 3);
    }
    if (state.bannerTime > 0) {
      box(ctx, 385, 132, 510, 50, '#10192ecc'); text(ctx, state.banner, W / 2, 166, 23, GOLD, 'center');
    }
    if (state.mode === 'countdown') countdown(ctx, state);
  }
  function countdown(ctx, state) {
    box(ctx, 456, 216, 368, 135, '#10192eec', 20);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = state.countdown <= 3 - i ? '#ff775d' : '#453b47';
      ctx.beginPath(); ctx.arc(540 + i * 100, 257, 22, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, 'GET READY', W / 2, 323, 28, CREAM, 'center');
  }
  function button(ctx, x, y, w, label, selected) {
    box(ctx, x, y, w, 58, selected ? GOLD : '#253249', 10);
    text(ctx, label, x + w / 2, y + 37, 17, selected ? INK : CREAM, 'center');
  }
  function menu(ctx, state) {
    ctx.fillStyle = '#090f22be'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'ISLAND RACING CLUB  /  SEASON 01', W / 2, 83, 15, GOLD, 'center');
    text(ctx, 'SAMBAL GP', W / 2, 165, 78, CREAM, 'center', 900);
    text(ctx, 'EIGHT KARTS. THREE ISLANDS. EXTRA HEAT.', W / 2, 204, 18, '#cad7e2', 'center');
    TRACKS.forEach((track, i) => {
      const x = 130 + i * 345, selected = state.selectedTrack === i;
      box(ctx, x, 252, 330, 172, selected ? GOLD : '#43516b', 15);
      box(ctx, x + 3, 255, 324, 166, '#142137', 12);
      const g = ctx.createLinearGradient(0, 262, 0, 365);
      g.addColorStop(0, RenderRoad.themes[i].top); g.addColorStop(1, RenderRoad.themes[i].bottom);
      ctx.fillStyle = g; ctx.fillRect(x + 14, 267, 302, 87);
      RenderRoad.poly(ctx, RenderRoad.themes[i].mountain, [[x + 14, 354], [x + 105, 282], [x + 171, 339], [x + 240, 293], [x + 316, 354]]);
      RenderRoad.poly(ctx, '#343849', [[x + 105, 354], [x + 157, 308], [x + 166, 308], [x + 226, 354]]);
      text(ctx, `0${i + 1}  ${track.name.toUpperCase()}`, x + 18, 386, 18, selected ? GOLD : CREAM);
      text(ctx, ['NOON / VOLCANIC CURVES', 'DUSK / TERRACED S-BENDS', 'NIGHT / NEON HAIRPINS'][i], x + 18, 408, 11, '#a6bbcf');
    });
    text(ctx, 'PICK YOUR LIVERY  /  C TO CYCLE', W / 2, 466, 12, '#b7c5d8', 'center');
    state.colors.forEach((color, i) => {
      const x = 440 + i * 80;
      box(ctx, x, 486, 61, 40, state.selectedColor === i ? CREAM : '#34435c', 8);
      box(ctx, x + 4, 490, 53, 32, color, 5);
    });
    button(ctx, 450, 561, 380, 'START YOUR ENGINES   →', true);
    text(ctx, 'ENTER TO RACE  ·  1 / 2 / 3 SELECT CIRCUIT', W / 2, 647, 12, '#b9c7d7', 'center');
    text(ctx, 'ARROWS / WASD  DRIVE     SHIFT  DRIFT     SPACE  ITEM     P  PAUSE', W / 2, 691, 13, CREAM, 'center');
    const leaders = state.racers.slice().sort((a, b) => (state.championship[b.id] || 0) - (state.championship[a.id] || 0));
    text(ctx, `CHAMPIONSHIP  ${leaders.slice(0, 3).map(r => `${r.name.toUpperCase()} ${state.championship[r.id] || 0}`).join('    /    ')}`, W / 2, 744, 12, GOLD, 'center');
  }
  function pause(ctx) {
    ctx.fillStyle = '#090f22be'; ctx.fillRect(0, 0, W, H);
    box(ctx, 380, 247, 520, 294, '#111d33f5', 20);
    text(ctx, 'TAKE A BREATHER', W / 2, 315, 31, CREAM, 'center');
    text(ctx, 'RACE PAUSED', W / 2, 354, 13, GOLD, 'center');
    button(ctx, 460, 385, 360, 'RESUME  /  P OR ESC', true);
    text(ctx, 'R  RESTART     ·     ENTER  MENU', W / 2, 492, 14, '#b9c7d7', 'center');
  }
  function podium(ctx, state) {
    ctx.fillStyle = '#090f22c9'; ctx.fillRect(0, 0, W, H);
    text(ctx, state.player.rank === 1 ? 'EXTRA SPICY VICTORY!' : 'THAT WAS HEATED!', W / 2, 108, 43, GOLD, 'center');
    text(ctx, `${state.track.name.toUpperCase()}  /  ${formatTime(state.raceTime * 1000)}`, W / 2, 145, 17, CREAM, 'center');
    [1, 0, 2].forEach((rank, col) => {
      const r = state.standings[rank], x = 210 + col * 230, y = rank === 0 ? 374 : 418;
      box(ctx, x - 80, y, 160, 136 + (rank === 0 ? 44 : 0), rank === 0 ? '#d5a343' : '#35465d', 8);
      kart(ctx, x, y - 12, 128, r.color, 0, {}, state.animTime);
      text(ctx, rank + 1, x, y + 54, 38, CREAM, 'center');
      text(ctx, r === state.player ? 'YOU' : r.name.toUpperCase(), x, y + 88, 17, CREAM, 'center');
      text(ctx, `+${CFG.POINTS[rank]} PTS`, x, y + 114, 12, '#fff0b7', 'center');
    });
    box(ctx, 861, 218, 309, 341, '#122038ed');
    text(ctx, 'FINAL CLASSIFICATION', 882, 251, 14, GOLD);
    state.standings.forEach((r, i) => {
      text(ctx, `${i + 1}  ${r === state.player ? 'YOU' : r.name.toUpperCase()}`, 882, 288 + i * 33, 15, r === state.player ? GOLD : CREAM);
      text(ctx, `+${CFG.POINTS[i]}`, 1144, 288 + i * 33, 14, '#b9c7d7', 'right');
    });
    button(ctx, 450, 625, 380, 'RACE AGAIN   /   ENTER', true);
    text(ctx, 'ESC  BACK TO CIRCUIT SELECT', W / 2, 724, 13, '#b9c7d7', 'center');
  }
  root.RenderHud = { drawWorld, draw: hud, menu, pause, podium, kart, text, box };
})(window);

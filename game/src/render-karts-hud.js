// SAMBAL GP - kart sprites and all screen-space UI: detailed rear-view karts
// (body, wheels, driver helmet, spoiler, exhaust flames, shield bubble, star
// glow, name plates), player kart, dense HUD (LAP, POS, speed, item slot,
// minimap, standings, drift meter, countdown lights), menu and results podium.
'use strict';
(function () {
  var SG = window.SG = window.SG || {};

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  SG.roundRectPath = roundRect;

  // Rear-view kart sprite. (x,y) is the ground contact point, w the kart width.
  SG.drawKartSprite = function (ctx, state, racer, x, y, w) {
    var t = state.animTime;
    var boosting = state.raceTime < racer.boostUntil || state.raceTime < racer.starUntil;
    var shielded = state.raceTime < racer.shieldUntil;
    var starred = state.raceTime < racer.starUntil;
    var spinning = state.raceTime < racer.spinUntil;
    var steer = racer.steerVisual || 0;
    var bounce = Math.abs(Math.sin(t * 17 + racer.wobbleSeed * 4)) * w * 0.012
      * SG.clamp(racer.speed / SG.MAX_SPEED, 0, 1.3);
    ctx.save();
    ctx.translate(x, y - bounce);
    if (spinning) ctx.rotate(Math.sin(t * 16) * 0.30);
    else ctx.rotate(steer * 0.055);
    var squash = 0.84 - Math.abs(steer) * 0.04;
    ctx.scale(1, squash);

    // Ground shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath(); ctx.ellipse(0, w * 0.015, w * 0.52, w * 0.105, 0, 0, Math.PI * 2); ctx.fill();

    if (starred) {
      var starGlow = ctx.createRadialGradient(0, -w * 0.34, w * 0.1, 0, -w * 0.34, w * 0.85);
      starGlow.addColorStop(0, 'rgba(255,228,94,0.65)');
      starGlow.addColorStop(1, 'rgba(255,228,94,0)');
      ctx.fillStyle = starGlow;
      ctx.fillRect(-w * 0.85, -w * 1.2, w * 1.7, w * 1.7);
    }
    // Exhaust flames while boosting (flickering twin cones).
    if (boosting) {
      [-0.20, 0.20].forEach(function (fx) {
        var flameLen = w * (0.42 + Math.sin(t * 46 + fx * 20) * 0.13);
        var grad = ctx.createLinearGradient(0, -w * 0.10, 0, -w * 0.10 + flameLen);
        grad.addColorStop(0, '#fff3a6'); grad.addColorStop(0.4, '#ffb020'); grad.addColorStop(1, 'rgba(255,59,31,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(fx * w - w * 0.075, -w * 0.10);
        ctx.lineTo(fx * w, -w * 0.10 + flameLen);
        ctx.lineTo(fx * w + w * 0.075, -w * 0.10);
        ctx.closePath(); ctx.fill();
      });
    }
    // Rear wheels with hubcaps and tread hints.
    [-1, 1].forEach(function (side) {
      var wx = side * w * 0.40, wy = -w * 0.16, ww = w * 0.21, wh = w * 0.34;
      ctx.fillStyle = '#16181f';
      roundRect(ctx, wx - ww / 2, wy - wh / 2, ww, wh, ww * 0.32); ctx.fill();
      ctx.fillStyle = '#262a35';
      roundRect(ctx, wx - ww / 2, wy - wh / 2, ww * 0.55, wh, ww * 0.26); ctx.fill();
      ctx.fillStyle = '#c8ccd8';
      ctx.beginPath(); ctx.arc(wx, wy, ww * 0.26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = racer.color;
      ctx.beginPath(); ctx.arc(wx, wy, ww * 0.13, 0, Math.PI * 2); ctx.fill();
      // Front wheels peeking out, turned with steering.
      var fx2 = side * w * 0.34 + steer * w * 0.035;
      ctx.fillStyle = '#16181f';
      roundRect(ctx, fx2 - w * 0.065, -w * 0.44, w * 0.13, w * 0.22, w * 0.05); ctx.fill();
    });
    // Kart body: nose cone, side pods, seat back, rear wing on struts.
    var bodyGrad = ctx.createLinearGradient(0, -w * 0.62, 0, -w * 0.05);
    bodyGrad.addColorStop(0, racer.color);
    bodyGrad.addColorStop(1, racer.dark);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-w * 0.20, -w * 0.60);
    ctx.lineTo(w * 0.20, -w * 0.60);
    ctx.lineTo(w * 0.40, -w * 0.30);
    ctx.lineTo(w * 0.44, -w * 0.10);
    ctx.lineTo(-w * 0.44, -w * 0.10);
    ctx.lineTo(-w * 0.40, -w * 0.30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.20, -w * 0.60); ctx.lineTo(-w * 0.05, -w * 0.60);
    ctx.lineTo(-w * 0.18, -w * 0.12); ctx.lineTo(-w * 0.40, -w * 0.12);
    ctx.closePath(); ctx.fill();
    // Racing stripe down the middle.
    ctx.fillStyle = racer.helmet;
    ctx.fillRect(-w * 0.045, -w * 0.60, w * 0.09, w * 0.50);
    // Seat + driver torso/arms gripping the wheel.
    ctx.fillStyle = '#22252f';
    roundRect(ctx, -w * 0.19, -w * 0.66, w * 0.38, w * 0.34, w * 0.07); ctx.fill();
    ctx.fillStyle = racer.dark;
    roundRect(ctx, -w * 0.15, -w * 0.70, w * 0.30, w * 0.30, w * 0.08); ctx.fill();
    ctx.strokeStyle = racer.dark; ctx.lineCap = 'round'; ctx.lineWidth = w * 0.085;
    [-1, 1].forEach(function (side) {
      ctx.beginPath();
      ctx.moveTo(side * w * 0.13, -w * 0.62);
      ctx.quadraticCurveTo(side * w * 0.30, -w * 0.58, side * w * 0.24, -w * 0.70);
      ctx.stroke();
    });
    // Driver helmet with visor band and centre stripe.
    var helmR = w * 0.145, helmY = -w * 0.78;
    var helmGrad = ctx.createRadialGradient(-helmR * 0.4, helmY - helmR * 0.5, helmR * 0.2, 0, helmY, helmR * 1.25);
    helmGrad.addColorStop(0, '#ffffff');
    helmGrad.addColorStop(0.35, racer.helmet);
    helmGrad.addColorStop(1, racer.dark);
    ctx.fillStyle = helmGrad;
    ctx.beginPath(); ctx.arc(0, helmY, helmR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = racer.color;
    ctx.fillRect(-w * 0.035, helmY - helmR, w * 0.07, helmR * 1.55);
    ctx.fillStyle = 'rgba(20,26,40,0.85)';
    roundRect(ctx, -helmR * 0.82, helmY - helmR * 0.18, helmR * 1.64, helmR * 0.42, helmR * 0.2); ctx.fill();
    // Rear wing.
    ctx.fillStyle = '#22252f';
    ctx.fillRect(-w * 0.30, -w * 0.52, w * 0.05, w * 0.20);
    ctx.fillRect(w * 0.25, -w * 0.52, w * 0.05, w * 0.20);
    var wingGrad = ctx.createLinearGradient(-w * 0.48, 0, w * 0.48, 0);
    wingGrad.addColorStop(0, racer.dark); wingGrad.addColorStop(0.5, racer.color); wingGrad.addColorStop(1, racer.dark);
    ctx.fillStyle = wingGrad;
    roundRect(ctx, -w * 0.44, -w * 0.60, w * 0.88, w * 0.10, w * 0.04); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 ' + Math.round(w * 0.075) + 'px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (w > 90) ctx.fillText('SAMBAL', 0, -w * 0.545);
    // Number plate + exhaust pipes.
    ctx.fillStyle = '#f7f3e8';
    roundRect(ctx, -w * 0.11, -w * 0.34, w * 0.22, w * 0.17, w * 0.03); ctx.fill();
    ctx.fillStyle = '#1d2130';
    ctx.font = '900 ' + Math.round(w * 0.13) + 'px Arial, sans-serif';
    var plateNo = racer.isPlayer ? '1' : String(SG.RACER_DEFS.findIndex(function (d) { return d.name === racer.name; }) + 1);
    ctx.fillText(plateNo, 0, -w * 0.25);
    ctx.fillStyle = '#9aa1b5';
    [-0.20, 0.20].forEach(function (fx) {
      ctx.beginPath(); ctx.arc(fx * w, -w * 0.115, w * 0.045, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a3f4b';
      ctx.beginPath(); ctx.arc(fx * w, -w * 0.115, w * 0.028, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#9aa1b5';
    });
    if (shielded) {
      ctx.strokeStyle = 'rgba(123,216,143,0.9)';
      ctx.fillStyle = 'rgba(123,216,143,0.16)';
      ctx.lineWidth = Math.max(2, w * 0.018);
      ctx.beginPath(); ctx.arc(0, -w * 0.40, w * 0.54, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(0, -w * 0.40, w * 0.54, Math.PI * 1.15, Math.PI * 1.55); ctx.stroke();
    }
    if (spinning) {
      ctx.fillStyle = '#ffe45e';
      ctx.font = '900 ' + Math.round(w * 0.16) + 'px Arial, sans-serif';
      ctx.fillText('* * *', 0, -w * 1.08);
    }
    ctx.restore();

    // Name plate above AI karts so rivals read at screenshot size.
    if (!racer.isPlayer && w > 55) {
      ctx.save();
      ctx.font = '800 ' + Math.max(13, Math.min(26, w * 0.11)) + 'px Arial, sans-serif';
      var tw = ctx.measureText(racer.name).width + 18;
      ctx.fillStyle = 'rgba(10,14,28,0.72)';
      roundRect(ctx, x - tw / 2, y - w * 1.13, tw, Math.max(20, w * 0.15), 8); ctx.fill();
      ctx.fillStyle = racer.color;
      ctx.beginPath(); ctx.arc(x - tw / 2 + 11, y - w * 1.13 + Math.max(20, w * 0.15) / 2, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(racer.name, x + 6, y - w * 1.13 + Math.max(20, w * 0.15) / 2 + 1);
      ctx.restore();
    }
  };

  // The player's own kart, large at the bottom centre with speed shake.
  SG.drawPlayerKart = function (ctx, state) {
    var speedPct = state.player.speed / SG.MAX_SPEED;
    var shake = state.cameraShake * 14 + (state.offroad ? 5 : 0);
    var x = SG.W / 2 + (Math.random() - 0.5) * shake + state.player.steerVisual * 26;
    var y = SG.H - 26 + Math.sin(state.animTime * 19) * 2.2 * speedPct + (Math.random() - 0.5) * shake * 0.6;
    var w = 372;
    // Drift smoke/sparks glow under the rear wheels while sliding.
    if (state.drift.active) {
      ctx.fillStyle = 'rgba(255,210,63,0.30)';
      ctx.beginPath(); ctx.ellipse(x, y - 8, w * 0.55, 30, 0, 0, Math.PI * 2); ctx.fill();
    }
    SG.drawKartSprite(ctx, state, state.player, x, y, w);
    // Speed lines at boost velocity.
    if (speedPct > 1.02) {
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 3; ctx.lineCap = 'round';
      var rand = SG.makeSeededRandom(Math.floor(state.animTime * 24));
      for (var i = 0; i < 16; i++) {
        var side = i % 2 ? 1 : -1;
        var lx = SG.W / 2 + side * (430 + rand() * 200);
        var ly = 110 + rand() * (SG.H - 280);
        var len = 34 + rand() * 62;
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + side * len * 0.22, ly + len); ctx.stroke();
      }
    }
  };

  function panel(ctx, x, y, w, h, alpha) {
    ctx.fillStyle = 'rgba(8,12,26,' + (alpha || 0.62) + ')';
    roundRect(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  }

  // Minimap loop with a coloured dot per kart (player ringed white).
  SG.drawMinimap = function (ctx, state, x, y, size) {
    panel(ctx, x, y, size, size, 0.58);
    var pts = state.track.minimap;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(function (p, i) {
      var px = x + size / 2 + p.x * size * 0.76;
      var py = y + size / 2 + 12 + p.y * size * 0.72;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = 'rgba(20,26,44,0.9)'; ctx.lineWidth = 2;
    ctx.stroke();
    state.racers.forEach(function (racer) {
      var p = SG.minimapPointForDistance(state.track, racer.total);
      var px = x + size / 2 + p.x * size * 0.76;
      var py = y + size / 2 + 12 + p.y * size * 0.72;
      ctx.fillStyle = racer.color;
      ctx.beginPath(); ctx.arc(px, py, racer.isPlayer ? 8 : 6, 0, Math.PI * 2); ctx.fill();
      if (racer.isPlayer) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(px, py, 9.5, 0, Math.PI * 2); ctx.stroke();
      }
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 15px Arial, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(state.track.def.name, x + 12, y + 9);
  };

  // Compact live standings list (position, colour chip, name, gap state).
  SG.drawStandingsPanel = function (ctx, state, x, y, compact) {
    var standings = SG.sortStandings(state.racers);
    var rowH = compact ? 27 : 31, w = 218;
    panel(ctx, x, y, w, rowH * 8 + 14, 0.58);
    standings.forEach(function (racer, i) {
      var ry = y + 7 + i * rowH;
      if (racer.isPlayer) {
        ctx.fillStyle = 'rgba(255,210,63,0.30)';
        roundRect(ctx, x + 5, ry, w - 10, rowH - 3, 8); ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 19px Arial, sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), x + 14, ry + rowH / 2);
      ctx.fillStyle = racer.color;
      roundRect(ctx, x + 40, ry + rowH / 2 - 8, 20, 16, 4); ctx.fill();
      ctx.fillStyle = racer.isPlayer ? '#ffd23f' : '#ffffff';
      ctx.font = (racer.isPlayer ? '900 ' : '700 ') + '19px Arial, sans-serif';
      ctx.fillText(racer.name, x + 70, ry + rowH / 2);
      ctx.font = '700 15px Arial, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.textAlign = 'right';
      var tag = racer.finished ? 'FIN' : 'L' + racer.lap;
      ctx.fillText(tag, x + w - 12, ry + rowH / 2);
      ctx.textAlign = 'left';
    });
  };

  // Countdown start lights: three reds then green GO.
  SG.drawCountdownLights = function (ctx, state) {
    var stage = state.mode === 'countdown' ? Math.ceil(state.countdownT - 0.6) : 0;
    var litReds = state.mode === 'countdown' ? SG.clamp(3 - stage + 1, 0, 3) : 0;
    panel(ctx, SG.W / 2 - 150, 118, 300, 92, 0.72);
    for (var i = 0; i < 3; i++) {
      var cx = SG.W / 2 - 88 + i * 88, cy = 164;
      var lit = i < litReds;
      ctx.fillStyle = lit ? '#ff2e1f' : '#4a1f1c';
      if (lit) { ctx.shadowColor = '#ff2e1f'; ctx.shadowBlur = 26; }
      ctx.beginPath(); ctx.arc(cx, cy, 31, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 31, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 30px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.track.def.name, SG.W / 2, 92);
  };

  // Dense race HUD: LAP + POS big, timer, speed, item slot, drift charge, banner.
  SG.drawRaceHud = function (ctx, state) {
    var player = state.player;
    var position = SG.positionOfRacer(state.racers, player);
    // Top-left: LAP and POS, readable at thumbnail size.
    panel(ctx, 18, 16, 300, 104, 0.66);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 27px Arial, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('LAP', 38, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 58px Arial, sans-serif';
    ctx.fillText(player.lap + '/' + SG.TOTAL_LAPS, 118, 52);
    ctx.fillStyle = '#7bf1a8';
    ctx.font = '900 27px Arial, sans-serif';
    ctx.fillText('POS', 38, 94);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px Arial, sans-serif';
    ctx.fillText(position + '/' + SG.KART_COUNT, 118, 96);
    ctx.font = '800 24px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(SG.formatRaceTime(state.raceTime), 222, 96);

    SG.drawStandingsPanel(ctx, state, 18, 132, true);
    SG.drawMinimap(ctx, state, SG.W - 212, 16, 194);

    // Item slot bottom-left with icon, name and fire key.
    panel(ctx, 18, SG.H - 150, 196, 132, 0.68);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '800 17px Arial, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('ITEM  [SPACE]', 34, SG.H - 128);
    if (player.item) {
      var def = SG.ITEM_DEFS[player.item];
      var pulse = 1 + Math.sin(state.animTime * 6) * 0.05;
      ctx.save();
      ctx.translate(76, SG.H - 76); ctx.scale(pulse, pulse); ctx.translate(-76, -(SG.H - 76));
      SG.drawItemIcon(ctx, player.item, 76, SG.H - 76, 82);
      ctx.restore();
      ctx.fillStyle = def.color;
      ctx.font = '900 21px Arial, sans-serif';
      var words = def.name.split(' ');
      ctx.fillText(words[0], 122, SG.H - 88);
      ctx.fillText(words.slice(1).join(' ') || '', 122, SG.H - 62);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      roundRect(ctx, 40, SG.H - 112, 72, 72, 12); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = '800 19px Arial, sans-serif';
      ctx.fillText('hit a ?', 122, SG.H - 88);
      ctx.fillText('box!', 122, SG.H - 62);
    }
    // Active effect timers under the item slot label area.
    var effects = [];
    if (state.raceTime < player.shieldUntil) effects.push(['SHIELD', player.shieldUntil - state.raceTime, '#7bd88f']);
    if (state.raceTime < player.starUntil) effects.push(['SURGE', player.starUntil - state.raceTime, '#ffe45e']);
    if (state.raceTime < player.boostUntil) effects.push(['BOOST', player.boostUntil - state.raceTime, '#ff8c1a']);
    effects.forEach(function (fx, i) {
      var ey = SG.H - 178 - i * 30;
      panel(ctx, 18, ey, 196, 26, 0.6);
      ctx.fillStyle = fx[2];
      ctx.font = '900 17px Arial, sans-serif';
      ctx.fillText(fx[0] + ' ' + fx[1].toFixed(1) + 's', 32, ey + 14);
    });

    // Speedometer bottom-right: big km/h + boost bar.
    var kmh = Math.round(player.speed / SG.MAX_SPEED * 174);
    panel(ctx, SG.W - 252, SG.H - 150, 234, 132, 0.68);
    ctx.textAlign = 'right';
    ctx.fillStyle = kmh > 180 ? '#ffd23f' : '#ffffff';
    ctx.font = '900 74px Arial, sans-serif';
    ctx.fillText(String(kmh), SG.W - 96, SG.H - 102);
    ctx.font = '900 25px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('km/h', SG.W - 34, SG.H - 78);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, SG.W - 232, SG.H - 48, 194, 16, 8); ctx.fill();
    var speedFrac = SG.clamp(player.speed / (SG.MAX_SPEED * SG.BOOST_MULT), 0, 1);
    var barGrad = ctx.createLinearGradient(SG.W - 232, 0, SG.W - 38, 0);
    barGrad.addColorStop(0, '#37c978'); barGrad.addColorStop(0.7, '#ffd23f'); barGrad.addColorStop(1, '#ff3b1f');
    ctx.fillStyle = barGrad;
    if (speedFrac > 0.01) { roundRect(ctx, SG.W - 232, SG.H - 48, 194 * speedFrac, 16, 8); ctx.fill(); }

    // Drift charge meter above the player kart.
    if (state.drift.active) {
      var charge = SG.clamp(state.drift.charge / 1.5, 0, 1);
      panel(ctx, SG.W / 2 - 130, SG.H - 252, 260, 44, 0.62);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 19px Arial, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(state.drift.charge > 1.5 ? 'SUPER TURBO READY!' : state.drift.charge > 0.65 ? 'MINI-TURBO READY!' : 'DRIFTING...', SG.W / 2, SG.H - 236);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      roundRect(ctx, SG.W / 2 - 112, SG.H - 224, 224, 11, 6); ctx.fill();
      ctx.fillStyle = charge >= 1 ? '#ff4d9d' : charge > 0.43 ? '#ffd23f' : '#4dc3ff';
      roundRect(ctx, SG.W / 2 - 112, SG.H - 224, 224 * charge, 11, 6); ctx.fill();
    }
    if (state.offroad && state.mode === 'race') {
      ctx.fillStyle = '#ffd23f';
      ctx.font = '900 26px Arial, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('OFFROAD!', SG.W / 2, SG.H - 272);
    }
    if (state.raceTime < player.rainUntil) {
      ctx.strokeStyle = 'rgba(120,200,255,0.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      var rainRand = SG.makeSeededRandom(Math.floor(state.animTime * 18));
      for (var r = 0; r < 70; r++) {
        var rx = rainRand() * SG.W, ry = rainRand() * SG.H;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 26); ctx.stroke();
      }
    }
    // Centre banner (GO!, FINAL LAP!, item names, FINISH 1ST!).
    if (state.banner && state.raceTime < state.bannerUntil) {
      ctx.save();
      ctx.font = '900 56px Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var bw = ctx.measureText(state.banner).width + 72;
      panel(ctx, SG.W / 2 - bw / 2, 232, bw, 84, 0.66);
      ctx.fillStyle = '#ffd23f';
      ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 4;
      ctx.fillText(state.banner, SG.W / 2, 275);
      ctx.restore();
    }
    if (state.mode === 'countdown') SG.drawCountdownLights(ctx, state);
    // Controls hint strip.
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '700 17px Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('ARROWS/WASD drive - SHIFT drift - SPACE item - P pause - R restart - M mute',
      SG.W / 2, SG.H - 14);
  };

  // Title menu: track cards, kart colour swatches, item legend, championship.
  SG.drawMenuScreen = function (ctx, state) {
    SG.drawRoadWorld(ctx, state);
    SG.drawPlayerKart(ctx, state);
    ctx.fillStyle = 'rgba(6,8,20,0.42)';
    ctx.fillRect(0, 0, SG.W, SG.H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save();
    ctx.font = '900 104px Arial, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 6;
    var titleGrad = ctx.createLinearGradient(SG.W / 2 - 340, 0, SG.W / 2 + 340, 0);
    titleGrad.addColorStop(0, '#ff3b1f'); titleGrad.addColorStop(0.55, '#ffb020'); titleGrad.addColorStop(1, '#ffe45e');
    ctx.fillStyle = titleGrad;
    ctx.fillText('SAMBAL GP', SG.W / 2, 92);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 27px Arial, sans-serif';
    ctx.fillText('8 karts - 3 tracks - 3 laps - item boxes - drift mini-turbo', SG.W / 2, 156);

    // Track select cards (click or keys 1-3).
    SG.TRACKS.forEach(function (track, i) {
      var cx = SG.W / 2 - 480 + i * 330, cy = 196, cw = 300, ch = 168;
      var selected = state.selectedTrack === i;
      panel(ctx, cx, cy, cw, ch, selected ? 0.88 : 0.66);
      if (selected) {
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5;
        roundRect(ctx, cx, cy, cw, ch, 14); ctx.stroke();
      }
      var sky = ctx.createLinearGradient(0, cy + 14, 0, cy + 92);
      sky.addColorStop(0, track.skyTop); sky.addColorStop(1, track.skyBot);
      ctx.fillStyle = sky;
      roundRect(ctx, cx + 14, cy + 14, cw - 28, 76, 10); ctx.fill();
      ctx.fillStyle = track.sun;
      ctx.beginPath(); ctx.arc(cx + cw - 58, cy + 44, 19, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = track.hillNear;
      ctx.beginPath();
      ctx.moveTo(cx + 14, cy + 90); ctx.lineTo(cx + 90, cy + 48); ctx.lineTo(cx + 170, cy + 90);
      ctx.lineTo(cx + 230, cy + 58); ctx.lineTo(cx + cw - 14, cy + 90); ctx.closePath(); ctx.fill();
      ctx.fillStyle = track.roadA;
      ctx.beginPath();
      ctx.moveTo(cx + cw / 2 - 16, cy + 90); ctx.lineTo(cx + cw / 2 + 16, cy + 90);
      ctx.lineTo(cx + cw / 2 + 52, cy + 90); ctx.lineTo(cx + cw / 2 - 52, cy + 90);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = selected ? '#ffd23f' : '#ffffff';
      ctx.font = '900 27px Arial, sans-serif';
      ctx.fillText((i + 1) + '. ' + track.name, cx + cw / 2, cy + 116);
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = '700 18px Arial, sans-serif';
      ctx.fillText(track.sub, cx + cw / 2, cy + 144);
    });

    // Kart colour swatches (click or C).
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 23px Arial, sans-serif';
    ctx.fillText('KART COLOUR: ' + SG.PLAYER_COLORS[state.selectedColor].name + '  (C)', SG.W / 2, 404);
    SG.PLAYER_COLORS.forEach(function (paint, i) {
      var sx = SG.W / 2 - 225 + i * 90, sy = 428;
      ctx.fillStyle = paint.color;
      roundRect(ctx, sx, sy, 72, 46, 12); ctx.fill();
      ctx.fillStyle = paint.helmet;
      ctx.fillRect(sx + 30, sy + 6, 12, 34);
      if (state.selectedColor === i) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
        roundRect(ctx, sx - 4, sy - 4, 80, 54, 14); ctx.stroke();
      }
    });

    // Item legend row.
    panel(ctx, SG.W / 2 - 480, 502, 960, 104, 0.62);
    Object.keys(SG.ITEM_DEFS).forEach(function (id, i) {
      var ix = SG.W / 2 - 400 + i * 160;
      SG.drawItemIcon(ctx, id, ix, 540, 58);
      ctx.fillStyle = SG.ITEM_DEFS[id].color;
      ctx.font = '900 17px Arial, sans-serif';
      ctx.fillText(SG.ITEM_DEFS[id].short, ix, 584);
    });

    // Championship table (banked points across races this session).
    if (state.championshipRaces > 0) {
      panel(ctx, 24, 196, 228, 300, 0.66);
      ctx.fillStyle = '#ffd23f';
      ctx.font = '900 21px Arial, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('CHAMPIONSHIP', 42, 224);
      var table = SG.RACER_DEFS.map(function (d) {
        return { name: d.name, pts: state.championship[d.name] || 0, color: d.color };
      }).sort(function (a, b) { return b.pts - a.pts; });
      table.forEach(function (row, i) {
        var ry = 254 + i * 30;
        ctx.fillStyle = row.color;
        roundRect(ctx, 42, ry - 9, 18, 18, 4); ctx.fill();
        ctx.fillStyle = row.name === 'YOU' ? '#ffd23f' : '#ffffff';
        ctx.font = '800 19px Arial, sans-serif';
        ctx.fillText(row.name, 70, ry);
        ctx.textAlign = 'right';
        ctx.fillText(row.pts + ' pts', 234, ry);
        ctx.textAlign = 'left';
      });
    }

    // Start button + controls.
    var bx = SG.W / 2 - 190, by = 632;
    var btnGrad = ctx.createLinearGradient(0, by, 0, by + 72);
    btnGrad.addColorStop(0, '#ff7b00'); btnGrad.addColorStop(1, '#e63b2e');
    ctx.fillStyle = btnGrad;
    roundRect(ctx, bx, by, 380, 72, 18); ctx.fill();
    ctx.strokeStyle = '#ffe45e'; ctx.lineWidth = 4;
    roundRect(ctx, bx, by, 380, 72, 18); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('START RACE', SG.W / 2, by + 38);
    ctx.font = '700 20px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText('ENTER start - 1/2/3 track - C colour - ARROWS/WASD drive - SHIFT drift - SPACE item',
      SG.W / 2, 744);
    ctx.fillText('Beat Rara, Bimo, Sinta, Dodi, Maya, Eko and Lala over 3 laps!', SG.W / 2, 774);
  };

  // Results: podium for top 3, full standings with points, race stats.
  SG.drawResultsScreen = function (ctx, state) {
    var standings = SG.sortStandings(state.racers);
    var position = SG.positionOfRacer(state.racers, state.player);
    panel(ctx, SG.W / 2 - 330, 120, 660, 520, 0.82);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 56px Arial, sans-serif';
    ctx.fillText('FINISH ' + SG.ordinal(position).toUpperCase() + '!', SG.W / 2, 168);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 23px Arial, sans-serif';
    ctx.fillText(state.track.def.name + ' - time ' + SG.formatRaceTime(state.player.finishTime || state.raceTime)
      + (state.bestLap ? ' - best lap ' + SG.formatRaceTime(state.bestLap) : ''), SG.W / 2, 208);

    // Podium blocks for the top three.
    var podiumOrder = [1, 0, 2], podiumH = [86, 128, 64];
    podiumOrder.forEach(function (rankIdx, slot) {
      var racer = standings[rankIdx];
      if (!racer) return;
      var px = SG.W / 2 - 210 + slot * 150, py = 430;
      ctx.fillStyle = ['#c0c6d4', '#ffd23f', '#e08a4c'][rankIdx];
      ctx.fillRect(px, py - podiumH[slot], 130, podiumH[slot]);
      ctx.fillStyle = '#1d2130';
      ctx.font = '900 40px Arial, sans-serif';
      ctx.fillText(String(rankIdx + 1), px + 65, py - podiumH[slot] / 2);
      SG.drawKartSprite(ctx, state, racer, px + 65, py - podiumH[slot] - 4, 118);
      ctx.fillStyle = racer.isPlayer ? '#ffd23f' : '#ffffff';
      ctx.font = '900 23px Arial, sans-serif';
      ctx.fillText(racer.name, px + 65, py + 24);
    });

    // Full standings with championship points earned.
    standings.forEach(function (racer, i) {
      var ry = 486 + i * 0; // compact single column under podium handled below
      void ry;
      var colX = i < 4 ? SG.W / 2 - 300 : SG.W / 2 + 30;
      var rowY = 486 + (i % 4) * 34;
      ctx.fillStyle = racer.color;
      roundRect(ctx, colX, rowY - 11, 22, 22, 5); ctx.fill();
      ctx.fillStyle = racer.isPlayer ? '#ffd23f' : '#ffffff';
      ctx.font = '800 21px Arial, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText((i + 1) + '. ' + racer.name, colX + 32, rowY);
      ctx.textAlign = 'right';
      ctx.fillText('+' + SG.awardChampionshipPoints(i + 1) + ' pts', colX + 268, rowY);
      ctx.textAlign = 'center';
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px Arial, sans-serif';
    ctx.fillText('ENTER race again - R restart - ESC menu', SG.W / 2, 668);
  };

  SG.drawPauseOverlay = function (ctx, state) {
    ctx.fillStyle = 'rgba(6,8,20,0.55)';
    ctx.fillRect(0, 0, SG.W, SG.H);
    panel(ctx, SG.W / 2 - 260, 250, 520, 300, 0.88);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 58px Arial, sans-serif';
    ctx.fillText('PAUSED', SG.W / 2, 322);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 25px Arial, sans-serif';
    ctx.fillText(state.track.def.name + ' - LAP ' + state.player.lap + '/' + SG.TOTAL_LAPS
      + ' - POS ' + SG.positionOfRacer(state.racers, state.player) + '/8', SG.W / 2, 382);
    ctx.font = '700 23px Arial, sans-serif';
    ctx.fillText('P / ESC resume', SG.W / 2, 438);
    ctx.fillText('R restart race', SG.W / 2, 476);
    ctx.fillText('ENTER back to menu', SG.W / 2, 514);
  };
})();

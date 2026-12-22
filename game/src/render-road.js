// SAMBAL GP - pseudo-3D road renderer: gradient sky with sun/moon, clouds and
// themed horizon (volcano / rice terraces / neon harbor), segment road with
// red-white kerbs, lane dashes, checkered start line, fog, roadside scenery
// (palms, bamboo, grandstands, billboards, cranes, lamps), item boxes, rockets,
// durian hazards, AI karts and particles, all depth-sorted far-to-near.
'use strict';
(function () {
  var SG = window.SG = window.SG || {};

  function project(p, cameraX, cameraY, cameraZ) {
    p.camera.x = (p.world.x || 0) - cameraX;
    p.camera.y = (p.world.y || 0) - cameraY;
    p.camera.z = (p.world.z || 0) - cameraZ;
    p.screen.scale = SG.CAM_DEPTH / p.camera.z;
    p.screen.x = Math.round((SG.W / 2) + (p.screen.scale * p.camera.x * SG.W / 2));
    p.screen.y = Math.round((SG.H / 2) - (p.screen.scale * p.camera.y * SG.H / 2));
    p.screen.w = Math.round(p.screen.scale * SG.ROAD_W * SG.W / 2);
  }
  SG.projectPoint = project;

  function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
    ctx.closePath(); ctx.fill();
  }

  // ---- sky, celestial body, clouds, themed horizon silhouette ----
  SG.drawSkyAndHorizon = function (ctx, state) {
    var def = state.track.def, W = SG.W, H = SG.H;
    var grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    grad.addColorStop(0, def.skyTop); grad.addColorStop(0.55, def.skyMid); grad.addColorStop(1, def.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    if (def.night) {
      var rand = SG.makeSeededRandom(4242);
      ctx.fillStyle = '#ffffff';
      for (var i = 0; i < 150; i++) {
        var sx = rand() * W, sy = rand() * H * 0.42, sr = rand() * 1.8 + 0.4;
        ctx.globalAlpha = 0.35 + rand() * 0.65;
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // Sun (day/dusk) or moon (night), drifting slowly against steering.
    var sunX = W * 0.74 - state.skyOffset * W * 0.35;
    var sunY = def.night ? H * 0.15 : H * 0.20;
    var sunR = def.night ? 42 : 58;
    var glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 3.2);
    glow.addColorStop(0, def.night ? 'rgba(244,241,222,0.5)' : 'rgba(255,240,170,0.75)');
    glow.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - sunR * 3.2, sunY - sunR * 3.2, sunR * 6.4, sunR * 6.4);
    ctx.fillStyle = def.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();
    if (def.night) {
      ctx.fillStyle = 'rgba(180,185,205,0.55)';
      [[-14, -8, 9], [16, 10, 7], [4, -20, 6]].forEach(function (c) {
        ctx.beginPath(); ctx.arc(sunX + c[0], sunY + c[1], c[2], 0, Math.PI * 2); ctx.fill();
      });
    }

    // Puffy parallax clouds (deterministic layout, two depth layers).
    var cloudRand = SG.makeSeededRandom(777);
    for (var layer = 0; layer < 2; layer++) {
      ctx.fillStyle = def.night ? 'rgba(30,40,90,0.55)' : 'rgba(255,255,255,' + (layer ? 0.85 : 0.45) + ')';
      for (var c = 0; c < 7; c++) {
        var baseX = cloudRand() * (W + 420) - 210;
        var cx = baseX - state.skyOffset * W * (layer ? 0.55 : 0.25);
        cx = ((cx % (W + 420)) + W + 420) % (W + 420) - 210;
        var cy = 40 + cloudRand() * 150 + layer * 30;
        var cw = (layer ? 105 : 75) + cloudRand() * 85;
        ctx.beginPath();
        ctx.ellipse(cx, cy, cw * 0.55, cw * 0.20, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - cw * 0.32, cy + cw * 0.06, cw * 0.34, cw * 0.15, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + cw * 0.34, cy + cw * 0.05, cw * 0.36, cw * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    var horizon = H * 0.52;
    var shiftFar = -state.hillOffset * W * 0.6;
    var shiftNear = -state.hillOffset * W * 1.15;
    // Far mountain ridge.
    ctx.fillStyle = def.hillFar;
    ctx.beginPath();
    ctx.moveTo(-60, horizon);
    for (var m = 0; m <= 10; m++) {
      var mx = -60 + m * (W + 120) / 10 + (shiftFar % 140);
      var my = horizon - 70 - ((m * 53) % 95);
      ctx.lineTo(mx + 70, my);
      ctx.lineTo(mx + 140, horizon - 26 - ((m * 31) % 40));
    }
    ctx.lineTo(W + 60, horizon);
    ctx.closePath(); ctx.fill();

    if (def.id === 'volcano') {
      // Smoking volcano cone with lava streaks, left of the road.
      var vx = W * 0.20 + shiftNear * 0.5, vy = horizon + 6;
      ctx.fillStyle = '#4a4238';
      ctx.beginPath();
      ctx.moveTo(vx - 300, vy); ctx.lineTo(vx - 62, vy - 252); ctx.lineTo(vx + 62, vy - 252); ctx.lineTo(vx + 310, vy);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff5a1f';
      ctx.beginPath(); ctx.ellipse(vx, vy - 252, 62, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff7b00'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      [[-30, 90], [8, 140], [38, 74]].forEach(function (s) {
        ctx.beginPath(); ctx.moveTo(vx + s[0], vy - 246);
        ctx.quadraticCurveTo(vx + s[0] * 2.2, vy - 246 + s[1] * 0.55, vx + s[0] * 3.1, vy - 246 + s[1]);
        ctx.stroke();
      });
      ctx.fillStyle = 'rgba(240,240,240,0.75)';
      for (var s2 = 0; s2 < 5; s2++) {
        var puff = (state.animTime * 0.14 + s2 / 5) % 1;
        ctx.globalAlpha = 0.75 * (1 - puff);
        ctx.beginPath();
        ctx.ellipse(vx + puff * 90, vy - 268 - puff * 105, 26 + puff * 52, 15 + puff * 26, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (def.id === 'terrace') {
      // Stepped flooded rice terraces catching the sunset on both sides.
      for (var side = -1; side <= 1; side += 2) {
        for (var step = 0; step < 5; step++) {
          var tw = 430 - step * 58, ty = horizon - step * 27;
          var tx = side < 0 ? -30 + shiftNear * 0.3 : W + 30 - tw + shiftNear * 0.3;
          ctx.fillStyle = step % 2 ? '#2e7d4f' : '#57b06a';
          ctx.fillRect(tx, ty - 24, tw, 24);
          ctx.fillStyle = 'rgba(255,183,107,0.75)';
          ctx.fillRect(tx, ty - 24, tw, 7);
        }
      }
    } else {
      // Neon harbor skyline: warehouse blocks, lit windows, crane silhouettes.
      var rand2 = SG.makeSeededRandom(2024);
      for (var b = 0; b < 16; b++) {
        var bw = 70 + rand2() * 110, bh = 55 + rand2() * 130;
        var bx = b * (W / 14) - 40 + (shiftNear % 90);
        ctx.fillStyle = '#0d1730';
        ctx.fillRect(bx, horizon - bh, bw, bh);
        ctx.fillStyle = b % 3 ? '#ffd23f' : '#00e5ff';
        for (var win = 0; win < 7; win++) {
          if (rand2() > 0.45) ctx.fillRect(bx + 8 + rand2() * (bw - 18), horizon - bh + 10 + rand2() * (bh - 22), 6, 8);
        }
      }
      ctx.strokeStyle = '#0a1226'; ctx.lineWidth = 13; ctx.lineCap = 'round';
      [W * 0.16, W * 0.84].forEach(function (cx2) {
        var x = cx2 + shiftNear * 0.4;
        ctx.beginPath();
        ctx.moveTo(x - 70, horizon); ctx.lineTo(x - 30, horizon - 190);
        ctx.moveTo(x + 70, horizon); ctx.lineTo(x + 30, horizon - 190);
        ctx.moveTo(x - 150, horizon - 190); ctx.lineTo(x + 170, horizon - 190);
        ctx.moveTo(x + 120, horizon - 190); ctx.lineTo(x + 120, horizon - 110);
        ctx.stroke();
        ctx.fillStyle = '#ff4d9d';
        ctx.beginPath(); ctx.arc(x + 120, horizon - 104, 7, 0, Math.PI * 2); ctx.fill();
      });
    }

    // Near hill band + ground base the road segments then paint over.
    ctx.fillStyle = def.hillNear;
    ctx.beginPath();
    ctx.moveTo(-60, horizon + 34);
    for (var h = 0; h <= 8; h++) {
      ctx.lineTo(-60 + h * (W + 120) / 8 + (shiftNear % 160), horizon - 8 - ((h * 41) % 46));
    }
    ctx.lineTo(W + 60, horizon + 34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = def.groundA;
    ctx.fillRect(0, horizon + 26, W, H - horizon);
  };

  // ---- roadside sprite painters (x,y = ground point, w = screen width) ----
  function drawPalmTree(ctx, x, y, w, seed) {
    var h = w * 1.55, lean = (seed - 0.5) * w * 0.35;
    ctx.strokeStyle = '#7a5a38'; ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(3, w * 0.075);
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.3, y - h * 0.6, x + lean, y - h);
    ctx.stroke();
    ctx.strokeStyle = '#2e9e4f'; ctx.lineWidth = Math.max(3, w * 0.06);
    for (var i = 0; i < 7; i++) {
      var ang = Math.PI * (0.08 + i * 0.14);
      var ex = x + lean + Math.cos(ang) * w * 0.62 * (i < 3.5 ? -1 : 1) * (0.5 + Math.abs(i - 3) / 6);
      var ey = y - h - Math.sin(ang) * w * 0.30 + w * 0.16;
      ctx.beginPath(); ctx.moveTo(x + lean, y - h);
      ctx.quadraticCurveTo(x + lean + (ex - x - lean) * 0.55, y - h - w * 0.24, ex, ey);
      ctx.stroke();
    }
    ctx.fillStyle = '#6b4a2b';
    [[-0.09, 0.05], [0.09, 0.05], [0, 0.13]].forEach(function (p) {
      ctx.beginPath(); ctx.arc(x + lean + p[0] * w, y - h + p[1] * w, w * 0.075, 0, Math.PI * 2); ctx.fill();
    });
  }
  function drawBambooClump(ctx, x, y, w, seed) {
    var h = w * 1.9;
    for (var i = -2; i <= 2; i++) {
      var bx = x + i * w * 0.17, bh = h * (0.78 + ((i + 2 + seed * 5) % 3) * 0.11);
      ctx.strokeStyle = i % 2 ? '#3f9e57' : '#57b06a';
      ctx.lineWidth = Math.max(3, w * 0.07); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + i * w * 0.05, y - bh); ctx.stroke();
      ctx.strokeStyle = '#2e7d4f'; ctx.lineWidth = Math.max(2, w * 0.035);
      for (var leaf = 0; leaf < 4; leaf++) {
        var ly = y - bh * (0.55 + leaf * 0.13);
        ctx.beginPath(); ctx.moveTo(bx, ly);
        ctx.quadraticCurveTo(bx + w * 0.24, ly - w * 0.10, bx + w * 0.38, ly + w * 0.03);
        ctx.moveTo(bx, ly);
        ctx.quadraticCurveTo(bx - w * 0.24, ly - w * 0.10, bx - w * 0.38, ly + w * 0.03);
        ctx.stroke();
      }
    }
  }
  function drawLavaRock(ctx, x, y, w) {
    ctx.fillStyle = '#4a4238';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, y); ctx.lineTo(x - w * 0.30, y - w * 0.52);
    ctx.lineTo(x + w * 0.08, y - w * 0.78); ctx.lineTo(x + w * 0.42, y - w * 0.40);
    ctx.lineTo(x + w * 0.5, y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff7b00'; ctx.lineWidth = Math.max(2, w * 0.045); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - w * 0.05, y - w * 0.66);
    ctx.lineTo(x + w * 0.08, y - w * 0.38); ctx.lineTo(x - w * 0.06, y - w * 0.12); ctx.stroke();
  }
  function drawBillboard(ctx, x, y, w, text, night) {
    var bh = w * 0.46;
    ctx.fillStyle = '#3a3f4b';
    ctx.fillRect(x - w * 0.34, y - bh, w * 0.07, bh);
    ctx.fillRect(x + w * 0.27, y - bh, w * 0.07, bh);
    var grad = ctx.createLinearGradient(x, y - bh - w * 0.42, x, y - bh);
    if (night) { grad.addColorStop(0, '#1b2a5e'); grad.addColorStop(1, '#3a2a6e'); }
    else { grad.addColorStop(0, '#e63b2e'); grad.addColorStop(1, '#b81f14'); }
    ctx.fillStyle = grad;
    ctx.strokeStyle = night ? '#00e5ff' : '#ffd23f';
    ctx.lineWidth = Math.max(2, w * 0.025);
    ctx.beginPath();
    ctx.rect(x - w / 2, y - bh - w * 0.44, w, w * 0.44);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 ' + Math.round(w * 0.185) + 'px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y - bh - w * 0.22, w * 0.92);
  }
  function drawGrandstand(ctx, x, y, w, time) {
    var gh = w * 0.52;
    ctx.fillStyle = '#8a93a6';
    ctx.fillRect(x - w / 2, y - gh, w, gh);
    var crowd = SG.makeSeededRandom(Math.round(x) + 99);
    var colors = ['#e63b2e', '#ffd23f', '#2e9be6', '#37c978', '#ff7ab6', '#ffffff'];
    for (var row = 0; row < 5; row++) {
      ctx.fillStyle = row % 2 ? '#79839a' : '#95a0b5';
      ctx.fillRect(x - w / 2, y - gh + row * gh / 5, w, gh / 5);
      for (var seat = 0; seat < 26; seat++) {
        ctx.fillStyle = colors[Math.floor(crowd() * colors.length)];
        var bob = Math.sin(time * 6 + seat * 1.3 + row) * gh * 0.012;
        ctx.beginPath();
        ctx.arc(x - w / 2 + (seat + 0.5) * w / 26, y - gh + (row + 0.45) * gh / 5 + bob, w * 0.013, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#e63b2e';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.56, y - gh); ctx.lineTo(x, y - gh - w * 0.20); ctx.lineTo(x + w * 0.56, y - gh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 ' + Math.round(w * 0.085) + 'px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SAMBAL GP', x, y - gh - w * 0.055);
  }
  function drawStartArch(ctx, x, y, roadHalfW, trackName) {
    var pillarH = roadHalfW * 0.92, span = roadHalfW * 1.34;
    [-1, 1].forEach(function (side) {
      var px = x + side * span;
      ctx.fillStyle = '#2b2f3a';
      ctx.fillRect(px - roadHalfW * 0.055, y - pillarH, roadHalfW * 0.11, pillarH);
      for (var i = 0; i < 7; i++) {
        ctx.fillStyle = i % 2 ? '#111111' : '#ffffff';
        ctx.fillRect(px - roadHalfW * 0.055, y - pillarH + i * pillarH / 7, roadHalfW * 0.11, pillarH / 14);
      }
    });
    var bannerY = y - pillarH, bannerH = roadHalfW * 0.30;
    var grad = ctx.createLinearGradient(x - span, bannerY, x + span, bannerY);
    grad.addColorStop(0, '#e63b2e'); grad.addColorStop(0.5, '#ff7b00'); grad.addColorStop(1, '#e63b2e');
    ctx.fillStyle = grad;
    ctx.fillRect(x - span, bannerY - bannerH, span * 2, bannerH);
    for (var c = 0; c < 24; c++) {
      ctx.fillStyle = c % 2 ? '#111111' : '#ffffff';
      ctx.fillRect(x - span + c * span * 2 / 24, bannerY - bannerH, span * 2 / 24, bannerH * 0.18);
      ctx.fillStyle = c % 2 ? '#ffffff' : '#111111';
      ctx.fillRect(x - span + c * span * 2 / 24, bannerY - bannerH * 0.18, span * 2 / 24, bannerH * 0.18);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 ' + Math.round(bannerH * 0.52) + 'px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(trackName, x, bannerY - bannerH * 0.5);
  }
  function drawFlagPole(ctx, x, y, w, time, seed) {
    var h = w * 2.5;
    ctx.strokeStyle = '#d8dce6'; ctx.lineWidth = Math.max(2, w * 0.07); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
    var wave = Math.sin(time * 7 + seed * 9) * w * 0.10;
    ctx.fillStyle = ['#e63b2e', '#ffd23f', '#37c978', '#2e9be6'][Math.floor(seed * 4) % 4];
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.quadraticCurveTo(x + w * 0.55, y - h + wave, x + w * 1.05, y - h + w * 0.16 + wave);
    ctx.quadraticCurveTo(x + w * 0.55, y - h + w * 0.34 + wave, x, y - h + w * 0.42);
    ctx.closePath(); ctx.fill();
  }
  function drawContainerStack(ctx, x, y, w, seed) {
    var colors = ['#e63b2e', '#2e9be6', '#37c978', '#ffb020', '#9b5de5'];
    var rows = 2 + Math.floor(seed * 2);
    for (var r = 0; r < rows; r++) {
      var cw = w * (1 - r * 0.14), ch = w * 0.30;
      var cx = x - cw / 2 + (r % 2 ? w * 0.05 : -w * 0.03), cy = y - (r + 1) * ch;
      ctx.fillStyle = colors[(Math.floor(seed * 10) + r) % colors.length];
      ctx.fillRect(cx, cy, cw, ch);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = Math.max(1.5, w * 0.012);
      for (var rib = 1; rib < 7; rib++) {
        ctx.beginPath(); ctx.moveTo(cx + rib * cw / 7, cy); ctx.lineTo(cx + rib * cw / 7, cy + ch); ctx.stroke();
      }
      ctx.strokeRect(cx, cy, cw, ch);
    }
  }
  function drawHarborCrane(ctx, x, y, w) {
    var h = w * 1.05;
    ctx.strokeStyle = '#ffb020'; ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(3, w * 0.045);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.34, y); ctx.lineTo(x - w * 0.16, y - h);
    ctx.moveTo(x + w * 0.34, y); ctx.lineTo(x + w * 0.16, y - h);
    ctx.moveTo(x - w * 0.62, y - h); ctx.lineTo(x + w * 0.72, y - h);
    ctx.moveTo(x, y - h - w * 0.20); ctx.lineTo(x - w * 0.62, y - h);
    ctx.moveTo(x, y - h - w * 0.20); ctx.lineTo(x + w * 0.72, y - h);
    ctx.moveTo(x, y - h); ctx.lineTo(x, y - h - w * 0.20);
    ctx.stroke();
    ctx.strokeStyle = '#d8dce6'; ctx.lineWidth = Math.max(1.5, w * 0.016);
    ctx.beginPath(); ctx.moveTo(x + w * 0.48, y - h); ctx.lineTo(x + w * 0.48, y - h * 0.62); ctx.stroke();
    ctx.fillStyle = '#2e9be6';
    ctx.fillRect(x + w * 0.48 - w * 0.20, y - h * 0.62, w * 0.40, w * 0.17);
    ctx.fillStyle = '#ff4d9d';
    ctx.beginPath(); ctx.arc(x, y - h - w * 0.20, Math.max(3, w * 0.03), 0, Math.PI * 2); ctx.fill();
  }
  function drawLampPost(ctx, x, y, w) {
    var h = w * 2.6;
    ctx.strokeStyle = '#39415a'; ctx.lineWidth = Math.max(2, w * 0.09); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
    var glow = ctx.createRadialGradient(x, y - h, 2, x, y - h, w * 0.55);
    glow.addColorStop(0, 'rgba(160,240,255,0.55)');
    glow.addColorStop(1, 'rgba(160,240,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - w * 0.55, y - h - w * 0.55, w * 1.1, w * 1.1);
    ctx.fillStyle = '#d8fbff';
    ctx.beginPath(); ctx.arc(x, y - h, Math.max(3, w * 0.14), 0, Math.PI * 2); ctx.fill();
  }
  function drawTerraceSign(ctx, x, y, w) {
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - w * 0.045, y - w * 0.85, w * 0.09, w * 0.85);
    ctx.fillStyle = '#2e7d4f';
    ctx.strokeStyle = '#ffe9c9'; ctx.lineWidth = Math.max(2, w * 0.03);
    ctx.beginPath(); ctx.rect(x - w * 0.52, y - w * 1.28, w * 1.04, w * 0.46); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 ' + Math.round(w * 0.21) + 'px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('TERRACE', x, y - w * 1.05);
  }

  var SPRITE_WORLD_W = {
    palm: 1500, bamboo: 1250, rock: 1650, billboard: 2500, grandstand: 3400,
    flag: 520, container: 2700, crane: 3000, lamp: 720, sign: 1150
  };
  function drawRoadsideSprite(ctx, state, sprite, x, y, scale) {
    var w = scale * (SPRITE_WORLD_W[sprite.type] || 1400) * SG.W / 2;
    if (w < 4 || w > 640 || x < -w * 1.6 || x > SG.W + w * 1.6) return;
    var t = state.animTime, seed = sprite.seed || 0.5;
    if (sprite.type === 'palm') drawPalmTree(ctx, x, y, w, seed);
    else if (sprite.type === 'bamboo') drawBambooClump(ctx, x, y, w, seed);
    else if (sprite.type === 'rock') drawLavaRock(ctx, x, y, w);
    else if (sprite.type === 'billboard') drawBillboard(ctx, x, y, w, sprite.text || 'SAMBAL GP', state.track.def.night);
    else if (sprite.type === 'grandstand') drawGrandstand(ctx, x, y, w, t);
    else if (sprite.type === 'flag') drawFlagPole(ctx, x, y, w, t, seed);
    else if (sprite.type === 'container') drawContainerStack(ctx, x, y, w, seed);
    else if (sprite.type === 'crane') drawHarborCrane(ctx, x, y, w);
    else if (sprite.type === 'lamp') drawLampPost(ctx, x, y, w);
    else if (sprite.type === 'sign') drawTerraceSign(ctx, x, y, w);
  }

  // One road slice: ground, kerbs, asphalt, lane dashes, checkered start paint.
  function drawRoadSegment(ctx, state, seg, x1, y1, w1, x2, y2, w2) {
    var def = state.track.def;
    var alt = Math.floor(seg.index / SG.RUMBLE_LEN) % 2 === 0;
    ctx.fillStyle = alt ? def.groundA : def.groundB;
    ctx.fillRect(0, y2, SG.W, y1 - y2);
    var r1 = w1 / 7.5, r2 = w2 / 7.5;
    polygon(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, alt ? def.kerbA : def.kerbB);
    polygon(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, alt ? def.kerbA : def.kerbB);
    polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, alt ? def.roadA : def.roadB);
    if (seg.index === SG.START_SEG || seg.index === SG.START_SEG + 1) {
      // Checkered start/finish paint across the full road width.
      var cols = 10, rows = 2;
      for (var r = 0; r < rows; r++) {
        var tA = r / rows, tB = (r + 1) / rows;
        var yA = SG.lerp(y1, y2, tA), yB = SG.lerp(y1, y2, tB);
        var xA = SG.lerp(x1, x2, tA), xB = SG.lerp(x1, x2, tB);
        var wA = SG.lerp(w1, w2, tA), wB = SG.lerp(w1, w2, tB);
        for (var c = 0; c < cols; c++) {
          var fA = -1 + (c / cols) * 2, fB = -1 + ((c + 1) / cols) * 2;
          polygon(ctx,
            xA + fA * wA, yA, xA + fB * wA, yA, xB + fB * wB, yB, xB + fA * wB, yB,
            (c + r + seg.index) % 2 ? '#111111' : '#ffffff');
        }
      }
    } else if (alt) {
      // Lane dashes at the two lane boundaries.
      var l1 = w1 / 42, l2 = w2 / 42;
      [-1 / 3, 1 / 3].forEach(function (laneX) {
        polygon(ctx,
          x1 + laneX * w1 - l1, y1, x1 + laneX * w1 + l1, y1,
          x2 + laneX * w2 + l2, y2, x2 + laneX * w2 - l2, y2, def.lane);
      });
    }
  }

  function entityScreenPos(seg, percent, offset) {
    var scale = SG.lerp(seg.p1.screen.scale, seg.p2.screen.scale, percent);
    var x = SG.lerp(seg.p1.screen.x, seg.p2.screen.x, percent) + scale * offset * SG.ROAD_W * SG.W / 2;
    var y = SG.lerp(seg.p1.screen.y, seg.p2.screen.y, percent);
    return { x: x, y: y, scale: scale };
  }

  // Full world render: sky, road slices near-to-far, then sprites far-to-near.
  SG.drawRoadWorld = function (ctx, state) {
    var segments = state.track.segments;
    var trackLength = state.track.length;
    SG.drawSkyAndHorizon(ctx, state);

    var baseSeg = SG.findSegment(segments, state.position);
    var basePercent = SG.percentRemaining(state.position, SG.SEG_LEN);
    var playerSeg = SG.findSegment(segments, state.position + SG.PLAYER_Z);
    var playerPercent = SG.percentRemaining(state.position + SG.PLAYER_Z, SG.SEG_LEN);
    var playerY = SG.lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPercent);
    state.renderPlayerY = playerY;

    var maxy = SG.H;
    var x = 0, dx = -(baseSeg.curve * basePercent);
    var drawn = [];
    for (var n = 0; n < SG.DRAW_DIST; n++) {
      var seg = segments[(baseSeg.index + n) % segments.length];
      seg.looped = seg.index < baseSeg.index;
      seg.fog = SG.exponentialFog(n / SG.DRAW_DIST, SG.FOG_DENSITY);
      seg.clip = maxy;
      project(seg.p1, state.playerX * SG.ROAD_W - x, playerY + SG.CAM_H,
        state.position - (seg.looped ? trackLength : 0));
      project(seg.p2, state.playerX * SG.ROAD_W - x - dx, playerY + SG.CAM_H,
        state.position - (seg.looped ? trackLength : 0));
      x += dx;
      dx += seg.curve;
      seg.rendered = false;
      if (seg.p1.camera.z <= SG.CAM_DEPTH) continue;
      if (seg.p2.screen.y >= seg.p1.screen.y) continue;
      if (seg.p2.screen.y >= maxy) continue;
      drawRoadSegment(ctx, state, seg,
        seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
        seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w);
      if (seg.fog < 0.98) {
        ctx.globalAlpha = (1 - seg.fog) * 0.92;
        ctx.fillStyle = state.track.def.fog;
        ctx.fillRect(0, seg.p2.screen.y, SG.W, seg.p1.screen.y - seg.p2.screen.y);
        ctx.globalAlpha = 1;
      }
      seg.rendered = true;
      drawn.push(seg);
      maxy = seg.p1.screen.y;
    }

    // Bucket moving entities by segment so they depth-sort with the roadside.
    var buckets = {};
    function bucket(total, entry) {
      var z = ((total % trackLength) + trackLength) % trackLength;
      var idx = Math.floor(z / SG.SEG_LEN) % segments.length;
      entry.percent = SG.percentRemaining(z, SG.SEG_LEN);
      (buckets[idx] = buckets[idx] || []).push(entry);
    }
    state.racers.forEach(function (racer) {
      if (!racer.isPlayer) bucket(racer.total, { kind: 'kart', racer: racer, offset: racer.offset });
    });
    state.projectiles.forEach(function (p) { bucket(p.total, { kind: 'rocket', offset: p.offset }); });
    state.hazards.forEach(function (h) { bucket(h.total, { kind: 'durian', offset: h.offset }); });
    state.particles.forEach(function (p) { bucket(p.total, { kind: 'particle', particle: p, offset: p.offset }); });

    // Sprites/karts/items far-to-near, clipped at hill crests.
    for (var d = drawn.length - 1; d >= 0; d--) {
      var seg2 = drawn[d];
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, SG.W, Math.max(0, seg2.clip));
      ctx.clip();
      var i, pos, w;
      for (i = 0; i < seg2.sprites.length; i++) {
        var sprite = seg2.sprites[i];
        if (sprite.type === 'arch') {
          drawStartArch(ctx, seg2.p1.screen.x, seg2.p1.screen.y, seg2.p1.screen.w, state.track.def.name);
        } else {
          pos = entityScreenPos(seg2, 0, sprite.offset);
          drawRoadsideSprite(ctx, state, sprite, pos.x, pos.y, pos.scale);
        }
      }
      if (seg2.itemBoxes) {
        for (i = 0; i < seg2.itemBoxes.length; i++) {
          var box = seg2.itemBoxes[i];
          if (box.taken) continue;
          pos = entityScreenPos(seg2, 0.5, box.offset);
          w = pos.scale * 500 * SG.W / 2;
          if (w > 5) SG.drawItemBoxSprite(ctx, pos.x, pos.y - w * 0.72, w, state.animTime, seg2.index + i * 2.1);
        }
      }
      var entries = buckets[seg2.index] || [];
      entries.sort(function (a, b) { return b.percent - a.percent; });
      for (i = 0; i < entries.length; i++) {
        var entry = entries[i];
        pos = entityScreenPos(seg2, entry.percent, entry.offset);
        if (entry.kind === 'kart') {
          w = pos.scale * 1010 * SG.W / 2;
          if (w > 6) SG.drawKartSprite(ctx, state, entry.racer, pos.x, pos.y, w);
        } else if (entry.kind === 'rocket') {
          w = pos.scale * 540 * SG.W / 2;
          if (w > 5) SG.drawRocketSprite(ctx, pos.x, pos.y - w * 0.55, w, state.animTime);
        } else if (entry.kind === 'durian') {
          w = pos.scale * 580 * SG.W / 2;
          if (w > 5) SG.drawDurianSprite(ctx, pos.x, pos.y - w * 0.28, w);
        } else if (entry.kind === 'particle') {
          var p = entry.particle;
          var pr = SG.clamp(p.size * pos.scale * 1050, 2, 27) * (p.life / p.maxLife);
          if (pr > 1.5) {
            ctx.save();
            ctx.globalAlpha = SG.clamp(p.life / p.maxLife, 0, 1);
            ctx.fillStyle = p.color || '#ffffff';
            ctx.translate(pos.x, pos.y - (p.rise || 0) * 40 * SG.clamp(pos.scale * 2600, 0.25, 2.0) - pr);
            ctx.rotate(p.rot || 0);
            if (p.kind === 'confetti') ctx.fillRect(-pr, -pr * 0.4, pr * 2, pr * 0.8);
            else { ctx.beginPath(); ctx.arc(0, 0, pr * 0.55, 0, Math.PI * 2); ctx.fill(); }
            ctx.restore();
          }
        }
      }
      ctx.restore();
    }
  };
})();

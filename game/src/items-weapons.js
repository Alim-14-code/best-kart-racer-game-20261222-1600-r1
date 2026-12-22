// SAMBAL GP - item system: floating item boxes, 6 usable items, homing sambal
// rocket, dropped durian hazards, coconut shield, starfruit surge, rain potion.
// Also draws item icons for the HUD slot and the in-world box/rocket/durian sprites.
'use strict';
(function () {
  var SG = window.SG = window.SG || {};

  // Hand a racer a position-weighted random item (only when their slot is empty).
  SG.giveRandomItem = function (state, racer) {
    if (racer.item) return null;
    var position = SG.positionOfRacer(state.racers, racer);
    racer.item = SG.chooseItemForPosition(position, state.rand);
    racer.itemAge = 0;
    if (racer.isPlayer) {
      SG.showBanner(state, SG.ITEM_DEFS[racer.item].name + '!', 1.4);
      SG.AudioEngine.playItemPickup();
    }
    return racer.item;
  };

  SG.applyChiliBoost = function (state, racer, seconds) {
    racer.boostUntil = Math.max(racer.boostUntil, state.raceTime + (seconds || 2.2));
    if (racer.isPlayer) SG.AudioEngine.playChiliBoost();
  };
  SG.activateCoconutShield = function (state, racer) {
    racer.shieldUntil = state.raceTime + 8;
    if (racer.isPlayer) SG.AudioEngine.playShieldUp();
  };
  SG.activateStarfruitSurge = function (state, racer) {
    racer.starUntil = state.raceTime + 6;
    racer.boostUntil = Math.max(racer.boostUntil, state.raceTime + 6);
    if (racer.isPlayer) { SG.AudioEngine.playChiliBoost(); SG.AudioEngine.playLapChime(); }
  };
  // Rain potion: every rival's road turns slick for 5 seconds (slower, wobblier).
  SG.castRainPotion = function (state, caster) {
    state.racers.forEach(function (r) {
      if (r !== caster) r.rainUntil = state.raceTime + 5;
    });
    SG.showBanner(state, caster.isPlayer ? 'RAIN POTION! RIVALS SLIP!' : 'RAIN! ROAD IS SLICK!', 1.8);
    if (caster.isPlayer) SG.AudioEngine.playShieldUp();
  };
  // Sambal rocket: homes onto the nearest kart ahead and spins it out on impact.
  SG.fireSambalRocket = function (state, shooter) {
    var target = SG.findRocketTarget(state.racers, shooter, 16000);
    state.projectiles.push({
      total: shooter.total + 500, offset: shooter.offset,
      owner: shooter, target: target, speed: SG.MAX_SPEED * 1.75, life: 4
    });
    if (shooter.isPlayer) SG.AudioEngine.playRocketLaunch();
    return target;
  };
  // Durian drop: spiky hazard left on the road behind the kart.
  SG.dropDurianHazard = function (state, racer) {
    state.hazards.push({
      total: racer.total - 650, offset: racer.offset, owner: racer, age: 0
    });
    if (racer.isPlayer) SG.AudioEngine.playDurianDrop();
  };

  // Spin a racer out unless a shield or star surge protects them.
  SG.hitRacerWithSpin = function (state, target, sourceName) {
    if (target.finished) return 'finished';
    if (state.raceTime < target.starUntil) return 'star-immune';
    if (state.raceTime < target.shieldUntil) {
      target.shieldUntil = 0; // shield absorbs exactly one hit
      if (target.isPlayer) SG.showBanner(state, 'SHIELD BLOCKED ' + sourceName + '!', 1.6);
      SG.spawnParticles(state, target, 'shield', 18);
      return 'shield-blocked';
    }
    target.spinUntil = state.raceTime + 1.6;
    target.speed *= 0.22;
    SG.spawnParticles(state, target, 'spin', 22);
    if (target.isPlayer) {
      SG.showBanner(state, 'SPUN OUT BY ' + sourceName + '!', 1.8);
      SG.AudioEngine.playSpinOut();
      state.cameraShake = Math.max(state.cameraShake, 0.55);
    }
    return 'spun';
  };

  // Use whatever item a racer holds (player Space/E, AI on its own timer).
  SG.useItem = function (state, racer) {
    if (!racer.item || racer.finished) return false;
    var item = racer.item;
    racer.item = null;
    if (item === 'chili') SG.applyChiliBoost(state, racer, 2.2);
    else if (item === 'rocket') SG.fireSambalRocket(state, racer);
    else if (item === 'coconut') SG.activateCoconutShield(state, racer);
    else if (item === 'durian') SG.dropDurianHazard(state, racer);
    else if (item === 'star') SG.activateStarfruitSurge(state, racer);
    else if (item === 'rain') SG.castRainPotion(state, racer);
    return true;
  };

  // Rockets fly forward, steering their offset toward the target kart.
  SG.updateProjectiles = function (state, dt) {
    for (var i = state.projectiles.length - 1; i >= 0; i--) {
      var p = state.projectiles[i];
      p.life -= dt;
      p.total += p.speed * dt;
      if (p.target && !p.target.finished) {
        p.offset += SG.clamp(p.target.offset - p.offset, -dt * 2.4, dt * 2.4);
        if (p.total >= p.target.total - 220) {
          SG.hitRacerWithSpin(state, p.target, 'SAMBAL ROCKET');
          SG.spawnParticles(state, p.target, 'explosion', 26);
          state.projectiles.splice(i, 1);
          continue;
        }
      }
      if (Math.random() < 0.75) {
        state.particles.push({
          kind: 'rocketTrail', total: p.total, offset: p.offset,
          vx: (Math.random() - 0.5) * 0.4, vy: Math.random() * 0.6,
          life: 0.45, maxLife: 0.45, size: 14 + Math.random() * 16
        });
      }
      if (p.life <= 0) state.projectiles.splice(i, 1);
    }
  };

  // Durians sit on the road; the first kart to cross one (not the owner) spins.
  SG.updateHazards = function (state, dt) {
    for (var i = state.hazards.length - 1; i >= 0; i--) {
      var h = state.hazards[i];
      h.age += dt;
      var consumed = false;
      for (var j = 0; j < state.racers.length; j++) {
        var r = state.racers[j];
        if (r === h.owner && h.age < 2.5) continue;
        if (Math.abs(r.total - h.total) < 300 && Math.abs(r.offset - h.offset) < 0.34 && r.speed > 800) {
          SG.hitRacerWithSpin(state, r, 'DURIAN');
          consumed = true;
          break;
        }
      }
      if (consumed || h.age > 45) state.hazards.splice(i, 1);
    }
  };

  // Item-box pickup: crossing a live box with an empty slot grants an item.
  SG.checkItemBoxPickup = function (state, racer) {
    if (racer.item || racer.finished) return false;
    var z = ((racer.total % state.track.length) + state.track.length) % state.track.length;
    var seg = SG.findSegment(state.track.segments, z);
    if (!seg.itemBoxes) return false;
    for (var i = 0; i < seg.itemBoxes.length; i++) {
      var box = seg.itemBoxes[i];
      if (!box.taken && Math.abs(racer.offset - box.offset) < 0.42) {
        box.taken = true;
        box.respawnAt = state.raceTime + 9;
        SG.giveRandomItem(state, racer);
        SG.spawnParticles(state, racer, 'pickup', 16);
        return true;
      }
    }
    return false;
  };
  SG.respawnItemBoxes = function (state) {
    var segs = state.track.segments;
    for (var i = 0; i < segs.length; i++) {
      var boxes = segs[i].itemBoxes;
      if (!boxes) continue;
      for (var j = 0; j < boxes.length; j++) {
        if (boxes[j].taken && state.raceTime >= boxes[j].respawnAt) boxes[j].taken = false;
      }
    }
  };

  // ---- item icon drawing (HUD slot + menu legend), simple bold shapes ----
  SG.drawItemIcon = function (ctx, itemId, x, y, size) {
    var s = size;
    ctx.save();
    ctx.translate(x, y);
    if (itemId === 'chili') {
      ctx.fillStyle = '#ff3b1f';
      ctx.beginPath();
      ctx.moveTo(-0.32 * s, -0.28 * s);
      ctx.quadraticCurveTo(0.42 * s, -0.05 * s, 0.30 * s, 0.38 * s);
      ctx.quadraticCurveTo(0.05 * s, 0.10 * s, -0.34 * s, 0.30 * s);
      ctx.quadraticCurveTo(-0.48 * s, -0.02 * s, -0.32 * s, -0.28 * s);
      ctx.fill();
      ctx.strokeStyle = '#2e9e4f'; ctx.lineWidth = s * 0.11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-0.30 * s, -0.30 * s);
      ctx.quadraticCurveTo(-0.12 * s, -0.48 * s, 0.12 * s, -0.44 * s); ctx.stroke();
    } else if (itemId === 'rocket') {
      ctx.rotate(0.7);
      ctx.fillStyle = '#f4f1de';
      ctx.beginPath(); ctx.ellipse(0, -0.08 * s, 0.20 * s, 0.40 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff3b1f';
      ctx.beginPath(); ctx.moveTo(-0.20 * s, -0.28 * s); ctx.lineTo(0, -0.52 * s); ctx.lineTo(0.20 * s, -0.28 * s); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-0.20 * s, 0.18 * s); ctx.lineTo(-0.42 * s, 0.42 * s); ctx.lineTo(-0.10 * s, 0.34 * s); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0.20 * s, 0.18 * s); ctx.lineTo(0.42 * s, 0.42 * s); ctx.lineTo(0.10 * s, 0.34 * s); ctx.fill();
      ctx.fillStyle = '#2e9be6';
      ctx.beginPath(); ctx.arc(0, -0.12 * s, 0.10 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb020';
      ctx.beginPath(); ctx.moveTo(-0.12 * s, 0.34 * s); ctx.lineTo(0, 0.58 * s); ctx.lineTo(0.12 * s, 0.34 * s); ctx.fill();
    } else if (itemId === 'coconut') {
      ctx.fillStyle = '#6b4a2b';
      ctx.beginPath(); ctx.arc(0, 0.04 * s, 0.38 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a6238';
      ctx.beginPath(); ctx.arc(-0.12 * s, -0.10 * s, 0.24 * s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#37c978'; ctx.lineWidth = s * 0.09; ctx.lineCap = 'round';
      for (var i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(0, -0.32 * s);
        ctx.quadraticCurveTo(i * 0.30 * s, -0.55 * s, i * 0.46 * s, -0.34 * s); ctx.stroke();
      }
      ctx.fillStyle = '#3a2817';
      [[-0.13, 0.02], [0.13, 0.02], [0, 0.18]].forEach(function (p) {
        ctx.beginPath(); ctx.arc(p[0] * s, p[1] * s, 0.055 * s, 0, Math.PI * 2); ctx.fill();
      });
    } else if (itemId === 'durian') {
      ctx.fillStyle = '#b7c43a';
      ctx.beginPath(); ctx.arc(0, 0.05 * s, 0.34 * s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7d8c22'; ctx.lineWidth = s * 0.07; ctx.lineCap = 'round';
      for (var a = 0; a < 12; a++) {
        var ang = (a / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 0.30 * s, 0.05 * s + Math.sin(ang) * 0.30 * s);
        ctx.lineTo(Math.cos(ang) * 0.48 * s, 0.05 * s + Math.sin(ang) * 0.48 * s);
        ctx.stroke();
      }
      ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = s * 0.09;
      ctx.beginPath(); ctx.moveTo(0, -0.30 * s); ctx.lineTo(0.08 * s, -0.50 * s); ctx.stroke();
    } else if (itemId === 'star') {
      ctx.fillStyle = '#ffe45e';
      ctx.strokeStyle = '#e0a800'; ctx.lineWidth = s * 0.05;
      ctx.beginPath();
      for (var k = 0; k < 10; k++) {
        var r = (k % 2 === 0 ? 0.48 : 0.21) * s;
        var th = -Math.PI / 2 + (k / 10) * Math.PI * 2;
        var px = Math.cos(th) * r, py = Math.sin(th) * r;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8a5a00';
      ctx.beginPath(); ctx.arc(-0.11 * s, -0.04 * s, 0.045 * s, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0.11 * s, -0.04 * s, 0.045 * s, 0, Math.PI * 2); ctx.fill();
    } else if (itemId === 'rain') {
      ctx.fillStyle = '#4dc3ff';
      ctx.beginPath();
      ctx.moveTo(0, -0.48 * s);
      ctx.quadraticCurveTo(0.34 * s, 0.02 * s, 0.30 * s, 0.22 * s);
      ctx.arc(0, 0.22 * s, 0.30 * s, 0, Math.PI, false);
      ctx.quadraticCurveTo(-0.34 * s, 0.02 * s, 0, -0.48 * s);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.ellipse(-0.11 * s, 0.16 * s, 0.07 * s, 0.13 * s, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  };

  // Floating, glowing, slowly spinning item box on the road.
  SG.drawItemBoxSprite = function (ctx, x, y, w, time, seed) {
    var bob = Math.sin(time * 3 + seed) * w * 0.07;
    var squash = 0.82 + Math.abs(Math.sin(time * 2.2 + seed)) * 0.18;
    ctx.save();
    ctx.translate(x, y + bob);
    var glow = ctx.createRadialGradient(0, 0, w * 0.1, 0, 0, w * 0.85);
    glow.addColorStop(0, 'rgba(255,220,90,0.55)');
    glow.addColorStop(1, 'rgba(255,220,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-w * 0.85, -w * 0.85, w * 1.7, w * 1.7);
    ctx.scale(squash, 1);
    var grad = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
    grad.addColorStop(0, '#ffe45e'); grad.addColorStop(0.55, '#ffb020'); grad.addColorStop(1, '#ff7b00');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = Math.max(2, w * 0.05);
    var r = w * 0.16;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + r, -w / 2);
    ctx.lineTo(w / 2 - r, -w / 2); ctx.quadraticCurveTo(w / 2, -w / 2, w / 2, -w / 2 + r);
    ctx.lineTo(w / 2, w / 2 - r); ctx.quadraticCurveTo(w / 2, w / 2, w / 2 - r, w / 2);
    ctx.lineTo(-w / 2 + r, w / 2); ctx.quadraticCurveTo(-w / 2, w / 2, -w / 2, w / 2 - r);
    ctx.lineTo(-w / 2, -w / 2 + r); ctx.quadraticCurveTo(-w / 2, -w / 2, -w / 2 + r, -w / 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a3b00';
    ctx.font = '900 ' + Math.round(w * 0.72) + 'px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, w * 0.03);
    ctx.restore();
  };

  // In-world sambal rocket seen from behind, flame flickering.
  SG.drawRocketSprite = function (ctx, x, y, w, time) {
    ctx.save();
    ctx.translate(x, y);
    var flame = 0.5 + Math.sin(time * 42) * 0.16;
    ctx.fillStyle = '#ffb020';
    ctx.beginPath();
    ctx.moveTo(-w * 0.13, w * 0.18); ctx.lineTo(0, w * (0.18 + flame)); ctx.lineTo(w * 0.13, w * 0.18);
    ctx.fill();
    ctx.fillStyle = '#ff3b1f';
    ctx.beginPath();
    ctx.moveTo(-w * 0.20, w * 0.05); ctx.lineTo(-w * 0.42, w * 0.30); ctx.lineTo(-w * 0.12, w * 0.24);
    ctx.moveTo(w * 0.20, w * 0.05); ctx.lineTo(w * 0.42, w * 0.30); ctx.lineTo(w * 0.12, w * 0.24);
    ctx.fill();
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath(); ctx.ellipse(0, -w * 0.08, w * 0.20, w * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff3b1f';
    ctx.beginPath(); ctx.ellipse(0, -w * 0.34, w * 0.13, w * 0.14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e9be6';
    ctx.beginPath(); ctx.arc(0, -w * 0.10, w * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  // Dropped durian hazard sitting on the asphalt.
  SG.drawDurianSprite = function (ctx, x, y, w) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(0, w * 0.30, w * 0.42, w * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    SG.drawItemIcon(ctx, 'durian', 0, -w * 0.05, w);
    ctx.restore();
  };
})();

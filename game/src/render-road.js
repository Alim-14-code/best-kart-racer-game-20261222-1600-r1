// SAMBAL GP — segment projection and procedural scenery. Plain-script global.
(function (root) {
  'use strict';
  const W = CFG.CANVAS_W, H = CFG.CANVAS_H, FOCAL = W * CFG.CAMERA_D / 2;
  const THEMES = [
    { top: '#286ba3', bottom: '#ffe1a0', sun: '#fff2bc', mountain: '#684e69', far: '#99828a' },
    { top: '#654b85', bottom: '#ffc780', sun: '#ffe5a0', mountain: '#426864', far: '#9b8580' },
    { top: '#090d28', bottom: '#283965', sun: '#d9eaff', mountain: '#111c37', far: '#1e2b49' }
  ];
  function poly(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.closePath(); ctx.fill();
  }
  function quad(ctx, color, a, b, lo, hi) {
    poly(ctx, color, [[a.x + a.w * lo, a.y], [a.x + a.w * hi, a.y],
      [b.x + b.w * hi, b.y], [b.x + b.w * lo, b.y]]);
  }
  function elevation(track, z) {
    const angle = z / track.totalLength * Math.PI * 2;
    return track.id === 2 ? 100 * Math.sin(angle * 3) :
      850 * Math.sin(angle * 2) + 280 * Math.sin(angle * 5);
  }
  function sky(ctx, state, horizon) {
    const id = state.track.id, theme = THEMES[id];
    const gradient = ctx.createLinearGradient(0, 0, 0, horizon + 90);
    gradient.addColorStop(0, theme.top); gradient.addColorStop(1, theme.bottom);
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, W, H);
    if (id === 2) {
      ctx.fillStyle = '#bce4ff';
      for (let i = 0; i < 70; i++) {
        const x = (i * 167 + 31) % W, y = (i * 59 + 17) % 240;
        ctx.globalAlpha = 0.3 + (i % 4) * 0.18;
        ctx.fillRect(x, y, i % 7 ? 2 : 3, 2);
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = theme.sun;
    ctx.beginPath(); ctx.arc(id === 2 ? 1040 : 980, id === 1 ? 224 : 125, id === 2 ? 35 : 54, 0, Math.PI * 2); ctx.fill();
    for (let layer = 0; layer < 2; layer++) {
      const points = [[0, horizon + 90]];
      for (let x = 0; x <= W + 40; x += 40) {
        const y = horizon - 22 - Math.sin(x * 0.006 + layer * 3) * 25 -
          Math.abs(Math.sin(x * 0.0037 + layer)) * (layer ? 62 : 105);
        points.push([x, y]);
      }
      points.push([W + 40, horizon + 90]);
      poly(ctx, layer ? theme.mountain : theme.far, points);
    }
    if (id === 0) {
      poly(ctx, '#594052', [[140, horizon + 15], [332, 111], [388, 110], [575, horizon + 20]]);
      poly(ctx, '#ff9861', [[320, 126], [344, 110], [382, 111], [405, 138], [369, 128], [354, 151], [346, 126]]);
      ctx.fillStyle = 'rgba(246,218,203,.3)';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.ellipse(365 + i * 15, 86 - i * 13, 26 + i * 8, 12 + i * 3, -0.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === 1) {
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = i % 2 ? '#b8b86b' : '#769266'; ctx.lineWidth = 12;
        ctx.beginPath(); ctx.ellipse(310, horizon + 28 + i * 14, 440 + i * 35, 40, 0, Math.PI, Math.PI * 2); ctx.stroke();
      }
    } else {
      for (let i = 0; i < 23; i++) {
        const x = i * 61, height = 30 + (i * 37 % 90);
        ctx.fillStyle = '#11182f'; ctx.fillRect(x, horizon - height, 45, height + 25);
        ctx.fillStyle = i % 2 ? '#e85da9' : '#57cadb';
        for (let j = 8; j < height - 5; j += 14) ctx.fillRect(x + 8, horizon - height + j, 5, 4);
      }
    }
  }
  function makeFrame(state) {
    const track = state.track, cameraZ = state.player.total - 1200;
    const base = Math.floor(cameraZ / CFG.SEG_LEN), fraction = cameraZ / CFG.SEG_LEN - base;
    const horizon = 285, cameraY = elevation(track, state.player.total) + 900;
    const frame = { points: [], segments: [], cameraZ, horizon, track };
    let bend = 0, dx = -getSegment(track, base).curve * fraction * 0.7;
    const cameraX = state.player.x * CFG.ROAD_W * 0.28;
    for (let n = 0; n <= CFG.DRAW_DIST; n++) {
      const index = base + n, z = index * CFG.SEG_LEN, depth = z - cameraZ;
      const scale = FOCAL / Math.max(1, depth);
      const p = {
        z, x: W / 2 + (bend - cameraX) * scale,
        y: horizon + (cameraY - elevation(track, z)) * scale,
        w: CFG.ROAD_W / 2 * scale, scale, visible: false
      };
      frame.points.push(p);
      const seg = getSegment(track, index);
      bend += dx; dx += seg.curve * 0.7;
      if (n) frame.segments.push({ a: frame.points[n - 1], b: p, def: getSegment(track, index - 1) });
    }
    let clip = H;
    frame.segments.forEach(s => {
      s.clip = clip;
      s.visible = s.a.z > cameraZ + 120 && s.b.y < clip && s.a.y > s.b.y;
      if (s.visible) {
        s.a.visible = true; s.b.visible = true;
        clip = Math.min(clip, s.b.y);
      }
    });
    return frame;
  }
  function project(frame, total, offset) {
    const index = (total - frame.points[0].z) / CFG.SEG_LEN;
    const i = Math.floor(index), t = index - i;
    if (i < 0 || i >= frame.points.length - 1) return null;
    const a = frame.points[i], b = frame.points[i + 1];
    const segment = frame.segments[i];
    if (!segment || !segment.visible) return null;
    const w = interpolate(a.w, b.w, t);
    return { x: interpolate(a.x, b.x, t) + offset * w, y: interpolate(a.y, b.y, t),
      w, scale: interpolate(a.scale, b.scale, t), clip: segment.clip };
  }
  function scenery(ctx, state, frame) {
    const track = state.track;
    for (let i = frame.segments.length - 1; i >= 0; i--) {
      const seg = frame.segments[i];
      if (!seg.visible || seg.def.index % 7) continue;
      const side = seg.def.index % 2 ? -1 : 1;
      const p = project(frame, seg.a.z + 100, side * 1.38);
      if (!p || p.y > H + 100) continue;
      const size = Math.min(320, p.scale * 600);
      if (size < 3) continue;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
      ctx.translate(p.x, p.y); ctx.scale(size / 100, size / 100);
      if (seg.def.index % 28 === 0) {
        ctx.fillStyle = '#342c35'; ctx.fillRect(-3, -95, 6, 95);
        ctx.fillStyle = track.id === 2 ? '#ff4fc3' : '#ffdf77'; ctx.fillRect(-64, -105, 128, 42);
        ctx.fillStyle = '#22253b'; ctx.font = '900 16px Arial'; ctx.textAlign = 'center'; ctx.fillText('SAMBAL GP', 0, -79);
      } else if (track.id === 2) {
        ctx.strokeStyle = '#65eaf3'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -145); ctx.lineTo(-24, -145); ctx.stroke();
        ctx.fillStyle = '#ffe8ac'; ctx.fillRect(-32, -148, 22, 7);
        ctx.fillStyle = seg.def.index % 3 ? '#1f697b' : '#98377a'; ctx.fillRect(18, -37, 90, 37);
        ctx.strokeStyle = '#ffffff30';
        for (let x = 28; x < 105; x += 13) { ctx.beginPath(); ctx.moveTo(x, -35); ctx.lineTo(x, 0); ctx.stroke(); }
      } else if (track.id === 1) {
        ctx.fillStyle = '#395c45'; ctx.fillRect(-5, -100, 10, 100);
        for (let j = 0; j < 4; j++) {
          ctx.fillStyle = j % 2 ? '#83b95c' : '#b4c16a'; ctx.fillRect(-48 + j * 5, -24 - j * 17, 100 - j * 10, 14);
        }
        ctx.fillStyle = '#ffbc6a'; ctx.beginPath(); ctx.ellipse(24, -93, 12, 18, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#6e4d42'; ctx.fillRect(-5, -110, 10, 110);
        for (let j = -2; j <= 2; j++) poly(ctx, j % 2 ? '#226b46' : '#3a9753', [[0, -112], [j * 28, -80 + Math.abs(j) * 9], [j * 21, -119]]);
        poly(ctx, '#694e52', [[35, 0], [44, -34], [70, -48], [99, -15], [109, 0]]);
        poly(ctx, '#ff9750', [[51, -14], [68, -37], [77, -18], [70, -24], [62, -7]]);
      }
      ctx.restore();
    }
  }
  function draw(ctx, state) {
    const frame = makeFrame(state), track = state.track;
    sky(ctx, state, frame.horizon);
    ctx.fillStyle = track.grassDark; ctx.fillRect(0, frame.horizon + 25, W, H);
    for (let i = frame.segments.length - 1; i >= 0; i--) {
      const s = frame.segments[i];
      if (!s.visible) continue;
      const alternate = Math.floor(s.def.index / CFG.RUMBLE_LEN) % 2;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, s.clip); ctx.clip();
      ctx.fillStyle = alternate ? track.grassColor : track.grassDark;
      ctx.fillRect(0, s.b.y, W, Math.max(0, s.a.y - s.b.y + 1));
      quad(ctx, alternate ? track.kerbLight : track.kerbDark, s.a, s.b, -1.09, 1.09);
      quad(ctx, alternate ? track.roadColor : (track.id === 2 ? '#20243c' : '#41424a'), s.a, s.b, -1, 1);
      quad(ctx, '#f6e7c9', s.a, s.b, -0.98, -0.967);
      quad(ctx, '#f6e7c9', s.a, s.b, 0.967, 0.98);
      if (alternate) [-1 / 3, 1 / 3].forEach(x => quad(ctx, track.id === 2 ? '#74d9ef' : '#d5cdb3', s.a, s.b, x - 0.008, x + 0.008));
      if (s.def.index < 4) {
        for (let c = 0; c < 16; c++) quad(ctx, (c + s.def.index) % 2 ? '#faf6e8' : '#1b2030', s.a, s.b, -1 + c / 8, -1 + (c + 1) / 8);
      }
      const fog = Math.pow(i / CFG.DRAW_DIST, 2.5) * 0.82;
      ctx.globalAlpha = fog; ctx.fillStyle = THEMES[track.id].bottom;
      ctx.fillRect(0, s.b.y, W, Math.max(0, s.a.y - s.b.y + 1));
      ctx.restore();
    }
    scenery(ctx, state, frame);
    return frame;
  }
  root.RenderRoad = { draw, project, elevation, poly, themes: THEMES };
})(window);

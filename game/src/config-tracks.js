// SAMBAL GP - configuration, track definitions, segment builder, pure race math.
// Original pseudo-3D kart racer: 8 karts, 3 tracks, 3 laps, item boxes, drift.
// Everything is drawn on one 1280x800 canvas; no network, no libraries, no assets.
'use strict';
(function () {
  var SG = window.SG = window.SG || {};

  // ---- fixed stage + road geometry (segment road renderer) ----
  SG.W = 1280;
  SG.H = 800;
  SG.SEG_LEN = 200;                 // world units per road segment
  SG.RUMBLE_LEN = 3;                // segments per red/white kerb stripe
  SG.ROAD_W = 2100;                 // road half-width in world units
  SG.CAM_H = 1150;                  // camera height above the road
  SG.CAM_DEPTH = 0.84;              // camera depth (field of view factor)
  SG.PLAYER_Z = SG.CAM_H * SG.CAM_DEPTH; // player kart sits this far ahead of camera
  SG.DRAW_DIST = 190;               // segments drawn per frame
  SG.FOG_DENSITY = 4.6;
  SG.TOTAL_LAPS = 3;
  SG.KART_COUNT = 8;

  // ---- driving physics constants (world units per second) ----
  SG.MAX_SPEED = SG.SEG_LEN * 58;   // 11600 u/s top speed, about 174 km/h on the HUD
  SG.ACCEL = SG.MAX_SPEED / 4.2;
  SG.BRAKING = -SG.MAX_SPEED * 0.85;
  SG.DECEL = -SG.MAX_SPEED / 9;
  SG.OFFROAD_DECEL = -SG.MAX_SPEED * 0.72;
  SG.OFFROAD_LIMIT = SG.MAX_SPEED / 3.4;
  SG.CENTRIFUGAL = 0.31;            // how hard curves push the kart outward
  SG.BOOST_MULT = 1.38;             // chili boost / star surge top-speed multiplier
  SG.START_SEG = 12;                // checkered start/finish line segment index
  SG.START_Z = SG.START_SEG * SG.SEG_LEN; // grid sits on the line; finish = START_Z + 3 laps

  // ---- small pure helpers (also exercised by the autotest) ----
  SG.clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  SG.lerp = function (a, b, t) { return a + (b - a) * t; };
  SG.overlap = function (x1, w1, x2, w2, pct) {
    var half = ((pct || 1) * (w1 + w2)) / 2;
    return Math.abs(x1 - x2) < half;
  };
  SG.increaseWrap = function (start, inc, max) {
    var result = start + inc;
    while (result >= max) result -= max;
    while (result < 0) result += max;
    return result;
  };
  SG.percentRemaining = function (n, total) { return (n % total) / total; };
  SG.exponentialFog = function (distance, density) {
    return 1 / Math.pow(Math.E, distance * distance * density);
  };
  SG.ordinal = function (n) {
    var s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };
  SG.formatRaceTime = function (seconds) {
    if (!isFinite(seconds) || seconds < 0) seconds = 0;
    var m = Math.floor(seconds / 60), s = Math.floor(seconds % 60), cs = Math.floor((seconds % 1) * 100);
    return m + ':' + (s < 10 ? '0' : '') + s + '.' + (cs < 10 ? '0' : '') + cs;
  };
  // Deterministic seeded random so staged screenshots render identically every time.
  SG.makeSeededRandom = function (seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ---- the 8 racers: player + 7 named AI rivals with distinct kart liveries ----
  SG.RACER_DEFS = [
    { name: 'YOU',   color: '#e63b2e', dark: '#8f1d14', helmet: '#ffd23f', skill: 1.0,  lane: 0 },
    { name: 'Rara',  color: '#ff7ab6', dark: '#b83a74', helmet: '#ffffff', skill: 0.965, lane: -0.45 },
    { name: 'Bimo',  color: '#2e9be6', dark: '#16639c', helmet: '#ffe45e', skill: 0.955, lane: 0.4 },
    { name: 'Sinta', color: '#37c978', dark: '#1c7a45', helmet: '#ff8c42', skill: 0.945, lane: -0.2 },
    { name: 'Dodi',  color: '#ffb020', dark: '#b87700', helmet: '#2e9be6', skill: 0.935, lane: 0.55 },
    { name: 'Maya',  color: '#9b5de5', dark: '#5f2ea6', helmet: '#00f5d4', skill: 0.925, lane: -0.55 },
    { name: 'Eko',   color: '#00b8a9', dark: '#00776e', helmet: '#f15bb5', skill: 0.915, lane: 0.15 },
    { name: 'Lala',  color: '#f4f1de', dark: '#b8b29a', helmet: '#e63b2e', skill: 0.905, lane: -0.35 }
  ];
  // Kart colours the player can pick on the menu (C key or click a swatch).
  SG.PLAYER_COLORS = [
    { name: 'Sambal Red', color: '#e63b2e', dark: '#8f1d14', helmet: '#ffd23f' },
    { name: 'Turmeric Gold', color: '#ffb020', dark: '#b87700', helmet: '#1d3557' },
    { name: 'Pandan Green', color: '#37c978', dark: '#1c7a45', helmet: '#ffffff' },
    { name: 'Harbor Blue', color: '#2e9be6', dark: '#16639c', helmet: '#ffe45e' },
    { name: 'Dragonfruit', color: '#ff4d9d', dark: '#b81f66', helmet: '#00f5d4' },
    { name: 'Charcoal', color: '#3a3f4b', dark: '#171a21', helmet: '#ff7b00' }
  ];

  // ---- 6 pickup items: boost, homing rocket, shield, dropped hazard, surge, rain ----
  SG.ITEM_DEFS = {
    chili:   { id: 'chili',   name: 'CHILI BOOST',    short: 'BOOST',  color: '#ff3b1f', hint: 'fire burst of speed' },
    rocket:  { id: 'rocket',  name: 'SAMBAL ROCKET',  short: 'ROCKET', color: '#ff8c1a', hint: 'homes to the kart ahead' },
    coconut: { id: 'coconut', name: 'COCONUT SHIELD', short: 'SHIELD', color: '#7bd88f', hint: 'blocks one hit for 8s' },
    durian:  { id: 'durian',  name: 'DURIAN DROP',    short: 'DURIAN', color: '#b7c43a', hint: 'spiky hazard behind you' },
    star:    { id: 'star',    name: 'STARFRUIT SURGE', short: 'SURGE', color: '#ffe45e', hint: 'invincible + fast for 6s' },
    rain:    { id: 'rain',    name: 'RAIN POTION',    short: 'RAIN',   color: '#4dc3ff', hint: 'slick road slows every rival' }
  };
  // Item odds depend on race position: leaders get defence, trailers get comebacks.
  SG.chooseItemForPosition = function (position, rand) {
    var r = (rand || Math.random)();
    var table;
    if (position <= 2) table = [['coconut', .34], ['durian', .30], ['chili', .22], ['rocket', .14]];
    else if (position <= 5) table = [['chili', .30], ['rocket', .28], ['coconut', .18], ['durian', .14], ['rain', .10]];
    else table = [['star', .26], ['rocket', .26], ['chili', .26], ['rain', .12], ['coconut', .10]];
    var acc = 0;
    for (var i = 0; i < table.length; i++) { acc += table[i][1]; if (r <= acc) return table[i][0]; }
    return 'chili';
  };

  // Championship points for 1st..8th, banked after every race on the menu table.
  SG.CHAMPIONSHIP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
  SG.awardChampionshipPoints = function (position) {
    return SG.CHAMPIONSHIP_POINTS[SG.clamp(position, 1, 8) - 1] || 0;
  };
  // Lap shown on the HUD for a total distance travelled (1..TOTAL_LAPS).
  SG.lapForDistance = function (totalDistance, trackLength) {
    if (trackLength <= 0) return 1;
    var raced = Math.max(0, totalDistance - SG.START_Z);
    return SG.clamp(Math.floor(raced / trackLength) + 1, 1, SG.TOTAL_LAPS);
  };
  SG.hasFinishedRace = function (totalDistance, trackLength) {
    return totalDistance >= SG.START_Z + SG.TOTAL_LAPS * trackLength;
  };
  // Live standings: finished karts first (by finish order), then by distance.
  SG.sortStandings = function (racers) {
    return racers.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishOrder - b.finishOrder;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.total - a.total;
    });
  };
  SG.positionOfRacer = function (racers, racer) {
    var standings = SG.sortStandings(racers);
    for (var i = 0; i < standings.length; i++) if (standings[i] === racer) return i + 1;
    return racers.length;
  };
  // The kart a sambal rocket homes onto: nearest rival ahead within range.
  SG.findRocketTarget = function (racers, shooter, range) {
    var best = null, bestGap = range || 14000;
    for (var i = 0; i < racers.length; i++) {
      var r = racers[i];
      if (r === shooter || r.finished) continue;
      var gap = r.total - shooter.total;
      if (gap > 250 && gap < bestGap) { bestGap = gap; best = r; }
    }
    return best;
  };

  // ---- 3 original tracks: volcano noon, rice-terrace dusk, neon harbor night ----
  // sections: [enter, hold, leave, curve, hill] segment counts per road piece.
  SG.TRACKS = [
    {
      id: 'volcano', name: 'VOLCANO SAMBAL', sub: 'noon - chili fields & lava rock',
      skyTop: '#2f7fd0', skyMid: '#7ec8f2', skyBot: '#ffe9b8', sun: '#fff3a6', night: false,
      groundA: '#58a83c', groundB: '#4c9a34', roadA: '#5b5f6b', roadB: '#545862',
      kerbA: '#e63b2e', kerbB: '#f7f3e8', lane: '#f7f3e8', fog: '#cfe8f7',
      hillFar: '#5d7fa8', hillNear: '#3f6b4f', scenery: 'palm',
      billboards: ['SAMBAL GP', 'CHILI BOOST!', 'VOLCANO VIEW', 'HOT LAP!', 'DRIFT KING', 'ITEM BOX ->'],
      sections: [
        [30, 30, 30, 0, 0], [28, 28, 28, 1.6, 14], [24, 24, 24, 0, -10], [26, 30, 26, -2.4, 6],
        [30, 34, 30, 0, 22], [24, 24, 24, 3.2, -16], [28, 28, 28, -1.2, 0], [22, 26, 22, 4.2, 10],
        [30, 30, 30, 0, -20], [26, 26, 26, -3.4, 4], [24, 28, 24, 2.0, 16], [30, 36, 30, 0, -8],
        [24, 24, 24, -4.6, 0], [28, 28, 28, 1.0, -14], [26, 30, 26, 0, 0]
      ]
    },
    {
      id: 'terrace', name: 'RICE TERRACE', sub: 'dusk - flooded steps & bamboo',
      skyTop: '#3b3f7a', skyMid: '#c65d8f', skyBot: '#ffb36b', sun: '#ffd9a0', night: false,
      groundA: '#3f9e57', groundB: '#358a4b', roadA: '#66606e', roadB: '#5d5766',
      kerbA: '#ffb020', kerbB: '#fff6e5', lane: '#ffe9c9', fog: '#e8b7a0',
      hillFar: '#5a4a7a', hillNear: '#2e5d46', scenery: 'bamboo',
      billboards: ['RICE TERRACE', 'SUNSET GP', 'PANDAN POWER', 'TERRACE TURN', 'GOLDEN LAP', 'ITEM BOX ->'],
      sections: [
        [30, 30, 30, 0, 0], [26, 30, 26, -2.0, 18], [24, 24, 24, 2.8, -12], [30, 30, 30, 0, 26],
        [22, 26, 22, -4.0, -18], [28, 28, 28, 1.4, 8], [24, 24, 24, 0, -22], [26, 30, 26, 3.6, 12],
        [30, 34, 30, -1.6, 0], [22, 22, 22, 4.8, -10], [28, 28, 28, 0, 20], [24, 28, 24, -3.0, -16],
        [26, 26, 26, 2.2, 6], [30, 32, 30, 0, -6], [26, 30, 26, -1.0, 0]
      ]
    },
    {
      id: 'harbor', name: 'NEON HARBOR', sub: 'night - cranes, containers, neon',
      skyTop: '#060b2e', skyMid: '#14245e', skyBot: '#3a2a6e', sun: '#f4f1de', night: true,
      groundA: '#1d2b3a', groundB: '#18242f', roadA: '#333a4d', roadB: '#2d3446',
      kerbA: '#00e5ff', kerbB: '#ff4d9d', lane: '#bffbff', fog: '#101a3e',
      hillFar: '#0e1838', hillNear: '#13253f', scenery: 'harbor',
      billboards: ['NEON HARBOR', 'SAMBAL GP', 'NIGHT RACE', 'HARBOR LIGHTS', 'TURBO PIER', 'ITEM BOX ->'],
      sections: [
        [30, 30, 30, 0, 0], [28, 28, 28, 2.2, 8], [24, 24, 24, -3.0, -6], [30, 34, 30, 0, 14],
        [22, 26, 22, 4.4, -12], [28, 28, 28, -1.8, 4], [24, 24, 24, 0, -16], [26, 30, 26, -4.2, 10],
        [30, 30, 30, 1.2, 0], [22, 22, 22, 5.0, -8], [28, 32, 28, 0, 18], [24, 28, 24, -2.6, -14],
        [26, 26, 26, 3.4, 6], [30, 30, 30, 0, -4], [26, 30, 26, 1.0, 0]
      ]
    }
  ];

  function lastY(segments) {
    return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
  }
  function addSegment(segments, curve, y) {
    var n = segments.length;
    segments.push({
      index: n, curve: curve,
      p1: { world: { x: 0, y: lastY(segments), z: n * SG.SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { x: 0, y: y, z: (n + 1) * SG.SEG_LEN }, camera: {}, screen: {} },
      sprites: [], itemBoxes: null, clip: 0, fog: 0, looped: false
    });
  }
  function addRoad(segments, enter, hold, leave, curve, hill) {
    var startY = lastY(segments), endY = startY + hill * SG.SEG_LEN, total = enter + hold + leave, n;
    for (n = 0; n < enter; n++) addSegment(segments, curve * (n / enter), startY + (endY - startY) * (n / total));
    for (n = 0; n < hold; n++) addSegment(segments, curve, startY + (endY - startY) * ((enter + n) / total));
    for (n = 0; n < leave; n++) addSegment(segments, curve * (1 - n / leave), startY + (endY - startY) * ((enter + hold + n) / total));
  }

  // Build one track: road segments, roadside scenery, item-box rows, minimap loop.
  SG.buildTrackSegments = function (trackDef) {
    var segments = [], i;
    for (i = 0; i < trackDef.sections.length; i++) {
      var s = trackDef.sections[i];
      addRoad(segments, s[0], s[1], s[2], s[3], s[4]);
    }
    // Flatten the closing stretch so the loop joins the start straight cleanly.
    var flatFrom = segments.length - 40;
    for (i = flatFrom; i < segments.length; i++) {
      var t = (i - flatFrom) / 40;
      segments[i].p2.world.y = SG.lerp(segments[i].p2.world.y, 0, t);
      if (i + 1 < segments.length) segments[i + 1].p1.world.y = segments[i].p2.world.y;
    }
    segments[segments.length - 1].p2.world.y = 0;

    var rand = SG.makeSeededRandom(trackDef.id.length * 7919 + 12345);
    var billboardIdx = 0;
    for (i = 0; i < segments.length; i++) {
      var seg = segments[i];
      // Item-box rows: three floating boxes across the road, respawning after pickup.
      if (i > 45 && i < segments.length - 70 && i % 58 === 0) {
        seg.itemBoxes = [-0.58, 0, 0.58].map(function (off) {
          return { offset: off, taken: false, respawnAt: 0 };
        });
      }
      // Grandstands + start arch framing the checkered line.
      if (i === SG.START_SEG - 4 || i === SG.START_SEG + 5) {
        seg.sprites.push({ type: 'grandstand', offset: -2.7 });
        seg.sprites.push({ type: 'grandstand', offset: 2.7 });
      }
      if (i === SG.START_SEG) seg.sprites.push({ type: 'arch', offset: 0 });
      if (i % 47 === 20) {
        seg.sprites.push({ type: 'billboard', offset: (billboardIdx % 2 === 0 ? -2.6 : 2.6),
          text: trackDef.billboards[billboardIdx % trackDef.billboards.length] });
        billboardIdx++;
      }
      if (trackDef.night && i % 9 === 0) {
        seg.sprites.push({ type: 'lamp', offset: -1.55 });
        seg.sprites.push({ type: 'lamp', offset: 1.55 });
      }
      // Themed roadside scenery, alternating sides with seeded jitter.
      if (i % 7 === 3) {
        var side = (Math.floor(i / 7) % 2 === 0) ? -1 : 1;
        var kinds = trackDef.scenery === 'palm' ? ['palm', 'palm', 'rock', 'flag']
          : trackDef.scenery === 'bamboo' ? ['bamboo', 'bamboo', 'sign', 'flag']
          : ['container', 'crane', 'container', 'flag'];
        seg.sprites.push({ type: kinds[Math.floor(rand() * kinds.length)],
          offset: side * (2.1 + rand() * 1.9), seed: rand() });
      }
      if (i % 23 === 11) {
        seg.sprites.push({ type: 'flag', offset: -1.7 });
        seg.sprites.push({ type: 'flag', offset: 1.7 });
      }
    }

    // Minimap loop: integrate heading from segment curves, then normalise to a box.
    var headings = [], heading = 0;
    for (i = 0; i < segments.length; i += 8) {
      heading += segments[i].curve * 0.011;
      headings.push(heading);
    }
    // Distribute the missing turn so the loop closes like a real circuit map.
    var turnFix = Math.PI * 2 - heading, mx = 0, mz = 0, raw = [];
    headings.forEach(function (h, idx) {
      var corrected = h + turnFix * (idx / headings.length);
      mx += Math.sin(corrected) * 8; mz += Math.cos(corrected) * 8;
      raw.push({ x: mx, z: mz });
    });
    var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    raw.forEach(function (p) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
    });
    var minimap = raw.map(function (p) {
      return {
        x: (p.x - (minX + maxX) / 2) / Math.max(maxX - minX, 1),
        y: (p.z - (minZ + maxZ) / 2) / Math.max(maxZ - minZ, 1)
      };
    });

    return {
      def: trackDef, segments: segments,
      length: segments.length * SG.SEG_LEN, minimap: minimap
    };
  };

  SG.findSegment = function (segments, z) {
    var idx = Math.floor(z / SG.SEG_LEN) % segments.length;
    if (idx < 0) idx += segments.length;
    return segments[idx];
  };
  // Minimap dot position for a total distance around the loop.
  SG.minimapPointForDistance = function (track, totalDistance) {
    var frac = ((totalDistance % track.length) + track.length) % track.length / track.length;
    var pts = track.minimap;
    var f = frac * pts.length, i = Math.floor(f) % pts.length, j = (i + 1) % pts.length, t = f - Math.floor(f);
    return { x: SG.lerp(pts[i].x, pts[j].x, t), y: SG.lerp(pts[i].y, pts[j].y, t) };
  };
})();

// SAMBAL GP - config-tracks.js
// Constants, racers, items, tracks, segment builder, math

const CFG = {
  CANVAS_W: 1280,
  CANVAS_H: 800,
  ROAD_W: 2400,
  SEG_LEN: 200,
  RUMBLE_LEN: 3,
  CAMERA_H: 1000,
  CAMERA_D: 0.84,
  DRAW_DIST: 100,
  FOG_DENSITY: 0.0035,
  PLAYER_START_POS: 7,
  TOTAL_KARTS: 8,
  LAPS: 3,
  MAX_SPEED: 320,
  ACCEL: 45,
  BRAKE: 60,
  FRICTION: 0.985,
  OFFROAD_FRICTION: 0.88,
  OFFROAD_SPEED_CAP: 140,
  DRIFT_MIN_SPEED: 100,
  DRIFT_ANGLE: 0.35,
  MINI_TURBO_TIME: 280,
  SUPER_MINI_TURBO_TIME: 550,
  MINI_TURBO_BOOST: 85,
  SUPER_MINI_TURBO_BOOST: 140,
  CENTRIFUGAL: 0.0018,
  SHOVE_POWER: 120,
  SPIN_OUT_TIME: 400,
  ITEM_BOX_RESPAWN: 12000,
  ITEM_BOX_DIST: 800,
  ROCKET_SPEED: 520,
  ROCKET_TURN: 0.022,
  DURIAN_LIFE: 4000,
  RAIN_DURATION: 7000,
  SHIELD_HIT_COOLDOWN: 500,
  STARFRUIT_DURATION: 5000,
  CHILI_BOOST_TIME: 1800,
  CHILI_BOOST_MULT: 1.35,
  POINTS: [15, 12, 10, 8, 6, 4, 2, 1],
};

const RACER_NAMES = ['Rara', 'Bimo', 'Sinta', 'Dodi', 'Maya', 'Eko', 'Lala', 'Player'];
const RACER_COLORS = [
  '#ff4757', '#ffa502', '#2ed573', '#1e90ff',
  '#ff6b6b', '#7bed9f', '#70a1ff', '#ffffff',
];

const ITEM_TYPES = [
  { id: 0, name: 'Chili Boost', weight: [18, 16, 14, 12, 10, 8, 6, 4], color: '#ff3838', icon: '🌶' },
  { id: 1, name: 'Sambal Rocket', weight: [15, 14, 13, 11, 9, 7, 5, 3], color: '#ff6b3d', icon: '🚀' },
  { id: 2, name: 'Coconut Shield', weight: [12, 13, 14, 15, 16, 17, 18, 19], color: '#8b6f47', icon: '🥥' },
  { id: 3, name: 'Durian Drop', weight: [10, 11, 12, 13, 14, 15, 16, 17], color: '#4ec53d', icon: '🍈' },
  { id: 4, name: 'Starfruit Surge', weight: [4, 5, 6, 7, 8, 9, 10, 11], color: '#ffeaa7', icon: '⭐' },
  { id: 5, name: 'Rain Potion', weight: [5, 6, 7, 8, 9, 10, 11, 12], color: '#74b9ff', icon: '💧' },
];

const TRACKS = [
  {
    id: 0,
    name: 'Volcano Sambal',
    timeOfDay: 'noon',
    skyColor: '#87ceeb',
    horizonColor: '#ffeaa7',
    roadColor: '#3d3d3d',
    kerbLight: '#fff8dc',
    kerbDark: '#8b4513',
    grassColor: '#2d7d2d',
    grassDark: '#1a5c1a',
    fogColor: '#ff8c00',
    ambientLight: 1.0,
    curves: [],
    hills: [],
    scenery: [],
    segmentColors: [],
  },
  {
    id: 1,
    name: 'Rice Terrace',
    timeOfDay: 'dusk',
    skyColor: '#ff6b35',
    horizonColor: '#ffd93d',
    roadColor: '#5d4e37',
    kerbLight: '#fffdd0',
    kerbDark: '#8b7355',
    grassColor: '#3a7d3a',
    grassDark: '#265c26',
    fogColor: '#ff8c42',
    ambientLight: 0.75,
    curves: [],
    hills: [],
    scenery: [],
    segmentColors: [],
  },
  {
    id: 2,
    name: 'Neon Harbor',
    timeOfDay: 'night',
    skyColor: '#0d1b3a',
    horizonColor: '#1a3c6e',
    roadColor: '#1a1a2e',
    kerbLight: '#00ffff',
    kerbDark: '#ff00ff',
    grassColor: '#0f3460',
    grassDark: '#0a1f44',
    fogColor: '#ff00ff',
    ambientLight: 0.45,
    curves: [],
    hills: [],
    scenery: [],
    segmentColors: [],
  },
];

function buildTrack(id) {
  const t = TRACKS[id];
  const segs = [];
  const totalSegs = 520;
  const isLoop = true;

  for (let i = 0; i < totalSegs; i++) {
    const pct = i / totalSegs;
    let curve = 0, hill = 0;
    let scenery = 0;
    let colorShift = 0;

    if (id === 0) {
      // Volcano Sambal - wide volcanic loops, steep climbs, lava cracks
      if (pct < 0.15) { curve = 0; hill = 0; }
      else if (pct < 0.28) { curve = 3.2; hill = 120; }
      else if (pct < 0.42) { curve = -2.5; hill = -80; }
      else if (pct < 0.55) { curve = 4.0; hill = 200; }
      else if (pct < 0.68) { curve = -3.0; hill = -100; }
      else if (pct < 0.82) { curve = 2.8; hill = 50; }
      else { curve = -1.5; hill = -30; }
      if (i % 40 === 0) scenery = 1; // lava vents
      else if (i % 35 === 0) scenery = 2; // volcano rocks
      colorShift = Math.sin(pct * Math.PI * 4) * 0.15;
    } else if (id === 1) {
      // Rice Terrace - terraced S-curves, gentle rises, water reflections
      if (pct < 0.12) { curve = 0; hill = 0; }
      else if (pct < 0.25) { curve = -2.2; hill = 60; }
      else if (pct < 0.38) { curve = 2.8; hill = 100; }
      else if (pct < 0.52) { curve = -3.5; hill = -40; }
      else if (pct < 0.65) { curve = 3.0; hill = 140; }
      else if (pct < 0.78) { curve = -2.5; hill = -60; }
      else { curve = 1.8; hill = 20; }
      if (i % 30 === 0) scenery = 3; // rice paddy
      else if (i % 45 === 0) scenery = 4; // terrace wall
      else if (i % 50 === 0) scenery = 5; // lantern
      colorShift = Math.sin(pct * Math.PI * 3) * 0.1;
    } else {
      // Neon Harbor - tight hairpins, sea-level straights, glowing billboards
      if (pct < 0.1) { curve = 0; hill = 0; }
      else if (pct < 0.22) { curve = -4.5; hill = 0; }
      else if (pct < 0.34) { curve = 4.0; hill = -20; }
      else if (pct < 0.46) { curve = 0; hill = 0; }
      else if (pct < 0.58) { curve = 4.8; hill = 30; }
      else if (pct < 0.7) { curve = -4.2; hill = -30; }
      else if (pct < 0.82) { curve = 0; hill = 0; }
      else { curve = -3.5; hill = 10; }
      if (i % 25 === 0) scenery = 6; // neon billboard
      else if (i % 35 === 0) scenery = 7; // lamp post
      else if (i % 40 === 0) scenery = 8; // container
      colorShift = Math.sin(pct * Math.PI * 5) * 0.2;
    }

    t.curves.push(curve);
    t.hills.push(hill);
    t.scenery.push(scenery);
    t.segmentColors.push(colorShift);

    segs.push({
      index: i,
      curve,
      hill,
      scenery,
      colorShift,
      length: CFG.SEG_LEN,
    });
  }

  t.segments = segs;
  t.totalLength = segs.length * CFG.SEG_LEN;
  return t;
}

TRACKS.forEach((_, i) => buildTrack(i));

function getSegment(track, n) {
  const idx = ((n % track.segments.length) + track.segments.length) % track.segments.length;
  return track.segments[idx];
}

function project3D(x, y, z, camX, camY, camZ, camDepth) {
  const scale = camDepth / (z - camZ);
  const screenX = (x - camX) * scale * CFG.CANVAS_W / 2 + CFG.CANVAS_W / 2;
  const screenY = (y - camY) * scale * CFG.CANVAS_W / 2 + CFG.CANVAS_H / 2;
  return { x: screenX, y: screenY, scale };
}

function interpolate(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerpAngle(a, b, t) {
  let diff = b - a;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return a + diff * t;
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min, max) {
  return Math.random() * (max - min) + min;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return function() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function weightedRandomItem(weights, rng = Math.random) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

function formatTime(ms) {
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const cs = Math.floor((ms % 1000) / 10);
  return `${m}:${s.toString().padStart(2, '0')}.${cs.toString().padStart(2, '0')}`;
}
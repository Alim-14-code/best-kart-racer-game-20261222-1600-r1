// SAMBAL GP - items-weapons.js
// Global items, roulette, pickup, useItem, update, draw

const ITEM_DEFS = [
  { id: 0, name: 'Chili Boost', color: '#ff3838', icon: '🌶', duration: 1800, speedMult: 1.35 },
  { id: 1, name: 'Sambal Rocket', color: '#ff6b3d', icon: '🚀', speed: 520, turn: 0.022, life: 4000 },
  { id: 2, name: 'Coconut Shield', color: '#8b6f47', icon: '🥥', hitCooldown: 500 },
  { id: 3, name: 'Durian Drop', color: '#4ec53d', icon: '🍈', hazardLife: 4000 },
  { id: 4, name: 'Starfruit Surge', color: '#ffeaa7', icon: '⭐', duration: 5000 },
  { id: 5, name: 'Rain Potion', color: '#74b9ff', icon: '💧', duration: 7000, speedMult: 0.6 },
];

const ITEM_BOX_DIST = 800;
const ITEM_BOX_RESPAWN = 12000;

let items = [];
let itemBoxes = [];
let projectiles = [];
let hazards = [];
let timers = [];

function useItem(player, item) {
  switch (item.id) {
    case 0: // Chili Boost
      player.speedMult = item.speedMult;
      player.chiliTimer = item.duration;
      break;
    case 1: // Sambal Rocket
      const rocket = {
        id: Date.now(),
        owner: player.id,
        x: player.x,
        y: player.y,
        dx: Math.cos(player.angle) * item.speed,
        dy: Math.sin(player.angle) * item.speed,
        turn: item.turn,
        life: item.life,
        active: true
      };
      projectiles.push(rocket);
      break;
    case 2: // Coconut Shield
      player.shieldActive = true;
      player.shieldTimer = item.hitCooldown;
      break;
    case 3: // Durian Drop
      const hazard = {
        id: Date.now(),
        x: player.x + Math.cos(player.angle) * 200,
        y: player.y + Math.sin(player.angle) * 200,
        dx: Math.cos(player.angle) * 100,
        dy: Math.sin(player.angle) * 100,
        life: item.hazardLife,
        active: true
      };
      hazards.push(hazard);
      break;
    case 4: // Starfruit Surge
      player.speedMult = item.speedMult;
      player.starfruitTimer = item.duration;
      break;
    case 5: // Rain Potion
      for (const other of players) {
        if (other.id !== player.id) {
          other.speedMult = item.speedMult;
          other.rainTimer = item.duration;
        }
      }
      break;
  }
}

function updateItems(deltaTime) {
  // Update projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.x += p.dx * deltaTime;
    p.y += p.dy * deltaTime;
    p.life -= deltaTime * 1000;
    if (p.life <= 0) {
      projectiles.splice(i, 1);
      continue;
    }
    // Check collisions with players
    for (const player of players) {
      const dist = Math.hypot(p.x - player.x, p.y - player.y);
      if (dist < 30) {
        useItem(player, ITEM_TYPES[p.id]);
        projectiles.splice(i, 1);
        break;
      }
    }
  }

  // Update hazards
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.x += h.dx * deltaTime;
    h.y += h.dy * deltaTime;
    h.life -= deltaTime * 1000;
    if (h.life <= 0) {
      hazards.splice(i, 1);
      continue;
    }
    // Check collisions with players
    for (const player of players) {
      const dist = Math.hypot(h.x - player.x, h.y - player.y);
      if (dist < 30) {
        // Apply hazard effect based on type
        switch (hazard.id) {
          case 3: // Durian Drop
            player.speed = 0;
            player.driftTimer = 400;
            break;
        }
        hazards.splice(i, 1);
        break;
      }
    }
  }

  // Update timers
  for (const t of timers) {
    t.remaining -= deltaTime;
    if (t.remaining <= 0) {
      // Apply timer effect
      switch (t.id) {
        case 'chili': // handled in useItem
        case 'starfruit':
          t.remaining = 0;
          break;
        case 'rain':
          for (const player of players) {
            if (player.id !== t.owner) {
              player.speedMult = t.speedMult;
            }
          }
          break;
      }
      timers = timers.filter(x => x.id !== t.id);
    }
  }

  // Spawn item boxes
  if (Math.random() < 0.001) {
    const box = {
      id: Date.now(),
      x: Math.random() * CFG.ROAD_W - CFG.ROAD_W / 2,
      y: Math.random() * CFG.CANVAS_H * 0.3 + CFG.CANVAS_H * 0.35,
      collected: false
    };
    itemBoxes.push(box);
  }

  // Update item boxes
  for (let i = itemBoxes.length - 1; i >= 0; i--) {
    const box = itemBoxes[i];
    if (box.collected) {
      itemBoxes.splice(i, 1);
      continue;
    }
    // Simple collision check with player
    for (const player of players) {
      const dist = Math.hypot(box.x - player.x, box.y - player.y);
      if (dist < 50) {
        // Pick random item based on race position weighting
        const position = players.indexOf(player) + 1;
        const weights = ITEM_DEFS.map(item => item.weight[position - 1] || 0);
        const itemId = pickWeightedItem(weights);
        const item = ITEM_DEFS[itemId];
        useItem(player, item);
        box.collected = true;
        itemBoxes[i] = box;
        break;
      }
    }
  }
}

// Draw functions
function drawItems(ctx) {
  // Draw item boxes
  for (const box of itemBoxes) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(box.x, box.y, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw active projectiles
  for (const p of projectiles) {
    ctx.fillStyle = p.color || '#ff6b3d';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw hazards
  for (const h of hazards) {
    ctx.fillStyle = h.color || '#4ec53d';
    ctx.beginPath();
    ctx.arc(h.x, h.y, 15, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Weighted random item selection based on race position
function pickWeightedItem(weights, rng = Math.random) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

// Global players array expected to be defined elsewhere
let players = [];

// Initialize
function init() {
  // Clear existing items
  items = [];
  itemBoxes = [];
  projectiles = [];
  hazards = [];
  timers = [];
}

// Export functions
// Keep this legacy API available without turning the script into an ES module.
if (typeof window !== 'undefined') {
  window.ItemsWeapons = { init, useItem, updateItems, drawItems, pickWeightedItem };
}
class Physics {
  constructor() {
    this.karts = [];
    this.raceState = {
      karts: 8,
      playerPosition: 8,
      lapsCompleted: 3,
      totalLaps: 3,
      championshipPoints: [15, 12, 10, 8, 6, 4, 2, 1],
      particles: []
    };
  }

  createRace() {
    this.karts = Array.from({ length: this.raceState.karts }, (_, i) => ({
      id: i + 1,
      position: i + 1,
      speed: 0,
      acceleration: 0,
      braking: 0,
      steering: 0,
      centrifugalForce: 0,
      offroad: false,
      drifting: false,
      turbo: false,
      spinOut: false,
      lap: 1,
      points: this.raceState.championshipPoints[i] || 0
    }));

    this.raceState.playerPosition = this.karts.findIndex(k => k.id === 1);
    this.raceState.lapsCompleted = 0;
    this.raceState.particles = [];

    // Initialize race standings
    this.updateStandings();
  }

  updateStandings() {
    // Sort karts by position (1st to 8th)
    this.karts.sort((a, b) => a.position - b.position);
    
    // Update championship points based on position
    this.karts.forEach((kart, index) => {
      kart.points = this.raceState.championshipPoints[index] || 0;
    });
  }

  updatePlayerPhysics(accel, brake, steer, centrifugal, offroad) {
    const playerKart = this.karts[this.raceState.playerPosition];
    
    playerKart.acceleration = accel;
    playerKart.braking = brake;
    playerKart.steering = steer;
    playerKart.centrifugalForce = centrifugal;
    playerKart.offroad = offroad;
    
    // Apply physics
    if (playerKart.acceleration > 0) {
      playerKart.speed += 0.5 * playerKart.acceleration;
    }
    
    if (playerKart.braking > 0) {
      playerKart.speed -= 0.3 * playerKart.braking;
      if (playerKart.speed < 0) playerKart.speed = 0;
    }
    
    // Steering logic
    playerKart.position += playerKart.speed * (1 + Math.abs(steer) * 0.1);
    
    // Centrifugal force and offroad effects
    if (centrifugal > 0.5 || offroad) {
      playerKart.speed -= 0.2;
      playerKart.spinOut = true;
    }
    
    // Drift mini-turbo
    if (playerKart.drifting && playerKart.speed > 5) {
      playerKart.speed += 2;
    }
  }

  updateAI() {
    this.karts.forEach((kart, index) => {
      if (kart.id === 1) return; // Skip player
      
      // Rubber-band AI: adjust speed to stay competitive
      const targetSpeed = 8 + Math.random() * 2;
      kart.acceleration = (targetSpeed - kart.speed) * 0.1;
      
      // Brake curves for corners
      if (index % 2 === 0) { // Even positions take wider lines
        kart.braking = Math.random() * 0.5;
      } else { // Odd positions take tighter lines
        kart.braking = Math.random() * 0.8;
      }
      
      // Steer toward center of track
      kart.steering = (0.5 - kart.position / this.raceState.karts) * 2;
      
      // Apply centrifugal force on curves
      kart.centrifugalForce = Math.abs(Math.sin(index * 0.5)) * 0.5;
      
      // Offroad penalties
      if (Math.random() < 0.1) {
        kart.offroad = true;
        kart.speed -= 1;
      }
    });
  }

  checkCollisions() {
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const k1 = this.karts[i];
        const k2 = this.karts[j];
        
        // Simple collision detection (distance-based)
        const distance = Math.abs(k1.position - k2.position);
        if (distance < 1.5) {
          // Both karts spin out
          k1.spinOut = true;
          k2.spinOut = true;
          k1.speed -= 2;
          k2.speed -= 2;
        }
      }
    }
  }

  advanceLap() {
    this.raceState.lapsCompleted++;
    
    if (this.raceState.lapsCompleted >= this.raceState.totalLaps) {
      this.raceState.lapsCompleted = 0;
      this.raceState.playerPosition = this.karts.findIndex(k => k.id === 1);
      this.updateStandings();
    }
  }

  render() {
    // Render game state for browser
    const state = {
      karts: this.karts.map(kart => ({
        id: kart.id,
        position: kart.position,
        speed: kart.speed,
        acceleration: kart.acceleration,
        braking: kart.braking,
        steering: kart.steering,
        centrifugalForce: kart.centrifugalForce,
        offroad: kart.offroad,
        drifting: kart.drifting,
        turbo: kart.turbo,
        spinOut: kart.spinOut,
        lap: kart.lap
      })),
      playerPosition: this.raceState.playerPosition,
      lapsCompleted: this.raceState.lapsCompleted,
      totalLaps: this.raceState.totalLaps,
      championshipPoints: this.raceState.championshipPoints,
      particles: this.raceState.particles
    };
    
    // Return state for UI rendering
    return state;
  }

  addParticle(type, x, y) {
    this.raceState.particles.push({
      type,
      x,
      y,
      life: 1.0
    });
  }

  updateParticles(deltaTime) {
    this.raceState.particles = this.raceState.particles.filter(p => {
      p.life -= deltaTime * 0.1;
      return p.life > 0;
    });
  }
}

// Export for browser use
if (typeof window !== 'undefined') {
  window.Physics = Physics;
}

// SAMBAL GP kart game - Physics engine
// Global Physics instance
const physics = new Physics();

// Initialize race
physics.createRace();

// Example usage:
// physics.updatePlayerPhysics(0.8, 0.2, 0.5, 0.3, false);
// physics.updateAI();
// physics.checkCollisions();
// physics.advanceLap();
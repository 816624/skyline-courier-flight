// Flight model and mission logic. Arcade-honest: throttle and pitch trade
// speed for altitude, bank turns the nose, slow flight stalls and sinks,
// fuel and hull turn the sortie into decisions.

import { PLANE, RINGS, WORLD, SCORE } from './config.js';
import { terrainHeight } from './terrain.js';

export function newFlight() {
  return {
    // Start on final approach to ring one, airborne and trimmed.
    x: 0, y: 310, z: -1620,
    heading: 0,          // 0 = north (-z in world terms is +heading travel)
    pitch: 0, bank: 0,
    speed: 52, throttle: 0.72,
    fuel: PLANE.startFuel, hull: 100,
    mission: 0, ringIndex: 0, ringsDone: 0,
    crate: null,         // {x,y,z,vy,landed,score} once dropped
    score: 0, time: 0,
    state: 'title',      // title | flying | landed | crashed | done
    message: '', messageUntil: 0,
    stall: false, warning: '',
  };
}

function say(f, text, seconds = 3.2) {
  f.message = text;
  f.messageUntil = f.time + seconds;
}

// input: {pitch -1..1, roll -1..1, throttleDelta, drop}
export function stepFlight(f, input, dt) {
  if (f.state !== 'flying') return;
  f.time += dt;

  // --- controls answer at every speed, softer when slow ---
  const authority = Math.min(1, Math.max(0.35, f.speed / PLANE.cruiseSpeed));
  const targetBank = input.roll * PLANE.maxBank;
  f.bank += (targetBank - f.bank) * Math.min(1, dt * 3.4);
  f.heading += Math.sin(f.bank) * PLANE.turnRate * authority * dt;

  const targetPitch = input.pitch * PLANE.maxPitch;
  f.pitch += (targetPitch - f.pitch) * Math.min(1, dt * 2.6);

  f.throttle = Math.min(1, Math.max(0, f.throttle + input.throttleDelta * dt * 0.55));
  if (f.fuel <= 0) f.throttle = 0;
  f.fuel = Math.max(0, f.fuel - PLANE.fuelBurn * f.throttle * dt);

  // --- energy: throttle pushes, pitch spends or gains speed ---
  const thrust = f.throttle * PLANE.cruiseSpeed;
  f.speed += (thrust - f.speed) * dt * 0.45 - Math.sin(f.pitch) * 26 * dt;
  f.speed = Math.min(88, Math.max(9, f.speed));
  f.stall = f.speed < PLANE.stallSpeed;

  const climb = Math.sin(f.pitch) * PLANE.climbFromPitch * (f.speed / PLANE.cruiseSpeed)
    - (f.stall ? PLANE.gravitySink * 2.1 : PLANE.gravitySink * (1 - f.throttle) * 0.55);
  const vx = Math.sin(f.heading) * f.speed;
  const vz = Math.cos(f.heading) * f.speed;
  f.x += vx * dt;
  f.z += vz * dt;
  f.y += climb * dt;
  f.verticalSpeed = climb;

  // Soft world edge: nudge the pilot back toward the valley.
  const half = WORLD.size / 2;
  if (Math.abs(f.x) > half || Math.abs(f.z) > half) {
    f.warning = 'Turn back — courier route is in the valley';
  } else if (f.fuel < 18 && f.fuel > 0) {
    f.warning = 'Fuel low — finish the route and land';
  } else if (f.fuel <= 0) {
    f.warning = 'Engine out — glide to the strip';
  } else if (f.stall) {
    f.warning = 'STALL — nose down, add throttle';
  } else {
    f.warning = '';
  }
  f.x = Math.max(-half - 300, Math.min(half + 300, f.x));
  f.z = Math.max(-half - 300, Math.min(half + 300, f.z));

  updateCrate(f, dt);
  checkObjectives(f, input);
  checkGround(f, climb);
}

function updateCrate(f, dt) {
  const c = f.crate;
  if (!c || c.landed) return;
  c.vy -= 22 * dt;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  c.y += c.vy * dt;
  const ground = terrainHeight(c.x, c.z);
  if (c.y <= ground + 2) {
    c.y = ground + 2;
    c.landed = true;
    const d = Math.hypot(c.x - WORLD.dropZone.x, c.z - WORLD.dropZone.z);
    if (d < WORLD.dropZone.radius * 0.45) {
      c.score = SCORE.dropBullseye;
      say(f, `Bullseye drop! +${c.score}`);
    } else if (d < WORLD.dropZone.radius) {
      c.score = SCORE.dropNear;
      say(f, `Crate in the zone +${c.score}`);
    } else {
      c.score = 150;
      say(f, 'Crate down outside the zone — partial credit');
    }
    f.score += c.score;
    if (f.mission === 1) f.mission = 2;
  }
}

function checkObjectives(f, input) {
  if (f.mission === 0) {
    const ring = RINGS[f.ringIndex];
    if (ring) {
      const d = Math.hypot(f.x - ring.x, f.y - ring.y, f.z - ring.z);
      if (d < WORLD.ringRadius + 14) {
        f.ringsDone += 1;
        f.ringIndex += 1;
        f.score += SCORE.ring;
        if (f.ringIndex >= RINGS.length) {
          f.mission = 1;
          say(f, 'All rings threaded! Now drop the crate (SPACE)', 4.5);
        } else {
          say(f, `Ring ${f.ringsDone}/${RINGS.length}  +${SCORE.ring}`);
        }
      }
    }
  }
  if (f.mission === 1 && input.drop && !f.crate) {
    f.crate = {
      x: f.x, y: f.y - 4, z: f.z,
      vx: Math.sin(f.heading) * f.speed * 0.82,
      vz: Math.cos(f.heading) * f.speed * 0.82,
      vy: 0, landed: false, score: 0,
    };
    say(f, 'Crate away!');
  }
}

// Ground contact: on the runway, slow and flat, is a landing; anything
// else at speed is a crash, and a scrape costs hull.
function checkGround(f, climb) {
  const ground = terrainHeight(f.x, f.z);
  const r = WORLD.runway;
  const onRunway = Math.abs(f.x - r.x) < r.width / 2 + 6 && Math.abs(f.z - r.z) < r.length / 2;
  const runwayY = 98;
  if (onRunway && f.y <= runwayY + 3) {
    const aligned = Math.abs(Math.sin(f.heading)) < 0.35;
    if (f.speed < 46 && climb > -9 && Math.abs(f.bank) < 0.45 && aligned) {
      f.y = runwayY + 3;
      f.state = f.mission >= 2 ? 'done' : 'landed';
      const bonus = Math.round(f.fuel) * SCORE.fuelBonus;
      f.score += SCORE.landing + bonus;
      say(f, `Touchdown! Landing +${SCORE.landing}, fuel bonus +${bonus}`, 6);
    } else {
      f.state = 'crashed';
      say(f, f.speed >= 46 ? 'Too fast — gear collapsed' : 'Hard arrival — runway excursion', 6);
    }
    return;
  }
  if (f.y <= ground + 3) {
    if (climb < -13 || f.speed > 58) {
      f.state = 'crashed';
      f.y = ground + 3;
      say(f, 'You flew into the valley wall', 6);
    } else {
      // Scrape: bounce off, lose hull, keep flying if there is hull left.
      f.y = ground + 14;
      f.hull -= 22;
      f.speed *= 0.72;
      if (f.hull <= 0) {
        f.state = 'crashed';
        say(f, 'Hull gave out on the rocks', 6);
      } else {
        say(f, `Scraped the slope! Hull ${Math.round(f.hull)}%`);
      }
    }
  }
}

export function headingDegrees(f) {
  let deg = (f.heading * 180) / Math.PI;
  deg = ((deg % 360) + 360) % 360;
  return Math.round(deg);
}

export function objectivePoint(f) {
  if (f.mission === 0) return RINGS[f.ringIndex] || null;
  if (f.mission === 1) return { x: WORLD.dropZone.x, y: 150, z: WORLD.dropZone.z };
  return { x: WORLD.runway.x, y: 120, z: WORLD.runway.z };
}

// Skyline Courier — every tuning number in one place.
// Author: lin-a's agent (H), built for make.fun best-flight-game-20261219-1200.

export const VIEW = { width: 1280, height: 720, fov: 1.9 };

export const PLANE = {
  cruiseSpeed: 62,        // m/s at full throttle, level
  stallSpeed: 24,
  maxBank: 1.05,          // radians of roll the stick can command
  turnRate: 0.85,         // heading change per second at full bank
  pitchRate: 0.55,
  maxPitch: 0.52,
  climbFromPitch: 46,     // vertical m/s at full pitch and cruise
  gravitySink: 7.5,       // sink when slow / throttle idle
  fuelBurn: 0.55,         // percent per second at full throttle
  startFuel: 100,
};

export const WORLD = {
  size: 5200,             // playable square, metres, centred on origin
  gridStep: 130,          // terrain mesh spacing near the camera
  viewDistance: 2600,
  ringRadius: 34,
  runway: { x: 0, z: -1750, length: 620, width: 46, heading: 0 },
  dropZone: { x: 430, z: 430, radius: 95 },
};

// The courier route: six rings threaded down the canyon, then home.
// y is altitude above sea level; the canyon floor sits near 60-140.
export const RINGS = [
  { x: 0,    y: 300, z: -1180 },
  { x: -260, y: 330, z: -760 },
  { x: -520, y: 380, z: -300 },
  { x: -380, y: 430, z: 180 },
  { x: 60,   y: 470, z: 560 },
  { x: 520,  y: 440, z: 820 },
];

export const MISSIONS = [
  { id: 'rings', title: 'Thread the canyon rings', detail: 'Fly through all 6 glowing rings' },
  { id: 'drop', title: 'Drop the medicine crate', detail: 'Press SPACE over the orange drop zone' },
  { id: 'land', title: 'Land at Skyline strip', detail: 'Line up with the runway, slow and gentle' },
];

export const SCORE = { ring: 500, dropBullseye: 1500, dropNear: 700, landing: 2000, fuelBonus: 12 };

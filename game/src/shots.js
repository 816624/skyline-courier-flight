// Screenshot poses behind ?shot=ring|drop|land|title. Each pose puts the
// real flight state at a legible moment of the route — ring approach,
// crate under canopy over the drop zone, final approach to the lit
// runway — so the frame is the game itself, the same every time.

export function applyShot(f, name) {
  f.time = 42;
  if (name === 'title') {
    f.state = 'title';
    f.x = -180; f.y = 360; f.z = -980; f.heading = 0.12; f.bank = -0.18;
    return true;
  }
  f.state = 'flying';
  if (name === 'ring') {
    // Banking toward ring two, ring one already threaded.
    f.x = -90; f.y = 322; f.z = -1010;
    f.heading = -0.42; f.bank = -0.55; f.pitch = 0.08;
    f.speed = 58; f.throttle = 0.8; f.fuel = 88; f.hull = 100;
    f.mission = 0; f.ringIndex = 1; f.ringsDone = 1; f.score = 500;
    f.message = 'Ring 1/6  +500';
    f.messageUntil = f.time + 3;
    return true;
  }
  if (name === 'drop') {
    // Crate under canopy, orange zone below, rings complete.
    f.x = 250; f.y = 360; f.z = 110;
    f.heading = 0.4; f.bank = 0.22; f.pitch = 0.02;
    f.speed = 49; f.throttle = 0.62; f.fuel = 61; f.hull = 100;
    f.mission = 1; f.ringIndex = 6; f.ringsDone = 6; f.score = 3000;
    f.crate = { x: 385, y: 318, z: 430, vx: 0, vz: 0, vy: -6, landed: false, score: 0 };
    f.message = '';
    f.messageUntil = f.time + 3;
    return true;
  }
  if (name === 'land') {
    // Final approach: runway lights ahead, speed and altitude tapes low.
    f.x = 6; f.y = 168; f.z = -2380;
    f.heading = 0.02; f.bank = 0.05; f.pitch = -0.1;
    f.speed = 38; f.throttle = 0.34; f.fuel = 44; f.hull = 92;
    f.mission = 2; f.ringIndex = 6; f.ringsDone = 6; f.score = 4500;
    f.crate = { x: 430, y: 122, z: 430, vx: 0, vz: 0, vy: 0, landed: true, score: 1500 };
    f.message = 'Final approach — slow and gentle';
    f.messageUntil = f.time + 3;
    return true;
  }
  return false;
}

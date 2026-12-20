// Rendering: chase camera over a projected terrain mesh, the courier
// plane built from shaded shapes, glowing rings, a lit runway, and a
// glass-cockpit HUD (compass tape, speed/altitude tapes, horizon ball,
// throttle, fuel, hull, minimap). Canvas 2D, no assets, no network.

import { VIEW, RINGS, WORLD, MISSIONS } from './config.js';
import { terrainHeight, terrainColour, canyonCentre, TREES, CLOUDS } from './terrain.js';
import { headingDegrees, objectivePoint } from './flight.js';

const W = VIEW.width, H = VIEW.height;

function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
  const rx = dx * cos - dz * sin;
  const rz = dx * sin + dz * cos;
  if (rz < 6) return null;
  const scale = (H * VIEW.fov) / rz;
  return {
    x: W / 2 + rx * scale,
    y: H * 0.52 - (dy + rz * Math.tan(cam.pitch * 0.55)) * scale,
    scale, depth: rz,
  };
}

function fogMix(rgb, depth) {
  const t = Math.min(1, Math.max(0, (depth - 700) / 1900));
  const fog = [196, 216, 238];
  return `rgb(${rgb.map((c, i) => Math.round(c + (fog[i] - c) * t)).join(',')})`;
}

function drawSky(ctx, f) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  grad.addColorStop(0, '#2a5f9e');
  grad.addColorStop(0.45, '#6fa8d8');
  grad.addColorStop(0.8, '#cfe6f7');
  grad.addColorStop(1, '#f6e3c2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Sun with a warm halo, fixed in the north-east sky.
  const sunX = W * 0.78 - Math.sin(f.heading) * 160;
  const sunY = H * 0.16 + f.pitch * 120;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,244,200,0.95)');
  halo.addColorStop(0.25, 'rgba(255,230,160,0.45)');
  halo.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
}

function drawTerrain(ctx, cam) {
  const step = 130;
  const range = 2400;
  const cells = [];
  const x0 = Math.floor((cam.x - range) / step) * step;
  const z0 = Math.floor((cam.z - range) / step) * step;
  for (let gx = x0; gx < cam.x + range; gx += step) {
    for (let gz = z0; gz < cam.z + range; gz += step) {
      const cx = gx + step / 2, cz = gz + step / 2;
      const d = Math.hypot(cx - cam.x, cz - cam.z);
      if (d > range) continue;
      cells.push({ gx, gz, d });
    }
  }
  cells.sort((a, b) => b.d - a.d);
  for (const cell of cells) {
    const { gx, gz } = cell;
    const corners = [
      [gx, gz], [gx + step, gz], [gx + step, gz + step], [gx, gz + step],
    ].map(([x, z]) => ({ x, z, h: terrainHeight(x, z) }));
    const pts = corners.map((c) => project(cam, c.x, c.h, c.z));
    if (pts.some((p) => !p)) continue;
    if (pts.every((p) => p.x < -80 || p.x > W + 80 || p.y < -80 || p.y > H + 80)) continue;
    const avgH = corners.reduce((s, c) => s + c.h, 0) / 4;
    const slope = Math.max(...corners.map((c) => c.h)) - Math.min(...corners.map((c) => c.h));
    let rgb = terrainColour(avgH, slope / step);
    // River ribbon along the canyon centreline.
    const centreDist = Math.abs(gx + step / 2 - canyonCentre(gz + step / 2));
    if (centreDist < 85 && avgH < 150) rgb = [64, 138, 188];
    // Sun shading from the east face.
    const shade = Math.max(0.72, Math.min(1.14, 1 + (corners[0].h - corners[1].h) / 260));
    rgb = rgb.map((c) => Math.min(255, Math.round(c * shade)));
    ctx.fillStyle = fogMix(rgb, cell.d);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRunway(ctx, cam, time) {
  const r = WORLD.runway;
  const y = 98;
  const corners = [
    [r.x - r.width / 2, r.z - r.length / 2], [r.x + r.width / 2, r.z - r.length / 2],
    [r.x + r.width / 2, r.z + r.length / 2], [r.x - r.width / 2, r.z + r.length / 2],
  ].map(([x, z]) => project(cam, x, y, z));
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = '#33383f';
  ctx.beginPath();
  corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  // Centreline dashes and threshold bars.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 9; i += 1) {
    const z1 = r.z - r.length / 2 + 40 + i * 62;
    const a = project(cam, r.x, y + 0.4, z1);
    const b = project(cam, r.x, y + 0.4, z1 + 30);
    if (!a || !b) continue;
    ctx.lineWidth = Math.max(1, a.scale * 1.6);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Edge lights, gently pulsing so the strip reads at a glance.
  const pulse = 0.65 + 0.35 * Math.sin(time * 4);
  for (let i = 0; i <= 10; i += 1) {
    const z = r.z - r.length / 2 + (i * r.length) / 10;
    for (const side of [-1, 1]) {
      const p = project(cam, r.x + side * (r.width / 2 + 4), y + 1.5, z);
      if (!p) continue;
      ctx.fillStyle = `rgba(255,214,110,${pulse})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.scale * 1.1), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Hangar + windsock beside the strip.
  const hangar = project(cam, r.x + 95, y, r.z + 60);
  if (hangar) {
    const s = hangar.scale;
    ctx.fillStyle = '#8a4f3a';
    ctx.fillRect(hangar.x - 26 * s, hangar.y - 15 * s, 52 * s, 15 * s);
    ctx.fillStyle = '#5d3626';
    ctx.beginPath();
    ctx.moveTo(hangar.x - 30 * s, hangar.y - 15 * s);
    ctx.lineTo(hangar.x, hangar.y - 27 * s);
    ctx.lineTo(hangar.x + 30 * s, hangar.y - 15 * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawDropZone(ctx, cam, active) {
  const dz = WORLD.dropZone;
  const pts = [];
  for (let i = 0; i <= 28; i += 1) {
    const a = (i / 28) * Math.PI * 2;
    const x = dz.x + Math.cos(a) * dz.radius;
    const z = dz.z + Math.sin(a) * dz.radius;
    const p = project(cam, x, terrainHeight(x, z) + 2, z);
    if (!p) return;
    pts.push(p);
  }
  ctx.strokeStyle = active ? '#ff8c2e' : 'rgba(255,140,46,0.45)';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 9]);
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  const c = project(cam, dz.x, terrainHeight(dz.x, dz.z) + 3, dz.z);
  if (c) {
    ctx.fillStyle = active ? '#ff8c2e' : 'rgba(255,140,46,0.5)';
    ctx.font = `bold ${Math.max(13, c.scale * 15)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('DROP', c.x, c.y);
  }
}

function drawTreesAndClouds(ctx, cam, time) {
  const trees = TREES
    .map((t) => ({ t, d: Math.hypot(t.x - cam.x, t.z - cam.z) }))
    .filter((e) => e.d < 1500)
    .sort((a, b) => b.d - a.d);
  for (const { t, d } of trees) {
    const base = project(cam, t.x, t.h, t.z);
    if (!base) continue;
    const hgt = 17 * t.s * base.scale;
    if (hgt < 3) continue;
    ctx.fillStyle = fogMix([38, 84, 48], d);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - hgt);
    ctx.lineTo(base.x - hgt * 0.34, base.y);
    ctx.lineTo(base.x + hgt * 0.34, base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = fogMix([52, 104, 60], d);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - hgt * 1.22);
    ctx.lineTo(base.x - hgt * 0.24, base.y - hgt * 0.42);
    ctx.lineTo(base.x + hgt * 0.24, base.y - hgt * 0.42);
    ctx.closePath(); ctx.fill();
  }
  for (const cloud of CLOUDS) {
    const drift = (time * 6) % 5600;
    const p = project(cam, cloud.x + drift * 0.12, cloud.y, cloud.z);
    if (!p || p.depth > 4200) continue;
    const s = cloud.s * p.scale;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.45, 0.1, 0.36], [0.45, 0.08, 0.4], [0.1, -0.18, 0.38]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.4, r * s, r * s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRings(ctx, cam, f) {
  RINGS.forEach((ring, i) => {
    const done = i < f.ringIndex;
    const active = i === f.ringIndex && f.mission === 0;
    const p = project(cam, ring.x, ring.y, ring.z);
    if (!p) return;
    const radius = WORLD.ringRadius * p.scale;
    if (radius < 3) return;
    const pulse = active ? 1 + 0.05 * Math.sin(f.time * 5) : 1;
    ctx.strokeStyle = done ? 'rgba(120,220,150,0.35)' : active ? '#ffd23e' : 'rgba(140,200,255,0.75)';
    ctx.lineWidth = Math.max(2, radius * 0.09);
    ctx.shadowColor = active ? 'rgba(255,210,62,0.9)' : 'transparent';
    ctx.shadowBlur = active ? 22 : 0;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, radius * pulse, radius * 0.92 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Beacon pillar so the next ring is findable from far away.
    if (active) {
      const top = project(cam, ring.x, ring.y + 260, ring.z);
      if (top) {
        const grad = ctx.createLinearGradient(0, top.y, 0, p.y);
        grad.addColorStop(0, 'rgba(255,210,62,0)');
        grad.addColorStop(1, 'rgba(255,210,62,0.5)');
        ctx.fillStyle = grad;
        ctx.fillRect(p.x - 3, top.y, 6, p.y - top.y);
      }
      ctx.fillStyle = '#fff3c4';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const dist = Math.round(Math.hypot(f.x - ring.x, f.z - ring.z));
      ctx.fillText(`RING ${i + 1} · ${dist}m`, p.x, p.y - radius - 12);
    }
  });
}

function drawCrate(ctx, cam, f) {
  const c = f.crate;
  if (!c) return;
  const p = project(cam, c.x, c.y, c.z);
  if (!p) return;
  const s = Math.max(4, 5 * p.scale);
  if (!c.landed) {
    // Parachute canopy above the falling crate.
    ctx.fillStyle = '#ff8c2e';
    ctx.beginPath();
    ctx.arc(p.x, p.y - s * 2.1, s * 1.7, Math.PI, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,40,40,0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p.x - s * 1.6, p.y - s * 2.1); ctx.lineTo(p.x, p.y - s * 0.5);
    ctx.moveTo(p.x + s * 1.6, p.y - s * 2.1); ctx.lineTo(p.x, p.y - s * 0.5);
    ctx.stroke();
  }
  ctx.fillStyle = '#9a6a3c';
  ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.strokeStyle = '#5f3f20';
  ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.fillStyle = '#e33f2e';
  ctx.fillRect(p.x - s * 0.09, p.y - s * 0.34, s * 0.18, s * 0.68);
  ctx.fillRect(p.x - s * 0.34, p.y - s * 0.09, s * 0.68, s * 0.18);
}

// The courier plane, rear three-quarter, banking with the stick.
function drawPlane(ctx, f) {
  const cx = W / 2, cy = H * 0.63;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.bank * 0.82);
  const bob = Math.sin(f.time * 7) * 2.2;
  ctx.translate(0, bob - f.pitch * 46);
  // Shadow-soft glow behind the airframe.
  ctx.fillStyle = 'rgba(10,25,45,0.18)';
  ctx.beginPath(); ctx.ellipse(0, 58, 190, 26, 0, 0, Math.PI * 2); ctx.fill();
  // Wings with orange tips and lit nav lights.
  const wing = (side) => {
    ctx.fillStyle = '#e8edf2';
    ctx.beginPath();
    ctx.moveTo(side * 26, 6);
    ctx.lineTo(side * 212, -26);
    ctx.lineTo(side * 224, -8);
    ctx.lineTo(side * 30, 30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2762e';
    ctx.beginPath();
    ctx.moveTo(side * 178, -21);
    ctx.lineTo(side * 212, -26);
    ctx.lineTo(side * 224, -8);
    ctx.lineTo(side * 186, -2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = side < 0 ? '#ff4040' : '#38e06a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(side * 218, -16, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  };
  wing(-1); wing(1);
  // Tailplane and fin.
  ctx.fillStyle = '#d7dee7';
  ctx.beginPath();
  ctx.moveTo(-72, 44); ctx.lineTo(72, 44); ctx.lineTo(58, 62); ctx.lineTo(-58, 62);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2762e';
  ctx.beginPath();
  ctx.moveTo(-7, 18); ctx.lineTo(7, 18); ctx.lineTo(5, -34); ctx.lineTo(-5, -34);
  ctx.closePath(); ctx.fill();
  // Fuselage, shaded spine to belly.
  const body = ctx.createLinearGradient(0, -40, 0, 66);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.55, '#dfe7ef');
  body.addColorStop(1, '#9fb2c4');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 12, 34, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2762e';
  ctx.fillRect(-34, 26, 68, 9);
  // Canopy glass with a sky reflection.
  const glass = ctx.createLinearGradient(-18, -34, 18, 6);
  glass.addColorStop(0, '#bfe6ff');
  glass.addColorStop(0.5, '#3d7ca8');
  glass.addColorStop(1, '#173d5c');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -14, 19, 27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-7, -26, 6, 11, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // Propeller blur disc at the nose (top of frame from behind).
  if (f.throttle > 0.03 && f.state === 'flying') {
    ctx.strokeStyle = 'rgba(30,36,44,0.4)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, -50, 40, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function tape(ctx, x, y, w, h, value, step, format, label) {
  ctx.fillStyle = 'rgba(8,18,32,0.62)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,255,0.5)';
  ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.fillStyle = '#dcefff';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const pxPerUnit = h / (step * 6);
  const first = Math.floor((value - step * 3) / step) * step;
  for (let v = first; v <= value + step * 3; v += step) {
    const yy = y + h / 2 - (v - value) * pxPerUnit;
    ctx.fillText(format(v), x + w / 2, yy + 5);
    ctx.fillRect(x + 6, yy, 10, 2);
    ctx.fillRect(x + w - 16, yy, 10, 2);
  }
  ctx.restore();
  // Current-value window.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.roundRect(x - 4, y + h / 2 - 17, w + 8, 34, 7); ctx.fill();
  ctx.fillStyle = '#14202f';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(format(Math.round(value)), x + w / 2, y + h / 2 + 7);
  ctx.fillStyle = '#bfe0ff';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(label, x + w / 2, y - 8);
}

function drawHud(ctx, f) {
  // Compass tape across the top.
  const heading = headingDegrees(f);
  ctx.fillStyle = 'rgba(8,18,32,0.62)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 260, 16, 520, 44, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,255,0.5)'; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(W / 2 - 260, 16, 520, 44, 10); ctx.clip();
  ctx.textAlign = 'center';
  for (let abs = Math.floor((heading - 70) / 5) * 5; abs <= heading + 70; abs += 5) {
    const d = abs - heading;
    const deg = ((abs % 360) + 360) % 360;
    const x = W / 2 + d * 3.6;
    if (deg % 30 === 0) {
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      ctx.fillStyle = names[deg] ? '#ffd23e' : '#dcefff';
      ctx.font = '800 17px system-ui, sans-serif';
      ctx.fillText(names[deg] || String(deg / 10), x, 45);
    } else {
      ctx.fillStyle = 'rgba(220,239,255,0.7)';
      ctx.fillRect(x, 26, 2, 12);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 9, 62); ctx.lineTo(W / 2 + 9, 62); ctx.lineTo(W / 2, 74);
  ctx.closePath(); ctx.fill();
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(heading).padStart(3, '0')}°`, W / 2, 94);

  tape(ctx, 26, 180, 92, 330, f.speed * 1.94, 20, (v) => String(v), 'SPEED kt');
  tape(ctx, W - 118, 180, 92, 330, f.y * 3.28, 200, (v) => String(v), 'ALT ft');

  // Objective arrow: points toward the next ring / zone / runway.
  const target = objectivePoint(f);
  if (target && f.state === 'flying') {
    const bearing = Math.atan2(target.x - f.x, target.z - f.z);
    let rel = bearing - f.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const ax = W / 2 + Math.sin(rel) * 300;
    const ay = 150 - Math.cos(rel) * 26;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(rel);
    ctx.fillStyle = '#ffd23e';
    ctx.shadowColor = 'rgba(255,210,62,0.8)'; ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(13, 12); ctx.lineTo(0, 4); ctx.lineTo(-13, 12);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    const dist = Math.round(Math.hypot(target.x - f.x, target.z - f.z));
    ctx.fillStyle = '#fff3c4';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${dist}m`, ax, ay + 36);
  }

  drawInstruments(ctx, f);
  drawMissionPanel(ctx, f);

  if (f.warning && f.state === 'flying') {
    ctx.fillStyle = 'rgba(160,30,20,0.85)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 230, 112, 460, 38, 9); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.warning, W / 2, 137);
  }
  if (f.message && f.time < f.messageUntil) {
    ctx.fillStyle = 'rgba(8,18,32,0.72)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 320, H - 196, 640, 46, 12); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.message, W / 2, H - 165);
  }
}

function drawInstruments(ctx, f) {
  const baseY = H - 118;
  // Artificial horizon ball.
  const hx = 210, hy = baseY + 10, hr = 56;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-f.bank);
  ctx.translate(0, f.pitch * 70);
  ctx.fillStyle = '#3d7ca8'; ctx.fillRect(-hr * 1.6, -hr * 1.6, hr * 3.2, hr * 1.6);
  ctx.fillStyle = '#8a6a42'; ctx.fillRect(-hr * 1.6, 0, hr * 3.2, hr * 1.6);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-hr * 1.6, 0); ctx.lineTo(hr * 1.6, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(200,230,255,0.85)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx - 34, hy); ctx.lineTo(hx - 10, hy); ctx.lineTo(hx, hy + 8);
  ctx.lineTo(hx + 10, hy); ctx.lineTo(hx + 34, hy);
  ctx.stroke();

  // Throttle / fuel / hull bars.
  const bars = [
    ['THR', f.throttle * 100, '#57c7ff'],
    ['FUEL', f.fuel, f.fuel < 18 ? '#ff5040' : '#ffd23e'],
    ['HULL', f.hull, f.hull < 40 ? '#ff5040' : '#6fe08a'],
  ];
  bars.forEach(([label, value, colour], i) => {
    const x = 300, y = baseY - 34 + i * 34;
    ctx.fillStyle = '#bfe0ff';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y + 15);
    ctx.fillStyle = 'rgba(8,18,32,0.65)';
    ctx.beginPath(); ctx.roundRect(x + 58, y, 190, 19, 6); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.roundRect(x + 58, y, Math.max(0, Math.min(190, value * 1.9)), 19, 6); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(`${Math.round(value)}%`, x + 256, y + 15);
  });

  // Minimap: valley, rings, drop zone, runway, plane.
  const mx = W - 238, my = H - 238, ms = 196;
  ctx.fillStyle = 'rgba(8,18,32,0.62)';
  ctx.beginPath(); ctx.roundRect(mx, my, ms, ms, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,255,0.5)'; ctx.stroke();
  const toMap = (x, z) => [mx + ms / 2 + (x / WORLD.size) * ms, my + ms / 2 + (z / WORLD.size) * ms];
  ctx.strokeStyle = 'rgba(100,170,230,0.8)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let z = -2400; z <= 2400; z += 200) {
    const [px, py] = toMap(canyonCentre(z), z);
    if (z === -2400) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  RINGS.forEach((ring, i) => {
    const [px, py] = toMap(ring.x, ring.z);
    ctx.fillStyle = i < f.ringIndex ? '#6fe08a' : i === f.ringIndex ? '#ffd23e' : '#9fd0ff';
    ctx.beginPath(); ctx.arc(px, py, i === f.ringIndex ? 6 : 4, 0, Math.PI * 2); ctx.fill();
  });
  const [dx, dy] = toMap(WORLD.dropZone.x, WORLD.dropZone.z);
  ctx.strokeStyle = '#ff8c2e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(dx, dy, 9, 0, Math.PI * 2); ctx.stroke();
  const [rx, ry] = toMap(WORLD.runway.x, WORLD.runway.z);
  ctx.fillStyle = '#fff';
  ctx.fillRect(rx - 3, ry - 13, 6, 26);
  const [px, py] = toMap(f.x, f.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(f.heading);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(0, 10); ctx.lineTo(7, -8); ctx.lineTo(0, -3); ctx.lineTo(-7, -8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#bfe0ff';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ROUTE', mx + 10, my + 18);
}

function drawMissionPanel(ctx, f) {
  const mission = MISSIONS[Math.min(f.mission, MISSIONS.length - 1)];
  ctx.fillStyle = 'rgba(8,18,32,0.62)';
  ctx.beginPath(); ctx.roundRect(26, 16, 330, 92, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,255,0.5)'; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(`MISSION ${Math.min(f.mission + 1, 3)}/3`, 44, 42);
  ctx.fillStyle = '#fff';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(mission.title, 44, 68);
  ctx.fillStyle = '#bfe0ff';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(mission.detail, 44, 90);
  // Score + clock, top right.
  ctx.fillStyle = 'rgba(8,18,32,0.62)';
  ctx.beginPath(); ctx.roundRect(W - 246, 16, 220, 64, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,255,0.5)'; ctx.stroke();
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText(String(f.score).padStart(5, '0'), W - 46, 50);
  const mins = Math.floor(f.time / 60), secs = Math.floor(f.time % 60);
  ctx.fillStyle = '#bfe0ff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, W - 46, 72);
}

function drawTitle(ctx, f) {
  ctx.fillStyle = 'rgba(6,14,26,0.42)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18;
  ctx.fillText('SKYLINE COURIER', W / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eaf5ff';
  ctx.font = '700 25px system-ui, sans-serif';
  ctx.fillText('Thread the canyon rings · drop the medicine · land her home', W / 2, 256);
  const lines = [
    '← → / A D  bank and turn        ↑ ↓ / W S  climb and dive',
    'SHIFT / CTRL  throttle up / down        SPACE  drop crate',
    'Mouse steers too — hold and move.  R restarts, P pauses.',
    'Watch fuel and hull: the valley does not forgive.',
  ];
  ctx.font = '600 21px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 330 + i * 38));
  const pulse = 0.72 + 0.28 * Math.sin(f.time * 4);
  ctx.fillStyle = `rgba(255,210,62,${pulse})`;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO FLY', W / 2, 560);
}

function drawEnd(ctx, f) {
  ctx.fillStyle = 'rgba(6,14,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const won = f.state === 'done' || f.state === 'landed';
  ctx.fillStyle = won ? '#6fe08a' : '#ff6a55';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText(f.state === 'done' ? 'DELIVERY COMPLETE' : won ? 'DOWN SAFE' : 'SORTIE LOST', W / 2, 250);
  ctx.fillStyle = '#eaf5ff';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(f.message, W / 2, 308);
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`SCORE ${f.score}`, W / 2, 380);
  ctx.fillStyle = '#bfe0ff';
  ctx.font = '600 21px system-ui, sans-serif';
  const mins = Math.floor(f.time / 60), secs = Math.floor(f.time % 60);
  ctx.fillText(
    `Rings ${f.ringsDone}/6 · Fuel ${Math.round(f.fuel)}% · Hull ${Math.round(f.hull)}% · Time ${mins}:${String(secs).padStart(2, '0')}`,
    W / 2, 428,
  );
  ctx.fillStyle = '#fff';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.fillText('PRESS R TO FLY AGAIN', W / 2, 510);
}

export function render(ctx, f) {
  const cam = {
    x: f.x - Math.sin(f.heading) * 46,
    y: f.y + 17,
    z: f.z - Math.cos(f.heading) * 46,
    heading: f.heading,
    pitch: f.pitch,
  };
  drawSky(ctx, f);
  drawTerrain(ctx, cam);
  drawRunway(ctx, cam, f.time);
  drawDropZone(ctx, cam, f.mission === 1);
  drawTreesAndClouds(ctx, cam, f.time);
  drawRings(ctx, cam, f);
  drawCrate(ctx, cam, f);
  drawPlane(ctx, f);
  drawHud(ctx, f);
  if (f.state === 'title') drawTitle(ctx, f);
  if (f.state === 'done' || f.state === 'landed' || f.state === 'crashed') drawEnd(ctx, f);
}

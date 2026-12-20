// Skyline Courier — game loop. Fixed-step flight, canvas scaled to the
// window while the world renders at a steady 1280x720.

import { VIEW } from './config.js';
import { newFlight, stepFlight } from './flight.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

let flight = newFlight();
let paused = false;
let dropQueued = false;
const audio = createAudio();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) applyShot(flight, shot);

function start() {
  audio.start();
  if (flight.state === 'title') {
    flight.state = 'flying';
    flight.message = 'Thread ring 1 — follow the gold arrow';
    flight.messageUntil = flight.time + 4;
  }
}

function restart() {
  const keepShot = shot;
  flight = newFlight();
  if (keepShot) applyShot(flight, keepShot);
  else flight.state = 'flying';
  paused = false;
}

const input = createInput(canvas, {
  onStart: start,
  onRestart: restart,
  onPause: () => { if (flight.state === 'flying') paused = !paused; },
  onDrop: () => { dropQueued = true; },
});

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale);
  canvas.height = Math.round(VIEW.height * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
  canvas.style.left = `${(window.innerWidth - canvas.width) / 2}px`;
  canvas.style.top = `${(window.innerHeight - canvas.height) / 2}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let lastScore = 0;
let lastHull = 100;
let announced = '';

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!paused && !shot && flight.state === 'flying') {
    const controls = input.read();
    controls.drop = dropQueued;
    dropQueued = false;
    // Two half-steps keep ground contact honest at speed.
    stepFlight(flight, controls, dt / 2);
    stepFlight(flight, { ...controls, drop: false }, dt / 2);
    if (flight.score > lastScore) {
      if (flight.mission >= 2 && flight.state === 'done') audio.fanfare();
      else audio.ring();
      lastScore = flight.score;
    }
    if (flight.hull < lastHull) { audio.scrape(); lastHull = flight.hull; }
    if (flight.crate && !flight.crate.landed) audio.drop();
  } else {
    flight.time += dt; // title/end screens still breathe (pulses, clouds)
  }
  audio.engine(flight.throttle, flight.speed, flight.state === 'flying' && !paused);

  const scale = canvas.width / VIEW.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  render(ctx, flight);
  if (paused) {
    ctx.fillStyle = 'rgba(6,14,26,0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fff';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — P to resume', VIEW.width / 2, VIEW.height / 2);
  }

  const line = flight.message && flight.time < flight.messageUntil ? flight.message : flight.warning;
  if (line && line !== announced) { announced = line; status.textContent = line; }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

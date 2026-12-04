// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed time, steered by an autopilot that flies
// to the nearest unsurveyed world, surveys and mines it, sells at Hearthgate when
// the hold is full, and shelters from solar flares — so every frame is what a real
// game looks like, and the same seed always gives the same frame.
import { MISSION, SHIP, STATION, SUN } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 42;
const END_LIMIT_SECONDS = 900;
const SAMPLE = 1 / 60;

function autopilot(state, maxSpeed) {
  const ship = state.ship;
  // Solar flare coming: get under cover first.
  if (state.flareWarn > 0) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.planets) {
      const d = Math.hypot(ship.x - p.x, ship.y - p.y);
      if (d < bestD) { best = p; bestD = d; }
    }
    const sd = Math.hypot(ship.x - STATION.x, ship.y - STATION.y);
    if (sd < bestD) return steerTo(state, STATION.x, STATION.y, maxSpeed);
    return steerTo(state, best.x, best.y, maxSpeed);
  }
  // Low fuel: head home to refuel (unless already docked).
  const homeD = Math.hypot(ship.x - STATION.x, ship.y - STATION.y);
  if (ship.fuel < 30 && homeD > 140) return steerTo(state, STATION.x, STATION.y, maxSpeed);
  // Full hold: sell it.
  if (ship.cargoTotal >= 100 && homeD > 140) return steerTo(state, STATION.x, STATION.y, maxSpeed);
  // Next unsurveyed world, else the richest unmined one, else home.
  let target = null;
  let best = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    if (p.surveyed) continue;
    const d = Math.hypot(ship.x - p.x, ship.y - p.y);
    if (d < bestD) { best = p; bestD = d; }
    target = best;
  }
  if (!target) {
    for (const p of state.planets) {
      if (p.mined >= 40) continue;
      const d = Math.hypot(ship.x - p.x, ship.y - p.y);
      if (d < bestD) { target = p; bestD = d; }
    }
  }
  if (!target) return steerTo(state, STATION.x, STATION.y, maxSpeed);
  return steerTo(state, target.x, target.y, maxSpeed);
}

// Thrust toward a point, coasting when already on course: desired velocity scales
// with distance so the ship slows down as it arrives instead of overshooting.
function steerTo(state, tx, ty, maxSpeed) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { tx: 0, ty: 0, brake: true, interact: false };
  // Keep clear of the sun: if it lies ahead, swing around it.
  const sunD = Math.hypot(ship.x - SUN.x, ship.y - SUN.y);
  let ax = dx / d;
  let ay = dy / d;
  if (sunD < 320) {
    const awayX = (ship.x - SUN.x) / sunD;
    const awayY = (ship.y - SUN.y) / sunD;
    ax = ax * 0.3 + awayX * 0.9;
    ay = ay * 0.3 + awayY * 0.9;
    const m = Math.hypot(ax, ay);
    ax /= m;
    ay /= m;
  }
  const want = Math.min(maxSpeed, 60 + d * 0.35);
  const dvx = ax * want - ship.vx;
  const dvy = ay * want - ship.vy;
  const m = Math.hypot(dvx, dvy);
  if (m < 25) return { tx: 0, ty: 0, brake: d < 120, interact: false };
  return { tx: dvx / m, ty: dvy / m, brake: false, interact: false };
}

// One autopilot step: steer, and press E whenever a world is in survey range.
function pilotStep(world, maxSpeed) {
  const state = world.state;
  const input = autopilot(state, maxSpeed);
  const near = world.nearestPlanetInRange();
  // Park and work a world only while it still has something to give: an
  // unsurveyed world, or a surveyed one with ore left and hold space free.
  // Otherwise keep flying — a full hold means Hearthgate, not this rock.
  if (near && (!near.surveyed || (near.mined < 40 && state.ship.cargoTotal < 120))) {
    const ship = state.ship;
    const d = Math.hypot(ship.x - near.x, ship.y - near.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    // Slow down and work the world: survey once, then mine while the hold lasts.
    if (speed < 90 || d < near.radius + 60) {
      input.interact = true;
      input.tx = 0;
      input.ty = 0;
      input.brake = speed > 40;
    }
  }
  return world.step(SAMPLE, input);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, { tx: 0, ty: 0, brake: false, interact: false });
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / SAMPLE; i += 1) {
      if (pilotStep(world, 250) & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.credits };
  }
  // End: fly the whole mission. A cautious retry if the first run is lost.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt > 0) world.reset();
    const maxSpeed = attempt === 0 ? 250 : 190;
    let won = false;
    for (let i = 0; i < END_LIMIT_SECONDS / SAMPLE; i += 1) {
      const events = pilotStep(world, maxSpeed);
      if (events & EVENT_WIN) { won = true; break; }
      if (events & EVENT_OVER) break;
    }
    if (won || world.state.won) return { screen: SCREEN_WIN, best: world.state.credits };
    // Keep flying a little so a near-miss still shows a rich late game.
    if (attempt === 2) break;
  }
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits };
}

export { MISSION, SHIP };

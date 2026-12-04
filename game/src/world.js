// The game's rules and state, with no drawing and no browser in it: the ship, the
// six worlds, the station, the sun, the asteroids and the solar flares. step()
// advances one fixed step and returns what happened as bit flags, so the caller can
// react (sounds, announcements) without the world knowing about screens or sound.
import {
  ASTEROIDS, CREDIT_PER_UNIT, FLARE, MINE, MISSION, PLANETS, RESOURCE_LABELS,
  SHIP, STATION, SUN, WORLD,
} from './config.js';

export const EVENT_SURVEY = 1;
export const EVENT_MINE = 2;
export const EVENT_HIT = 4;
export const EVENT_FLARE = 8;
export const EVENT_SELL = 16;
export const EVENT_WIN = 32;
export const EVENT_OVER = 64;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createWorld(random) {
  const state = {
    ship: null, planets: [], asteroids: [], stars: [], nebulae: [],
    log: [], time: 0, flareIn: FLARE.firstAt, flareWarn: 0, flareFlash: 0,
    surveyed: 0, collected: 0, credits: 0, over: false, overReason: '',
    won: false, flame: false, heatTick: 0, strandTick: 0, flareLogged: false,
    workCooldown: 0,
  };

  function addLog(text) {
    state.log.push({ t: fmtTime(state.time), text });
    if (state.log.length > 40) state.log.shift();
  }

  function makeStars() {
    const stars = [];
    for (let layer = 0; layer < 3; layer += 1) {
      const count = layer === 0 ? 130 : layer === 1 ? 90 : 50;
      for (let i = 0; i < count; i += 1) {
        stars.push({
          x: random() * WORLD.width, y: random() * WORLD.height,
          r: layer === 0 ? 1 : layer === 1 ? 1.6 : 2.4,
          a: 0.35 + random() * 0.55, layer,
          tw: random() * Math.PI * 2,
        });
      }
    }
    return stars;
  }

  function makeNebulae() {
    const colors = ['#2a1a5e', '#0d3b4a', '#4a1030', '#1a2a5e'];
    const out = [];
    for (let i = 0; i < 7; i += 1) {
      out.push({
        x: random() * WORLD.width, y: random() * WORLD.height,
        r: 260 + random() * 320, color: colors[i % colors.length],
      });
    }
    return out;
  }

  function reset() {
    state.ship = {
      x: STATION.x, y: STATION.y + 90, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax, invuln: 0,
      cargo: {}, cargoTotal: 0,
    };
    state.planets = PLANETS.map((p) => ({
      ...p, x: p.x + (random() - 0.5) * 36, y: p.y + (random() - 0.5) * 36,
      surveyed: false, mined: 0,
    }));
    state.asteroids = [];
    for (let i = 0; i < ASTEROIDS.count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = ASTEROIDS.minSpeed + random() * (ASTEROIDS.maxSpeed - ASTEROIDS.minSpeed);
      state.asteroids.push({
        x: 120 + random() * (WORLD.width - 240), y: 120 + random() * (WORLD.height - 240),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        r: ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius),
        rot: random() * Math.PI * 2, vr: (random() - 0.5) * 1.4,
      });
    }
    state.stars = makeStars();
    state.nebulae = makeNebulae();
    state.log = [];
    state.time = 0;
    state.flareIn = FLARE.firstAt;
    state.flareWarn = 0;
    state.flareFlash = 0;
    state.surveyed = 0;
    state.collected = 0;
    state.credits = 0;
    state.over = false;
    state.overReason = '';
    state.won = false;
    state.flame = false;
    state.heatTick = 0;
    state.strandTick = 0;
    state.workCooldown = 0;
    state.flareLogged = false;
    addLog('Launched from Hearthgate Station. Survey all 6 worlds.');
    addLog('Mission: haul 120 units home, bank 240 credits.');
  }

  function cargoRoom() {
    return SHIP.cargoMax - state.ship.cargoTotal;
  }

  function nearestPlanetInRange() {
    let best = null;
    let bestD = Infinity;
    for (const p of state.planets) {
      const d = dist(state.ship.x, state.ship.y, p.x, p.y) - p.radius;
      if (d < SHIP.surveyRange && d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  function docked() {
    return dist(state.ship.x, state.ship.y, STATION.x, STATION.y) < SHIP.homeRange;
  }

  function sheltered() {
    if (docked()) return true;
    for (const p of state.planets) {
      if (dist(state.ship.x, state.ship.y, p.x, p.y) < p.radius + FLARE.shelterRange) return true;
    }
    return false;
  }

  function doInteract() {
    const p = nearestPlanetInRange();
    if (!p) return 0;
    if (state.workCooldown > 0) return 0;
    const ship = state.ship;
    if (!p.surveyed) {
      state.workCooldown = 0.6;
      p.surveyed = true;
      state.surveyed += 1;
      const gain = Math.min(MINE.surveyBonus, cargoRoom());
      ship.cargo[p.resource] = (ship.cargo[p.resource] || 0) + gain;
      ship.cargoTotal += gain;
      state.collected += gain;
      addLog(`Surveyed ${p.name} — ${p.blurb}`);
      addLog(`+${gain} ${RESOURCE_LABELS[p.resource]} (survey sample)`);
      return EVENT_SURVEY;
    }
    if (p.mined >= MINE.richness) {
      state.workCooldown = 1.5;
      addLog(`${p.name} is mined out — move on, Prospector.`);
      return 0;
    }
    if (cargoRoom() <= 0) {
      state.workCooldown = 1.5;
      addLog('Cargo hold full — return to Hearthgate to sell.');
      return 0;
    }
    const gain = Math.min(
      MINE.yieldMin + Math.floor(random() * (MINE.yieldMax - MINE.yieldMin + 1)),
      MINE.richness - p.mined, cargoRoom(),
    );
    state.workCooldown = 1.4;
    p.mined += gain;
    ship.cargo[p.resource] = (ship.cargo[p.resource] || 0) + gain;
    ship.cargoTotal += gain;
    state.collected += gain;
    addLog(`Mined +${gain} ${RESOURCE_LABELS[p.resource]} on ${p.name} (${p.mined}/${MINE.richness})`);
    return EVENT_MINE;
  }

  // One fixed step. input: { tx, ty } thrust direction (unit-ish), brake, interact.
  function step(dt, input) {
    if (state.over || state.won) return 0;
    let events = 0;
    const ship = state.ship;
    state.time += dt;
    if (ship.invuln > 0) ship.invuln = Math.max(0, ship.invuln - dt);
    if (state.workCooldown > 0) state.workCooldown = Math.max(0, state.workCooldown - dt);

    // Thrust: burn fuel, accelerate, face the thrust.
    const mag = Math.hypot(input.tx || 0, input.ty || 0);
    state.flame = false;
    if (mag > 0.05 && ship.fuel > 0) {
      const nx = (input.tx || 0) / mag;
      const ny = (input.ty || 0) / mag;
      ship.vx += nx * SHIP.thrust * dt;
      ship.vy += ny * SHIP.thrust * dt;
      ship.angle = Math.atan2(ny, nx);
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
      state.flame = true;
    }
    const damp = Math.exp(-(input.brake ? SHIP.drag * SHIP.brake : SHIP.drag) * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // World edge: soft bounce.
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // The sun burns.
    const sunD = dist(ship.x, ship.y, SUN.x, SUN.y);
    if (sunD < SUN.heatRadius) {
      state.heatTick += dt;
      if (state.heatTick >= 0.5) {
        state.heatTick = 0;
        ship.hull -= SUN.heatDamage * 0.5;
        addLog('WARNING: solar heat is cooking the hull — pull away!');
        events |= EVENT_HIT;
      }
    }

    // Asteroids drift and wrap; a hit costs hull and knocks the ship away.
    for (const a of state.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.vr * dt;
      if (a.x < -40) a.x = WORLD.width + 40;
      if (a.x > WORLD.width + 40) a.x = -40;
      if (a.y < -40) a.y = WORLD.height + 40;
      if (a.y > WORLD.height + 40) a.y = -40;
      const d = dist(ship.x, ship.y, a.x, a.y);
      if (d < a.r + SHIP.radius && ship.invuln <= 0) {
        ship.hull -= ASTEROIDS.hitDamage;
        ship.invuln = SHIP.invulnerable;
        const push = Math.max(60, d === 0 ? 60 : 140);
        const ux = d === 0 ? 1 : (ship.x - a.x) / d;
        const uy = d === 0 ? 0 : (ship.y - a.y) / d;
        ship.vx += ux * push;
        ship.vy += uy * push;
        addLog(`Asteroid strike! Hull -${ASTEROIDS.hitDamage}.`);
        events |= EVENT_HIT;
      }
    }

    // Solar flares: a warning, then a flash. Shelter behind a world or the station.
    state.flareIn -= dt;
    if (state.flareFlash > 0) state.flareFlash = Math.max(0, state.flareFlash - dt);
    if (state.flareIn <= FLARE.warnSeconds && state.flareIn > 0) {
      state.flareWarn = state.flareIn;
      if (!state.flareLogged) {
        state.flareLogged = true;
        addLog('SOLAR FLARE INCOMING — shelter near a planet or the station!');
      }
    } else {
      state.flareWarn = 0;
    }
    if (state.flareIn <= 0) {
      state.flareIn = FLARE.every;
      state.flareLogged = false;
      state.flareFlash = 0.8;
      if (!sheltered()) {
        ship.hull -= FLARE.damage;
        addLog(`Solar flare hit the open void! Hull -${FLARE.damage}.`);
        events |= EVENT_FLARE;
      } else {
        addLog('Solar flare — sheltered behind a world. Hull safe.');
      }
    }

    // Docked at Hearthgate: refuel and sell the haul.
    if (docked()) {
      if (ship.fuel < SHIP.fuelMax) ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 30 * dt);
      if (ship.cargoTotal > 0) {
        const earned = ship.cargoTotal * CREDIT_PER_UNIT;
        state.credits += earned;
        addLog(`Sold ${ship.cargoTotal} units at Hearthgate: +${earned} credits.`);
        ship.cargo = {};
        ship.cargoTotal = 0;
        events |= EVENT_SELL;
      }
    }

    if (input.interact) events |= doInteract();

    // Win: every world surveyed and the delivery paid out.
    if (state.surveyed >= MISSION.surveyTotal && state.credits >= MISSION.creditsTotal) {
      state.won = true;
      addLog(`MISSION COMPLETE — all 6 worlds surveyed, ${state.credits} credits banked.`);
      return events | EVENT_WIN;
    }
    if (ship.hull <= 0) {
      ship.hull = 0;
      state.over = true;
      state.overReason = 'hull';
      addLog('HULL BREACH — the Prospector is lost.');
      return events | EVENT_OVER;
    }
    if (ship.fuel <= 0 && !docked()) {
      // Out of fuel adrift: a short grace while the ship coasts, then it is over.
      state.strandTick += dt;
      if (state.strandTick > 6) {
        state.over = true;
        state.overReason = 'fuel';
        addLog('OUT OF FUEL — adrift in the dark between worlds.');
        return events | EVENT_OVER;
      }
    } else {
      state.strandTick = 0;
    }
    return events;
  }

  reset();
  return {
    state, reset, step, addLog, nearestPlanetInRange, docked, sheltered,
    surveyedCount: () => state.surveyed,
  };
}

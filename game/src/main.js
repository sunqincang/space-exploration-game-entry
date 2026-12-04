// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: title, play,
// paused, help, game over and victory.
//
// ?seed=N fixes the star system. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, SHIP, STATION, STEP, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_FLARE, EVENT_HIT, EVENT_MINE, EVENT_OVER, EVENT_SELL,
  EVENT_SURVEY, EVENT_WIN,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_HELP, ACTION_INTERACT, ACTION_MUTE, ACTION_PAUSE,
  ACTION_RESTART, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  createRenderer, SCREEN_HELP, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY,
  SCREEN_TITLE, SCREEN_WIN,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

// Where the camera sits, matching the renderer's view of the world.
function cameraOf(state) {
  const s = state.ship;
  return {
    x: Math.max(0, Math.min(WORLD.width - VIEW.width, s.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - VIEW.height, s.y - VIEW.height / 2)),
  };
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let target = null; // { x, y } world point the autopilot is flying to, or null
  let interactQueued = false;
  let muted = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    target = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all six worlds, haul 120 units home, bank 240 credits.');
  }

  function endGame(won) {
    if (won) {
      screen = SCREEN_WIN;
      audio.win();
      if (world.state.credits > best) {
        best = world.state.credits;
        saveBest(best);
      }
      announce(`Mission complete. ${world.state.credits} credits banked.`);
    } else {
      screen = SCREEN_OVER;
      audio.lose();
      announce('Expedition lost.');
    }
  }

  // Autopilot thrust toward the clicked point or world, coasting on arrival.
  function autopilotThrust() {
    const s = world.state.ship;
    const dx = target.x - s.x;
    const dy = target.y - s.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) {
      target = null;
      world.state._target = null;
      return { tx: 0, ty: 0, brake: true };
    }
    const want = Math.min(280, 60 + d * 0.35);
    const dvx = (dx / d) * want - s.vx;
    const dvy = (dy / d) * want - s.vy;
    const m = Math.hypot(dvx, dvy);
    if (m < 25) return { tx: 0, ty: 0, brake: d < 120 };
    return { tx: dvx / m, ty: dvy / m, brake: false };
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    audio.unlock();
    if (screen !== SCREEN_PLAY) return;
    // Canvas is scaled to the window: map CSS pixels back to the 1280x720 view.
    const rect = canvas.getBoundingClientRect();
    const vx = (click.x / rect.width) * VIEW.width;
    const vy = (click.y / rect.height) * VIEW.height;
    const cam = cameraOf(world.state);
    const wx = vx + cam.x;
    const wy = vy + cam.y;
    // A click on a world targets that world (and works it if already in range).
    for (const p of world.state.planets) {
      if (Math.hypot(wx - p.x, wy - p.y) < p.radius + 24) {
        target = { x: p.x, y: p.y };
        world.state._target = target;
        if (world.nearestPlanetInRange() === p) interactQueued = true;
        return;
      }
    }
    if (Math.hypot(wx - STATION.x, wy - STATION.y) < STATION.radius + 24) {
      target = { x: STATION.x, y: STATION.y };
      world.state._target = target;
      return;
    }
    target = { x: wx, y: wy };
    world.state._target = target;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startGame();
      return;
    }
    if (actions & ACTION_HELP && (screen === SCREEN_PLAY || screen === SCREEN_HELP)) {
      screen = screen === SCREEN_HELP ? SCREEN_PLAY : SCREEN_HELP;
      announce(screen === SCREEN_HELP ? 'Help.' : 'Playing.');
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_INTERACT && screen === SCREEN_PLAY) interactQueued = true;
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
  }

  function playStep() {
    const keys = input.thrust();
    let thrust;
    if (keys.tx !== 0 || keys.ty !== 0) {
      target = null;
      world.state._target = null;
      thrust = { tx: keys.tx, ty: keys.ty, brake: false };
    } else if (target) {
      thrust = autopilotThrust();
    } else {
      thrust = { tx: 0, ty: 0, brake: input.brakeHeld() };
    }
    const interact = interactQueued;
    interactQueued = false;
    const events = world.step(STEP, { tx: thrust.tx, ty: thrust.ty, brake: thrust.brake, interact });
    if (events & EVENT_SURVEY) audio.survey();
    if (events & EVENT_MINE) audio.mine();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_FLARE) audio.flare();
    if (events & EVENT_SELL) audio.sell();
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClick();
    if (screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        world.step(STEP, { tx: 0, ty: 0, brake: false, interact: false });
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        playStep();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, { muted });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Prospector. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

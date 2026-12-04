// All drawing: the star system, the ship, the HUD (resources, worlds, log,
// minimap) and every screen. No game rules live here — it only paints state.
import {
  FLARE, MISSION, RESOURCE_COLORS, RESOURCE_LABELS, RESOURCE_ORDER,
  SHIP, STATION, SUN, VIEW, WORLD,
} from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_HELP = 3;
export const SCREEN_OVER = 4;
export const SCREEN_WIN = 5;

const FONT = "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(8,12,24,0.85)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  const fw = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (fw > 0) {
    roundRect(ctx, x + 2, y + 2, fw, h - 4, 3);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 4);
  ctx.stroke();
  ctx.fillStyle = '#eaf2ff';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(6,10,22,${alpha})`;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,180,255,0.28)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.scale(dpr, dpr);
  let trail = [];

  function camera(state) {
    const s = state.ship;
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, s.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, s.y - VIEW.height / 2)),
    };
  }

  function drawBackground(state, cam, time) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, '#04060f');
    g.addColorStop(0.55, '#070b1d');
    g.addColorStop(1, '#0a0618');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Nebulae, parallaxed a little against the camera.
    for (const n of state.nebulae) {
      const nx = n.x - cam.x * 0.25;
      const ny = n.y - cam.y * 0.25;
      const rg = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
      rg.addColorStop(0, n.color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = rg;
      ctx.fillRect(nx - n.r, ny - n.r, n.r * 2, n.r * 2);
    }
    ctx.globalAlpha = 1;
    // Stars, three parallax layers, gently twinkling.
    for (const st of state.stars) {
      const par = st.layer === 0 ? 0.15 : st.layer === 1 ? 0.4 : 0.7;
      const sx = ((st.x - cam.x * par) % VIEW.width + VIEW.width) % VIEW.width;
      const sy = ((st.y - cam.y * par) % VIEW.height + VIEW.height) % VIEW.height;
      ctx.globalAlpha = st.a * (0.75 + 0.25 * Math.sin(time * 1.5 + st.tw));
      ctx.fillStyle = st.layer === 2 ? '#dfeaff' : '#aebfe8';
      ctx.beginPath();
      ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSun(cam) {
    const x = SUN.x - cam.x;
    const y = SUN.y - cam.y;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, SUN.radius * 3.2);
    glow.addColorStop(0, 'rgba(255,190,80,0.55)');
    glow.addColorStop(0.4, 'rgba(255,120,40,0.18)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - SUN.radius * 3.2, y - SUN.radius * 3.2, SUN.radius * 6.4, SUN.radius * 6.4);
    const body = ctx.createRadialGradient(x - 18, y - 18, 8, x, y, SUN.radius);
    body.addColorStop(0, '#fff3c4');
    body.addColorStop(0.5, '#ffb347');
    body.addColorStop(1, '#ff6a1a');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, SUN.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,90,0.5)';
    ctx.setLineDash([4, 10]);
    ctx.beginPath();
    ctx.arc(x, y, SUN.heatRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd98a';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SOL', x, y + SUN.radius + 18);
  }

  function drawPlanet(ctx2, p, cam, time, label) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
    // Glow and ring.
    const glow = ctx2.createRadialGradient(x, y, p.radius * 0.6, x, y, p.radius * 2.1);
    glow.addColorStop(0, p.glow + '55');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx2.fillStyle = glow;
    ctx2.fillRect(x - p.radius * 2.1, y - p.radius * 2.1, p.radius * 4.2, p.radius * 4.2);
    if (p.ring) {
      ctx2.strokeStyle = 'rgba(220,198,255,0.75)';
      ctx2.lineWidth = 5;
      ctx2.beginPath();
      ctx2.ellipse(x, y, p.radius * 1.7, p.radius * 0.42, -0.35, 0, Math.PI * 2);
      ctx2.stroke();
      ctx2.strokeStyle = 'rgba(220,198,255,0.35)';
      ctx2.lineWidth = 2;
      ctx2.beginPath();
      ctx2.ellipse(x, y, p.radius * 1.95, p.radius * 0.52, -0.35, 0, Math.PI * 2);
      ctx2.stroke();
    }
    // Body: lit from the sun side.
    const lx = x + (SUN.x - p.x > 0 ? -1 : 1) * p.radius * 0.35;
    const body = ctx2.createRadialGradient(lx, y - p.radius * 0.3, p.radius * 0.15, x, y, p.radius);
    body.addColorStop(0, p.color);
    body.addColorStop(0.75, p.color);
    body.addColorStop(1, p.dark);
    ctx2.fillStyle = body;
    ctx2.beginPath();
    ctx2.arc(x, y, p.radius, 0, Math.PI * 2);
    ctx2.fill();
    // Surface marks: a few darker patches and a bright cap.
    ctx2.fillStyle = p.dark;
    ctx2.globalAlpha = 0.45;
    ctx2.beginPath();
    ctx2.ellipse(x - p.radius * 0.3, y + p.radius * 0.25, p.radius * 0.42, p.radius * 0.2, 0.4, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.beginPath();
    ctx2.ellipse(x + p.radius * 0.35, y - p.radius * 0.3, p.radius * 0.3, p.radius * 0.16, -0.5, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.globalAlpha = 1;
    ctx2.strokeStyle = p.glow;
    ctx2.lineWidth = 1.5;
    ctx2.beginPath();
    ctx2.arc(x, y, p.radius, 0, Math.PI * 2);
    ctx2.stroke();
    // Labels stay off the HUD panels: hide them when the planet sits under the
    // worlds list, the log or the mission panel, where they would be covered.
    const labelClear = (x + 70 < 1002 || y > 450) && (x - 70 > 218 || y > 380);
    if (p.surveyed && labelClear) {
      ctx2.fillStyle = '#7cf2bd';
      ctx2.font = `bold 13px ${FONT}`;
      ctx2.textAlign = 'center';
      ctx2.fillText('✓ SURVEYED', x, y - p.radius - 30);
    }
    if (label && labelClear && y - p.radius - 30 > 64 && y + p.radius + 18 < VIEW.height - 36) {
      ctx2.fillStyle = '#ffffff';
      ctx2.font = `bold 14px ${FONT}`;
      ctx2.textAlign = 'center';
      ctx2.fillText(p.name, x, y - p.radius - 14);
      ctx2.fillStyle = p.glow;
      ctx2.font = `12px ${FONT}`;
      ctx2.fillText(RESOURCE_LABELS[p.resource], x, y + p.radius + 18);
    }
  }

  function drawStation(cam, time) {
    const x = STATION.x - cam.x;
    const y = STATION.y - cam.y;
    const bob = Math.sin(time * 1.2) * 3;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.strokeStyle = '#8fd8ff';
    ctx.lineWidth = 2;
    ctx.fillStyle = '#12233d';
    ctx.beginPath();
    ctx.arc(0, 0, STATION.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-STATION.radius - 26, 0);
    ctx.lineTo(-STATION.radius + 4, 0);
    ctx.moveTo(STATION.radius - 4, 0);
    ctx.lineTo(STATION.radius + 26, 0);
    ctx.stroke();
    ctx.fillStyle = '#8fd8ff';
    ctx.fillRect(-STATION.radius - 26, -7, 18, 14);
    ctx.fillRect(STATION.radius + 8, -7, 18, 14);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (y + bob - STATION.radius - 12 > 70 && y + bob + STATION.radius + 16 < VIEW.height - 36) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('HEARTHGATE', x, y + bob - STATION.radius - 12);
      ctx.fillStyle = '#8fd8ff';
      ctx.font = `11px ${FONT}`;
      ctx.fillText('Home — refuel & sell', x, y + bob + STATION.radius + 16);
    }
  }

  function drawShip(state, cam, time) {
    const s = state.ship;
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    // Engine trail.
    trail.push({ x, y });
    if (trail.length > 22) trail.shift();
    ctx.strokeStyle = 'rgba(255,170,80,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    trail.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    const blink = s.invuln > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(s.angle);
    if (!blink) {
      if (state.flame) {
        ctx.fillStyle = '#ffb347';
        ctx.beginPath();
        ctx.moveTo(-12, 7);
        ctx.lineTo(-26 - Math.random() * 8, 0);
        ctx.lineTo(-12, -7);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#dfe9ff';
      ctx.strokeStyle = '#5f7fb8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-12, 11);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-12, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#37e0ff';
      ctx.beginPath();
      ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Target marker.
    if (state._target) {
      const t = state._target;
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(t.x - cam.x, t.y - cam.y, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawAsteroids(state, cam) {
    for (const a of state.asteroids) {
      const x = a.x - cam.x;
      const y = a.y - cam.y;
      if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a.rot);
      ctx.fillStyle = '#8a7f74';
      ctx.strokeStyle = '#5c534a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const ang = (i / 7) * Math.PI * 2;
        const rr = a.r * (0.8 + 0.25 * Math.sin(i * 2.7));
        if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTopBar(state) {
    const s = state.ship;
    panel(ctx, 10, 8, VIEW.width - 20, 52, 0.78);
    ctx.fillStyle = '#ffd98a';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦ STARLIGHT PROSPECTOR', 24, 34);
    bar(ctx, 268, 20, 150, 16, s.fuel / SHIP.fuelMax, '#ffb347', `FUEL ${Math.ceil(s.fuel)}`);
    bar(ctx, 268, 40, 150, 16, s.hull / SHIP.hullMax, s.hull < 30 ? '#ff5f6e' : '#3ddc97', `HULL ${Math.ceil(s.hull)}`);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`CARGO ${s.cargoTotal}/${SHIP.cargoMax}`, 436, 28);
    ctx.fillText(`CREDITS ${state.credits} / ${MISSION.creditsTotal}`, 436, 46);
    // Cargo breakdown chips.
    let cx = 640;
    for (const key of RESOURCE_ORDER) {
      const n = s.cargo[key] || 0;
      if (!n) continue;
      ctx.fillStyle = RESOURCE_COLORS[key];
      ctx.beginPath();
      ctx.arc(cx + 6, 34, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eaf2ff';
      ctx.font = `12px ${FONT}`;
      ctx.fillText(`${RESOURCE_LABELS[key]} ${n}`, cx + 15, 34);
      cx += 15 + ctx.measureText(`${RESOURCE_LABELS[key]} ${n}`).width + 18;
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb6dd';
    ctx.font = `12px ${FONT}`;
    const mm = String(Math.floor(state.time / 60)).padStart(2, '0');
    const ss = String(Math.floor(state.time % 60)).padStart(2, '0');
    ctx.fillText(`SURVEYED ${state.surveyed}/6   ${mm}:${ss}`, VIEW.width - 24, 34);
    ctx.textAlign = 'left';
  }

  function drawWorldsPanel(state) {
    panel(ctx, 10, 70, 208, 300, 0.72);
    ctx.fillStyle = '#ffd98a';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('WORLDS — CLICK TO FLY', 22, 88);
    let y = 110;
    const s = state.ship;
    for (const p of state.planets) {
      const d = Math.round(Math.hypot(s.x - p.x, s.y - p.y) / 10);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(30, y - 3, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.surveyed ? '#7cf2bd' : '#eaf2ff';
      ctx.font = `bold 12px ${FONT}`;
      ctx.fillText(`${p.surveyed ? '✓ ' : ''}${p.name}`, 44, y);
      ctx.fillStyle = '#9fb6dd';
      ctx.font = `11px ${FONT}`;
      ctx.fillText(`${RESOURCE_LABELS[p.resource]} · ${d} km`, 44, y + 14);
      y += 36;
    }
    ctx.fillStyle = '#9fb6dd';
    ctx.font = `11px ${FONT}`;
    ctx.fillText('E near a world: survey / mine', 22, y + 4);
    ctx.fillText('Dock at Hearthgate to sell', 22, y + 20);
  }

  function drawLogPanel(state) {
    panel(ctx, VIEW.width - 278, 70, 268, 262, 0.72);
    ctx.fillStyle = '#ffd98a';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('LOG — WHAT WAS FOUND', VIEW.width - 266, 88);
    ctx.font = `11px ${FONT}`;
    let y = 108;
    const entries = state.log.slice(-7);
    for (const e of entries) {
      ctx.fillStyle = '#7fa3d8';
      ctx.fillText(e.t, VIEW.width - 266, y);
      ctx.fillStyle = '#dbe7ff';
      const words = e.text.split(' ');
      let line = '';
      let ly = y;
      for (const w of words) {
        if (ctx.measureText(`${line} ${w}`).width > 196) {
          ctx.fillText(line, VIEW.width - 222, ly);
          line = w;
          ly += 13;
        } else {
          line = line ? `${line} ${w}` : w;
        }
      }
      ctx.fillText(line, VIEW.width - 222, ly);
      y = ly + 20;
    }
    // Mission checklist.
    const my = 70 + 262 + 10;
    panel(ctx, VIEW.width - 278, my, 268, 96, 0.72);
    ctx.fillStyle = '#ffd98a';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('MISSION', VIEW.width - 266, my + 18);
    ctx.font = `12px ${FONT}`;
    const rows = [
      [`Survey all 6 worlds`, state.surveyed >= 6],
      [`Haul 120 units home`, state.collected >= MISSION.haulTotal],
      [`Bank ${MISSION.creditsTotal} credits`, state.credits >= MISSION.creditsTotal],
    ];
    rows.forEach(([text, done], i) => {
      ctx.fillStyle = done ? '#7cf2bd' : '#dbe7ff';
      ctx.fillText(`${done ? '☑' : '☐'} ${text}`, VIEW.width - 266, my + 40 + i * 20);
    });
  }

  function drawMinimap(state) {
    const w = 190;
    const h = 132;
    const x = VIEW.width - w - 10;
    const y = VIEW.height - h - 40;
    panel(ctx, x, y, w, h, 0.72);
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(x + SUN.x * sx, y + SUN.y * sy, 6, 0, Math.PI * 2);
    ctx.fill();
    for (const p of state.planets) {
      ctx.fillStyle = p.surveyed ? '#7cf2bd' : p.color;
      ctx.beginPath();
      ctx.arc(x + p.x * sx, y + p.y * sy, p.surveyed ? 4.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#8fd8ff';
    ctx.fillRect(x + STATION.x * sx - 3, y + STATION.y * sy - 3, 6, 6);
    const s = state.ship;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x + s.x * sx + 6, y + s.y * sy);
    ctx.lineTo(x + s.x * sx - 5, y + s.y * sy - 4);
    ctx.lineTo(x + s.x * sx - 5, y + s.y * sy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9fb6dd';
    ctx.font = `10px ${FONT}`;
    ctx.fillText('STAR CHART', x + 8, y + 12);
  }

  function drawHints() {
    ctx.fillStyle = 'rgba(6,10,22,0.72)';
    roundRect(ctx, 10, VIEW.height - 32, VIEW.width - 20, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#c7d6f2';
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      'WASD / Arrows — thrust    •    Click a world — autopilot    •    E — survey / mine    •    Space — brake    •    P — pause    •    H — help    •    M — mute',
      VIEW.width / 2, VIEW.height - 20,
    );
    ctx.textAlign = 'left';
  }

  function drawFlare(state) {
    if (state.flareWarn > 0) {
      const blink = Math.floor(state.time * 4) % 2 === 0;
      ctx.fillStyle = blink ? 'rgba(255,95,110,0.9)' : 'rgba(255,95,110,0.55)';
      roundRect(ctx, VIEW.width / 2 - 210, 68, 420, 30, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`⚠ SOLAR FLARE IN ${Math.ceil(state.flareWarn)}s — TAKE SHELTER`, VIEW.width / 2, 83);
      ctx.textAlign = 'left';
    }
    if (state.flareFlash > 0) {
      ctx.fillStyle = `rgba(255,220,150,${state.flareFlash * 0.35})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawTitleChart(state, time) {
    // A framed star chart of the whole system — the title screen's centrepiece.
    const pw = 860;
    const ph = 470;
    const px = (VIEW.width - pw) / 2;
    const py = 158;
    panel(ctx, px, py, pw, ph, 0.66);
    const sx = pw / WORLD.width;
    const sy = ph / WORLD.height;
    for (const st of state.stars) {
      ctx.globalAlpha = st.a;
      ctx.fillStyle = '#cdd9f5';
      ctx.fillRect(px + st.x * sx, py + st.y * sy, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(px + SUN.x * sx, py + SUN.y * sy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SOL', px + SUN.x * sx, py + SUN.y * sy + 26);
    for (const p of state.planets) {
      const x = px + p.x * sx;
      const y = py + p.y * sy;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.glow;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillText(p.name, x, y - 14);
      ctx.fillStyle = p.glow;
      ctx.font = `10px ${FONT}`;
      ctx.fillText(RESOURCE_LABELS[p.resource], x, y + 22);
    }
    ctx.fillStyle = '#8fd8ff';
    ctx.fillRect(px + STATION.x * sx - 5, py + STATION.y * sy - 5, 10, 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText('HEARTHGATE', px + STATION.x * sx, py + STATION.y * sy - 14);
    // The ship, parked at the station, gently bobbing.
    const bob = Math.sin(time * 1.4) * 4;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(px + STATION.x * sx + 26, py + STATION.y * sy + 30 + bob);
    ctx.lineTo(px + STATION.x * sx + 12, py + STATION.y * sy + 38 + bob);
    ctx.lineTo(px + STATION.x * sx + 12, py + STATION.y * sy + 22 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.textAlign = 'left';
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(3,5,12,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(ctx, VIEW.width / 2 - 330, 150, 660, 400, 0.94);
    ctx.fillStyle = accent || '#ffd98a';
    ctx.font = `bold 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW.width / 2, 210);
    ctx.fillStyle = '#dbe7ff';
    ctx.font = `15px ${FONT}`;
    let y = 258;
    for (const line of lines) {
      ctx.fillText(line, VIEW.width / 2, y);
      y += 28;
    }
    ctx.textAlign = 'left';
    return y;
  }

  function draw(state, screen, best, ui) {
    const time = state.time;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.textBaseline = 'alphabetic';
    if (screen === SCREEN_TITLE) {
      drawBackground(state, { x: 700, y: 540 }, time);
      ctx.fillStyle = '#ffd98a';
      ctx.font = `bold 54px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('STARLIGHT PROSPECTOR', VIEW.width / 2, 78);
      ctx.fillStyle = '#c7d6f2';
      ctx.font = `18px ${FONT}`;
      ctx.fillText('Chart six unmapped worlds. Haul their riches home. Mind the sun.', VIEW.width / 2, 112);
      ctx.fillStyle = '#9fb6dd';
      ctx.font = `14px ${FONT}`;
      ctx.fillText('A complete space exploration game — fly, survey, mine, survive', VIEW.width / 2, 138);
      drawTitleChart(state, time);
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 17px ${FONT}`;
      ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', VIEW.width / 2, 668);
      ctx.fillStyle = '#9fb6dd';
      ctx.font = `13px ${FONT}`;
      ctx.fillText('WASD / Arrows thrust · Click a world to autopilot · E survey / mine · Space brake · P pause · H help', VIEW.width / 2, 694);
      if (best > 0) {
        ctx.fillStyle = '#7cf2bd';
        ctx.font = `bold 13px ${FONT}`;
        ctx.fillText(`BEST HAUL: ${best} CREDITS`, VIEW.width / 2, 640);
      }
      ctx.textAlign = 'left';
      window.__shotReady = window.__shotReady || false;
      return;
    }

    const cam = camera(state);
    drawBackground(state, cam, time);
    drawSun(cam);
    for (const p of state.planets) drawPlanet(ctx, p, cam, time, true);
    drawStation(cam, time);
    drawAsteroids(state, cam);
    drawShip(state, cam, time);
    drawTopBar(state);
    drawWorldsPanel(state);
    drawLogPanel(state);
    drawMinimap(state);
    drawHints();
    drawFlare(state);

    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(3,5,12,0.66)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 40px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 8);
      ctx.fillStyle = '#c7d6f2';
      ctx.font = `16px ${FONT}`;
      ctx.fillText('Press P or Space to keep flying', VIEW.width / 2, VIEW.height / 2 + 30);
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_HELP) {
      const y = overlayPanel('HOW TO FLY', [
        'WASD / Arrow keys — thrust in that direction (burns fuel)',
        'Click a world on the map — autopilot flies you there',
        'Click empty space — set a course for that point',
        'E — survey a new world, then mine it (when close)',
        'Space — brake    •    P — pause    •    M — mute    •    R — restart',
        'Dock at Hearthgate (blue station) to refuel and sell cargo',
        'Shelter near a world when a solar flare is warned',
        'Beware the sun and the asteroids — both eat hull',
        '',
        'WIN: survey all 6 worlds and bank 240 credits at Hearthgate.',
      ], '#8fd8ff');
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Press H or Space to return to the flight', VIEW.width / 2, y + 6);
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_WIN) {
      const y = overlayPanel('★ MISSION COMPLETE ★', [
        `All 6 worlds surveyed. ${state.collected} units hauled home.`,
        `${state.credits} credits banked at Hearthgate.`,
        `Finished in ${String(Math.floor(state.time / 60)).padStart(2, '0')}:${String(Math.floor(state.time % 60)).padStart(2, '0')} — hull ${Math.ceil(state.ship.hull)}% intact.`,
        `Best haul: ${Math.max(best, state.credits)} credits.`,
        '',
        'The sector is charted. The Prospector flies again tomorrow.',
      ], '#7cf2bd');
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Press R or Space to fly a new expedition', VIEW.width / 2, y + 6);
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_OVER) {
      const reason = state.overReason === 'fuel'
        ? 'OUT OF FUEL — adrift in the dark between worlds.'
        : 'HULL BREACH — the Prospector is lost.';
      const y = overlayPanel('EXPEDITION LOST', [
        reason,
        `Surveyed ${state.surveyed} of 6 worlds · ${state.collected} units hauled · ${state.credits} credits banked.`,
        '',
        'Tip: dock at Hearthgate often — fuel and credits both live there.',
      ], '#ff5f6e');
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Press R or Space to try again', VIEW.width / 2, y + 6);
      ctx.textAlign = 'left';
    }
    if (ui && ui.muted) {
      ctx.fillStyle = '#9fb6dd';
      ctx.font = `12px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText('🔇 muted', VIEW.width - 24, VIEW.height - 44);
      ctx.textAlign = 'left';
    }
  }

  return { draw };
}

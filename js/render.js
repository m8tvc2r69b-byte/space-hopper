// All canvas drawing. Everything takes its colours from a palette.
import { CONFIG } from './config.js';
import { PALETTES, colorOf } from './palette.js';

const W = CONFIG.world.width;
const R = CONFIG.hopper.radius;
const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

// ---------------------------------------------------------------- hopper ---
// The hero: a round space hopper with two horn handles. (x, y) = centre.
export function drawHopper(ctx, x, y, r, pal, o = {}) {
  const hp = pal.hero;
  const sq = o.sq || 0;
  const look = o.look || 0;
  ctx.save();
  ctx.translate(x, y + r);
  ctx.scale(1 + sq * 0.6, 1 - sq);
  ctx.translate(0, -r);
  if (o.rot) ctx.rotate(o.rot);

  if (o.aura) {
    ctx.fillStyle = hp.aura;
    circle(ctx, 0, 0, r * (1.45 + 0.08 * Math.sin((o.time || 0) * 12)));
    ctx.fill();
  }
  if (o.flyKind === 'jetpack') drawJetpackWorn(ctx, r, pal, o.time || 0);

  // horn handles (behind the body)
  ctx.lineCap = 'round';
  ctx.strokeStyle = hp.horn;
  ctx.lineWidth = r * 0.27;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * r * 0.34, -r * 0.68);
    ctx.quadraticCurveTo(s * r * 0.66, -r * 1.22, s * r * 0.24, -r * 1.42);
    ctx.stroke();
  }

  // body
  ctx.fillStyle = hp.body;
  circle(ctx, 0, 0, r);
  ctx.fill();
  ctx.fillStyle = hp.shine;
  ctx.beginPath();
  ctx.ellipse(-r * 0.42, -r * 0.5, r * 0.27, r * 0.15, -0.7, 0, TAU);
  ctx.fill();

  // face
  const lx = look * r * 0.14;
  ctx.fillStyle = hp.cheek;
  for (const s of [-1, 1]) { circle(ctx, s * r * 0.56 + lx, r * 0.2, r * 0.12); ctx.fill(); }
  ctx.fillStyle = hp.face;
  ctx.strokeStyle = hp.face;
  ctx.lineWidth = r * 0.09;
  if (o.dead) {
    for (const s of [-1, 1]) {
      const ex = s * r * 0.33, ey = -r * 0.1, k = r * 0.11;
      ctx.beginPath();
      ctx.moveTo(ex - k, ey - k); ctx.lineTo(ex + k, ey + k);
      ctx.moveTo(ex + k, ey - k); ctx.lineTo(ex - k, ey + k);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-r * 0.22, r * 0.4);
    ctx.quadraticCurveTo(-r * 0.11, r * 0.3, 0, r * 0.4);
    ctx.quadraticCurveTo(r * 0.11, r * 0.5, r * 0.22, r * 0.4);
    ctx.stroke();
  } else {
    if (o.blink) {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.33 + lx - r * 0.1, -r * 0.08);
        ctx.lineTo(s * r * 0.33 + lx + r * 0.1, -r * 0.08);
        ctx.stroke();
      }
    } else {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(s * r * 0.33 + lx, -r * 0.1, r * 0.11, r * 0.16, 0, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = hp.glint;
      for (const s of [-1, 1]) { circle(ctx, s * r * 0.33 + lx - r * 0.03, -r * 0.16, r * 0.045); ctx.fill(); }
    }
    ctx.fillStyle = hp.face;
    if (o.mouthO) {
      ctx.beginPath();
      ctx.ellipse(lx, r * 0.36, r * 0.1, r * 0.12, 0, 0, TAU);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(lx, r * 0.14, r * 0.3, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.stroke();
    }
  }

  if (o.flyKind === 'propeller') drawPropellerHat(ctx, 0, -r * 0.92, r * 0.36, pal, o.time || 0, 30);
  ctx.restore();
}

function drawPropellerHat(ctx, x, y, s, pal, time, spin) {
  const b = pal.boosts;
  ctx.fillStyle = b.propeller;
  ctx.beginPath();
  ctx.arc(x, y, s, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = b.jetpack;
  ctx.lineWidth = s * 0.22;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x, y - s * 1.45); ctx.stroke();
  ctx.fillStyle = b.propellerBlade;
  const bw = s * 1.6 * Math.abs(Math.cos(time * spin));
  ctx.beginPath();
  ctx.ellipse(x, y - s * 1.5, Math.max(bw, s * 0.15), s * 0.22, 0, 0, TAU);
  ctx.fill();
}

function drawJetpackWorn(ctx, r, pal, time) {
  const b = pal.boosts;
  for (const s of [-1, 1]) {
    const tx = s * r * 0.82;
    const fl = r * (0.55 + 0.25 * Math.abs(Math.sin(time * 40 + s)));
    ctx.fillStyle = b.flame;
    ctx.beginPath();
    ctx.moveTo(tx - r * 0.17, r * 0.62);
    ctx.lineTo(tx, r * 0.62 + fl);
    ctx.lineTo(tx + r * 0.17, r * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = b.flameCore;
    ctx.beginPath();
    ctx.moveTo(tx - r * 0.08, r * 0.62);
    ctx.lineTo(tx, r * 0.62 + fl * 0.55);
    ctx.lineTo(tx + r * 0.08, r * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = b.jetpack;
    rr(ctx, tx - r * 0.2, -r * 0.35, r * 0.4, r * 1.0, r * 0.18);
    ctx.fill();
    ctx.fillStyle = b.jetpackTip;
    rr(ctx, tx - r * 0.2, -r * 0.35, r * 0.4, r * 0.22, r * 0.1);
    ctx.fill();
  }
}

// -------------------------------------------------------------- monsters ---
function drawMonster(ctx, m, x, y, pal, time, look) {
  const c = pal.monsters, r = m.r;
  ctx.save();
  ctx.translate(x, y);
  if (!m.alive) {
    ctx.globalAlpha = Math.max(0, 1 - m.dying / 1.2);
    ctx.rotate(m.dying * 6);
    ctx.scale(1 - m.dying * 0.3, 1 - m.dying * 0.3);
  }
  const eye = (ex, ey, er, lookAmt = 0.45) => {
    ctx.fillStyle = c.eyeWhite; circle(ctx, ex, ey, er); ctx.fill();
    ctx.fillStyle = c.pupil;
    circle(ctx, ex + look.x * er * lookAmt, ey + look.y * er * lookAmt, er * 0.48); ctx.fill();
  };
  if (m.type === 'blob') {
    // squat block with one big eye and an antenna
    ctx.strokeStyle = c.blobDark; ctx.lineWidth = r * 0.12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -r * 0.85); ctx.lineTo(r * 0.15, -r * 1.25); ctx.stroke();
    ctx.fillStyle = c.blobDark;
    circle(ctx, r * 0.15, -r * 1.3, r * 0.14); ctx.fill();
    for (const s of [-1, 1]) { rr(ctx, s * r * 0.55 - r * 0.22, r * 0.62, r * 0.44, r * 0.34, r * 0.15); ctx.fill(); }
    ctx.fillStyle = c.blob;
    rr(ctx, -r, -r * 0.9, r * 2, r * 1.65, r * 0.55); ctx.fill();
    eye(0, -r * 0.2, r * 0.42);
    ctx.fillStyle = c.eyeWhite;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.3 - r * 0.1, r * 0.38);
      ctx.lineTo(s * r * 0.3 + r * 0.1, r * 0.38);
      ctx.lineTo(s * r * 0.3, r * 0.55);
      ctx.closePath(); ctx.fill();
    }
  } else if (m.type === 'drifter') {
    // little winged capsule
    const flap = Math.abs(Math.sin(time * 14 + m.phase));
    ctx.fillStyle = c.drifterWing;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * r * 0.95, -r * 0.35, r * 0.5, r * (0.12 + 0.28 * flap), s * -0.3, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = c.drifter;
    rr(ctx, -r, -r * 0.7, r * 2, r * 1.4, r * 0.7); ctx.fill();
    eye(-r * 0.36, -r * 0.08, r * 0.25);
    eye(r * 0.36, -r * 0.08, r * 0.25);
    ctx.strokeStyle = c.pupil; ctx.lineWidth = r * 0.09; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, r * 0.25, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else {
    // spiky urchin
    const n = 10, rot = time * 0.8 + m.phase;
    ctx.fillStyle = c.spikyDark;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * TAU, a1 = a - Math.PI / n, a2 = a + Math.PI / n;
      ctx.moveTo(Math.cos(a1) * r * 0.7, Math.sin(a1) * r * 0.7);
      ctx.lineTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05);
      ctx.lineTo(Math.cos(a2) * r * 0.7, Math.sin(a2) * r * 0.7);
    }
    ctx.fill();
    ctx.fillStyle = c.spiky;
    circle(ctx, 0, 0, r * 0.78); ctx.fill();
    eye(-r * 0.28, -r * 0.05, r * 0.2);
    eye(r * 0.28, -r * 0.05, r * 0.2);
    ctx.strokeStyle = c.pupil; ctx.lineWidth = r * 0.1; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.38); ctx.lineTo(-r * 0.12, -r * 0.24);
    ctx.moveTo(r * 0.5, -r * 0.38); ctx.lineTo(r * 0.12, -r * 0.24);
    ctx.moveTo(-r * 0.18, r * 0.36); ctx.lineTo(r * 0.18, r * 0.36);
    ctx.stroke();
  }
  ctx.restore();
}

// -------------------------------------------------------------- wormhole ---
function drawWormhole(ctx, w, x, y, pal) {
  const c = pal.wormhole;
  const s = w.used ? Math.max(0, 1 - w.anim) : 1;
  if (s <= 0) return;
  const r = w.r * s * (1 + 0.04 * Math.sin(w.phase * 3));
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = c.halo;
  circle(ctx, 0, 0, r * 1.35); ctx.fill();
  const rings = [c.outer, c.outer, c.mid, c.mid, c.inner, c.inner];
  ctx.lineCap = 'round';
  for (let i = 0; i < rings.length; i++) {
    const rad = r * (1 - i * 0.14);
    const a = w.phase * (2.2 + i * 0.7) + i * 1.3;
    ctx.strokeStyle = rings[i];
    ctx.lineWidth = r * 0.11;
    ctx.beginPath(); ctx.arc(0, 0, rad, a, a + Math.PI * 1.25); ctx.stroke();
  }
  ctx.fillStyle = c.core;
  circle(ctx, 0, 0, r * 0.24); ctx.fill();
  ctx.fillStyle = c.glint;
  const ga = -w.phase * 4;
  circle(ctx, Math.cos(ga) * r * 0.55, Math.sin(ga) * r * 0.55, r * 0.07); ctx.fill();
  ctx.restore();
}

// ----------------------------------------------------------------- boosts ---
function drawBoost(ctx, b, x, base, pal, time) {
  const c = pal.boosts;
  if (b.type === 'spring') {
    const h = b.h + b.anim * 12;
    ctx.strokeStyle = c.spring; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    const coils = 4;
    for (let i = 0; i <= coils; i++) {
      const yy = base - (i / coils) * (h - 3);
      const xx = x + (i % 2 ? b.w - 3 : 3);
      i === 0 ? ctx.moveTo(xx, yy) : ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    ctx.fillStyle = c.springCap;
    rr(ctx, x - 1, base - h - 2, b.w + 2, 4.5, 2); ctx.fill();
  } else if (b.type === 'trampoline') {
    const dip = b.anim * 5;
    ctx.strokeStyle = c.trampolineLegs; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 4, base); ctx.lineTo(x + 6, base - b.h + 2);
    ctx.moveTo(x + b.w - 4, base); ctx.lineTo(x + b.w - 6, base - b.h + 2);
    ctx.stroke();
    ctx.strokeStyle = c.trampoline; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 2, base - b.h);
    ctx.quadraticCurveTo(x + b.w / 2, base - b.h + 3 + dip, x + b.w - 2, base - b.h);
    ctx.stroke();
  } else if (b.type === 'propeller') {
    drawPropellerHat(ctx, x + b.w / 2, base, b.w * 0.42, pal, time, 4);
  } else if (b.type === 'jetpack') {
    ctx.fillStyle = c.jetpack;
    rr(ctx, x + 1, base - b.h, b.w / 2 - 2, b.h, 5); ctx.fill();
    rr(ctx, x + b.w / 2 + 1, base - b.h, b.w / 2 - 2, b.h, 5); ctx.fill();
    ctx.fillStyle = c.jetpackTip;
    rr(ctx, x + 1, base - b.h, b.w / 2 - 2, 6, 3); ctx.fill();
    rr(ctx, x + b.w / 2 + 1, base - b.h, b.w / 2 - 2, 6, 3); ctx.fill();
  }
}

// --------------------------------------------------------------- renderer ---
export class Renderer {
  constructor(canvas, stage) {
    this.canvas = canvas;
    this.stage = stage;
    this.ctx = canvas.getContext('2d');
    this.viewH = 700;
    this.resize();
  }

  resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    let cssW = vw;
    const cssH = vh;
    if (cssW / cssH > CONFIG.world.maxAspect) cssW = Math.round(cssH * CONFIG.world.maxAspect);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.stage.style.width = cssW + 'px';
    this.stage.style.height = cssH + 'px';
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.scale = this.canvas.width / W;
    this.viewH = this.canvas.height / this.scale;
  }

  screenToWorld(clientX, clientY, camY) {
    const rect = this.canvas.getBoundingClientRect();
    const lx = ((clientX - rect.left) / rect.width) * W;
    const ly = ((clientY - rect.top) / rect.height) * this.viewH;
    return { x: lx, y: camY + this.viewH - ly };
  }

  draw(game, debug) {
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    if (game.wipe) {
      const wp = game.wipe;
      this.scene(game, PALETTES[wp.from]);
      const far = Math.max(
        Math.hypot(wp.x, wp.y), Math.hypot(W - wp.x, wp.y),
        Math.hypot(wp.x, this.viewH - wp.y), Math.hypot(W - wp.x, this.viewH - wp.y));
      const e = 1 - Math.pow(1 - Math.min(1, wp.t), 3);
      const rad = far * e;
      ctx.save();
      circle(ctx, wp.x, wp.y, rad);
      ctx.clip();
      this.scene(game, PALETTES[wp.to]);
      ctx.restore();
      ctx.strokeStyle = PALETTES[wp.to].wormhole.outer;
      ctx.globalAlpha = 1 - e;
      ctx.lineWidth = 4;
      circle(ctx, wp.x, wp.y, rad);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      this.scene(game, PALETTES[game.theme]);
    }
    if (debug) this.debug(game, PALETTES[game.theme], debug);
  }

  scene(game, pal) {
    const ctx = this.ctx, H = this.viewH, cam = game.camY, t = game.time;
    const Y = (y) => H - (y - cam);

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    // background dots with slight parallax
    const par = cam * 0.35, rowH = 64;
    const row0 = Math.floor(par / rowH) - 1, rows = Math.ceil(H / rowH) + 2;
    ctx.fillStyle = pal.bgDots;
    for (let j = row0; j < row0 + rows; j++) {
      for (let k = 0; k < 2; k++) {
        const n = j * 2 + k;
        const x = hash(n) * W;
        const yy = H - (j * rowH + hash(n + 0.5) * rowH - par);
        circle(ctx, x, yy, 1.2 + hash(n + 0.25) * 1.8);
        ctx.fill();
      }
    }

    // platforms
    for (const p of game.world.platforms) {
      if (p.state === 'gone' || p.state === 'broken') continue;
      const y = Y(p.y);
      if (y < -60 || y > H + 40) continue;
      let x = p.x, w = p.w;
      ctx.globalAlpha = 1;
      if (p.state === 'vanish') {
        ctx.globalAlpha = 1 - p.anim;
        const s = 1 - p.anim * 0.3;
        x += (w - w * s) / 2; w *= s;
      }
      ctx.fillStyle = pal.shadow;
      rr(ctx, x, y + 3, w, p.h, 7); ctx.fill();
      if (p.kind === 'disappearing') {
        ctx.fillStyle = pal.platform.disappearing;
        rr(ctx, x, y, w, p.h, 7); ctx.fill();
        ctx.strokeStyle = pal.platform.disappearingEdge;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        rr(ctx, x + 1, y + 1, w - 2, p.h - 2, 6); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = pal.platform[p.kind];
        rr(ctx, x, y, w, p.h, 7); ctx.fill();
        if (p.kind === 'breaking') {
          ctx.strokeStyle = pal.platform.breakingCrack;
          ctx.lineWidth = 2; ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(x + w * 0.5 - 2, y + 1);
          ctx.lineTo(x + w * 0.5 + 3, y + p.h * 0.45);
          ctx.lineTo(x + w * 0.5 - 3, y + p.h * 0.7);
          ctx.lineTo(x + w * 0.5 + 1, y + p.h - 1);
          ctx.stroke();
        } else if (p.kind === 'moving') {
          ctx.fillStyle = pal.platform.detail;
          const dir = p.vx >= 0 ? 1 : -1;
          for (const off of [0.3, 0.7]) {
            const cx = x + w * off, cy = y + p.h / 2;
            ctx.beginPath();
            ctx.moveTo(cx + dir * 4, cy);
            ctx.lineTo(cx - dir * 3, cy - 4);
            ctx.lineTo(cx - dir * 3, cy + 4);
            ctx.closePath(); ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;
      if (p.boost) drawBoost(ctx, p.boost, p.x + p.boost.ox, y, pal, t);
    }

    for (const w of game.world.wormholes) {
      const y = Y(w.y);
      if (y > -60 && y < H + 60) drawWormhole(ctx, w, w.x, y, pal);
    }

    const h = game.hopper;
    for (const m of game.world.monsters) {
      const y = Y(m.y);
      if (y < -60 || y > H + 60) continue;
      const dx = h.x - m.x, dy = -(h.y - m.y), d = Math.hypot(dx, dy) || 1;
      drawMonster(ctx, m, m.x, y, pal, t, { x: dx / d, y: dy / d });
    }

    // effects
    for (const e of game.effects) {
      if (e.type === 'particle') {
        ctx.globalAlpha = Math.max(0, e.life / e.max);
        ctx.fillStyle = colorOf(pal, e.color);
        circle(ctx, e.x, Y(e.y), e.size); ctx.fill();
      } else if (e.type === 'break') {
        const fall = 0.5 * 900 * e.t * e.t, y = Y(e.y) + fall;
        ctx.globalAlpha = Math.max(0, 1 - e.t / 1.2);
        ctx.fillStyle = pal.platform.breaking;
        for (const s of [-1, 1]) {
          ctx.save();
          ctx.translate(e.x + e.w / 2 + s * (e.w / 4 + e.t * 30), y + e.h / 2);
          ctx.rotate(s * e.t * 2.5);
          rr(ctx, -e.w / 4, -e.h / 2, e.w / 2 - 1, e.h, 6); ctx.fill();
          ctx.restore();
        }
      } else if (e.type === 'drop') {
        ctx.save();
        ctx.translate(e.x, Y(e.y));
        ctx.rotate(e.rot);
        if (e.kind === 'propeller') drawPropellerHat(ctx, 0, 0, R * 0.36, pal, 0, 0);
        else drawBoost(ctx, { type: 'jetpack', w: 24, h: 28 }, -12, 14, pal, 0);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = pal.projectile;
    for (const p of game.projectiles) { circle(ctx, p.x, Y(p.y), CONFIG.shooting.radius); ctx.fill(); }

    // hopper
    const flipT = h.flipT;
    const rot = flipT >= 0 ? TAU * (1 - Math.pow(1 - flipT / CONFIG.boosts.trampoline.flipTime, 2)) : 0;
    const stretch = h.flyTimer > 0 ? 0 : Math.max(-0.12, -Math.max(0, h.vy) / 9000);
    drawHopper(ctx, h.x, Y(h.y), R, pal, {
      sq: h.sq + stretch,
      rot,
      look: Math.max(-1, Math.min(1, h.vx / CONFIG.physics.maxSpeedX)),
      dead: h.dead,
      blink: !h.dead && (t % 3.4) < 0.12,
      mouthO: h.shootT > 0,
      flyKind: h.flyKind,
      aura: !h.dead && (h.flyTimer > 0 || h.grace > 0 || game.god),
      time: t,
    });
  }

  debug(game, pal, info) {
    const ctx = this.ctx, H = this.viewH, cam = game.camY;
    const Y = (y) => H - (y - cam);
    ctx.lineWidth = 1;
    // path links
    ctx.strokeStyle = pal.debug.path;
    ctx.globalAlpha = 0.5;
    for (const L of game.world.links) {
      if (!L.a.onPath) continue;
      ctx.beginPath();
      ctx.moveTo(L.a.x + L.a.w / 2, Y(L.a.y));
      ctx.lineTo(L.b.x + L.b.w / 2, Y(L.b.y));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = pal.debug.hit;
    for (const p of game.world.platforms) {
      if (p.state !== 'ok') continue;
      ctx.strokeRect(p.x, Y(p.y), p.w, p.h);
      if (p.boost) ctx.strokeRect(p.x + p.boost.ox, Y(p.y) - p.boost.h, p.boost.w, p.boost.h);
    }
    for (const m of game.world.monsters) {
      if (!m.alive) continue;
      circle(ctx, m.x, Y(m.y), m.r * CONFIG.monsters.hitScale); ctx.stroke();
    }
    for (const w of game.world.wormholes) { circle(ctx, w.x, Y(w.y), w.r * 0.55); ctx.stroke(); }
    const h = game.hopper;
    circle(ctx, h.x, Y(h.y), R); ctx.stroke();
    const foot = R * CONFIG.hopper.footFraction;
    ctx.beginPath(); ctx.moveTo(h.x - foot, Y(h.y - R)); ctx.lineTo(h.x + foot, Y(h.y - R)); ctx.stroke();

    const lines = [
      `FPS ${info.fps.toFixed(0)}   mode ${game.mode}`,
      `level ${info.level}/10  (t=${info.t.toFixed(2)})`,
      `height ${game.score}  vy ${h.vy.toFixed(0)}`,
      `tilt ${info.axis.toFixed(2)}${game.god ? '   GOD' : ''}`,
      'W wormhole  M monster  G god  T theme',
      '1 spring 2 trampoline 3 propeller 4 jetpack',
    ];
    ctx.font = '11px ui-monospace, Menlo, monospace';
    ctx.textBaseline = 'top';
    ctx.fillStyle = pal.bg;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(4, H - 8 - lines.length * 14, 250, lines.length * 14 + 4);
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.debug.text;
    lines.forEach((s, i) => ctx.fillText(s, 8, H - 6 - (lines.length - i) * 14));
  }
}

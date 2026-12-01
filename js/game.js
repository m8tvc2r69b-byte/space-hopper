// One run of the game: hopper, world, projectiles, effects, camera, theme.
import { CONFIG } from './config.js';
import { World } from './world.js';
import { stepBody, landsOn } from './physics.js';

const W = CONFIG.world.width;
const R = CONFIG.hopper.radius;
const HC = CONFIG.hopper;
const BC = CONFIG.boosts;
const MC = CONFIG.monsters;
const SC = CONFIG.shooting;
const WH = CONFIG.wormhole;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function circleRect(cx, cy, r, x, y, w, h) {
  const nx = clamp(cx, x, x + w), ny = clamp(cy, y, y + h);
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

export class Game {
  constructor(mode, viewH, { attract = false, onThemeChange = () => {}, rng } = {}) {
    this.mode = mode;
    this.viewH = viewH;
    this.attract = attract;
    this.onThemeChange = onThemeChange;
    this.world = new World(mode, rng);
    this.hopper = {
      x: W / 2, y: R, prevY: R, vx: 0, vy: CONFIG.physics.jumpVelocity,
      flyTimer: 0, flySpeed: 0, flyKind: null, grace: 0,
      sq: 0, sqv: 0, flipT: -1, dead: false, shootT: 0,
    };
    // on the menu the hopper bounces higher up the screen, above the settings card
    this.camY = attract ? -viewH * 0.42 : -CONFIG.camera.startOffset;
    this.maxY = 0;
    this.score = 0;
    this.time = 0;
    this.fireCd = 0;
    this.projectiles = [];
    this.effects = [];
    this.theme = 'light';
    this.wipe = null;
    this.god = false;
    this.over = false;
    this.debugMonster = 0;
    this.world.ensure(this.camY + viewH + CONFIG.generation.lookAhead);
  }

  get invulnerable() {
    const h = this.hopper;
    return h.flyTimer > 0 || h.grace > 0 || this.god;
  }

  screenY(y) { return this.viewH - (y - this.camY); }

  update(dt, axis) {
    if (this.over) return;
    this.time += dt;
    const h = this.hopper;
    if (h.dead) axis = 0;
    if (this.fireCd > 0) this.fireCd -= dt;
    if (h.shootT > 0) h.shootT -= dt;

    const wasFlying = h.flyTimer > 0;
    stepBody(h, axis, dt);
    if (wasFlying && h.flyTimer <= 0) this.endFlight();
    if (h.grace > 0) h.grace -= dt;

    // squash & stretch: a damped spring
    h.sqv += (-HC.squashStiffness * h.sq - HC.squashDamping * h.sqv) * dt;
    h.sq = clamp(h.sq + h.sqv * dt, -0.35, 0.4);
    if (h.flipT >= 0) {
      h.flipT += dt;
      if (h.flipT >= BC.trampoline.flipTime) h.flipT = -1;
    }
    if (h.flyTimer > 0 && h.flyKind === 'wormhole' && Math.random() < 0.6) {
      this.particle(h.x + (Math.random() - 0.5) * R * 1.6, h.y - R * 0.6, 'wormhole.glint', 0.5, 3);
    }

    this.world.update(dt, this.time);
    if (!h.dead) {
      if (h.flyTimer <= 0 && h.vy < 0) this.checkLanding();
      this.checkPickups();
      this.checkMonsters();
      this.checkWormholes();
    }
    this.updateProjectiles(dt);
    this.updateEffects(dt);

    // camera only ever moves up
    const follow = this.viewH * CONFIG.camera.followLine;
    if (!this.attract && !h.dead && h.y - this.camY > follow) this.camY = h.y - follow;
    if (!h.dead) this.maxY = Math.max(this.maxY, h.y - R);
    this.score = Math.floor(this.maxY);

    this.world.ensure(this.camY + this.viewH + CONFIG.generation.lookAhead);
    this.world.cull(this.camY - 150);

    if (this.wipe) {
      this.wipe.t += dt / WH.wipeTime;
      if (this.wipe.t >= 1) this.wipe = null;
    }

    if (h.y + R < this.camY) {
      if (this.god && !h.dead) { h.y = this.camY + R; h.vy = CONFIG.physics.jumpVelocity * 1.4; }
      else this.over = true;
    }
  }

  bounce(top, velocity, squash = HC.landSquash) {
    const h = this.hopper;
    h.y = top + R;
    h.prevY = h.y;
    h.vy = velocity;
    h.sq = squash;
    h.sqv = 0;
  }

  checkLanding() {
    const h = this.hopper;
    let best = null, bestTop = -Infinity, onBoost = false;
    for (const p of this.world.platforms) {
      if (p.state !== 'ok') continue;
      const b = p.boost;
      if (b && (b.type === 'spring' || b.type === 'trampoline')) {
        const bx = p.x + b.ox, top = p.y + b.h;
        if (top > bestTop && landsOn(h, top, bx, bx + b.w)) { best = p; bestTop = top; onBoost = true; }
      }
      if (p.y > bestTop && landsOn(h, p.y, p.x, p.x + p.w)) { best = p; bestTop = p.y; onBoost = false; }
    }
    if (!best) return;
    if (onBoost) {
      const b = best.boost;
      b.anim = 1;
      if (b.type === 'spring') this.bounce(bestTop, BC.spring.velocity, 0.38);
      else { this.bounce(bestTop, BC.trampoline.velocity, 0.4); h.flipT = 0; }
    } else if (best.kind === 'breaking') {
      best.state = 'broken';
      this.effects.push({ type: 'break', x: best.x, y: best.y, w: best.w, h: best.h, t: 0 });
    } else {
      this.bounce(bestTop, CONFIG.physics.jumpVelocity);
      if (best.kind === 'disappearing') { best.state = 'vanish'; best.anim = 0; }
    }
  }

  checkPickups() {
    const h = this.hopper;
    if (h.flyTimer > 0) return;
    for (const p of this.world.platforms) {
      const b = p.boost;
      if (!b || p.state !== 'ok' || (b.type !== 'propeller' && b.type !== 'jetpack')) continue;
      if (circleRect(h.x, h.y, R, p.x + b.ox, p.y, b.w, b.h)) {
        p.boost = null;
        this.startFlight(b.type, BC[b.type].speed, BC[b.type].duration);
        return;
      }
    }
  }

  startFlight(kind, speed, duration) {
    const h = this.hopper;
    h.flyKind = kind;
    h.flyTimer = duration;
    h.flySpeed = speed;
    h.vy = speed;
    h.flipT = -1;
    h.sq = -0.25;
    h.sqv = 0;
  }

  endFlight() {
    const h = this.hopper;
    if (h.flyKind === 'propeller' || h.flyKind === 'jetpack') {
      this.effects.push({ type: 'drop', kind: h.flyKind, x: h.x, y: h.y + R * 0.6,
        vx: (Math.random() < 0.5 ? -1 : 1) * 70, vy: 150, rot: 0, vr: (Math.random() - 0.5) * 8, t: 0 });
    }
    h.flyKind = null;
    h.flyTimer = 0;
    h.grace = BC.invulnGrace;
  }

  checkMonsters() {
    const h = this.hopper;
    for (const m of this.world.monsters) {
      if (!m.alive) continue;
      const dx = h.x - m.x, dy = h.y - m.y, rr = R + m.r * MC.hitScale;
      if (dx * dx + dy * dy > rr * rr) continue;
      if (this.invulnerable) continue;
      if (h.vy < 0 && h.prevY > m.y + m.r * 0.25) {
        this.killMonster(m);
        this.bounce(h.y - R, MC.stompBounce, 0.35);
      } else {
        this.die();
        return;
      }
    }
  }

  killMonster(m) {
    m.alive = false;
    m.dying = 0;
    for (let i = 0; i < 10; i++) this.particle(m.x, m.y, 'monsters.' + m.type, 0.6, 4);
  }

  die() {
    const h = this.hopper;
    h.dead = true;
    h.vx = 0;
    h.vy = 280;
    h.flyTimer = 0;
    h.flyKind = null;
  }

  checkWormholes() {
    const h = this.hopper;
    for (const w of this.world.wormholes) {
      if (w.used) continue;
      const dx = h.x - w.x, dy = h.y - w.y, rr = R + w.r * 0.55;
      if (dx * dx + dy * dy < rr * rr) { this.enterWormhole(w); return; }
    }
  }

  enterWormhole(w) {
    w.used = true;
    w.anim = 0;
    this.flipTheme(w.x, this.screenY(w.y));
    this.startFlight('wormhole', WH.launchSpeed, WH.launchDuration);
    for (let i = 0; i < 16; i++) this.particle(w.x, w.y, 'wormhole.glint', 0.7, 5);
  }

  flipTheme(sx, sy) {
    const from = this.theme, to = from === 'light' ? 'dark' : 'light';
    this.theme = to;
    this.wipe = { from, to, x: sx, y: sy, t: 0 };
    this.onThemeChange(to);
  }

  shoot(wx, wy) {
    const h = this.hopper;
    if (this.over || h.dead || this.attract || this.fireCd > 0) return false;
    const ox = h.x, oy = h.y + R * 0.3;
    let dx = wx - ox, dy = wy - oy;
    const len = Math.hypot(dx, dy);
    if (len < 1) { dx = 0; dy = 1; } else { dx /= len; dy /= len; }
    this.projectiles.push({ x: ox + dx * R, y: oy + dy * R, vx: dx * SC.speed, vy: dy * SC.speed, dead: false });
    this.fireCd = SC.cooldown;
    h.shootT = 0.18;
    return true;
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x - SC.radius <= 0 || p.x + SC.radius >= W) { p.dead = true; continue; } // walls remove shots
      if (p.y > this.camY + this.viewH + 60 || p.y < this.camY - 60) { p.dead = true; continue; }
      for (const m of this.world.monsters) {
        if (!m.alive) continue;
        const dx = p.x - m.x, dy = p.y - m.y, rr = m.r + SC.radius;
        if (dx * dx + dy * dy < rr * rr) { this.killMonster(m); p.dead = true; break; }
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  particle(x, y, color, life, size) {
    const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 180;
    this.effects.push({ type: 'particle', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, size, color });
  }

  updateEffects(dt) {
    for (const e of this.effects) {
      if (e.type === 'particle') {
        e.x += e.vx * dt; e.y += e.vy * dt; e.vy -= 500 * dt; e.life -= dt;
      } else if (e.type === 'break') {
        e.t += dt;
      } else if (e.type === 'drop') {
        e.t += dt; e.x += e.vx * dt; e.vy -= CONFIG.physics.gravity * dt; e.y += e.vy * dt; e.rot += e.vr * dt;
      }
    }
    this.effects = this.effects.filter((e) =>
      e.type === 'particle' ? e.life > 0 : e.type === 'break' ? e.t < 1.2 : e.t < 2.5);
  }

  // ?debug helpers
  debugSpawn(what) {
    const h = this.hopper;
    const x = clamp(h.x, 40, W - 40);
    if (what === 'wormhole') this.world.spawnWormhole(x, h.y + 260);
    else if (what === 'monster') {
      const types = Object.keys(MC.types);
      this.world.spawnMonster(types[this.debugMonster++ % types.length], x, h.y + 280);
    } else {
      const y = h.vy > 0 ? h.y + 70 : h.y - R - 40;
      this.world.spawnBoostPlatform(what, x, y);
    }
  }
}

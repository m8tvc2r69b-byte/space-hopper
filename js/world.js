// Procedural world: platforms, boosts, monsters and wormholes.
//
// Guarantee: platforms are generated as a chain (the "path"). Each path
// platform is placed within the hopper's vertical AND horizontal reach of the
// previous one (walls included, worst case for moving platforms). Every other
// platform you can bounce on is also placed within reach of the next path
// platform above it. Each "link" (bounceable platform → next path platform)
// gets a corridor that monsters and wormholes are never placed in.
// Breaking platforms are never part of the path and never a link.
import { CONFIG, MODES } from './config.js';
import { JUMP_HEIGHT, MAX_PATH_GAP, reachX } from './physics.js';

const W = CONFIG.world.width;
const PL = CONFIG.platform;
const GEN = CONFIG.generation;
const R = CONFIG.hopper.radius;
const HALF = PL.width / 2;

export const BOOST_SIZE = {
  spring:     { w: 16, h: 12 },
  trampoline: { w: 36, h: 10 },
  propeller:  { w: 26, h: 20 },
  jetpack:    { w: 24, h: 28 },
};
const BOOST_ORDER = ['jetpack', 'propeller', 'trampoline', 'spring'];

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function mulberry32(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function difficultyAt(mode, height) {
  const m = MODES[mode];
  const t = clamp(height / m.rampHeight, 0, 1);
  const v = (k) => lerp(m[k][0], m[k][1], t);
  const gapMax = Math.min(v('gapMax'), MAX_PATH_GAP);
  return {
    t,
    level: Math.min(10, 1 + Math.floor(t * 10)),
    gapMin: Math.min(v('gapMin'), gapMax),
    gapMax,
    extras: v('extraPlatforms'),
    pathMoving: v('pathMoving'),
    pathDisappearing: v('pathDisappearing'),
    extraBreaking: v('extraBreaking'),
    extraMoving: v('extraMoving'),
    extraDisappearing: v('extraDisappearing'),
    moveSpeed: v('moveSpeed'),
    monsterChance: v('monsterChance'),
  };
}

// Space the hopper needs to get from platform a up to platform b.
export function corridorOf(a, b) {
  const pad = R + GEN.corridorPad;
  return {
    l: Math.min(a.cmin, b.cmin) - HALF - pad,
    r: Math.max(a.cmax, b.cmax) + HALF + pad,
    b: a.y - GEN.corridorPad,
    t: a.y + JUMP_HEIGHT + 2 * R + GEN.corridorPad,
  };
}
export const boxesOverlap = (a, b) => a.l < b.r && a.r > b.l && a.b < b.t && a.t > b.b;
const grow = (b, p) => ({ l: b.l - p, r: b.r + p, b: b.b - p, t: b.t + p });

// Full area a platform can ever occupy (moving range included).
export function platformExtent(p, headroom = 0) {
  return { l: p.cmin - HALF, r: p.cmax + HALF, b: p.y - p.h, t: p.y + headroom };
}

export class World {
  constructor(mode, rng = Math.random) {
    this.mode = mode;
    this.rng = rng;
    this.platforms = [];
    this.monsters = [];
    this.wormholes = [];
    this.links = [];
    this.path = [];
    this.nextId = 1;
    this.hazardY = 0;
    this.lastMonsterY = -1e9;
    this.lastWormholeY = -1e9;
    const start = this.addPlatform('standard', W / 2, 0, true);
    this.path.push(start);
    this.genY = 0;
  }

  rand(a, b) { return a + (b - a) * this.rng(); }

  addPlatform(kind, cx, y, onPath) {
    const p = {
      id: this.nextId++, kind, onPath,
      x: cx - HALF, y, w: PL.width, h: PL.height,
      cmin: cx, cmax: cx, vx: 0,
      boost: null, state: 'ok', anim: 0, next: null,
    };
    this.platforms.push(p);
    return p;
  }

  setMoving(p, cmin, cmax, speed) {
    p.kind = 'moving';
    p.cmin = cmin;
    p.cmax = cmax;
    p.x = this.rand(cmin, cmax) - HALF;
    p.vx = speed * (this.rng() < 0.5 ? -1 : 1);
  }

  // Generate until the path reaches topY, then place hazards that lag behind
  // (so every corridor that could touch them is already known).
  ensure(topY) {
    while (this.genY < topY) this.genStep();
    const lag = MAX_PATH_GAP + JUMP_HEIGHT + 2 * R + 150;
    while (this.hazardY + GEN.hazardBand < this.genY - lag) {
      this.placeHazards(this.hazardY, this.hazardY + GEN.hazardBand);
      this.hazardY += GEN.hazardBand;
    }
  }

  genStep() {
    const rng = this.rng;
    const prev = this.path[this.path.length - 1];
    const d = difficultyAt(this.mode, prev.y);
    const dy = this.rand(d.gapMin, d.gapMax);
    const y = prev.y + dy;
    const reach = reachX(dy) * GEN.reachSafety;

    // Centres reachable from EVERY position of prev (walls clamp the range).
    let lo = Math.max(HALF, prev.cmax - reach);
    let hi = Math.min(W - HALF, prev.cmin + reach);
    if (lo > hi) { lo = hi = clamp((prev.cmin + prev.cmax) / 2, HALF, W - HALF); }
    const c = this.rand(lo, hi);

    const roll = rng();
    const kind = roll < d.pathMoving ? 'moving'
      : roll < d.pathMoving + d.pathDisappearing ? 'disappearing' : 'standard';
    const p = this.addPlatform(kind === 'moving' ? 'standard' : kind, c, y, true);
    if (kind === 'moving') {
      const r = Math.min(PL.pathMoveRange, c - lo, hi - c);
      if (r >= PL.minMoveRange) this.setMoving(p, c - r, c + r, d.moveSpeed);
    }
    this.path.push(p);
    this.links.push({ a: prev, b: p });
    prev.next = p;
    this.maybeBoost(p);

    if (dy > 2 * GEN.extraMargin + 4) {
      const whole = Math.floor(d.extras);
      const n = whole + (rng() < d.extras - whole ? 1 : 0);
      for (let i = 0; i < n; i++) this.tryExtra(prev.y + GEN.extraMargin, y - GEN.extraMargin, p, d);
    }
    this.genY = y;
  }

  // An off-path platform between two path platforms. Bounceable ones must be
  // within reach of `target` (the next path platform) from every position.
  tryExtra(yLo, yHi, target, d) {
    const rng = this.rng;
    for (let attempt = 0; attempt < 8; attempt++) {
      const ey = this.rand(yLo, yHi);
      const roll = rng();
      let kind = roll < d.extraBreaking ? 'breaking'
        : roll < d.extraBreaking + d.extraMoving ? 'moving'
        : roll < d.extraBreaking + d.extraMoving + d.extraDisappearing ? 'disappearing' : 'standard';
      let cmin, cmax;
      if (kind === 'breaking') {
        cmin = cmax = this.rand(HALF, W - HALF);
      } else {
        const reach = reachX(target.y - ey) * GEN.reachSafety;
        const lo = Math.max(HALF, target.cmax - reach);
        const hi = Math.min(W - HALF, target.cmin + reach);
        if (lo > hi) continue;
        if (kind === 'moving' && hi - lo < PL.minMoveRange * 2) kind = 'standard';
        if (kind === 'moving') { cmin = lo; cmax = hi; }
        else cmin = cmax = this.rand(lo, hi);
      }
      const box = { l: cmin - HALF - 6, r: cmax + HALF + 6, b: ey - PL.height - GEN.extraClearance, t: ey + GEN.extraClearance };
      let blocked = false;
      for (let i = this.platforms.length - 1; i >= Math.max(0, this.platforms.length - 40); i--) {
        if (boxesOverlap(box, platformExtent(this.platforms[i]))) { blocked = true; break; }
      }
      if (blocked) continue;
      const p = this.addPlatform(kind === 'moving' ? 'standard' : kind, (cmin + cmax) / 2, ey, false);
      if (kind === 'moving') this.setMoving(p, cmin, cmax, d.moveSpeed);
      if (kind !== 'breaking') {
        p.next = target;
        this.links.push({ a: p, b: target });
        this.maybeBoost(p);
      }
      return p;
    }
    return null;
  }

  maybeBoost(p) {
    if (p.y < GEN.boostMinHeight || (p.kind !== 'standard' && p.kind !== 'moving')) return;
    let r = this.rng();
    for (const type of BOOST_ORDER) {
      r -= CONFIG.boosts[type].chance;
      if (r < 0) {
        const s = BOOST_SIZE[type];
        p.boost = { type, w: s.w, h: s.h, ox: this.rand(6, PL.width - 6 - s.w), anim: 0 };
        return;
      }
    }
  }

  placeHazards(y0, y1) {
    const d = difficultyAt(this.mode, y0);
    const M = CONFIG.monsters, WH = CONFIG.wormhole;
    // A successful roll stays "wanted" until there is room for it.
    if (y0 >= M.startHeight && y0 - this.lastMonsterY >= M.minSpacing) {
      if (!this.wantMonster) this.wantMonster = this.rng() < d.monsterChance;
      if (this.wantMonster && this.tryMonster(y0, y1)) this.wantMonster = false;
    }
    if (y0 >= WH.startHeight && y0 - this.lastWormholeY >= WH.minGap) {
      if (!this.wantWormhole) this.wantWormhole = this.rng() < WH.chance;
      if (this.wantWormhole && this.tryWormhole(y0, y1)) this.wantWormhole = false;
    }
  }

  // Is this area free of every path corridor, platform and other hazard?
  isClear(box) {
    for (const L of this.links) if (boxesOverlap(box, corridorOf(L.a, L.b))) return false;
    for (const p of this.platforms) if (boxesOverlap(box, grow(platformExtent(p, 34), 8))) return false;
    for (const m of this.monsters) if (boxesOverlap(box, grow(m.box, 30))) return false;
    for (const w of this.wormholes) if (boxesOverlap(box, grow(w.box, 30))) return false;
    return true;
  }

  pickMonsterType(y) {
    const types = Object.entries(CONFIG.monsters.types).filter(([, t]) => y >= (t.minHeight || 0));
    let total = types.reduce((s, [, t]) => s + t.weight, 0);
    let r = this.rng() * total;
    for (const [name, t] of types) { r -= t.weight; if (r < 0) return name; }
    return types[0][0];
  }

  tryMonster(y0, y1) {
    const type = this.pickMonsterType(y0);
    const T = CONFIG.monsters.types[type];
    for (let attempt = 0; attempt < 24; attempt++) {
      const y = this.rand(y0, y1);
      const x = this.rand(T.radius, W - T.radius);
      let xmin = x, xmax = x, vx = 0;
      if (T.range) {
        const range = this.rand(T.range[0], T.range[1]);
        xmin = Math.max(T.radius, x - range);
        xmax = Math.min(W - T.radius, x + range);
        vx = this.rand(T.speed[0], T.speed[1]) * (this.rng() < 0.5 ? -1 : 1);
      }
      const box = { l: xmin - T.radius, r: xmax + T.radius, b: y - T.radius - T.bob, t: y + T.radius + T.bob };
      if (!this.isClear(box)) continue;
      this.addMonster(type, x, y, xmin, xmax, vx, box);
      this.lastMonsterY = y;
      return true;
    }
    return false;
  }

  addMonster(type, x, y, xmin, xmax, vx, box) {
    const T = CONFIG.monsters.types[type];
    const m = { type, x, y, baseY: y, r: T.radius, bob: T.bob, xmin, xmax, vx,
      phase: this.rng() * Math.PI * 2, alive: true, dying: -1, box };
    this.monsters.push(m);
    return m;
  }

  tryWormhole(y0, y1) {
    const r = CONFIG.wormhole.radius;
    for (let attempt = 0; attempt < 24; attempt++) {
      const y = this.rand(y0, y1);
      const x = this.rand(r + 6, W - r - 6);
      const box = { l: x - r - 6, r: x + r + 6, b: y - r - 6, t: y + r + 6 };
      if (!this.isClear(box)) continue;
      this.addWormhole(x, y, box);
      this.lastWormholeY = y;
      return true;
    }
    return false;
  }

  addWormhole(x, y, box) {
    const r = CONFIG.wormhole.radius;
    const w = { x, y, r, phase: this.rng() * 6, used: false, anim: 0,
      box: box || { l: x - r, r: x + r, b: y - r, t: y + r } };
    this.wormholes.push(w);
    return w;
  }

  // --- debug spawners (bypass the placement rules on purpose) ---
  spawnMonster(type, x, y) {
    const T = CONFIG.monsters.types[type];
    let xmin = x, xmax = x, vx = 0;
    if (T.range) { xmin = Math.max(T.radius, x - 100); xmax = Math.min(W - T.radius, x + 100); vx = 80; }
    return this.addMonster(type, x, y, xmin, xmax, vx, { l: xmin - T.radius, r: xmax + T.radius, b: y - T.radius, t: y + T.radius });
  }
  spawnWormhole(x, y) { return this.addWormhole(x, y); }
  spawnBoostPlatform(type, cx, y) {
    const p = this.addPlatform('standard', clamp(cx, HALF, W - HALF), y, false);
    const s = BOOST_SIZE[type];
    p.boost = { type, w: s.w, h: s.h, ox: (PL.width - s.w) / 2, anim: 0 };
    return p;
  }

  update(dt, time) {
    for (const p of this.platforms) {
      if (p.kind === 'moving' && p.state === 'ok') {
        let c = p.x + HALF + p.vx * dt;
        // turn around at the range ends and at the walls
        if (c <= p.cmin || c - HALF <= 0) { c = Math.max(p.cmin, HALF); p.vx = Math.abs(p.vx); }
        else if (c >= p.cmax || c + HALF >= W) { c = Math.min(p.cmax, W - HALF); p.vx = -Math.abs(p.vx); }
        p.x = c - HALF;
      }
      if (p.state === 'vanish') {
        p.anim += dt / PL.vanishTime;
        if (p.anim >= 1) p.state = 'gone';
      }
      if (p.boost && p.boost.anim > 0) p.boost.anim = Math.max(0, p.boost.anim - dt * 3);
    }
    for (const m of this.monsters) {
      if (m.alive) {
        if (m.vx) {
          m.x += m.vx * dt;
          if (m.x <= m.xmin || m.x - m.r <= 0) { m.x = Math.max(m.xmin, m.r); m.vx = Math.abs(m.vx); }
          else if (m.x >= m.xmax || m.x + m.r >= W) { m.x = Math.min(m.xmax, W - m.r); m.vx = -Math.abs(m.vx); }
        }
        m.y = m.baseY + Math.sin(m.phase + time * 2.2) * m.bob;
      } else if (m.dying >= 0) {
        m.dying += dt;
        m.y -= 260 * dt * (1 + m.dying * 3);
      }
    }
    for (const w of this.wormholes) {
      w.phase += dt;
      if (w.used) w.anim += dt * 2.5;
    }
  }

  cull(bottomY) {
    this.platforms = this.platforms.filter((p) => p.state !== 'gone' && p.state !== 'broken' && p.y > bottomY - 60);
    this.monsters = this.monsters.filter((m) => m.y + m.r > bottomY - 100 && !(m.dying > 1.5));
    this.wormholes = this.wormholes.filter((w) => w.y + w.r > bottomY - 100 && w.anim < 1);
    this.links = this.links.filter((L) => L.b.y > bottomY - 400);
    if (this.path.length > 3) {
      const keep = this.path.filter((p) => p.y > bottomY - 400);
      this.path = keep.length ? keep : this.path.slice(-1);
    }
  }
}

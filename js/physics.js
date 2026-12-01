// Shared hopper physics. Used by the game AND by the reachability checker,
// so the checker tests exactly the motion the player gets.
import { CONFIG } from './config.js';

const P = CONFIG.physics;
const R = CONFIG.hopper.radius;
const W = CONFIG.world.width;

export const STEP = 1 / P.stepHz;
export const JUMP_HEIGHT = (P.jumpVelocity * P.jumpVelocity) / (2 * P.gravity);
export const MAX_PATH_GAP = CONFIG.generation.maxGapFraction * JUMP_HEIGHT;

// Advance a body {x, y, vx, vy, prevY, flyTimer, flySpeed} by one step.
// axis: -1..1 steering input. y is the body's centre.
export function stepBody(b, axis, dt, walls = true) {
  const target = axis * P.maxSpeedX;
  b.vx += (target - b.vx) * Math.min(1, P.steerResponse * dt);
  if (b.flyTimer > 0) {
    b.vy = b.flySpeed;
    b.flyTimer -= dt;
  } else {
    b.vy -= P.gravity * dt;
  }
  b.prevY = b.y;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (walls) {
    // Solid walls: stop dead, no wrap-around.
    if (b.x - R < 0) { b.x = R; b.vx = 0; }
    else if (b.x + R > W) { b.x = W - R; b.vx = 0; }
  }
}

// True if the body, falling, crossed the surface at height `top` this step
// with its feet over [left, right].
export function landsOn(b, top, left, right) {
  const foot = R * CONFIG.hopper.footFraction;
  return b.vy < 0 &&
    b.prevY - R >= top - 0.001 &&
    b.y - R <= top &&
    b.x + foot > left && b.x - foot < right;
}

// reachTable[k] = horizontal distance covered (from standing still, full
// steering) by the time a normal jump comes back down to height k.
const reachTable = (() => {
  const n = Math.ceil(JUMP_HEIGHT) + 2;
  const t = new Float64Array(n);
  const b = { x: 0, y: 0, vx: 0, vy: P.jumpVelocity, prevY: 0, flyTimer: 0, flySpeed: 0 };
  for (let i = 0; i < 4000; i++) {
    stepBody(b, 1, STEP, false);
    if (b.vy < 0) {
      for (let k = Math.max(0, Math.ceil(b.y)); k <= Math.floor(b.prevY) && k < n; k++) {
        if (!t[k]) t[k] = b.x;
      }
    }
    if (b.y < 0) break;
  }
  return t;
})();

export function reachX(dy) {
  const k = Math.min(reachTable.length - 1, Math.max(0, Math.ceil(dy)));
  return reachTable[k];
}

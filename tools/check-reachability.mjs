// Automated check: generate platforms to a very large height in every mode and
// confirm the path is always reachable, using the game's own physics step.
//
//   node tools/check-reachability.mjs [height] [seeds]
//
// For every "link" (a platform you can bounce on → the next path platform):
//   • the target is a path platform and neither end is a breaking platform
//   • the vertical gap is ≤ maxGapFraction × jump height
//   • both platforms (whole moving range included) are inside the walls
//   • a simulated hopper, starting still from EITHER end of the source's range
//     and steering toward EITHER end of the target's range, actually lands on it
//   • no monster or wormhole (over its whole drift/bob range) touches that
//     flight, or the corridor kept free around it
// It also checks consecutive path platforms are linked and rising.
import { CONFIG, MODES } from '../js/config.js';
import { stepBody, landsOn, STEP, JUMP_HEIGHT, MAX_PATH_GAP } from '../js/physics.js';
import { World, mulberry32, corridorOf, boxesOverlap } from '../js/world.js';

const TARGET = Number(process.argv[2]) || 1_000_000;
const SEEDS = Number(process.argv[3]) || 3;
const W = CONFIG.world.width;
const R = CONFIG.hopper.radius;
const HALF = CONFIG.platform.width / 2;

function simulate(sx, a, tx, b, hazards) {
  const h = { x: sx, y: a.y + R, prevY: a.y + R, vx: 0, vy: CONFIG.physics.jumpVelocity, flyTimer: 0, flySpeed: 0 };
  for (let i = 0; i < 2000; i++) {
    const axis = Math.max(-1, Math.min(1, (tx - h.x) / 12));
    stepBody(h, axis, STEP, true);
    for (const z of hazards) {
      // closest point of the hazard's full movement box to the hopper
      const nx = Math.max(z.l, Math.min(h.x, z.r)), ny = Math.max(z.b, Math.min(h.y, z.t));
      if ((h.x - nx) ** 2 + (h.y - ny) ** 2 < R * R) return 'hazard';
    }
    if (landsOn(h, b.y, tx - HALF, tx + HALF)) return 'ok';
    if (h.vy < 0 && h.y - R < b.y - 1) return 'missed';
  }
  return 'timeout';
}

let failures = 0;
function fail(msg) {
  failures++;
  if (failures <= 20) console.log('  FAIL', msg);
}

const t0 = Date.now();
for (const mode of Object.keys(MODES)) {
  const st = { links: 0, sims: 0, maxGap: 0, monsters: 0, wormholes: 0, platforms: 0, kinds: {}, boosts: {} };
  for (let seed = 1; seed <= SEEDS; seed++) {
    const w = new World(mode, mulberry32(seed * 7919 + mode.length));
    const seenP = new Set(), seenM = new Set(), seenW = new Set();
    let prevPath = null;
    for (let top = 2000; top <= TARGET + 3000; top += 2000) {
      w.ensure(top);
      const ready = w.hazardY - (JUMP_HEIGHT + 3 * R + 200); // hazards final below here
      const hz = [
        ...w.monsters.map((m) => m.box),
        ...w.wormholes.map((x) => x.box),
      ];
      for (const m of w.monsters) if (!seenM.has(m)) { seenM.add(m); st.monsters++; }
      for (const x of w.wormholes) if (!seenW.has(x)) { seenW.add(x); st.wormholes++; }
      for (const p of w.platforms) {
        if (seenP.has(p)) continue;
        seenP.add(p);
        st.platforms++;
        st.kinds[p.kind] = (st.kinds[p.kind] || 0) + 1;
        if (p.boost) st.boosts[p.boost.type] = (st.boosts[p.boost.type] || 0) + 1;
        if (p.cmin - HALF < -1e-6 || p.cmax + HALF > W + 1e-6) fail(`${mode} platform outside walls at y=${p.y.toFixed(0)}`);
        if (p.onPath && p.kind === 'breaking') fail(`${mode} breaking platform on path at y=${p.y.toFixed(0)}`);
      }
      for (const p of w.path) {
        if (p.checkedPath || !p.next) continue;
        p.checkedPath = true;
        if (prevPath && prevPath.next !== p) fail(`${mode} path chain broken at y=${p.y.toFixed(0)}`);
        prevPath = p;
      }
      for (const L of w.links) {
        if (L.checked || L.a.y > ready) continue;
        L.checked = true;
        st.links++;
        const { a, b } = L;
        const dy = b.y - a.y;
        st.maxGap = Math.max(st.maxGap, dy);
        if (!b.onPath) fail(`${mode} link target not on path y=${b.y.toFixed(0)}`);
        if (a.kind === 'breaking' || b.kind === 'breaking') fail(`${mode} breaking platform in a link y=${a.y.toFixed(0)}`);
        if (dy <= 0 || dy > MAX_PATH_GAP + 1e-6) fail(`${mode} bad gap ${dy.toFixed(1)} at y=${a.y.toFixed(0)}`);
        const cor = corridorOf(a, b);
        for (const z of hz) if (boxesOverlap(z, cor)) fail(`${mode} hazard inside corridor at y=${a.y.toFixed(0)}`);
        const near = hz.filter((z) => z.t > a.y - 50 && z.b < a.y + JUMP_HEIGHT + 3 * R);
        for (const sx of new Set([a.cmin, a.cmax])) {
          for (const tx of new Set([b.cmin, b.cmax])) {
            st.sims++;
            const r = simulate(sx, a, tx, b, near);
            if (r !== 'ok') fail(`${mode} seed ${seed}: ${r} from x=${sx.toFixed(0)},y=${a.y.toFixed(0)} to x=${tx.toFixed(0)},y=${b.y.toFixed(0)} (dy ${dy.toFixed(0)})`);
          }
        }
      }
      // keep memory flat: drop everything well below the unchecked region
      const pending = w.links.filter((L) => !L.checked);
      const low = pending.length ? Math.min(...pending.map((L) => L.a.y)) : ready;
      w.cull(low - 1500);
    }
  }
  const per10k = (n) => ((n / (TARGET * SEEDS)) * 10000).toFixed(1);
  console.log(`${MODES[mode].label.padEnd(6)}  height ${TARGET.toLocaleString()} × ${SEEDS} seeds`);
  console.log(`        links ${st.links}, simulated jumps ${st.sims}, largest gap ${st.maxGap.toFixed(1)} (limit ${MAX_PATH_GAP.toFixed(1)}, jump ${JUMP_HEIGHT.toFixed(1)})`);
  console.log(`        platforms ${st.platforms} ${JSON.stringify(st.kinds)}`);
  console.log(`        boosts ${JSON.stringify(st.boosts)}`);
  console.log(`        monsters ${st.monsters} (${per10k(st.monsters)}/10k), wormholes ${st.wormholes} (${per10k(st.wormholes)}/10k)`);
}
console.log(failures ? `\n${failures} FAILURE(S)` : `\nALL CHECKS PASSED (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
process.exit(failures ? 1 : 0);

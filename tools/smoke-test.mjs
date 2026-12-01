// Browser smoke test: drives the real game in headless Chromium at phone size.
//   node tools/smoke-test.mjs [baseUrl] [screenshotDir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const base = process.argv[2] || 'http://localhost:8765/';
const shots = process.argv[3] || null;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, permissions: ['accelerometer', 'gyroscope'] });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const results = [];
const check = (name, ok, extra = '') => { results.push([name, ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); };
const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png` }); };
const G = (fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => page.waitForTimeout(ms);

await page.goto(base + '?debug');
await page.waitForFunction(() => window.__hopper && window.__hopper.game);
await wait(600);
await shot('01-menu');
check('menu visible', await page.isVisible('#menuScreen'));
check('menu attract hopper bounces', await G(() => window.__hopper.game.hopper.y > 18 || window.__hopper.game.hopper.vy !== 0));

// mode picker + best
await page.click('#modePicker button[data-mode="hard"]');
check('mode saved', await G(() => JSON.parse(localStorage.getItem('spaceHopper.v1')).settings.mode === 'hard'));
await page.click('#modePicker button[data-mode="easy"]');

// sensitivity slider
await page.$eval('#menuScreen input.sens', (el) => { el.value = '1.5'; el.dispatchEvent(new Event('input')); });
check('sensitivity saved', await G(() => JSON.parse(localStorage.getItem('spaceHopper.v1')).settings.sensitivity === 1.5));
await page.$eval('#menuScreen input.sens', (el) => { el.value = '1'; el.dispatchEvent(new Event('input')); });

// refusal path: a separate page with motion permission denied
{
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p2 = await c2.newPage();
  await p2.goto(base);
  await p2.click('#startBtn');
  await p2.waitForTimeout(300);
  const msg = await p2.isVisible('#tiltMsg');
  check('tilt refusal shows help message', msg);
  await p2.click('#tiltSkip');
  check('can still play without tilt', await p2.isVisible('#hud'));
  await c2.close();
}

// start
await page.click('#startBtn');
await wait(300);
check('playing after start', await G(() => window.__hopper.state === 'playing'));
check('hud visible', await page.isVisible('#score') && await page.isVisible('#pauseBtn'));

// fixed timestep: ~1s of sim per 1s of wall time
const t1 = await G(() => window.__hopper.game.time); await wait(1000);
const t2 = await G(() => window.__hopper.game.time);
check('fixed timestep runs at real time', Math.abs(t2 - t1 - 1) < 0.15, `(${(t2 - t1).toFixed(3)}s sim per 1s)`);

// walls: hold left, hopper must stop at x = radius
await G(() => { window.__hopper.game.god = true; });
await page.keyboard.down('ArrowLeft'); await wait(1500);
const wl = await G(() => ({ x: window.__hopper.game.hopper.x, vx: window.__hopper.game.hopper.vx }));
check('left wall stops hopper', Math.abs(wl.x - 18) < 0.01, JSON.stringify(wl));
await page.keyboard.up('ArrowLeft');
await page.keyboard.down('ArrowRight'); await wait(1800);
const wr = await G(() => window.__hopper.game.hopper.x);
check('right wall stops hopper', Math.abs(wr - 382) < 0.01, `x=${wr}`);
await page.keyboard.up('ArrowRight');
await wait(500);
await shot('02-playing');

// shooting toward tap, projectile removed at wall
const before = await G(() => window.__hopper.game.projectiles.length);
await page.mouse.click(380, 300);
const after = await G(() => window.__hopper.game.projectiles.length);
check('tap fires projectile', after === before + 1);
await page.mouse.click(10, 300); // within cooldown
check('fire rate limited', await G(() => window.__hopper.game.projectiles.length) === after);
await wait(1200);
check('projectiles removed at walls/off screen', await G(() => window.__hopper.game.projectiles.length) === 0);

// pause button does not shoot
await page.tap('#pauseBtn');
check('pause button pauses', await G(() => window.__hopper.state === 'paused'));
check('pause tap did not shoot', await G(() => window.__hopper.game.projectiles.length) === 0);
await shot('03-pause');
await page.click('#resumeBtn');
check('resume', await G(() => window.__hopper.state === 'playing'));

// visibility auto-pause
await G(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
check('auto-pause on background', await G(() => window.__hopper.state === 'paused'));
await G(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); });
await page.click('#resumeBtn');

// from here on, physics checks step the simulation by hand while the live loop is frozen
await G(() => { window.__hopper.freeze = true; });

// debug spawns
for (const [key, type] of [['1', 'spring'], ['2', 'trampoline'], ['3', 'propeller'], ['4', 'jetpack']]) {
  await page.keyboard.press(key);
  const ok = await G((t) => window.__hopper.game.world.platforms.some((p) => p.boost && p.boost.type === t), type);
  check(`debug spawns ${type}`, ok);
}
await page.keyboard.press('m');
check('debug spawns monster', await G(() => window.__hopper.game.world.monsters.length > 0));
await page.keyboard.press('w');
check('debug spawns wormhole', await G(() => window.__hopper.game.world.wormholes.length > 0));

// boosts behave: put the hopper on top of each, falling
async function dropOnBoost(type) {
  return G((type) => {
    const g = window.__hopper.game, h = g.hopper;
    h.flyTimer = 0; h.flyKind = null; h.grace = 0; h.dead = false;
    g.world.platforms.length = 0;
    const p = g.world.spawnBoostPlatform(type, 200, g.camY + 300);
    h.x = 200; h.vx = 0;
    h.y = p.y + p.boost.h + 18 + 4; h.prevY = h.y; h.vy = -100;
    for (let i = 0; i < 14; i++) g.update(1 / 120, 0);
    return { vy: h.vy, flipT: h.flipT, flyKind: h.flyKind, inv: g.invulnerable };
  }, type);
}
let r = await dropOnBoost('spring');
check('spring gives big bounce', r.vy > 1000, JSON.stringify(r));
r = await dropOnBoost('trampoline');
check('trampoline bigger bounce + flip', r.vy > 1300 && r.flipT >= 0, JSON.stringify(r));
r = await dropOnBoost('propeller');
check('propeller flight + invulnerable', r.flyKind === 'propeller' && r.inv);
await shot('04-propeller');
await G(() => { window.__hopper.game.hopper.flyTimer = 0.01; }); await wait(200);
r = await dropOnBoost('jetpack');
check('jetpack flight', r.flyKind === 'jetpack' && r.vy > 1000, JSON.stringify(r));
await wait(300);
await shot('05-jetpack');
await G(() => { window.__hopper.game.hopper.flyTimer = 0.01; }); await wait(700);

// platforms: breaking gives no bounce, disappearing vanishes
const plat = await G(() => {
  const g = window.__hopper.game, h = g.hopper, w = g.world; g.god = true;
  h.flyTimer = 0; h.flyKind = null; h.grace = 0; h.dead = false;
  w.platforms.length = 0;
  const b = w.addPlatform('breaking', 200, g.camY + 300, false);
  h.x = 200; h.vx = 0; h.y = b.y + 18 + 3; h.prevY = h.y; h.vy = -100;
  for (let i = 0; i < 8; i++) g.update(1 / 120, 0);
  return h.vy < 0 && b.state === 'broken';
});
check('breaking platform crumbles, no bounce', plat);
const dis = await G(() => {
  const g = window.__hopper.game, h = g.hopper, w = g.world;
  w.platforms.length = 0;
  const d = w.addPlatform('disappearing', 200, g.camY + 300, false);
  h.x = 200; h.vx = 0; h.y = d.y + 18 + 3; h.prevY = h.y; h.vy = -100;
  for (let i = 0; i < 8; i++) g.update(1 / 120, 0);
  const bounced = h.vy > 0;
  for (let i = 0; i < 60; i++) g.world.update(1 / 120, 0);
  return bounced && d.state === 'gone';
});
check('disappearing platform bounces once then vanishes', dis);

// moving platform turns at walls
const mv = await G(() => {
  const w = window.__hopper.game.world;
  const p = w.addPlatform('standard', 100, window.__hopper.game.camY + 500, false);
  w.setMoving(p, 32, 368, 400); p.x = 300; p.vx = 400;
  let maxRight = 0;
  for (let i = 0; i < 48; i++) { w.update(1 / 120, 0); maxRight = Math.max(maxRight, p.x + p.w); }
  return p.vx < 0 && maxRight <= 400;
});
check('moving platform turns at wall', mv);

// monsters: stomp kills + bounce; side hit kills hopper; shot kills
await G(() => { const g = window.__hopper.game; g.god = false; g.hopper.grace = 0; g.hopper.flyTimer = 0; });
const stomp = await G(() => {
  const g = window.__hopper.game, h = g.hopper; g.world.monsters.length = 0; h.dead = false; g.over = false; g.god = false; h.grace = 0; h.flyTimer = 0; h.flyKind = null; 
  g.world.platforms.length = 0;
  const m = g.world.spawnMonster('blob', 200, g.camY + 300);
  m.bob = 0;
  h.x = 200; h.vx = 0; h.y = m.y + 30; h.prevY = h.y + 2; h.vy = -200;
  g.update(1 / 120, 0);
  return { alive: m.alive, vy: h.vy, dead: h.dead };
});
check('stomping a monster kills it and bounces', !stomp.alive && stomp.vy > 0 && !stomp.dead, JSON.stringify(stomp));
const shotKill = await G(() => {
  const g = window.__hopper.game, h = g.hopper; g.world.monsters.length = 0; h.dead = false; g.over = false; g.god = false; h.grace = 0; h.flyTimer = 0; h.flyKind = null; 
  const m = g.world.spawnMonster('spiky', h.x, h.y + 150);
  g.fireCd = 0; g.shoot(m.x, m.y);
  for (let i = 0; i < 30; i++) g.update(1 / 120, 0);
  return m.alive;
});
check('one projectile kills a monster', shotKill === false);
const inv = await G(() => {
  const g = window.__hopper.game, h = g.hopper; g.world.monsters.length = 0; h.dead = false; g.over = false; g.god = false; h.grace = 0; h.flyTimer = 0; h.flyKind = null; 
  g.startFlight('jetpack', 1000, 1);
  const m = g.world.spawnMonster('blob', h.x, h.y + 5);
  g.update(1 / 120, 0);
  const r = !h.dead && m.alive; h.flyTimer = 0.0001; g.update(1/120, 0); h.grace = 0;
  m.alive = false;
  return r;
});
check('invulnerable while flying', inv);

// wormhole: theme flips with wipe + launch
const wh = await G(() => {
  const g = window.__hopper.game, h = g.hopper; g.world.monsters.length = 0; h.dead = false; g.over = false; g.god = false; h.grace = 0; h.flyTimer = 0; h.flyKind = null; 
  g.world.spawnWormhole(h.x, h.y + 2);
  g.update(1 / 120, 0);
  return { theme: g.theme, wipe: !!g.wipe, kind: h.flyKind, inv: g.invulnerable, css: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() };
});
check('wormhole flips theme with wipe', wh.theme === 'dark' && wh.wipe && wh.css === '#12141C', JSON.stringify(wh));
check('wormhole launches with invulnerability', wh.kind === 'wormhole' && wh.inv);
await G(() => { window.__hopper.freeze = false; });
await wait(250);
await shot('06-wipe');
await wait(800);
await shot('07-dark');

// side hit = game over
await G(() => { const g = window.__hopper.game; g.god = false; g.hopper.flyTimer = 0; g.hopper.grace = 0; });
const side = await G(() => {
  const g = window.__hopper.game, h = g.hopper; g.world.monsters.length = 0; h.dead = false; g.over = false; g.god = false; h.grace = 0; h.flyTimer = 0; h.flyKind = null; 
  h.vy = 300;
  g.world.spawnMonster('blob', h.x + 25, h.y);
  g.update(1 / 120, 0);
  return h.dead;
});
check('touching a monster from the side is fatal', side);
await page.waitForFunction(() => window.__hopper.state === 'over', null, { timeout: 8000 }).catch(() => {});
check('game over screen after falling off', await page.isVisible('#overScreen'));
check('top-10 list shown', await page.$$eval('#topList li', (l) => l.length) >= 1);
check('score stored per mode', await G(() => (JSON.parse(localStorage.getItem('spaceHopper.v1')).scores.easy || []).length === 1));
await shot('08-gameover');

await page.click('#menuBtn');
check('back to menu', await G(() => window.__hopper.state === 'menu'));
check('menu resets to light theme', await G(() => window.__hopper.game.theme === 'light'));

// service worker + manifest
const sw = await G(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return 'none';
  await navigator.serviceWorker.ready;
  return reg.active ? reg.active.state : 'pending';
}).catch((e) => String(e));
check('service worker registers', sw === 'activated' || sw === 'activating', sw);
const mani = await G(async () => { const r = await fetch(document.querySelector('link[rel=manifest]').href); return r.ok ? (await r.json()).display : 'missing'; });
check('manifest served', mani === 'standalone');

check('no console errors', errors.length === 0, errors.join(' | '));
await browser.close();
const failed = results.filter((r) => !r[1]).length;
console.log(failed ? `\n${failed} FAILED` : `\nALL ${results.length} SMOKE CHECKS PASSED`);
process.exit(failed ? 1 : 0);

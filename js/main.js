// Entry point: state machine, fixed-timestep loop, wiring, debug mode, PWA.
import { CONFIG, MODES } from './config.js';
import { STEP } from './physics.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { Storage } from './storage.js';
import { UI } from './ui.js';
import { difficultyAt } from './world.js';

const DEBUG = new URLSearchParams(location.search).has('debug');

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas, document.getElementById('stage'));
const input = new Input();
const settings = Storage.settings();
input.sensitivity = settings.sensitivity;

let mode = settings.mode;
let state = 'menu'; // menu | playing | paused | over
let game = null;
let reloadPending = false;

const ui = new UI({
  onMode(m) {
    if (!MODES[m]) return;
    mode = m;
    Storage.saveSettings({ mode });
    ui.setMode(mode, Storage.best(mode));
    newGame(true);
  },
  onSensitivity(v) {
    input.sensitivity = v;
    ui.setSensitivity(v);
    Storage.saveSettings({ sensitivity: v });
  },
  onRecalibrate() {
    input.enableTilt().then((r) => {
      if (r === 'denied') { if (state === 'menu') ui.showTiltDenied(); else ui.toast('Motion access is blocked'); return; }
      input.calibrate();
      ui.toast(r === 'granted' ? 'Tilt calibrated' : 'No tilt sensor found');
    });
  },
  onStart() {
    input.enableTilt().then((r) => {
      if (r === 'denied') { ui.showTiltDenied(); return; }
      ui.hideTiltMessage();
      input.calibrate();
      startGame();
    });
  },
  onPlayWithoutTilt() { ui.hideTiltMessage(); startGame(); },
  onPause() { pause(); },
  onResume() { resume(); },
  onPlayAgain() { input.calibrate(); startGame(); },
  onMenu() { toMenu(); },
});

function newGame(attract) {
  game = new Game(mode, renderer.viewH, { attract, onThemeChange: (t) => ui.applyTheme(t) });
  ui.applyTheme('light');
}

function startGame() {
  newGame(false);
  state = 'playing';
  ui.setScore(0);
  ui.show('playing');
  resetClock();
}

function pause() {
  if (state !== 'playing') return;
  state = 'paused';
  ui.show('pause');
}

function resume() {
  if (state !== 'paused') return;
  state = 'playing';
  ui.show('playing');
  resetClock();
}

function gameOver() {
  state = 'over';
  const res = Storage.addScore(mode, game.score);
  ui.showGameOver(game.score, res, mode);
}

function toMenu() {
  if (reloadPending) { location.reload(); return; }
  state = 'menu';
  newGame(true);
  ui.setMode(mode, Storage.best(mode));
  ui.show('menu');
  resetClock();
}

// ------------------------------------------------------------- game loop ---
let last = performance.now();
let acc = 0;
let fps = 60, fpsFrames = 0, fpsTime = 0;
function resetClock() { last = performance.now(); acc = 0; }

function frame(now) {
  let ft = (now - last) / 1000;
  last = now;
  fpsFrames++; fpsTime += ft;
  if (fpsTime >= 0.5) { fps = fpsFrames / fpsTime; fpsFrames = 0; fpsTime = 0; }
  if (ft > CONFIG.physics.maxFrameTime) ft = CONFIG.physics.maxFrameTime;
  if (ft < 0) ft = 0;

  const frozen = DEBUG && window.__hopper && window.__hopper.freeze; // lets automated tests step manually
  if ((state === 'playing' || state === 'menu') && !frozen) {
    acc += ft;
    const axis = state === 'playing' ? input.axis() : 0;
    while (acc >= STEP) {
      game.update(STEP, axis);
      acc -= STEP;
      if (game.over) break;
    }
    if (state === 'playing') {
      ui.setScore(game.score);
      if (game.over) gameOver();
    }
  }

  let dbg = null;
  if (DEBUG) {
    const d = difficultyAt(mode, game.maxY);
    dbg = { fps, level: d.level, t: d.t, axis: input.axis() };
  }
  renderer.draw(game, dbg);
  requestAnimationFrame(frame);
}

// ----------------------------------------------------------------- input ---
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state !== 'playing') return;
  const p = renderer.screenToWorld(e.clientX, e.clientY, game.camY);
  game.shoot(p.x, p.y);
});

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'p' || k === 'escape') {
    if (state === 'playing') pause(); else if (state === 'paused') resume();
    return;
  }
  if ((k === ' ' || k === 'enter') && !e.repeat) {
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
    if (state === 'menu') ui.h.onStart();
    else if (state === 'over') startGame();
    e.preventDefault();
    return;
  }
  if (!DEBUG || state !== 'playing') return;
  const map = { 1: 'spring', 2: 'trampoline', 3: 'propeller', 4: 'jetpack', w: 'wormhole', m: 'monster' };
  if (map[k]) game.debugSpawn(map[k]);
  else if (k === 'g') game.god = !game.god;
  else if (k === 't') game.flipTheme(game.hopper.x, game.screenY(game.hopper.y));
});

// no scrolling, zooming or long-press menus
const allowTouch = (t) => t instanceof Element && (t.closest('input[type="range"]') || t.closest('.scroll'));
document.addEventListener('touchmove', (e) => { if (!allowTouch(e.target)) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());

// auto-pause when backgrounded
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  else resetClock();
});
window.addEventListener('pagehide', pause);

function onResize() {
  renderer.resize();
  if (game) game.viewH = renderer.viewH;
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 200));

// ------------------------------------------------------------------ boot ---
ui.setSensitivity(input.sensitivity);
ui.setMode(mode, Storage.best(mode));
newGame(true);
ui.show('menu');
requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); });

// ------------------------------------------------------------------- PWA ---
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;          // first install: nothing to refresh
    if (state === 'menu') location.reload();
    else reloadPending = true;           // reload when back at the menu
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).then((reg) => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
  });
}

if (DEBUG) window.__hopper = { get game() { return game; }, get state() { return state; }, input, freeze: false };

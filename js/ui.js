// DOM screens: menu, HUD, pause, game over, toast. Colours follow the palette.
import { CONFIG, MODES } from './config.js';
import { PALETTES } from './palette.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(h) {
    this.h = h;
    this.screens = { menu: $('menuScreen'), pause: $('pauseScreen'), over: $('overScreen') };
    this.hud = $('hud');
    this.scoreEl = $('score');
    this.lastScore = -1;

    this.modeButtons = [...document.querySelectorAll('#modePicker button')];
    this.modeButtons.forEach((b) => b.addEventListener('click', () => h.onMode(b.dataset.mode)));

    this.sliders = [...document.querySelectorAll('input.sens')];
    this.sliders.forEach((s) => {
      s.min = CONFIG.input.sensitivityMin;
      s.max = CONFIG.input.sensitivityMax;
      s.addEventListener('input', () => h.onSensitivity(Number(s.value)));
    });
    document.querySelectorAll('button.recal').forEach((b) => b.addEventListener('click', () => h.onRecalibrate()));

    $('startBtn').addEventListener('click', () => h.onStart());
    $('tiltRetry').addEventListener('click', () => h.onStart());
    $('tiltSkip').addEventListener('click', () => h.onPlayWithoutTilt());
    $('resumeBtn').addEventListener('click', () => h.onResume());
    $('quitBtn').addEventListener('click', () => h.onMenu());
    $('againBtn').addEventListener('click', () => h.onPlayAgain());
    $('menuBtn').addEventListener('click', () => h.onMenu());
    const pause = $('pauseBtn');
    // pointerdown so the tap never reaches the canvas (and never shoots)
    pause.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); h.onPause(); });
  }

  show(name) {
    for (const [k, el] of Object.entries(this.screens)) el.hidden = k !== name;
    this.hud.hidden = !(name === 'playing' || name === 'pause');
    $('pauseBtn').hidden = name !== 'playing';
    if (name !== 'menu') $('tiltMsg').hidden = true;
  }

  applyTheme(theme) {
    const p = PALETTES[theme];
    const s = document.documentElement.style;
    s.setProperty('--bg', p.bg);
    s.setProperty('--text', p.ui.text);
    s.setProperty('--muted', p.ui.muted);
    s.setProperty('--panel', p.ui.panel);
    s.setProperty('--border', p.ui.border);
    s.setProperty('--accent', p.ui.accent);
    s.setProperty('--accent-text', p.ui.accentText);
    s.setProperty('--button', p.ui.button);
    s.setProperty('--button-text', p.ui.buttonText);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', p.meta);
  }

  setMode(mode, best) {
    this.modeButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mode === mode)));
    $('bestScore').textContent = best;
  }

  setSensitivity(v) {
    this.sliders.forEach((s) => { if (Number(s.value) !== v) s.value = v; });
    document.querySelectorAll('.sens-out').forEach((o) => { o.textContent = v.toFixed(2) + '×'; });
  }

  setScore(n) {
    if (n !== this.lastScore) { this.lastScore = n; this.scoreEl.textContent = n; }
  }

  showTiltDenied() { $('tiltMsg').hidden = false; }
  hideTiltMessage() { $('tiltMsg').hidden = true; }

  showGameOver(score, res, mode) {
    $('finalScore').textContent = score;
    $('newBest').hidden = !res.isBest;
    $('topTitle').textContent = `Top 10 · ${MODES[mode].label}`;
    const ol = $('topList');
    ol.textContent = '';
    if (!res.list.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No scores yet';
      ol.appendChild(li);
    }
    res.list.forEach((e, i) => {
      const li = document.createElement('li');
      if (i === res.rank) li.className = 'me';
      const d = new Date(e.date);
      li.innerHTML = '<span class="rank"></span><span class="pts"></span><span class="date"></span>';
      li.children[0].textContent = i + 1 + '.';
      li.children[1].textContent = e.score;
      li.children[2].textContent = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: '2-digit' });
      ol.appendChild(li);
    });
    this.show('over');
  }

  toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
  }
}

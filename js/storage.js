// localStorage: top-10 per mode, and settings.
import { CONFIG, MODES } from './config.js';

const KEY = 'spaceHopper.v1';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
}
function save(d) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage full or blocked */ }
}

export const Storage = {
  settings() {
    const s = load().settings || {};
    const sens = Number(s.sensitivity);
    return {
      sensitivity: Number.isFinite(sens) ? sens : CONFIG.input.sensitivityDefault,
      mode: MODES[s.mode] ? s.mode : 'normal',
    };
  },
  saveSettings(patch) {
    const d = load();
    d.settings = { ...(d.settings || {}), ...patch };
    save(d);
  },
  scores(mode) {
    const list = load().scores?.[mode];
    return Array.isArray(list) ? list : [];
  },
  best(mode) {
    return this.scores(mode)[0]?.score || 0;
  },
  // Returns { list, rank (0-based or -1), isBest }
  addScore(mode, score) {
    const d = load();
    d.scores = d.scores || {};
    const list = Array.isArray(d.scores[mode]) ? d.scores[mode] : [];
    const prevBest = list[0]?.score || 0;
    const entry = { score, date: Date.now() };
    list.push(entry);
    list.sort((a, b) => b.score - a.score);
    const top = list.slice(0, 10);
    d.scores[mode] = top;
    save(d);
    return { list: top, rank: top.indexOf(entry), isBest: score > prevBest && score > 0 };
  },
};

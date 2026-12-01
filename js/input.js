// Tilt steering (DeviceOrientation gamma) with calibration, deadzone and
// smoothing, plus a keyboard fallback for desktop testing.
import { CONFIG } from './config.js';

const IC = CONFIG.input;

export class Input {
  constructor() {
    this.left = false;
    this.right = false;
    this.sensitivity = IC.sensitivityDefault;
    this.neutral = null;      // gamma that counts as "straight"
    this.filtered = 0;        // smoothed gamma relative to neutral
    this.lastGamma = null;
    this.lastTime = 0;
    this.pendingCal = false;
    this.tiltState = 'off';   // off | granted | denied | unsupported
    this.listening = false;
    this.onOrientation = this.onOrientation.bind(this);

    const set = (e, down) => {
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { this.left = down; e.preventDefault(); }
      if (k === 'ArrowRight' || k === 'd' || k === 'D') { this.right = down; e.preventDefault(); }
    };
    window.addEventListener('keydown', (e) => set(e, true));
    window.addEventListener('keyup', (e) => set(e, false));
    window.addEventListener('blur', () => { this.left = this.right = false; });
  }

  // Must be called straight from a tap: iOS only shows its permission prompt
  // inside a user gesture. Resolves to 'granted' | 'denied' | 'unsupported'.
  enableTilt() {
    if (this.tiltState === 'granted') return Promise.resolve('granted');
    const DOE = window.DeviceOrientationEvent;
    if (typeof DOE === 'undefined') return Promise.resolve((this.tiltState = 'unsupported'));
    if (typeof DOE.requestPermission === 'function') {
      let req;
      try { req = DOE.requestPermission(); } catch (e) { return Promise.resolve((this.tiltState = 'denied')); }
      return Promise.resolve(req)
        .then((r) => {
          if (r === 'granted') { this.listen(); return (this.tiltState = 'granted'); }
          return (this.tiltState = 'denied');
        })
        .catch(() => (this.tiltState = 'denied'));
    }
    this.listen();
    return Promise.resolve((this.tiltState = 'granted'));
  }

  listen() {
    if (this.listening) return;
    this.listening = true;
    window.addEventListener('deviceorientation', this.onOrientation);
  }

  get hasTilt() { return this.lastGamma !== null; }

  // Whatever angle the phone is at right now becomes "neutral".
  calibrate() {
    if (this.lastGamma !== null && performance.now() - this.lastTime < 500) {
      this.neutral = this.lastGamma;
      this.filtered = 0;
      this.pendingCal = false;
    } else {
      this.pendingCal = true; // use the next reading
    }
  }

  onOrientation(e) {
    if (e.gamma === null || e.gamma === undefined) return;
    const g = e.gamma;
    this.lastGamma = g;
    this.lastTime = performance.now();
    if (this.pendingCal || this.neutral === null) {
      this.neutral = g;
      this.filtered = 0;
      this.pendingCal = false;
    }
    this.filtered += (g - this.neutral - this.filtered) * IC.smoothing;
  }

  // -1 .. 1
  axis() {
    const k = (this.right ? 1 : 0) - (this.left ? 1 : 0);
    if (k) return k;
    if (this.neutral === null) return 0;
    const a = Math.abs(this.filtered);
    if (a <= IC.deadzoneDeg) return 0;
    const full = IC.fullTiltDeg / this.sensitivity;
    return Math.sign(this.filtered) * Math.min(1, (a - IC.deadzoneDeg) / Math.max(1, full - IC.deadzoneDeg));
  }
}

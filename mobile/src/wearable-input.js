/** Domain-specific continuous control. Shared thresholds/API: active/air-shared/wearable-input.js — do not replace wholesale. */
/**
 * Wearable input — ring selects key/octave; cane holds / releases.
 */
export class WearableInput {
  /**
   * @param {{
   *   onGesture: (gesture: string, detail?: object) => void,
   *   onBadge?: (kind: string, text: string, active: boolean) => void
   * }} opts
   */
  constructor(opts) {
    this.onGesture = opts.onGesture;
    this.onBadge = opts.onBadge ?? (() => {});
    this.ringActive = false;
    this.caneActive = false;
    this.ringFrame = 0;
    this.caneFrame = 0;
    this.ringPrevBeta = null;
    this.ringPrevGamma = null;
    this.caneLastAccel = { x: 0, y: 0, z: 0 };
    this.canePrevGamma = null;
    this.lastGestureAt = 0;
    this.holdingFromCane = false;
  }

  setupRing() {
    if (typeof DeviceOrientationEvent === 'undefined') return;
    this.onBadge('ring', '戒指 · 点击启用', false);

    const enable = async () => {
      try {
        if (typeof DeviceOrientationEvent.requestPermission === 'function') {
          const perm = await DeviceOrientationEvent.requestPermission();
          if (perm !== 'granted') return;
        }
        this.ringActive = true;
        this.onBadge('ring', '戒指 · 已连接', true);
        window.addEventListener('deviceorientation', (e) => this.handleRing(e));
      } catch {
        this.onBadge('ring', '戒指 · 不支持', false);
      }
    };

    document.getElementById('ring-badge')?.addEventListener('click', enable, { once: true });
    if (typeof DeviceOrientationEvent.requestPermission !== 'function') enable();
  }

  setupCane() {
    if (typeof DeviceMotionEvent === 'undefined') return;
    this.onBadge('cane', '手杖 · 点击启用', false);

    const enable = async () => {
      try {
        if (typeof DeviceMotionEvent.requestPermission === 'function') {
          const perm = await DeviceMotionEvent.requestPermission();
          if (perm !== 'granted') return;
        }
        this.caneActive = true;
        this.onBadge('cane', '手杖 · 已连接', true);
        window.addEventListener('devicemotion', (e) => this.handleCane(e));
      } catch {
        this.onBadge('cane', '手杖 · 不支持', false);
      }
    };

    document.getElementById('cane-badge')?.addEventListener('click', enable, { once: true });
    if (typeof DeviceMotionEvent.requestPermission !== 'function') enable();
  }

  handleRing(e) {
    if (!this.ringActive) return;
    this.ringFrame++;
    if (this.ringFrame % 8 !== 0) return;

    const beta = e.beta || 0;
    const gamma = e.gamma || 0;
    if (this.ringPrevBeta === null) {
      this.ringPrevBeta = beta;
      this.ringPrevGamma = gamma;
      return;
    }

    const dBeta = beta - this.ringPrevBeta;
    const dGamma = gamma - this.ringPrevGamma;
    const shake = Math.abs(dBeta) > 20 || Math.abs(dGamma) > 20;
    this.ringPrevBeta = beta;
    this.ringPrevGamma = gamma;

    if (shake) {
      this.onGesture('toggle_mute');
      return;
    }
    if (Math.abs(dGamma) > 5) {
      this.onGesture(dGamma > 0 ? 'next_key' : 'prev_key');
      return;
    }
    if (Math.abs(dBeta) > 5) {
      this.onGesture(dBeta > 0 ? 'octave_down' : 'octave_up');
    }
  }

  handleCane(e) {
    if (!this.caneActive) return;
    this.caneFrame++;
    if (this.caneFrame % 6 !== 0) return;

    const a = e.accelerationIncludingGravity || e.acceleration || { x: 0, y: 0, z: 0 };
    const dax = Math.abs((a.x || 0) - this.caneLastAccel.x);
    const day = Math.abs((a.y || 0) - this.caneLastAccel.y);
    const daz = Math.abs((a.z || 0) - this.caneLastAccel.z);
    this.caneLastAccel = { x: a.x || 0, y: a.y || 0, z: a.z || 0 };

    if (dax > 8 || day > 8 || daz > 8) {
      const now = Date.now();
      if (now - this.lastGestureAt < 120) return;
      this.lastGestureAt = now;
      this.holdingFromCane = false;
      this.onGesture('release');
      return;
    }

    const rot = e.rotationRate || { gamma: 0 };
    const gamma = rot.gamma || 0;
    if (this.canePrevGamma !== null && Math.abs(gamma - this.canePrevGamma) > 3) {
      const expression = Math.min(1.25, Math.abs(gamma - this.canePrevGamma) / 12);
      const now = Date.now();
      if (!this.holdingFromCane) {
        if (now - this.lastGestureAt < 140) {
          this.canePrevGamma = gamma;
          return;
        }
        this.lastGestureAt = now;
        this.holdingFromCane = true;
        this.onGesture('hold', { expression });
      } else {
        this.onGesture('express', { expression });
      }
    }
    this.canePrevGamma = gamma;
  }
}

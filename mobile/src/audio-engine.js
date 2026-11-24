/**
 * Web Audio electone — polyphonic sustained voices with expression.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.profile = null;
    /** @type {Map<number, object>} */
    this.voices = new Map();
    this.primaryMidi = null;
  }

  async ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.52;
    this.master.connect(this.ctx.destination);
  }

  setProfile(profile) {
    this.profile = profile;
    const snapshot = [...this.voices.entries()].map(([midi, v]) => [midi, v.expression || 0.85]);
    this.releaseAll();
    for (const [midi, expr] of snapshot) {
      this._startVoice(midi, expr);
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.52, this.ctx.currentTime, 0.02);
    }
  }

  isHolding() {
    return this.voices.size > 0;
  }

  /**
   * Polyphonic note on.
   * @param {number} midi
   * @param {{ expression?: number }} opts
   */
  async noteOn(midi, opts = {}) {
    await this.ensure();
    if (this.muted) return;
    const expression = Math.min(1.25, Math.max(0.3, opts.expression ?? 0.85));
    this.primaryMidi = midi;
    if (this.voices.has(midi)) {
      this._retuneVoice(this.voices.get(midi), midi, expression);
      return;
    }
    this._startVoice(midi, expression);
  }

  /** Cane / single-voice hold — replaces primary or starts. */
  async hold(midi, opts = {}) {
    await this.ensure();
    if (this.muted) return;
    const expression = Math.min(1.25, Math.max(0.3, opts.expression ?? 0.85));
    // Keep other poly keys; retune/replace primary cane note
    if (this.primaryMidi != null && this.primaryMidi !== midi && this.voices.has(this.primaryMidi)) {
      // retune primary if only cane driving one slot
      if (this.voices.size === 1) {
        this._retuneVoice(this.voices.get(this.primaryMidi), midi, expression);
        this.voices.set(midi, this.voices.get(this.primaryMidi));
        this.voices.delete(this.primaryMidi);
        this.primaryMidi = midi;
        return;
      }
    }
    await this.noteOn(midi, { expression });
  }

  async setPitch(midi) {
    await this.ensure();
    if (this.primaryMidi == null || !this.voices.has(this.primaryMidi)) {
      this.primaryMidi = midi;
      return;
    }
    const v = this.voices.get(this.primaryMidi);
    this._retuneVoice(v, midi, v.expression || 0.85);
    this.voices.delete(this.primaryMidi);
    this.voices.set(midi, v);
    this.primaryMidi = midi;
  }

  setExpression(expression) {
    if (!this.ctx || !this.voices.size) return;
    const expr = Math.min(1.25, Math.max(0.3, expression));
    const now = this.ctx.currentTime;
    const p = this.profile || {};
    const peak = 0.36 * expr * (p.brightness ?? 1);
    for (const v of this.voices.values()) {
      v.expression = expr;
      v.gain.gain.setTargetAtTime(peak, now, 0.06);
      if (v.filter) {
        v.filter.frequency.setTargetAtTime((p.filterHz ?? 3000) * (0.7 + expr * 0.5), now, 0.08);
      }
      if (v.noiseGain && p.breathNoise) {
        v.noiseGain.gain.setTargetAtTime(p.breathNoise * expr, now, 0.06);
      }
    }
  }

  noteOff(midi, tau) {
    if (!this.ctx) return;
    const v = this.voices.get(midi);
    if (!v) return;
    const now = this.ctx.currentTime;
    const release = tau ?? this.profile?.release ?? 0.15;
    try {
      v.gain.gain.cancelScheduledValues(now);
      v.gain.gain.setTargetAtTime(0.0001, now, release);
      if (v.noiseGain) v.noiseGain.gain.setTargetAtTime(0.0001, now, release * 0.8);
      for (const osc of v.oscs) {
        try {
          osc.stop(now + release * 5);
        } catch {
          /* ignore */
        }
      }
      if (v.lfo) {
        try {
          v.lfo.stop(now + release * 5);
        } catch {
          /* ignore */
        }
      }
      if (v.noise) {
        try {
          v.noise.stop(now + release * 5);
        } catch {
          /* ignore */
        }
      }
    } catch {
      /* ignore */
    }
    this.voices.delete(midi);
    if (this.primaryMidi === midi) this.primaryMidi = null;
  }

  release() {
    if (this.primaryMidi != null) {
      this.noteOff(this.primaryMidi);
      return;
    }
    this.releaseAll();
  }

  releaseAll() {
    for (const midi of [...this.voices.keys()]) {
      this.noteOff(midi);
    }
  }

  _startVoice(midi, expression) {
    const p = this.profile || {};
    const now = this.ctx.currentTime;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const attack = p.attack ?? 0.05;
    const peak = 0.36 * expression * (p.brightness ?? 1);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + attack);
    gain.gain.setTargetAtTime(peak * 0.92, now + attack + 0.08, 0.1);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = (p.filterHz ?? 3000) * (0.7 + expression * 0.5);
    filter.Q.value = p.filterQ ?? 0.7;

    filter.connect(gain);
    gain.connect(this.master);

    const partials = p.partials || [{ type: 'sine', mul: 1, amp: 0.6 }];
    const oscs = [];

    for (const part of partials) {
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = part.type || 'sine';
      osc._mul = part.mul || 1;
      osc.frequency.value = freq * osc._mul;
      og.gain.value = (part.amp ?? 0.4) * expression;
      osc.connect(og);
      og.connect(filter);
      osc.start(now);
      oscs.push(osc);
    }

    let lfo = null;
    const vibHz = p.vibratoHz ?? 0;
    const vibDepth = (p.vibratoDepth ?? 0) * expression;
    if (vibHz > 0 && vibDepth > 0) {
      lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = vibHz;
      lfoGain.gain.value = vibDepth;
      lfo.connect(lfoGain);
      for (const osc of oscs.slice(0, 2)) {
        lfoGain.connect(osc.frequency);
      }
      lfo.start(now + 0.08);
    }

    let noise = null;
    let noiseGain = null;
    if (p.breathNoise) {
      const noiseBuf = this._noiseBuffer(1.5);
      noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuf;
      noise.loop = true;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.value = freq * 2.4;
      nf.Q.value = 0.6;
      noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.exponentialRampToValueAtTime(p.breathNoise * expression, now + attack);
      noise.connect(nf);
      nf.connect(noiseGain);
      noiseGain.connect(this.master);
      noise.start(now);
    }

    if (p.bell) {
      const tick = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      tick.type = 'sine';
      tick.frequency.value = freq * 7.2;
      tg.gain.setValueAtTime(0.12 * expression, now);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      tick.connect(tg);
      tg.connect(this.master);
      tick.start(now);
      tick.stop(now + 0.22);
    }

    this.voices.set(midi, { oscs, gain, filter, lfo, noise, noiseGain, expression, midi });
    this.primaryMidi = midi;
  }

  _retuneVoice(v, midi, expression) {
    const now = this.ctx.currentTime;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    v.expression = expression;
    v.midi = midi;
    for (const osc of v.oscs) {
      osc.frequency.cancelScheduledValues(now);
      osc.frequency.setValueAtTime(osc.frequency.value, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * (osc._mul || 1)), now + 0.035);
    }
    const p = this.profile || {};
    const peak = 0.36 * expression * (p.brightness ?? 1);
    v.gain.gain.cancelScheduledValues(now);
    v.gain.gain.setTargetAtTime(peak, now, 0.05);
    if (v.filter) {
      v.filter.frequency.setTargetAtTime((p.filterHz ?? 3000) * (0.7 + expression * 0.5), now, 0.06);
    }
  }

  _noiseBuffer(duration) {
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }
}

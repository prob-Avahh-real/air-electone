import { SCALES, VOICES, buildKeys, wrap } from './voices.js';
import { AudioEngine } from './audio-engine.js';
import { WearableInput } from './wearable-input.js';
import { BreathInput } from './breath-input.js';

const $ = (id) => document.getElementById(id);

const audio = new AudioEngine();
const state = {
  voiceIndex: 0,
  scaleIndex: 0,
  keyIndex: 0,
  octave: 4,
  muted: false,
  holding: false,
  held: new Map(),
};

function currentVoice() {
  return VOICES[state.voiceIndex];
}

function currentScale() {
  return SCALES[state.scaleIndex];
}

function currentKeys() {
  return buildKeys(currentScale(), state.octave);
}

function currentKey() {
  const keys = currentKeys();
  return keys[state.keyIndex] || keys[0];
}

function isFlute() {
  return currentVoice().id === 'flute';
}

function showToast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 1200);
}

function haptic(ms = 12) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    /* ignore */
  }
}

function applyVoiceTheme() {
  const voice = currentVoice();
  document.documentElement.style.setProperty('--voice', voice.color);
  audio.setProfile(voice.profile);
}

function render() {
  const voice = currentVoice();
  const scale = currentScale();
  const keys = currentKeys();
  const key = currentKey();
  applyVoiceTheme();

  $('voice-name').textContent = voice.label;
  $('note-name').textContent = key.name;
  const micHint = isFlute() && breath.enabled ? ' · 真吹表情' : '';
  $('note-meta').textContent = `${scale.label} · 八度 ${state.octave} · ${state.keyIndex + 1} / ${keys.length}${micHint}`;

  const voiceTabs = $('voice-tabs');
  voiceTabs.innerHTML = VOICES.map(
    (v, i) => `
    <button type="button" class="voice-tab ${i === state.voiceIndex ? 'active' : ''}" data-i="${i}">
      ${v.label}
    </button>`
  ).join('');

  const scaleTabs = $('scale-tabs');
  scaleTabs.innerHTML = SCALES.map(
    (s, i) => `
    <button type="button" class="scale-tab ${i === state.scaleIndex ? 'active' : ''}" data-i="${i}">
      ${s.label}
    </button>`
  ).join('');

  const heldMidis = new Set([...state.held.values()]);
  const board = $('keyboard');
  board.innerHTML = keys
    .map(
      (k) => `
      <button type="button"
        class="key ${k.sharp ? 'black' : 'white'} ${k.degreeIndex === state.keyIndex ? 'selected' : ''} ${
          heldMidis.has(k.midi) || (state.holding && k.degreeIndex === state.keyIndex) ? 'lit' : ''
        }"
        data-midi="${k.midi}" data-i="${k.degreeIndex}">
        <span>${k.name}</span>
      </button>`
    )
    .join('');

  $('mute-btn').classList.toggle('on', state.muted);
  $('mute-btn').textContent = state.muted ? '已静音' : '静音';
  $('hold-btn').classList.toggle('on', state.holding || state.held.size > 0);
  $('hold-btn').textContent = state.holding || state.held.size > 0 ? '发声中…' : '按住';
  $('console').classList.toggle('playing', state.holding || state.held.size > 0);
}

async function startHold(detail = {}) {
  await audio.ensure();
  const key = currentKey();
  await audio.hold(key.midi, detail);
  state.holding = audio.isHolding();
  haptic(14);
  render();
  showToast(`${currentVoice().label} · ${key.name}`);
}

function stopHold() {
  audio.releaseAll();
  state.holding = false;
  state.held.clear();
  haptic(8);
  render();
}

function setMuted(muted) {
  state.muted = muted;
  audio.setMuted(muted);
  if (muted) {
    audio.releaseAll();
    state.holding = false;
    state.held.clear();
  }
  render();
  showToast(muted ? '已静音' : '取消静音');
}

async function selectKey(i) {
  const keys = currentKeys();
  state.keyIndex = wrap(i, keys.length);
  const key = currentKey();
  if (state.holding) {
    await audio.setPitch(key.midi);
  }
  render();
  haptic(8);
}

function selectVoice(i) {
  state.voiceIndex = wrap(i, VOICES.length);
  applyVoiceTheme();
  if (state.holding || state.held.size) {
    audio.hold(currentKey().midi, { expression: 0.9 });
  }
  render();
  showToast(`音色 · ${currentVoice().label}`);
}

function selectScale(i) {
  state.scaleIndex = wrap(i, SCALES.length);
  state.keyIndex = wrap(state.keyIndex, currentKeys().length);
  if (state.holding) {
    audio.setPitch(currentKey().midi);
  }
  render();
  showToast(`音阶 · ${currentScale().label}`);
}

function shiftOctave(delta) {
  state.octave = Math.min(6, Math.max(2, state.octave + delta));
  if (state.holding) {
    audio.setPitch(currentKey().midi);
  }
  render();
  showToast(`八度 ${state.octave}`);
}

function handleGesture(gesture, detail) {
  switch (gesture) {
    case 'prev_key':
      selectKey(state.keyIndex - 1);
      break;
    case 'next_key':
      selectKey(state.keyIndex + 1);
      break;
    case 'octave_up':
      shiftOctave(1);
      break;
    case 'octave_down':
      shiftOctave(-1);
      break;
    case 'hold':
      startHold(detail || { expression: 0.85 });
      break;
    case 'express':
      if (state.holding || state.held.size) audio.setExpression(detail?.expression ?? 0.85);
      break;
    case 'release':
      stopHold();
      break;
    case 'toggle_mute':
      setMuted(!state.muted);
      break;
    default:
      break;
  }
}

const wearable = new WearableInput({
  onGesture: handleGesture,
  onBadge: (kind, text, active) => {
    const el = $(`${kind}-badge`);
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('active', active);
  },
});

const breath = new BreathInput({
  onBreath: ({ intensity }) => {
    if (!isFlute()) return;
    if (!(state.holding || state.held.size)) {
      // Flute needs key held — mic alone won't invent a note
      return;
    }
    audio.setExpression(intensity);
  },
  onBreathOff: () => {
    if (!isFlute()) return;
    // Soften but keep key hold (organ-like key); flute air stops → quiet
    if (state.holding || state.held.size) audio.setExpression(0.3);
  },
  onStatus: (text, active) => {
    const el = $('mic-badge');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('active', active);
  },
});

function bindUi() {
  const board = $('keyboard');
  board.addEventListener('pointerdown', async (e) => {
    const btn = e.target.closest('.key');
    if (!btn) return;
    e.preventDefault();
    btn.setPointerCapture?.(e.pointerId);
    const midi = Number(btn.dataset.midi);
    selectKey(Number(btn.dataset.i));
    state.held.set(e.pointerId, midi);
    await audio.noteOn(midi, { expression: 0.9 });
    state.holding = audio.isHolding();
    render();
  });
  const up = (e) => {
    const midi = state.held.get(e.pointerId);
    if (midi == null) return;
    state.held.delete(e.pointerId);
    audio.noteOff(midi);
    state.holding = audio.isHolding();
    render();
  };
  board.addEventListener('pointerup', up);
  board.addEventListener('pointercancel', up);

  $('voice-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.voice-tab');
    if (!btn) return;
    selectVoice(Number(btn.dataset.i));
  });

  $('scale-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.scale-tab');
    if (!btn) return;
    selectScale(Number(btn.dataset.i));
  });

  const holdBtn = $('hold-btn');
  holdBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    startHold({ expression: 0.95 });
  });
  holdBtn.addEventListener('pointerup', (e) => {
    e.preventDefault();
    stopHold();
  });
  holdBtn.addEventListener('pointerleave', (e) => {
    e.preventDefault();
    stopHold();
  });
  holdBtn.addEventListener('pointercancel', (e) => {
    e.preventDefault();
    stopHold();
  });

  $('release-btn').addEventListener('click', () => stopHold());
  $('mute-btn').addEventListener('click', () => setMuted(!state.muted));
  $('oct-down-btn').addEventListener('click', () => shiftOctave(-1));
  $('oct-up-btn').addEventListener('click', () => shiftOctave(1));

  $('mic-badge')?.addEventListener('click', async () => {
    if (breath.enabled) {
      breath.stop();
      showToast('已关闭长笛真吹');
      return;
    }
    const ok = await breath.start();
    showToast(ok ? '长笛真吹：按住琴键后用气流控表情' : '无法开启麦克风');
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === ' ' && !e.repeat) {
      e.preventDefault();
      startHold({ expression: 0.9 });
    } else if (e.key === 'ArrowLeft') selectKey(state.keyIndex - 1);
    else if (e.key === 'ArrowRight') selectKey(state.keyIndex + 1);
    else if (e.key === 'ArrowUp') shiftOctave(1);
    else if (e.key === 'ArrowDown') shiftOctave(-1);
    else if (e.key === '[') selectVoice(state.voiceIndex - 1);
    else if (e.key === ']') selectVoice(state.voiceIndex + 1);
    else if (e.key === ',' || e.key === '<') selectScale(state.scaleIndex - 1);
    else if (e.key === '.' || e.key === '>') selectScale(state.scaleIndex + 1);
    else if (e.key === 'Escape') stopHold();
    else if (e.key === 'm' || e.key === 'M') setMuted(!state.muted);
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === ' ') {
      e.preventDefault();
      stopHold();
    }
  });
}

render();
bindUi();
wearable.setupRing();
wearable.setupCane();

document.body.addEventListener(
  'pointerdown',
  () => {
    audio.ensure();
  },
  { once: true }
);

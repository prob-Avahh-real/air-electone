/** Voices, scales, and MIDI helpers for air electone. */

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const SCALES = [
  { id: 'major', label: '大调', degrees: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'pentatonic', label: '五声', degrees: [0, 2, 4, 7, 9] },
  { id: 'blues', label: '蓝调', degrees: [0, 3, 5, 6, 7, 10] },
  { id: 'chromatic', label: '半音', degrees: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
];

/**
 * Classic home-keyboard voices — sustained electone-style patches.
 */
export const VOICES = [
  {
    id: 'organ',
    label: '风琴',
    color: '#3ecfbf',
    profile: {
      partials: [
        { type: 'sine', mul: 1, amp: 0.55 },
        { type: 'sine', mul: 2, amp: 0.42 },
        { type: 'sine', mul: 3, amp: 0.22 },
        { type: 'sine', mul: 4, amp: 0.14 },
        { type: 'sine', mul: 6, amp: 0.08 },
      ],
      filterHz: 4200,
      filterQ: 0.5,
      attack: 0.04,
      release: 0.12,
      vibratoHz: 5.2,
      vibratoDepth: 4,
      brightness: 1.0,
    },
  },
  {
    id: 'flute',
    label: '长笛',
    color: '#6ec8e8',
    profile: {
      partials: [
        { type: 'sine', mul: 1, amp: 0.7 },
        { type: 'sine', mul: 2, amp: 0.18 },
        { type: 'triangle', mul: 3, amp: 0.06 },
      ],
      filterHz: 2800,
      filterQ: 0.7,
      attack: 0.08,
      release: 0.18,
      vibratoHz: 4.8,
      vibratoDepth: 6,
      brightness: 0.85,
      breathNoise: 0.04,
    },
  },
  {
    id: 'strings',
    label: '弦乐',
    color: '#e8b86e',
    profile: {
      partials: [
        { type: 'sawtooth', mul: 1, amp: 0.38 },
        { type: 'sawtooth', mul: 1.005, amp: 0.28 },
        { type: 'sine', mul: 2, amp: 0.12 },
      ],
      filterHz: 2200,
      filterQ: 1.1,
      attack: 0.22,
      release: 0.35,
      vibratoHz: 5.6,
      vibratoDepth: 8,
      brightness: 0.9,
    },
  },
  {
    id: 'epiano',
    label: '电钢',
    color: '#8fd4a0',
    profile: {
      partials: [
        { type: 'sine', mul: 1, amp: 0.55 },
        { type: 'triangle', mul: 2, amp: 0.28 },
        { type: 'sine', mul: 3.01, amp: 0.1 },
        { type: 'sine', mul: 7.02, amp: 0.05 },
      ],
      filterHz: 3600,
      filterQ: 0.9,
      attack: 0.01,
      release: 0.45,
      vibratoHz: 0,
      vibratoDepth: 0,
      brightness: 1.15,
      bell: true,
    },
  },
];

const ROOT_PC = 0; // C

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function noteToMidi(pitchClass, octave) {
  return (octave + 1) * 12 + pitchClass;
}

export function midiToLabel(midi) {
  const pitchClass = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const name = NOTE_NAMES[pitchClass];
  return { name, octave, pitchClass, sharp: name.includes('#') };
}

export function buildKeys(scale, octave) {
  return scale.degrees.map((deg, i) => {
    const pitchClass = (ROOT_PC + deg) % 12;
    const midi = noteToMidi(pitchClass, octave);
    const label = midiToLabel(midi);
    return {
      midi,
      name: label.name,
      octave: label.octave,
      sharp: label.sharp,
      degreeIndex: i,
    };
  });
}

export function wrap(i, n) {
  return ((i % n) + n) % n;
}

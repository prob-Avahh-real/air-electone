const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');

const VOICES = [
  { id: 'organ', label: '风琴' },
  { id: 'flute', label: '长笛' },
  { id: 'strings', label: '弦乐' },
  { id: 'epiano', label: '电钢' },
];

const SCALES = [
  { id: 'major', label: '大调', degrees: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'pentatonic', label: '五声', degrees: [0, 2, 4, 7, 9] },
  { id: 'blues', label: '蓝调', degrees: [0, 3, 5, 6, 7, 10] },
  { id: 'chromatic', label: '半音', degrees: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
];

function wrap(i, n) {
  return ((i % n) + n) % n;
}

function noteToMidi(pitchClass, octave) {
  return (octave + 1) * 12 + pitchClass;
}

function buildKeys(scale, octave) {
  return scale.degrees.map((deg, i) => ({
    midi: noteToMidi(deg % 12, octave),
    degreeIndex: i,
  }));
}

describe('air-electone voices', () => {
  it('has four voice banks', () => {
    assert.deepEqual(
      VOICES.map((v) => v.id),
      ['organ', 'flute', 'strings', 'epiano']
    );
  });

  it('has four scale banks', () => {
    assert.equal(SCALES.length, 4);
  });

  it('major scale builds seven keys at octave 4', () => {
    const keys = buildKeys(SCALES[0], 4);
    assert.equal(keys.length, 7);
    assert.equal(keys[0].midi, 60); // C4
    assert.equal(keys[6].midi, 71); // B4
  });

  it('wrap cycles indices', () => {
    assert.equal(wrap(-1, 4), 3);
    assert.equal(wrap(4, 4), 0);
  });
});

describe('project scaffold', () => {
  it('protocol file exists with hold/release cane gestures', () => {
    const p = path.join(__dirname, '..', '..', 'protocol', 'air-electone.json');
    assert.ok(fs.existsSync(p));
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    assert.ok(data.gestures.ring);
    assert.ok(data.gestures.cane);
    assert.equal(data.gestures.cane.swing.action, 'hold');
    assert.equal(data.gestures.cane.tap.action, 'release');
    assert.equal(data.voices.length, 4);
    assert.equal(data.instrument, 'electronic_organ');
  });
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILT_INS, readScene, readSettings } from '../src/settings.ts';
import { expansion, growth, renderSize } from '../src/motion.ts';

const scene = {
  background: 'notes', driftSpeed: 1, growth: 10, collapse: 1.2,
  radius: 0.09, lens: 0.26, brightness: 1, tilt: 0.5, edge: '#ff6600',
  core: '#000000', gradient: true, cycle: true, cycleSpeed: 0.3,
};
const defaults = { ...scene, trigger: 'idle', delay: 120, scope: 'workspace', fps: 60, presets: [] };

test('missing or invalid persisted settings fall back to exact defaults', () => {
  assert.deepEqual(readSettings(null), defaults);
  assert.deepEqual(readSettings({
    background: 'other', drift: 'false', rising: 'true', gradient: 0, cycle: null, radius: NaN,
    growth: '20', brightness: Infinity, edge: '#abc', core: '123456',
    trigger: 'auto', scope: 'window', delay: -Infinity, fps: 120, superBurnIn: 'false',
    presets: [null, { name: ' ', scene }, { name: 'missing' }],
  }), defaults);
});

test('finite persisted values are clamped to the supported ranges', () => {
  assert.deepEqual(readSettings({ delay: -1, radius: 1, lens: -1, growth: 0, collapse: 5 }),
    { ...defaults, delay: 0, radius: 0.26, lens: 0, growth: 1, collapse: 2 });
  assert.equal(readSettings({ delay: 9999 }).delay, 3600);
});

test('built-in scenes are valid and the reference keeps notes visible', () => {
  assert.equal(BUILT_INS[0].name, '星环');
  assert.deepEqual(BUILT_INS[0].scene, { ...scene, background: 'notes' });
  for (const preset of BUILT_INS) assert.deepEqual(readScene(preset.scene), preset.scene, preset.name);
});

test('custom presets round-trip without trigger, display or preset controls', () => {
  const custom = { ...scene, driftSpeed: 0.82, edge: '#12ABcd', background: 'space', brightness: 0 };
  const settings = { ...custom, trigger: 'manual', delay: 42, scope: 'all', fps: 30, presets: [] };
  assert.deepEqual(readScene(settings), custom);
  const saved = { ...settings, presets: [{ name: 'Night', scene: settings }] };
  assert.deepEqual(readSettings(JSON.parse(JSON.stringify(saved))),
    { ...settings, presets: [{ name: 'Night', scene: custom }] });
});

test('legacy motion flags retire without changing the chosen background or speed', () => {
  for (const background of ['notes', 'fade', 'space']) {
    for (const superBurnIn of [true, false]) {
      const expected = { ...scene, background, driftSpeed: 0.55 };
      const old = { ...expected, superBurnIn, drift: false, rising: true };
      const saved = readSettings({ ...old, presets: [{ name: 'A', scene: old }] });
      assert.deepEqual(saved, { ...defaults, ...expected, presets: [{ name: 'A', scene: expected }] });
    }
  }
});

test('growth increases from zero to one and clamps outside the duration', () => {
  for (const duration of [0.1, 1.2, 10, 60]) {
    assert.equal(growth(-1, duration), 0);
    let previous = growth(0, duration);
    assert.equal(previous, 0);
    for (let i = 1; i <= 100; i++) {
      const current = growth(duration * (i / 100), duration);
      assert.ok(current > previous && current <= 1);
      previous = current;
    }
    assert.equal(previous, 1);
    assert.equal(growth(duration + 1, duration), 1);
  }
});

test('opening radius tracks lens measurements and scales with the selected duration', () => {
  const radii = [[4, 40.01], [5, 48.34], [6, 55.63], [7, 62.58], [8, 67.41], [10, 72.27], [11, 72.51]];
  for (const [time, radius] of radii) {
    const predicted = expansion(time, scene.growth) * 804 * scene.radius;
    assert.ok(Math.abs(predicted - radius) < 0.4, `${time}s: ${predicted}`);
  }
  for (const duration of [1, 10, 60]) {
    assert.equal(expansion(-1, duration), 0);
    assert.equal(expansion(0, duration), 0);
    assert.equal(expansion(duration / 2, duration), expansion(5, 10));
    for (let i = 1; i <= 100; i++) {
      assert.ok(expansion(duration * i / 100, duration) > expansion(duration * (i - 1) / 100, duration));
    }
    assert.equal(expansion(duration, duration), 1);
    assert.equal(expansion(duration + 1, duration), 1);
  }
});

test('render size scales with DPR and quality, preserving aspect under both caps', () => {
  assert.deepEqual(renderSize(800, 600, 2, 0.75), [1200, 900]);
  assert.deepEqual(renderSize(1, 1, 1, 0.38), [1, 1]);
  assert.deepEqual(renderSize(3840, 2160, 2, 1), [2560, 1440]);
  for (const [w, h] of [[24000, 1000], [1000, 24000]]) {
    const [width, height] = renderSize(w, h, 1, 1);
    assert.equal(Math.max(width, height), 8192);
    assert.ok(Math.abs(width * h - height * w) <= Math.max(w, h) / 2);
  }
});

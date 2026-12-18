import assert from 'node:assert/strict';
import test from 'node:test';
import { createSweep } from '../src/motion.ts';
import { BUILT_INS, DEFAULTS } from '../src/settings.ts';

test('the default scene sweeps a 16:9 canvas in just over three minutes at 1×', () => {
  const path = createSweep(DEFAULTS.radius, 16 / 9);
  assert.equal(path.duration / DEFAULTS.driftSpeed, 187.5);
  assert.equal(DEFAULTS.background, 'notes');
});

test('a full sweep carries the inner shadow over every pixel, including corners', () => {
  // Use only the inner 75% of the mature radius. Neither the glowing disk nor
  // the moving star background counts as coverage. Start partway into a pass.
  for (const [width, height, radius] of [
    [1920, 1080, 0.09], [1080, 1920, 0.09], [3840, 2160, 0.03],
    [1280, 1024, 0.165], [3440, 1440, 0.13], [5120, 1440, 0.26],
    [736, 414, 0.09], [944, 531, 0.09], [501, 501, 0.03], [400, 900, 0.26],
    ...BUILT_INS.map(({scene}) => [1366, 768, scene.radius]),
  ]) {
    const path = createSweep(radius, width / height);
    const covered = new Uint8Array(width * height);
    const r = Math.min(width, height) * radius * 0.75;
    const steps = Math.ceil(path.duration / path.maxStep);
    for (let i = 0; i < steps; i++) {
      const [u, v] = path.point((0.371 + i / steps) * path.duration);
      assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1);
      const x = u * width - 0.5, y = v * height - 0.5;
      for (let row = Math.max(0, Math.ceil(y - r)); row <= Math.min(height - 1, y + r); row++) {
        const span = Math.sqrt(Math.max(0, r * r - (row - y) ** 2));
        const left = Math.max(0, Math.ceil(x - span));
        const right = Math.min(width - 1, Math.floor(x + span));
        covered.fill(1, row * width + left, row * width + right + 1);
      }
    }
    const gap = covered.indexOf(0);
    assert.equal(gap, -1, `${width}×${height}, radius ${radius}, gap at ${gap % width},${Math.floor(gap / width)}`);
  }
});

test('turns and successive sweeps stay continuous in landscape and portrait', () => {
  for (const aspect of [1, 16 / 9, 9 / 16, 32 / 9]) {
    const path = createSweep(0.09, aspect);
    let [x, y] = path.point(0);
    for (let i = 1; i <= 2 * path.duration * 30; i++) {
      const [u, v] = path.point(i / 30);
      const speed = Math.hypot((x - u) * aspect, y - v) * 30 / Math.min(1, aspect);
      assert.ok(speed < 0.25, `sudden jump at ${i / 30}s`);
      x = u; y = v;
    }
  }
});

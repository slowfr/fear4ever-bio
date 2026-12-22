import test from 'node:test';
import assert from 'node:assert/strict';
import { computeParallaxRange, VIEWPORT_TRAVEL_FACTOR } from './scroll';

test('computeParallaxRange scales with viewport height and preserves signed depth', () => {
  const bg = computeParallaxRange(-0.5, 900, false);
  const fg = computeParallaxRange(1.4, 900, false);

  assert.equal(VIEWPORT_TRAVEL_FACTOR, 0.14);
  assert.equal(Math.round(bg.from), 63);
  assert.equal(Math.round(bg.to), -63);
  assert.equal(Math.round(fg.from), -176);
  assert.equal(Math.round(fg.to), 176);
});

test('computeParallaxRange halves amplitude on coarse pointers', () => {
  const fine = computeParallaxRange(0.5, 900, false);
  const coarse = computeParallaxRange(0.5, 900, true);

  assert.equal(coarse.from, fine.from * 0.5);
  assert.equal(coarse.to, fine.to * 0.5);
});

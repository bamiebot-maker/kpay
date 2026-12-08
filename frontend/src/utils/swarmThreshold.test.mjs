import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_CONFIDENCE_FLOOR,
  MAX_CONFIDENCE_CEIL,
  DEFAULT_MIN_CONFIDENCE,
  clampMinConfidence,
  evaluateThresholdStatus
} from './swarmThreshold.js';

describe('swarmThreshold utilities', () => {
  it('clamps values within [70, 95] and falls back to 75 for invalid inputs', () => {
    assert.equal(clampMinConfidence(undefined), DEFAULT_MIN_CONFIDENCE);
    assert.equal(clampMinConfidence('not-a-number'), DEFAULT_MIN_CONFIDENCE);
    assert.equal(clampMinConfidence(50), MIN_CONFIDENCE_FLOOR);
    assert.equal(clampMinConfidence(100), MAX_CONFIDENCE_CEIL);
    assert.equal(clampMinConfidence('85'), 85);
  });

  it('marks intent as passing when confidence >= minConfidence', () => {
    const res = evaluateThresholdStatus(92, 85);
    assert.equal(res.passes, true);
    assert.equal(res.status, 'passes');
    assert.match(res.label, /92% >= 85%/);
  });

  it('marks intent as passing on exact threshold boundary', () => {
    const res = evaluateThresholdStatus(80, 80);
    assert.equal(res.passes, true);
    assert.equal(res.status, 'passes');
  });

  it('marks intent as waiting when confidence < minConfidence', () => {
    const res = evaluateThresholdStatus(80, 90);
    assert.equal(res.passes, false);
    assert.equal(res.status, 'waiting');
    assert.match(res.label, /80% < 90%/);
    assert.match(res.explanation, /below your 90% minimum threshold/);
  });
});

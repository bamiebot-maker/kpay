export const MIN_CONFIDENCE_FLOOR = 70;
export const MAX_CONFIDENCE_CEIL = 95;
export const CONFIDENCE_STEP = 5;
export const DEFAULT_MIN_CONFIDENCE = 75;

/**
 * Clamp a user-supplied Swarm confidence threshold into [70, 95] snapped to
 * integer percentages, defaulting to 75 when missing or non-numeric.
 */
export function clampMinConfidence(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_MIN_CONFIDENCE;
  const rounded = Math.round(num);
  return Math.min(MAX_CONFIDENCE_CEIL, Math.max(MIN_CONFIDENCE_FLOOR, rounded));
}

/**
 * Evaluate whether the current Swarm confidence clears the user's selected
 * minimum threshold and produce a clear status summary for the UI.
 */
export function evaluateThresholdStatus(confidence, minConfidence) {
  const threshold = clampMinConfidence(minConfidence);
  const score = Number.isFinite(Number(confidence)) ? Math.round(Number(confidence)) : 0;
  const passes = score >= threshold;

  return {
    passes,
    confidence: score,
    minConfidence: threshold,
    status: passes ? 'passes' : 'waiting',
    label: passes
      ? `Clears threshold (${score}% >= ${threshold}%)`
      : `Waiting for threshold (${score}% < ${threshold}%)`,
    explanation: passes
      ? `Swarm confidence (${score}%) meets your ${threshold}% minimum threshold — ready for autonomous settlement.`
      : `Swarm confidence (${score}%) is below your ${threshold}% minimum threshold — lower the threshold or adjust parameters to proceed.`
  };
}

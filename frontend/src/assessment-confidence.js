// Saved results from any other model version are stale: the home card hides them until the assessment is run again.
export const CURRENT_MODEL = 'medlink-random-forest-6f-v2';

// Display bands for research-model confidence. These are UI thresholds, not clinical risk categories.
export function assessmentConfidence(score) {
  if (!Number.isFinite(score) || score < 0 || score > 1) return null;
  const percent = Math.round(score * 1000) / 10;
  const label = percent >= 80 ? 'High' : percent >= 60 ? 'Medium' : 'Low';
  return { percent, label };
}

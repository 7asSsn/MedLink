// Saved results from any other model version are stale: the home card hides them until the assessment is run again.
export const CURRENT_MODEL = 'medlink-random-forest-6f-v2';

// Display bands for research-model confidence. These are UI thresholds, not clinical risk categories.
export function assessmentConfidence(score) {
  if (!Number.isFinite(score) || score < 0 || score > 1) return null;
  const percent = Math.round(score * 1000) / 10;
  const label = percent >= 80 ? 'High' : percent >= 60 ? 'Medium' : 'Low';
  return { percent, label };
}

// Only a consistent response from the current binary classifier may be displayed or saved.
export function validAssessmentResult(data) {
  const fraction = value => Number.isFinite(value) && value >= 0 && value <= 1;
  const { rows, correct, accuracy } = data?.holdout ?? {};
  return data?.model === CURRENT_MODEL && typeof data.disease_pattern === 'boolean'
    && fraction(data.model_score) && data.model_score >= 0.5
    && Number.isSafeInteger(rows) && rows > 0
    && Number.isSafeInteger(correct) && correct >= 0 && correct <= rows
    && fraction(accuracy) && Math.abs(accuracy - correct / rows) < 1e-9
    && fraction(data.cross_validation?.mean);
}

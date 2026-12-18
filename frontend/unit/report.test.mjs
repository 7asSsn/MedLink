import test from 'node:test';
import assert from 'node:assert/strict';
import { reportCandidates, readReport } from '../src/report.js';

const lines = ['Age: 47 years', 'Resting BP: 118/80 mmHg', 'Total cholesterol: 210 mg/dL', 'Peak exercise heart rate: 155 bpm'];
const fields = ['age','trestbps','chol','thalach'];
test('labeled measurements retain units and page, identical repeats are stable', () => {
  const result = reportCandidates(['', lines.concat(lines).join('\n')]);
  assert.deepEqual(fields.map(k => result[k].value), [47,118,210,155]);
  assert.match(result.chol.source, /Page 2 .*210 mg\/dL/);
});
test('flattened rows with conflicting readings require manual review', () => {
  for (const [i,line] of lines.entries()) {
    const row = line + '   ' + line.replace(/\d+/, '65');
    assert.equal(reportCandidates([row])[fields[i]].value, '', fields[i]);
  }
});
test('unrelated labels, unsupported units and reference values stay blank', () => {
  assert.deepEqual(reportCandidates(['LDL cholesterol 180 mg/dL\nTotal cholesterol <200 mg/dL\nResting pulse 89 bpm\nPredicted peak exercise heart rate: 180 bpm\nTotal cholesterol 5 mmol/L']), {});
});
test('invalid and oversized files stop before OCR', async () => {
  await assert.rejects(readReport({name:'test.png', size:10485761}), /10 MB/);
  await assert.rejects(readReport({name:'test.exe', size:1}), /PDF/);
  await assert.rejects(readReport({name:'test.csv', text:async()=> 'age,age,chol,thalach\n50,50,200,150'}), /columns/);
});
test('separated conflicting columns are unresolved without splitting blood pressure or units', () => {
  const found = reportCandidates(['Total cholesterol: 180 mg/dL; LDL: 120 mg/dL; Total cholesterol: 260 mg/dL\nAge: 45 years / Age: 56 years\nResting BP: 120/80 mmHg | Pulse 55 | Resting BP: 150/90 mmHg']);
  for (const key of ['chol','age','trestbps']) assert.equal(found[key].value, '');
});
test('qualifiers survive column separators and intervening measurements do not mask conflict', () => {
  assert.deepEqual(reportCandidates(['Predicted | Peak exercise heart rate: 180 bpm\nReference range | Total cholesterol: 200 mg/dL']), {});
  assert.equal(reportCandidates(['Total cholesterol: 180 mg/dL LDL: 120 mg/dL Total cholesterol: 260 mg/dL']).chol.value, '');
});

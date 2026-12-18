import { test, expect } from '@playwright/test';

test('synthetic OCR separates missed readings, substitutions and false positives', async ({ page }) => {
  test.setTimeout(240000);
  await page.goto('/assessment');
  const rows = await page.evaluate(async () => {
    const { readReport } = await import('/src/report.js');
    const results = [];
    const styles = [
      ['plain', 32, 'Arial', 0, '#111', 1],
      ['faint', 29, 'Arial', 0, '#999', 1],
      ['rotated', 30, 'Georgia', 1.5, '#222', 1],
      ['compressed', 27, 'Arial', -1, '#333', 0.4],
      ['small', 18, 'Arial', 0, '#333', 0.6],
      ['mono', 26, 'Courier New', 0, '#222', 1],
    ];
    for (const [i, [label, size, font, tilt, ink, quality]] of styles.entries()) {
      const expected = { age: 38+i*5, trestbps: 112+i*7, chol: 176+i*13, thalach: 171-i*6 };
      const lines = [
        'Patient age: '+expected.age+' years', 'Resting BP: '+expected.trestbps+'/75 mmHg',
        'Total cholesterol: '+expected.chol+' mg/dL', 'Peak exercise heart rate: '+expected.thalach+' bpm',
        'Resting pulse: 70 bpm', 'HDL cholesterol: 57 mg/dL',
      ];
      for (const negative of [false,true]) {
        const canvas = document.createElement('canvas');
        canvas.width = 1100; canvas.height = 480;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'white'; ctx.fillRect(0,0,1100,480);
        ctx.translate(40,65); ctx.rotate(tilt*Math.PI/180);
        ctx.font = size+'px '+font; ctx.fillStyle = ink;
        const distractors = ['Age group: 40 years', 'Blood pressure: 122/80 mmHg',
          'Total cholesterol <200 mg/dL', 'Predicted peak exercise heart rate: 188 bpm',
          'Resting heart rate: 75 bpm', 'LDL cholesterol: 119 mg/dL'];
        (negative ? distractors : lines).forEach((line,j) => ctx.fillText(line,0,65*j));
        const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',quality));
        const actual = await readReport(new File([blob],'synthetic.jpg',{type:blob.type}));
        for (const [key, target] of Object.entries(expected)) {
          const value = actual[key]?.value;
          const blank = value === undefined || value === '';
          results.push({label,key,status:negative ? (blank?'excluded':'false-positive')
            : blank?'missed':value===target?'exact':'wrong'});
        }
      }
    }
    return results;
  });
  const count = status => rows.filter(r => r.status === status).length;
  console.log('OCR counts', Object.fromEntries(['exact','missed','wrong','excluded','false-positive'].map(s => [s,count(s)])));
  console.log('OCR exceptions',rows.filter(r=> !['exact','excluded'].includes(r.status)));
  expect(rows).toHaveLength(48);
  expect(count('excluded')).toBe(24);
  expect(count('wrong')).toBe(0);
  expect(count('exact')).toBe(24);
});

test('real OCR leaves conflicting labeled results unresolved', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/assessment');
  const result = await page.evaluate(async () => {
    const { readReport } = await import('/src/report.js');
    const canvas = document.createElement('canvas');
    canvas.width = 950; canvas.height = 620;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white'; ctx.fillRect(0,0,950,620);
    ctx.fillStyle = 'black'; ctx.font = '32px Arial';
    ['Patient age: 42 years', 'Resting BP: 121/80 mmHg', 'Total cholesterol: 185 mg/dL',
      'Peak exercise heart rate: 160 bpm', 'Patient age: 55 years', 'Resting BP: 143/88 mmHg',
      'Total cholesterol: 234 mg/dL', 'Peak exercise heart rate: 132 bpm']
      .forEach((line,index) => ctx.fillText(line,30,55+index*72));
    const png = await new Promise(resolve => canvas.toBlob(resolve));
    return readReport(new File([png],'conflicts.png',{type:'image/png'}));
  });
  for (const key of ['age','trestbps','chol','thalach']) {
    expect(result[key]?.value, key).toBe('');
    expect(result[key]?.source).toContain('Conflicting values');
  }
});

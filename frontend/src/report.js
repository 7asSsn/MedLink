const cholesterolLabel = '(?:total cholesterol|cholesterol *, *total)';
const cholesterolValue = cholesterolLabel + ' *[:=]? *(\\d{2,3}(?:\\.\\d+)?)';
const milligramsPerDeciliter = 'mg */ *dL\\b';

const patterns = {
  age: /(?:^|\bpatient +)age(?: *\/ *(?:sex|gender))? *[:=]? *(\d{1,3})\b(?= *(?:years?\b|yrs?\b|\/ *(?:female|male|f|m)\b|$))/i,
  trestbps: /^resting *(?:systolic *)?(?:blood pressure|bp) *[:=]? *(\d{2,3})(?: *\/ *\d{2,3})? *mm *hg\b/i,
  chol: new RegExp('^' + cholesterolValue + ' *(?:[HL] +)?(?:[<≤] *=? *\\d+(?:\\.\\d+)? *)?' + milligramsPerDeciliter, 'i'),
  thalach: /^(?:maximum heart rate achieved|peak exercise heart rate|achieved peak heart rate|peak heart rate achieved) *[:=]? *(\d{2,3}) *bpm\b/i,
};

export const reportSizeLimit = 10 * 1024 * 1024;
export const reportPageLimit = 5;

export async function openReportPdf(file) {
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
}

function pdfTextRows(items) {
  const rows = [];
  const ordered = items.filter(item => item.str?.trim() && item.dir === 'ltr')
    .sort((first, second) => second.transform[5] - first.transform[5]);
  for (const item of ordered) {
    const y = item.transform[5];
    const row = rows.at(-1);
    if (row && Math.abs(row.y - y) <= 2) row.items.push(item);
    else rows.push({ y, items: [item] });
  }
  return rows.map(row => row.items.sort((first, second) => first.transform[4] - second.transform[4])
    .map(item => item.str).join(' ')).join('\n');
}

export function reportCandidates(pages) {
  return Object.fromEntries(Object.entries(patterns).flatMap(([field, pattern]) => {
    const matches = pages.flatMap((text, index) => text.split(/\r?\n/).flatMap(row => {
      const match = row.trim().replace(/[^\S\r\n]+/g, ' ').match(pattern);
      return match ? [{ value: Number(match[1]), source: `Page ${index + 1} · ${match[0]}` }] : [];
    }));
    if (!matches.length) return [];
    const unique = new Set(matches.map(match => match.value));
    return [[field, unique.size === 1 ? matches[0] : { value: '', source: 'Conflicting values. Review the report and enter the correct value.' }]];
  }));
}

export async function readReport(file) {
  if (file.size > reportSizeLimit) throw new Error('Choose a file under 10 MB.');
  if (/\.csv$/i.test(file.name)) {
    const [header, row, ...extra] = (await file.text()).replace(/^\uFEFF/, '').trim().split(/\r?\n/);
    const columns = header.toLowerCase().split(',').map(value => value.trim());
    const keys = ['age', 'trestbps', 'chol', 'thalach'];
    if (!row || extra.length || new Set(columns).size !== 4 || columns.length !== 4 || !keys.every(key => columns.includes(key))) {
      throw new Error('Use a CSV with one row and the columns age, trestbps, chol, thalach.');
    }
    const values = row.split(',').map(value => value.trim());
    if (values.length !== 4 || values.some(value => value && !/^\d+(?:\.\d+)?$/.test(value))) {
      throw new Error('Use one numeric CSV row. Leave missing values empty.');
    }
    return Object.fromEntries(keys.map(key => [key, { value: values[columns.indexOf(key)], source: 'Imported CSV · ' + key }]));
  }

  let worker;
  async function recognize(image) {
    if (!worker) {
      const { createWorker } = await import('tesseract.js');
      worker = await createWorker('eng');
    }
    return (await worker.recognize(image)).data.text;
  }

  try {
    if (/\.(jpg|jpeg|png)$/i.test(file.name)) return reportCandidates([await recognize(file)]);
    if (!/\.pdf$/i.test(file.name)) throw new Error('Choose a PDF, JPG, PNG, or CSV file.');
    const loading = await openReportPdf(file);
    try {
      const pdf = await loading.promise;
      if (pdf.numPages > reportPageLimit) throw new Error('Choose a report with five pages or fewer.');
      const pages = [];
      for (let index = 1; index <= pdf.numPages; index++) {
        const page = await pdf.getPage(index);
        const content = await page.getTextContent();
        const text = pdfTextRows(content.items);
        if (text.trim()) {
          pages.push(text);
        } else {
          const original = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: Math.min(2, 2000 / Math.max(original.width, original.height)) });
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
          pages.push(await recognize(canvas));
        }
      }
      return reportCandidates(pages);
    } finally {
      await loading.destroy();
    }
  } finally {
    await worker?.terminate();
  }
}

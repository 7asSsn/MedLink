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
const OCR_TIMEOUT_MS = 60000;

// Only messages written for patients may pass through the review dialog.
export class ReportInputError extends Error {}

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
    // Only the anchored label may supply a candidate. Later matches on
    // the same line can disqualify it, never promote a reference or target.
    const repeated = new RegExp('\\b' + pattern.source.replace(/^\^/, '').replace('(?:^|', '(?:\\b|'), 'gi');
    const matches = pages.flatMap((text, index) => text.split(/[\r\n]/).flatMap(row => {
      const line = row.trim().replace(/[^\S\r\n]+/g, ' ');
      const first = line.match(pattern);
      if (!first) return [];
      const tail = line.slice(first.index + first[0].length);
      return [first, ...tail.matchAll(repeated)].map(match => ({
        value: Number(match[1]), source: `Page ${index + 1} · ${match[0]}`,
      }));
    }));
    if (!matches.length) return [];
    const unique = new Set(matches.map(match => match.value));
    return [[field, unique.size === 1 ? matches[0] : { value: '', source: 'Conflicting values. Review the report and enter the correct value.' }]];
  }));
}

export async function readReport(file) {
  if (file.size > reportSizeLimit) throw new ReportInputError('Choose a file under 10 MB.');
  if (/\.csv$/i.test(file.name)) {
    const [header, row, ...extra] = (await file.text()).replace(/^\uFEFF/, '').trim().split(/\r?\n/);
    const columns = header.toLowerCase().split(',').map(value => value.trim());
    const required = ['age', 'trestbps', 'chol', 'thalach'];
    // sex (1 male, 0 female) and cp (chest pain type 1-4) are optional columns; they can also be chosen on screen.
    const keys = columns.length === 6 ? [...required, 'sex', 'cp'] : required;
    if (!row || extra.length || new Set(columns).size !== columns.length || columns.length !== keys.length || !keys.every(key => columns.includes(key))) {
      throw new ReportInputError('Use a CSV with one row and the columns age, trestbps, chol, thalach (and optionally sex, cp).');
    }
    const values = row.split(',').map(value => value.trim());
    if (values.length !== keys.length || values.some(value => value && !/^\d+(?:\.\d+)?$/.test(value))) {
      throw new ReportInputError('Use one numeric CSV row. Leave missing values empty.');
    }
    // Coded columns written as whole numbers ("1.0") are read as their code ("1").
    const read = key => { const value = values[columns.indexOf(key)]; return ['sex', 'cp'].includes(key) && /^\d+\.0+$/.test(value) ? String(Number(value)) : value; };
    return Object.fromEntries(keys.map(key => [key, { value: read(key), source: 'Imported CSV · ' + key }]));
  }

  let worker;
  let timedOut = false;
  // OCR (including the one-time language download) is bounded so a stalled network or engine cannot keep the review
  // screen busy forever; the worker is terminated in the finally below. (Audit F-03)
  const bounded = promise => {
    let timer;
    return Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => { timedOut = true; reject(new ReportInputError('Reading this report took too long. Enter measured values manually.')); }, OCR_TIMEOUT_MS);
    })]).finally(() => clearTimeout(timer));
  };
  async function recognize(image) {
    return bounded(recognizeNow(image));
  }
  async function recognizeNow(image) {
    if (!worker) {
      const { createWorker } = await import('tesseract.js');
      // Worker and OCR engine are served from this origin, not the jsDelivr default, so no third-party code runs next to
      // the signed-in session (audit 2026-12-14). The 'eng' language data is still fetched from the library's CDN.
      const [{ default: workerPath }, { default: corePath }] = await Promise.all([
        import('tesseract.js/dist/worker.min.js?url'),
        import('tesseract.js-core/tesseract-core-lstm.wasm.js?url'),
      ]);
      const created = await createWorker('eng', undefined, { workerPath, corePath });
      if (timedOut) { await created.terminate(); throw new ReportInputError('Reading this report took too long. Enter measured values manually.'); }
      worker = created;
    }
    return (await worker.recognize(image)).data.text;
  }

  try {
    if (/\.(jpg|jpeg|png)$/i.test(file.name)) return reportCandidates([await recognize(file)]);
    if (!/\.pdf$/i.test(file.name)) throw new ReportInputError('Choose a PDF, JPG, PNG, or CSV file.');
    const loading = await openReportPdf(file);
    try {
      const pdf = await loading.promise;
      if (pdf.numPages > reportPageLimit) throw new ReportInputError('Choose a report with five pages or fewer.');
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

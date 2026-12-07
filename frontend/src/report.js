const patterns = {
  trestbps: /(?:resting\s+(?:systolic\s+)?(?:blood pressure|bp)|restingbp)\s*[:=]?\s*(\d{2,3})(?:\s*\/\s*\d{2,3})?\s*mm\s*hg/gi,
  chol: /(?:total\s+cholesterol|cholesterol\s*,\s*total)\s*[:=]?\s*(\d{2,3}(?:\.\d+)?)\s*mg\s*\/\s*d[lL]/gi,
  thalach: /(?:maximum heart rate achieved|peak exercise heart rate|achieved peak heart rate|peak heart rate achieved)\s*[:=]?\s*(\d{2,3})\s*bpm/gi,
};

export function reportCandidates(pages) {
  return Object.fromEntries(Object.entries(patterns).flatMap(([field, regex]) => {
    const matches = pages.flatMap((text, index) => [...text.matchAll(regex)].map(match => ({
      value: +match[1], source: `Page ${index + 1} · ${match[0]}`,
    })));
    if (!matches.length) return [];
    const unique = new Set(matches.map(match => match.value));
    return [[field, unique.size === 1 ? matches[0] : { value: '', source: 'Conflicting values. Review the report and enter the correct value.' }]];
  }));
}

export async function readReport(file) {
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose a file under 10 MB.');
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
    const pdfjs = await import('pdfjs-dist');
    const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const loading = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
    try {
      const pdf = await loading.promise;
      if (pdf.numPages > 5) throw new Error('Choose a report with five pages or fewer.');
      const pages = [];
      for (let index = 1; index <= pdf.numPages; index++) {
        const page = await pdf.getPage(index);
        const content = await page.getTextContent();
        const text = content.items.map(item => item.str ?? '').join(' ');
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

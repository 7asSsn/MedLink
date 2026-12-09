import React, { useEffect, useRef, useState } from 'react';
import { openReportPdf, reportPageLimit } from './report';

function PdfPreview({ file, selectedPage, onPage }) {
  const canvas = useRef(null);
  const [pdf, setPdf] = useState(null);
  const [failed, setFailed] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    let active = true;
    let loading;
    async function open() {
      try {
        loading = await openReportPdf(file);
        if (!active) {
          await loading.destroy();
          return;
        }
        const document = await loading.promise;
        if (!active) return;
        if (document.numPages > reportPageLimit) {
          setFailed(true);
          return;
        }
        setPdf(document);
      } catch {
        if (active) setFailed(true);
      }
    }
    open();
    return () => {
      active = false;
      loading?.destroy().catch(() => {});
    };
  }, [file]);

  useEffect(() => {
    if (!pdf || !canvas.current) return;
    let active = true;
    let render;
    async function draw() {
      try {
        const page = await pdf.getPage(selectedPage);
        if (!active) return;
        const original = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(2, 1200 / Math.max(original.width, original.height)) });
        const target = canvas.current;
        target.width = Math.ceil(viewport.width);
        target.height = Math.ceil(viewport.height);
        render = page.render({ canvasContext: target.getContext('2d'), viewport });
        await render.promise;
      } catch {
        if (active) setFailed(true);
      }
    }
    draw();
    return () => {
      active = false;
      render?.cancel();
    };
  }, [pdf, selectedPage]);

  if (failed) return <p>Could not preview this PDF. Choose a readable PDF with five pages or fewer.</p>;
  if (!pdf) return <p role="status">Opening report preview…</p>;
  return <>
    <div className="report-page-controls">
      <button type="button" disabled={selectedPage === 1} onClick={() => onPage(selectedPage - 1)}>Previous page</button>
      <span aria-live="polite">Page {selectedPage} of {pdf.numPages}</span>
      <button type="button" disabled={selectedPage === pdf.numPages} onClick={() => onPage(selectedPage + 1)}>Next page</button>
    </div>
    <button type="button" className="report-zoom" aria-pressed={zoomed} onClick={() => setZoomed(current => !current)}>Zoom report</button>
    <div className="report-pdf-window" data-zoomed={zoomed || undefined} tabIndex={zoomed ? 0 : undefined}
      role="region" aria-label="PDF preview">
      <canvas ref={canvas} role="img" aria-label={`Report page ${selectedPage} of ${pdf.numPages}`}/>
    </div>
  </>;
}

function ImagePreview({ file }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  if (failed) return <p>Could not preview this image.</p>;
  return url && <img src={url} alt="Uploaded report" onError={() => setFailed(true)}/>;
}

export function ReportPreview({ file, candidates, fields, selectedPage, onPage }) {
  if (/\.pdf$/i.test(file.name)) return <PdfPreview file={file} selectedPage={selectedPage} onPage={onPage}/>;
  if (/\.(jpg|jpeg|png)$/i.test(file.name)) return <ImagePreview file={file}/>;
  return <dl className="report-csv" aria-label="Original CSV values">
    {fields.map(([key, label, unit]) => {
      const value = candidates[key]?.value;
      return <div key={key}><dt>{label}</dt><dd>{value ? `${value} ${unit}` : '—'}</dd></div>;
    })}
  </dl>;
}

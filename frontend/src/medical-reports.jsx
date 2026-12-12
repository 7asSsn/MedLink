import { newId } from './ids';
import { appPath } from './paths';
import React, { useEffect, useRef, useState } from 'react';
import { readReports, removeReport, uploadReport } from './patient-data';
import { AnimatedListRow } from './ui/motion/animated-content';
import { CallChip, FolderFloat, FolderGlyph, GooeyNav } from './ui/motion/reports-effects';

const filters = [['all', 'All'], ['pdf', 'PDFs'], ['image', 'Images']];
const matchesFilter = (filter, name) => filter === 'all' || (filter === 'pdf' ? /\.pdf$/i.test(name) : /\.(jpe?g|png)$/i.test(name));

export function MedicalReports({ uid, duringSetup = false }) {
  const files = useRef(null);
  const camera = useRef(null);
  const [reports, setReports] = useState([]);
  const [listState, setListState] = useState('loading');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [pendingRemoval, setPendingRemoval] = useState('');
  const [pendingUpload, setPendingUpload] = useState(null);
  const [saveState, setSaveState] = useState('idle');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    let active = true;
    readReports(uid).then(items => {
      if (active) {
        setReports(items);
        setListState('ready');
      }
    }).catch(() => { if (active) setListState('failed'); });
    return () => { active = false; };
  }, [uid]);

  async function reloadReports() {
    setListState('loading');
    try {
      setReports(await readReports(uid));
      setListState('ready');
    } catch {
      setListState('failed');
    }
  }

  async function update(action, success, isUpload = false) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    if (isUpload) setSaveState('pending'); else setSaveState('idle'); // a delete or other action clears the previous Saved chip
    try {
      await action();
      if (isUpload) setSaveState('success'); // only once the upload promise has resolved
      setPendingRemoval('');
      setPendingUpload(null);
      setMessage(success);
      await reloadReports();
    } catch (error) {
      if (isUpload) setSaveState('failed');
      setMessage(error.code ? 'The report operation failed. Try again.' : error.message);
    } finally { setBusy(false); }
  }

  function saveOriginal(original) {
    update(() => uploadReport(uid, original.file, original.id), 'Saved to My Reports.', true);
  }

  function pick(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (file) {
      setMessage('');
      setSaveState('idle');
      setPendingUpload({ file, id: newId() });
    }
  }

  const visible = reports.filter(report => matchesFilter(filter, report.name));
  return <div className="reports-panel" aria-busy={busy}>
    <div className="reports-folder-row"><FolderGlyph className="reports-folder-glyph"/><FolderFloat/></div>
    <div className="workflow-card">
      <h2>Upload a medical report</h2>
      <p>Choose a PDF, JPG or PNG up to 10 MB, then confirm to save it privately in My Reports.</p>
      <input hidden type="file" ref={files} accept=".pdf,.jpg,.jpeg,.png" onChange={pick}/>
      <input hidden type="file" ref={camera} accept="image/jpeg,image/png" capture="environment" onChange={pick}/>
      <div className="workflow-actions">
        <button type="button" className="workflow-primary" disabled={busy} onClick={() => files.current.click()}>Browse Files</button>
        <button type="button" disabled={busy} onClick={() => camera.current.click()}>Take Photo</button>
      </div>
      {pendingUpload && <>
        <p>Selected: <strong>{pendingUpload.file.name}</strong></p>
        <div className="workflow-actions">
          <button type="button" disabled={busy} onClick={() => saveOriginal(pendingUpload)}>Save to My Reports</button>
          <button type="button" disabled={busy} onClick={() => { setPendingUpload(null); setMessage(''); setSaveState('idle'); }}>Cancel upload</button>
          <CallChip state={saveState} pending="Saving…" success="Saved" failure="Not saved"/>
        </div>
      </>}
      {!pendingUpload && saveState !== 'idle' && <div className="workflow-actions"><CallChip state={saveState} pending="Saving…" success="Saved" failure="Not saved"/></div>}
    </div>
    <div role="status">{message}</div>
    {listState === 'loading' && <p role="status">Loading My Reports…</p>}
    {listState === 'failed' && <div className="workflow-card">
      <p role="alert">Could not load My Reports.</p>
      <button type="button" disabled={busy} onClick={() => { setSaveState('idle'); reloadReports(); }}>Reload reports</button>
    </div>}
    {listState === 'ready' && !reports.length && <div className="workflow-card">
      <h2>No reports yet</h2><p>Upload a report to find it here later.</p>
    </div>}
    {listState === 'ready' && reports.length > 0 && <GooeyNav label="Filter reports" items={filters} value={filter} onChange={setFilter}/>}
    {listState === 'ready' && reports.length > 0 && !visible.length && <p role="status">No {filter === 'pdf' ? 'PDF' : 'image'} reports saved.</p>}
    {visible.map((report, index) => <AnimatedListRow index={index} key={report.id} className="workflow-card report-library-card">
      <div className="report-library-file">
        <strong>{report.name}</strong>
        {pendingRemoval !== report.id && <button type="button" disabled={busy} onClick={() => setPendingRemoval(report.id)}>Delete report</button>}
      </div>
      {pendingRemoval === report.id ? <div className="workflow-actions">
        <button type="button" disabled={busy} onClick={() => update(() => removeReport(uid, report.id), 'Report deleted.')}>Confirm deletion</button>
        <button type="button" disabled={busy} onClick={() => setPendingRemoval('')}>Cancel</button>
      </div> : <>
        <p>Private report. Review extracted measurements before using them in an assessment.</p>
        <a className="report-library-review" href={appPath('/assessment?report=' + encodeURIComponent(report.id) + (duringSetup ? '&from=setup' : ''))}>Review with OCR</a>
      </>}
    </AnimatedListRow>)}
  </div>;
}

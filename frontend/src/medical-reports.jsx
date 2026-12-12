import { newId } from './ids';
import { appPath } from './paths';
import React, { useEffect, useRef, useState } from 'react';
import { readReports, removeReport, uploadReport } from './patient-data';

export function MedicalReports({ uid, duringSetup = false }) {
  const files = useRef(null);
  const camera = useRef(null);
  const [reports, setReports] = useState([]);
  const [listState, setListState] = useState('loading');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [pendingRemoval, setPendingRemoval] = useState('');
  const [pendingUpload, setPendingUpload] = useState(null);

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

  async function update(action, success) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await action();
      setPendingRemoval('');
      setPendingUpload(null);
      setMessage(success);
      await reloadReports();
    } catch (error) {
      setMessage(error.code ? 'The report operation failed. Try again.' : error.message);
    } finally { setBusy(false); }
  }

  function saveOriginal(original) {
    update(() => uploadReport(uid, original.file, original.id), 'Saved to My Reports.');
  }

  function pick(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (file) {
      setMessage('');
      setPendingUpload({ file, id: newId() });
    }
  }

  return <div className="reports-panel" aria-busy={busy}>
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
          <button type="button" disabled={busy} onClick={() => { setPendingUpload(null); setMessage(''); }}>Cancel upload</button>
        </div>
      </>}
    </div>
    <div role="status">{message}</div>
    {listState === 'loading' && <p role="status">Loading My Reports…</p>}
    {listState === 'failed' && <div className="workflow-card">
      <p role="alert">Could not load My Reports.</p>
      <button type="button" disabled={busy} onClick={reloadReports}>Reload reports</button>
    </div>}
    {listState === 'ready' && !reports.length && <div className="workflow-card">
      <h2>No reports yet</h2><p>Upload a report to find it here later.</p>
    </div>}
    {reports.map(report => <div key={report.id} className="workflow-card report-library-card">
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
    </div>)}
  </div>;
}

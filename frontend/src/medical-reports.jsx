import { appPath } from './paths';
import React, { useEffect, useRef, useState } from 'react';
import { readReports, removeReport, uploadReport } from './patient-data';

export function MedicalReports({ uid }) {
  const files = useRef(null);
  const camera = useRef(null);
  const [reports, setReports] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [pendingRemoval, setPendingRemoval] = useState('');
  useEffect(() => {
    let active = true;
    readReports(uid).then(items => { if (active) setReports(items); })
      .catch(() => { if (active) setMessage('Could not load the report library.'); });
    return () => { active = false; };
  }, [uid]);

  async function update(action, success) {
    setBusy(true);
    setMessage('');
    try {
      await action();
      setPendingRemoval('');
      try {
        setReports(await readReports(uid));
        setMessage(success);
      } catch {
        setMessage(success + ' Reload to refresh the library.');
      }
    } catch (error) {
      setMessage(error.code ? 'The report operation failed. Try again.' : error.message);
    } finally { setBusy(false); }
  }
  function pick(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (file) update(() => uploadReport(uid, file), 'Report uploaded.');
  }
  return <div className="reports-panel">
    <div className="workflow-card"><h2>Upload a medical report</h2><p>PDF, JPG or PNG. Attachments are private.</p>
      <input hidden type="file" ref={files} accept=".pdf,.jpg,.jpeg,.png" onChange={pick}/>
      <input hidden type="file" ref={camera} accept="image/jpeg,image/png" capture="environment" onChange={pick}/>
      <div className="workflow-actions">
        <button type="button" className="workflow-primary" disabled={busy} onClick={() => files.current.click()}>Browse Files</button>
        <button type="button" disabled={busy} onClick={() => camera.current.click()}>Take Photo</button>
      </div>
    </div>
    {reports.map(report => <div key={report.id} className="workflow-card">
      <strong>{report.name}</strong>
      {pendingRemoval === report.id ? <div className="workflow-actions">
        <button type="button" disabled={busy} onClick={() => update(() => removeReport(uid, report.id), 'Report removed.')}>Confirm removal</button>
        <button type="button" disabled={busy} onClick={() => setPendingRemoval('')}>Cancel</button>
      </div> : <div className="workflow-actions">
        <button type="button" disabled={busy} onClick={() => setPendingRemoval(report.id)}>Remove</button>
        <a href={appPath('/assessment?report=' + encodeURIComponent(report.id))}>Review with OCR</a>
      </div>}
    </div>)}
    <div role="status">{message}</div>
  </div>;
}

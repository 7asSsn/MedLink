import { newId } from './ids';
import { appPath } from './paths';
import React, { useEffect, useRef, useState } from 'react';
import { readReports, removeReport, uploadReport } from './patient-data';
import { AnimatedListRow } from './ui/motion/animated-content';
import { CallChip, FolderFloat, FolderGlyph, GooeyNav } from './ui/motion/reports-effects';
import { useT } from './i18n';

const filters = [['all', 'All'], ['pdf', 'PDFs'], ['image', 'Images']];
const matchesFilter = (filter, name) => filter === 'all' || (filter === 'pdf' ? /\.pdf$/i.test(name) : /\.(jpe?g|png)$/i.test(name));

export function MedicalReports({ uid, duringSetup = false }) {
  const t = useT();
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
      <h2>{t('Upload a medical report')}</h2>
      <p>{t('Choose a PDF, JPG or PNG up to 10 MB, then confirm to save it privately in My Reports.')}</p>
      <input hidden type="file" ref={files} accept=".pdf,.jpg,.jpeg,.png" onChange={pick}/>
      <input hidden type="file" ref={camera} accept="image/jpeg,image/png" capture="environment" onChange={pick}/>
      <div className="workflow-actions">
        <button type="button" className="workflow-primary" disabled={busy} onClick={() => files.current.click()}>{t('Browse Files')}</button>
        <button type="button" disabled={busy} onClick={() => camera.current.click()}>{t('Take Photo')}</button>
      </div>
      {pendingUpload && <>
        <p>{t('Selected:')} <strong><bdi dir="ltr">{pendingUpload.file.name}</bdi></strong></p>
        <div className="workflow-actions">
          <button type="button" disabled={busy} onClick={() => saveOriginal(pendingUpload)}>{t('Save to My Reports')}</button>
          <button type="button" disabled={busy} onClick={() => { setPendingUpload(null); setMessage(''); setSaveState('idle'); }}>{t('Cancel upload')}</button>
          <CallChip state={saveState} pending="Saving…" success="Saved" failure="Not saved"/>
        </div>
      </>}
      {!pendingUpload && saveState !== 'idle' && <div className="workflow-actions"><CallChip state={saveState} pending="Saving…" success="Saved" failure="Not saved"/></div>}
    </div>
    <div role="status">{t(message)}</div>
    {listState === 'loading' && <p role="status">{t('Loading My Reports…')}</p>}
    {listState === 'failed' && <div className="workflow-card">
      <p role="alert">{t('Could not load My Reports.')}</p>
      <button type="button" disabled={busy} onClick={() => { setSaveState('idle'); reloadReports(); }}>{t('Reload reports')}</button>
    </div>}
    {listState === 'ready' && !reports.length && <div className="workflow-card">
      <h2>{t('No reports yet')}</h2><p>{t('Upload a report to find it here later.')}</p>
    </div>}
    {listState === 'ready' && reports.length > 0 && <GooeyNav label="Filter reports" items={filters} value={filter} onChange={setFilter}/>}
    {listState === 'ready' && reports.length > 0 && !visible.length && <p role="status">{t(filter === 'pdf' ? 'No PDF reports saved.' : 'No image reports saved.')}</p>}
    {visible.map((report, index) => <AnimatedListRow index={index} key={report.id} className="workflow-card report-library-card">
      <div className="report-library-file">
        <strong><bdi dir="ltr">{report.name}</bdi></strong>
        {pendingRemoval !== report.id && <button type="button" disabled={busy} onClick={() => setPendingRemoval(report.id)}>{t('Delete report')}</button>}
      </div>
      {pendingRemoval === report.id ? <div className="workflow-actions">
        <button type="button" disabled={busy} onClick={() => update(() => removeReport(uid, report.id), 'Report deleted.')}>{t('Confirm deletion')}</button>
        <button type="button" disabled={busy} onClick={() => setPendingRemoval('')}>{t('Cancel')}</button>
      </div> : <>
        <p>{t('Private report. Review extracted measurements before using them in an assessment.')}</p>
        <a className="report-library-review" href={appPath('/assessment?report=' + encodeURIComponent(report.id) + (duringSetup ? '&from=setup' : ''))}>{t('Review with OCR')}</a>
      </>}
    </AnimatedListRow>)}
  </div>;
}

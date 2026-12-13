import React, { useEffect, useRef, useState } from 'react';
import { pagesPreview } from './auth';
import { checkPhotoFile, deleteProfilePhoto, isOwnPhotoPath, loadProfilePhoto, saveProfilePhotoPointer, uploadProfilePhoto } from './patient-data';
import { ConfirmDialog } from './emergency-visibility';
import { useT } from './i18n';
import './profile-photo.css';

// In-memory only (never persisted, never a public download URL). Cleared on sign-out.
const blobs = new Map();
export const clearPhotoCache = () => blobs.clear();
function blobFor(uid, path) {
  if (!blobs.has(uid + path)) {
    const request = loadProfilePhoto(uid, path);
    request.catch(() => blobs.delete(uid + path));
    blobs.set(uid + path, request);
  }
  return blobs.get(uid + path);
}

/** Circular avatar: initials always render underneath (no layout shift); the photo covers them once loaded. */
export function Avatar({ uid, photo, initials, className, decorative = false }) {
  const t = useT();
  const [url, setUrl] = useState(null);
  const path = isOwnPhotoPath(uid, photo?.path) ? photo.path : null;
  useEffect(() => {
    if (!path) { setUrl(null); return undefined; }
    let cancelled = false;
    let objectUrl = null;
    blobFor(uid, path).then(blob => {
      if (cancelled) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => { if (!cancelled) setUrl(null); });
    return () => { cancelled = true; setUrl(null); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [uid, path]);
  return <span className={className}><span aria-hidden={url ? true : undefined}>{initials}</span>
    {url && <img className="profile-photo-img" src={url} alt={decorative ? '' : t('Your profile photo')} onError={() => setUrl(null)}/>}
  </span>;
}

const SAVE_FAILED = 'Couldn’t save your photo. Your previous photo is unchanged. Try again.';

/**
 * Photo editor dialog (choose, preview, save, replace, remove). Returns `open(returnFocusRef)` and the
 * `dialogs` element to render once per screen. `onChange(photo|null)` is called only after the server
 * has acknowledged the profile pointer write.
 */
export function usePhotoEditor({ uid, photo, initials, onChange }) {
  const t = useT();
  const [stage, setStage] = useState('closed'); // closed | idle | preview | uploading | confirm | removing
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [announce, setAnnounce] = useState('');
  const input = useRef(null);
  const returnFocus = useRef(null);
  const content = useRef(null);
  const busy = stage === 'uploading' || stage === 'removing';

  useEffect(() => {
    if (!file) { setPreviewUrl(null); return undefined; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Keep focus inside the dialog when the visible buttons change between steps.
  useEffect(() => {
    if (stage === 'closed') return;
    content.current?.closest('dialog')?.querySelector('[data-autofocus]')?.focus();
  }, [stage]);

  const open = trigger => {
    returnFocus.current = trigger?.current ?? trigger ?? null;
    setError(''); setFile(null); setProgress(0);
    setStage('idle');
  };
  const close = () => { if (!busy) { setStage('closed'); setFile(null); setError(''); } };

  async function pick(event) {
    const chosen = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (!chosen) return;
    const problem = await checkPhotoFile(chosen);
    if (problem) { setError(problem); setFile(null); setStage('idle'); return; }
    setError(''); setFile(chosen); setStage('preview');
  }

  async function save() {
    if (stage === 'uploading' || !file) return;
    setStage('uploading'); setError(''); setProgress(0); setAnnounce('Uploading photo.');
    let path = null;
    try {
      path = await uploadProfilePhoto(uid, file, fraction => setProgress(Math.round(fraction * 100)));
      const next = { path, updatedAt: new Date().toISOString() };
      await saveProfilePhotoPointer(uid, next);
      blobs.set(uid + path, Promise.resolve(file));
      const previous = photo?.path;
      onChange(next);
      setStage('closed'); setFile(null);
      setAnnounce('Profile photo updated.');
      returnFocus.current?.focus();
      // Only after the new pointer is acknowledged: the previous object is no longer referenced.
      if (previous && previous !== path) deleteProfilePhoto(uid, previous).catch(() => {});
      if (previous) blobs.delete(uid + previous);
    } catch (failure) {
      // A timed-out pointer write may still be acknowledged later, so its object must be kept.
      if (path && failure?.code !== 'profile/save-timeout') deleteProfilePhoto(uid, path).catch(() => {});
      setError(failure?.code === 'profile/save-timeout'
        ? 'We couldn’t confirm your photo was saved. Check your connection, then try again.' : SAVE_FAILED);
      setStage('preview');
      setAnnounce('');
    }
  }

  async function remove() {
    if (stage === 'removing') return;
    setStage('removing'); setError('');
    const previous = photo?.path;
    try {
      await saveProfilePhotoPointer(uid, null);
    } catch {
      setError('Couldn’t remove your photo. Try again.');
      setStage('confirm');
      return;
    }
    onChange(null);
    if (previous) { deleteProfilePhoto(uid, previous).catch(() => {}); blobs.delete(uid + previous); }
    setStage('closed'); setFile(null);
    setAnnounce('Profile photo removed.');
    returnFocus.current?.focus();
  }

  const chooser = <input ref={input} type="file" accept="image/jpeg,image/png" hidden tabIndex={-1} onChange={pick} data-testid="photo-input"/>;
  const choose = () => input.current?.click();
  const shown = stage === 'preview' || stage === 'uploading';
  const title = t(stage === 'confirm' || stage === 'removing' ? 'Remove your photo?' : 'Profile photo');
  const aria = (disabled, handler) => ({ 'aria-disabled': disabled || undefined, onClick: () => { if (!disabled) handler(); } });

  let actions;
  if (pagesPreview) actions = <button type="button" className="ev-primary" data-autofocus onClick={close}>{t('Close')}</button>;
  else if (stage === 'confirm' || stage === 'removing') actions = <>
    <button type="button" className="ev-secondary" data-autofocus {...aria(stage === 'removing', () => { setError(''); setStage('idle'); })}>{t('Cancel')}</button>
    <button type="button" className="ev-danger" {...aria(stage === 'removing', remove)}>{t(stage === 'removing' ? 'Removing…' : 'Remove photo')}</button>
  </>;
  else if (shown) actions = <>
    <button type="button" className="ev-secondary" {...aria(busy, () => { setFile(null); setError(''); setStage('idle'); })}>{t('Cancel')}</button>
    <button type="button" className="ev-secondary" {...aria(busy, choose)}>{t('Choose another')}</button>
    <button type="button" className="ev-primary" data-autofocus {...aria(busy, save)}>{stage === 'uploading' ? t('Saving… {progress}%', { progress }) : t('Save photo')}</button>
  </>;
  else actions = <>
    {photo && <button type="button" className="ev-secondary" onClick={() => { setError(''); setStage('confirm'); }}>{t('Remove photo')}</button>}
    <button type="button" className="ev-secondary" onClick={close}>{t('Close')}</button>
    <button type="button" className="ev-primary" data-autofocus onClick={choose}>{t(photo ? 'Choose new photo' : 'Choose photo')}</button>
  </>;

  // .ev-page supplies the shared dialog/button tokens; display: contents keeps it out of the page layout.
  const dialogs = <div className="ev-page photo-host">
    {!pagesPreview && chooser}
    <ConfirmDialog open={stage !== 'closed'} title={title} onCancel={close} returnFocus={returnFocus} locked={busy} actions={actions}>
      <div ref={content} className="photo-dialog">
        {pagesPreview ? <p>{t('Profile photos aren’t available in the public preview. Sign in to a MedLink account to add one.')}</p> : <>
          {stage === 'confirm' || stage === 'removing'
            ? <p>{t('Your photo will be deleted and your initials will show instead. This doesn’t change anything shared in your emergency profile.')}</p>
            : <>
              <div className="photo-stage">
                <span className="photo-circle" data-has-photo={shown || photo ? true : undefined}>
                  {shown && previewUrl ? <img src={previewUrl} alt={t('Preview of your new profile photo')}/>
                    : photo ? <Avatar uid={uid} photo={photo} initials={initials} className="photo-circle-inner"/>
                    : <span className="photo-circle-inner" aria-hidden="true">{initials}</span>}
                </span>
              </div>
              <p className="photo-hint">{t(shown ? 'This is how your photo will look. It is cropped to a circle from the centre.'
                : 'Only you can see your photo. It is never added to your emergency profile. JPG or PNG, up to 5 MB.')}</p>
            </>}
          {shown && <progress className={stage === 'uploading' ? undefined : 'is-idle'} aria-hidden={stage === 'uploading' ? undefined : true} max={100} value={progress} aria-label={t('Photo upload progress')}/>}
        </>}
        <p className="photo-error" role="alert">{t(error)}</p>
      </div>
    </ConfirmDialog>
    <p className="photo-live" role="status" aria-live="polite">{t(announce)}</p>
  </div>;
  return { open, dialogs };
}

/** "Edit photo" trigger button. */
export function EditPhotoButton({ editor, className = 'photo-edit-button', children }) {
  const t = useT();
  const button = useRef(null);
  const label = children ?? t('Edit photo'); // callers pass already-translated text
  return <button ref={button} type="button" className={className} aria-label={label} title={label} onClick={() => editor.open(button)}><svg className="photo-edit-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M2.5 13.5l.7-3.2 7.2-7.2a1.4 1.4 0 012 0l.5.5a1.4 1.4 0 010 2L5.7 12.8l-3.2.7z"/></svg><span className="photo-edit-label">{label}</span></button>;
}

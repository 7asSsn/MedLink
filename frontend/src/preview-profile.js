const draftKey = 'medlink-preview-draft';

export function readPreviewProfile(uid) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey));
    return draft?.uid === uid ? draft.profile : null;
  } catch {
    return null;
  }
}

export function savePreviewProfile(uid, changes) {
  const profile = { ...readPreviewProfile(uid), ...changes };
  sessionStorage.setItem(draftKey, JSON.stringify({ uid, profile }));
}

export function clearPreviewProfile() {
  sessionStorage.removeItem(draftKey);
}

export function getOrCreateSessionId(): string {
  const key = 'statesync_device_session_id';
  try {
    let existing = sessionStorage.getItem(key);
    if (!existing) {
      existing = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
      sessionStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return `sess_${Date.now().toString(36)}`;
  }
}

export function getDismissedSnapshotId(): number | null {
  try {
    const val = sessionStorage.getItem('statesync_dismissed_snapshot_id');
    return val ? Number(val) : null;
  } catch {
    return null;
  }
}

export function setDismissedSnapshotId(snapshotId: number | null): void {
  try {
    if (snapshotId == null) {
      sessionStorage.removeItem('statesync_dismissed_snapshot_id');
    } else {
      sessionStorage.setItem('statesync_dismissed_snapshot_id', String(snapshotId));
    }
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

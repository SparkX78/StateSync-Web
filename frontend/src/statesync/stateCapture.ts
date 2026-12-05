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

export function rotateSessionId(): string {
  const key = 'statesync_device_session_id';
  const fresh = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  try {
    sessionStorage.setItem(key, fresh);
  } catch {
    // ignore storage errors
  }
  return fresh;
}

export function getDeviceLabel(): string {
  try {
    const ua = navigator.userAgent || '';
    let browser = 'Browser';
    if (ua.includes('Edg/')) browser = 'Edge';
    else if (ua.includes('Chrome/')) browser = 'Chrome';
    else if (ua.includes('Firefox/')) browser = 'Firefox';
    else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';

    let os = 'Desktop';
    if (ua.includes('Android')) os = 'Android';
    else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
    else if (ua.includes('Windows')) os = 'Windows';
    else if (ua.includes('Mac OS')) os = 'macOS';
    else if (ua.includes('Linux')) os = 'Linux';

    return `${browser} on ${os}`;
  } catch {
    return 'Web Browser';
  }
}

const SERVER_VER_KEY = 'statesync_known_server_version';

export function getKnownServerVersion(): number {
  try {
    const raw = sessionStorage.getItem(SERVER_VER_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function setKnownServerVersion(version: number): void {
  try {
    if (version > 0) {
      sessionStorage.setItem(SERVER_VER_KEY, String(version));
    } else {
      sessionStorage.removeItem(SERVER_VER_KEY);
    }
  } catch {
    // ignore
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

const PREFIX = 'campuspulse_offline:';

export function saveOfflineData(userId, key, payload) {
  if (!userId || !key) return;
  try {
    localStorage.setItem(
      `${PREFIX}${userId}:${key}`,
      JSON.stringify({ savedAt: new Date().toISOString(), data: payload })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadOfflineData(userId, key) {
  if (!userId || !key) return null;
  try {
    const raw = localStorage.getItem(`${PREFIX}${userId}:${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.data ?? null;
  } catch {
    return null;
  }
}

export function clearOfflineDataForAllUsers() {
  try {
    const keysToDelete = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) {
        keysToDelete.push(k);
      }
    }
    for (const k of keysToDelete) {
      localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }

  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_OFFLINE_CACHE' });
  }
}

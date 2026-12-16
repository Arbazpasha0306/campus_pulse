import { useCallback, useEffect, useState } from 'react';
import { notificationService } from '../services/notificationService';
import { useAuth } from './useAuth';

export function emitNotificationsUpdated() {
  window.dispatchEvent(new CustomEvent('campuspulse:notifications-updated'));
}

export function useNotifications({ limit = 12, pollIntervalMs = 30000 } = {}) {
  const { isAuthenticated, unreadNotifications, setUnreadNotifications } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setItems([]);
      setUnreadNotifications(0);
      return;
    }

    setLoading(true);
    try {
      const data = await notificationService.list({ page: 1, limit });
      setItems(data.items || []);
      setUnreadNotifications(data.unreadCount ?? 0);
    } catch {
      // Fail quietly on background polling
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, limit, setUnreadNotifications]);

  useEffect(() => {
    refresh();
    if (!isAuthenticated) return undefined;

    const timer = setInterval(refresh, pollIntervalMs);
    const onFocus = () => refresh();
    const onUpdated = () => refresh();

    window.addEventListener('focus', onFocus);
    window.addEventListener('campuspulse:notifications-updated', onUpdated);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('campuspulse:notifications-updated', onUpdated);
    };
  }, [isAuthenticated, pollIntervalMs, refresh]);

  const markAsRead = async (id) => {
    const target = items.find((item) => item.id === id);
    if (target && !target.is_read) {
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, is_read: true } : item))
      );
      setUnreadNotifications((prev) => Math.max(0, prev - 1));
    }
    try {
      await notificationService.markAsRead(id);
    } catch {
      refresh();
    }
  };

  const markAllAsRead = async () => {
    setItems((prev) => prev.map((item) => ({ ...item, is_read: true })));
    setUnreadNotifications(0);
    try {
      await notificationService.markAllAsRead();
    } catch {
      refresh();
    }
  };

  const deleteNotification = async (id) => {
    const target = items.find((item) => item.id === id);
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (target && !target.is_read) {
      setUnreadNotifications((prev) => Math.max(0, prev - 1));
    }
    try {
      await notificationService.remove(id);
    } catch {
      refresh();
    }
  };

  return {
    items,
    unreadCount: unreadNotifications,
    loading,
    refresh,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  };
}

import { useCallback, useEffect, useState } from 'react';
import { announcementService } from '../services/announcementService';
import { useAuth } from './useAuth';
import { useDebounce } from './useDebounce';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../utils/format';

export function useAnnouncements(initialSearch = '') {
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();

  const [channel, setChannel] = useState('mandatory');
  const [scope, setScope] = useState(user?.role === 'student' ? 'for_me' : 'all');
  const [departmentId, setDepartmentId] = useState('');
  const [search, setSearch] = useState(initialSearch);
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);

  const [announcements, setAnnouncements] = useState([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
    unreadCounts: { mandatory: 0, club: 0 },
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    if (user?.role === 'student') {
      setScope('for_me');
    } else if (user) {
      setScope('all');
    }
  }, [user?.id, user?.role]);

  const fetchAnnouncements = useCallback(async () => {
    if (!isAuthenticated) {
      setAnnouncements([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await announcementService.list({
        channel,
        scope,
        departmentId: departmentId || undefined,
        search: debouncedSearch || undefined,
        page,
        limit: 20,
      });
      setAnnouncements(res.data?.announcements || []);
      if (res.meta) {
        setMeta(res.meta);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load announcements'));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, channel, scope, departmentId, debouncedSearch, page]);

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements]);

  const changeChannel = (nextChannel) => {
    setChannel(nextChannel);
    setPage(1);
  };

  const changeScope = (nextScope) => {
    setScope(nextScope);
    setPage(1);
  };

  const changeDepartment = (nextDept) => {
    setDepartmentId(nextDept);
    setPage(1);
  };

  const markAsRead = async (announcement) => {
    if (!announcement || announcement.isRead) return;

    // Optimistic state update
    setAnnouncements((prev) =>
      prev.map((item) => (item.id === announcement.id ? { ...item, isRead: true } : item))
    );
    setMeta((prev) => ({
      ...prev,
      unreadCounts: {
        ...prev.unreadCounts,
        [announcement.channel]: Math.max(0, (prev.unreadCounts?.[announcement.channel] || 0) - 1),
      },
    }));

    try {
      await announcementService.markAsRead(announcement.id);
    } catch {
      // Revert silently on refresh if needed
    }
  };

  const createAnnouncement = async (payload) => {
    const res = await announcementService.create(payload);
    toast.success('Announcement published');
    await fetchAnnouncements();
    return res.announcement;
  };

  const updateAnnouncement = async (id, payload) => {
    const res = await announcementService.update(id, payload);
    toast.success('Announcement updated');
    await fetchAnnouncements();
    return res.announcement;
  };

  const deleteAnnouncement = async (id) => {
    await announcementService.remove(id);
    toast.success('Announcement deleted');
    await fetchAnnouncements();
  };

  return {
    announcements,
    meta,
    loading,
    channel,
    setChannel: changeChannel,
    scope,
    setScope: changeScope,
    departmentId,
    setDepartmentId: changeDepartment,
    search,
    setSearch,
    page,
    setPage,
    markAsRead,
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    refresh: fetchAnnouncements,
  };
}

import { useCallback, useEffect, useState } from 'react';
import { eventService } from '../services/eventService';
import { useAuth } from './useAuth';
import { useDebounce } from './useDebounce';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../utils/format';
import { loadOfflineData, saveOfflineData } from '../utils/offlineStorage';

export function useEvents(initialTab = 'discover') {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState(initialTab);
  const [category, setCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState('upcoming');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const [events, setEvents] = useState([]);
  const [myRegistrations, setMyRegistrations] = useState([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setEvents([]);
      setMyRegistrations([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [eventsRes, regsList] = await Promise.all([
        eventService.list({
          category: category || undefined,
          status: tab === 'manage' ? 'all' : statusFilter,
          search: debouncedSearch || undefined,
          organizerOnly: tab === 'manage' ? '1' : undefined,
          limit: 50,
        }),
        eventService.getMyRegistrations(),
      ]);
      setEvents(eventsRes.data?.events || []);
      setMyRegistrations(regsList || []);
      if (user?.id) {
        saveOfflineData(user.id, 'my_passes', regsList || []);
      }
    } catch (err) {
      const cachedPasses = user?.id ? loadOfflineData(user.id, 'my_passes') : null;
      if (cachedPasses) {
        setMyRegistrations(cachedPasses);
      } else {
        toast.error(getErrorMessage(err, 'Failed to load events'));
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, tab, category, statusFilter, debouncedSearch]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const registerForEvent = async (eventId) => {
    const res = await eventService.register(eventId);
    if (res.status === 'registered') {
      toast.success('Registration confirmed! Your QR pass is ready.');
    } else {
      toast.info(`Event full — added to waitlist (#${res.registration?.waitlistPosition ?? 1}).`);
    }
    await refresh();
    return res;
  };

  const cancelRegistration = async (eventId) => {
    await eventService.cancelRegistration(eventId);
    toast.info('Registration cancelled');
    await refresh();
  };

  const createEvent = async (payload) => {
    const event = await eventService.create(payload);
    toast.success('Event published and announced');
    await refresh();
    return event;
  };

  const updateEvent = async (eventId, payload) => {
    const event = await eventService.update(eventId, payload);
    toast.success('Event updated');
    await refresh();
    return event;
  };

  const deleteEvent = async (eventId) => {
    await eventService.remove(eventId);
    toast.success('Event deleted');
    await refresh();
  };

  return {
    tab,
    setTab,
    category,
    setCategory,
    statusFilter,
    setStatusFilter,
    search,
    setSearch,
    events,
    myRegistrations,
    loading,
    refresh,
    registerForEvent,
    cancelRegistration,
    createEvent,
    updateEvent,
    deleteEvent,
  };
}

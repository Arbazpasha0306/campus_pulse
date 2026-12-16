import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import timetableService from '../services/timetableService';
import departmentService from '../services/departmentService';
import { loadOfflineData, saveOfflineData } from '../utils/offlineStorage';

export function useTimetable() {
  const { user, isAuthenticated, hasRole } = useAuth();
  const isStaff = hasRole('faculty', 'super_admin');

  const [slots, setSlots] = useState([]);
  const [electiveGroups, setElectiveGroups] = useState([]);
  const [cohort, setCohort] = useState(null);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [changes, setChanges] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [departmentId, setDepartmentId] = useState('');
  const [semester, setSemester] = useState('');
  const [section, setSection] = useState('');
  const [electiveGroup, setElectiveGroup] = useState('');
  const [myClassesOnly, setMyClassesOnly] = useState(false);
  const [calendarType, setCalendarType] = useState('all');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    departmentService
      .listDepartments()
      .then((list) => {
        if (active) setDepartments(list || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Default staff filters cleanly to user's department + Semester 6 Section B on initial load
  useEffect(() => {
    if (isStaff && !departmentId && departments.length > 0) {
      setDepartmentId(user?.department_id || departments[0]?.id || '');
    }
  }, [isStaff, departmentId, departments, user?.department_id]);

  const refresh = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setSlots([]);
      setCalendarEvents([]);
      setChanges([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const timetableParams = isStaff
        ? {
            departmentId: departmentId || undefined,
            semester: semester || undefined,
            section: section || undefined,
            electiveGroup: electiveGroup || undefined,
            myClassesOnly: myClassesOnly ? 'true' : undefined,
          }
        : {
            electiveGroup: electiveGroup || undefined,
          };

      const calendarParams = {
        eventType: calendarType === 'all' ? undefined : calendarType,
        departmentId: isStaff && departmentId ? departmentId : undefined,
        semester: isStaff && semester ? semester : undefined,
      };

      const changeParams = isStaff
        ? {
            departmentId: departmentId || undefined,
            semester: semester || undefined,
            section: section || undefined,
          }
        : {};

      const [ttRes, calRes, changesRes] = await Promise.all([
        timetableService.getWeeklyTimetable(timetableParams),
        timetableService.listCalendar(calendarParams),
        timetableService.listChanges(changeParams),
      ]);

      setSlots(ttRes?.slots || []);
      setElectiveGroups(ttRes?.electiveGroups || []);
      setCohort(ttRes?.cohort || null);
      setCalendarEvents(calRes || []);
      setChanges(changesRes || []);

      if (!isStaff && !electiveGroup) {
        saveOfflineData(user.id, 'timetable', ttRes);
        saveOfflineData(user.id, 'calendar', calRes || []);
      }
    } catch (err) {
      const cachedTt = !isStaff ? loadOfflineData(user.id, 'timetable') : null;
      const cachedCal = !isStaff ? loadOfflineData(user.id, 'calendar') : null;
      if (cachedTt) {
        setSlots(cachedTt.slots || []);
        setElectiveGroups(cachedTt.electiveGroups || []);
        setCohort(cachedTt.cohort || null);
        if (cachedCal) setCalendarEvents(cachedCal);
        setError('');
      } else {
        setError(err?.response?.data?.error?.message || 'Failed to load timetable');
      }
    } finally {
      setLoading(false);
    }
  }, [
    isAuthenticated,
    user,
    isStaff,
    departmentId,
    semester,
    section,
    electiveGroup,
    myClassesOnly,
    calendarType,
    user?.department_id,
    user?.semester,
    user?.section,
  ]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    slots,
    electiveGroups,
    cohort,
    calendarEvents,
    changes,
    departments,
    departmentId,
    setDepartmentId,
    semester,
    setSemester,
    section,
    setSection,
    electiveGroup,
    setElectiveGroup,
    myClassesOnly,
    setMyClassesOnly,
    calendarType,
    setCalendarType,
    loading,
    error,
    refresh,
  };
}

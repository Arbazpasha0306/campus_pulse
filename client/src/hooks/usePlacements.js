import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import placementService from '../services/placementService';
import departmentService from '../services/departmentService';

export function usePlacements() {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';

  const [drives, setDrives] = useState([]);
  const [myApplications, setMyApplications] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

  const [scope, setScope] = useState(isStudent ? 'eligible' : 'all');
  const [jobType, setJobType] = useState('all');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setScope(isStudent ? 'eligible' : 'all');
  }, [isStudent]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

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

  const refresh = useCallback(async () => {
    if (!user) {
      setDrives([]);
      setMyApplications([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = {
        scope: isStudent ? scope : 'all',
        jobType: jobType === 'all' ? '' : jobType,
        status: status === 'all' ? 'all' : status,
        search: debouncedSearch,
        limit: 50,
      };
      const [drivesRes, appsRes] = await Promise.all([
        placementService.listDrives(params),
        isStudent ? placementService.getMyApplications() : Promise.resolve([]),
      ]);
      setDrives(drivesRes?.data?.drives || []);
      if (drivesRes?.meta) setMeta(drivesRes.meta);
      setMyApplications(appsRes || []);
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to load placement drives');
    } finally {
      setLoading(false);
    }
  }, [
    user,
    isStudent,
    scope,
    jobType,
    status,
    debouncedSearch,
    user?.department_id,
    user?.semester,
    user?.cgpa,
    user?.active_backlogs,
    user?.resume_url,
  ]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    drives,
    myApplications,
    departments,
    meta,
    scope,
    setScope,
    jobType,
    setJobType,
    status,
    setStatus,
    search,
    setSearch,
    loading,
    error,
    refresh,
  };
}

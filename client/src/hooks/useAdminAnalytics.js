import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import adminService from '../services/adminService';
import departmentService from '../services/departmentService';

export function useAdminAnalytics() {
  const { user, isAuthenticated, hasRole } = useAuth();
  const canViewAnalytics = hasRole('faculty', 'placement_officer', 'super_admin');
  const isSuperAdmin = user?.role === 'super_admin';

  const [days, setDays] = useState(30);
  const [analytics, setAnalytics] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditActionFilter, setAuditActionFilter] = useState('');
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [departments, setDepartments] = useState([]);

  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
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

  const refreshAnalytics = useCallback(async () => {
    if (!isAuthenticated || !canViewAnalytics) return;
    setLoadingAnalytics(true);
    setError('');
    try {
      const data = await adminService.getAnalytics({ days });
      setAnalytics(data);
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to load analytics');
    } finally {
      setLoadingAnalytics(false);
    }
  }, [isAuthenticated, canViewAnalytics, days]);

  const refreshAuditLogs = useCallback(async () => {
    if (!isAuthenticated || !canViewAnalytics) return;
    setLoadingLogs(true);
    try {
      const res = await adminService.listAuditLogs({
        limit: 40,
        action: auditActionFilter || undefined,
      });
      setAuditLogs(res?.data?.auditLogs || []);
    } catch {
      // handled gracefully
    } finally {
      setLoadingLogs(false);
    }
  }, [isAuthenticated, canViewAnalytics, auditActionFilter]);

  const refreshUsers = useCallback(async () => {
    if (!isAuthenticated || !isSuperAdmin) return;
    setLoadingUsers(true);
    try {
      const res = await adminService.listUsers({
        limit: 50,
        search: userSearch || undefined,
        role: userRoleFilter || undefined,
      });
      setUsers(res?.data?.users || []);
    } catch {
      // handled gracefully
    } finally {
      setLoadingUsers(false);
    }
  }, [isAuthenticated, isSuperAdmin, userSearch, userRoleFilter]);

  useEffect(() => {
    refreshAnalytics();
  }, [refreshAnalytics]);

  useEffect(() => {
    refreshAuditLogs();
  }, [refreshAuditLogs]);

  useEffect(() => {
    const t = setTimeout(() => {
      refreshUsers();
    }, 200);
    return () => clearTimeout(t);
  }, [refreshUsers]);

  return {
    days,
    setDays,
    analytics,
    auditLogs,
    auditActionFilter,
    setAuditActionFilter,
    users,
    userSearch,
    setUserSearch,
    userRoleFilter,
    setUserRoleFilter,
    departments,
    loadingAnalytics,
    loadingLogs,
    loadingUsers,
    error,
    refreshAnalytics,
    refreshAuditLogs,
    refreshUsers,
  };
}

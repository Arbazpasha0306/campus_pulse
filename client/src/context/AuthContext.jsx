import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getStoredTokens, setStoredTokens } from '../services/api';
import { authService } from '../services/authService';
import { clearOfflineDataForAllUsers } from '../utils/offlineStorage';

export const AuthContext = createContext(null);

const STAFF_ROLES = ['club_lead', 'faculty', 'placement_officer', 'super_admin'];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const tokens = getStoredTokens();
    if (!tokens?.accessToken) {
      setUser(null);
      setUnreadNotifications(0);
      setIsLoading(false);
      return null;
    }

    try {
      const data = await authService.getMe();
      setUser(data.user);
      setUnreadNotifications(data.unreadNotifications ?? 0);
      return data.user;
    } catch {
      setStoredTokens(null);
      clearOfflineDataForAllUsers();
      setUser(null);
      setUnreadNotifications(0);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setUnreadNotifications(0);
    };
    window.addEventListener('campuspulse:unauthorized', onUnauthorized);
    return () => window.removeEventListener('campuspulse:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await authService.login(email, password);
    setStoredTokens({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    setUser(data.user);
    try {
      const meData = await authService.getMe();
      setUnreadNotifications(meData.unreadNotifications ?? 0);
    } catch {
      setUnreadNotifications(0);
    }
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authService.register(payload);
    setStoredTokens({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    setUser(data.user);
    setUnreadNotifications(0);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Ignore logout errors if token already expired
    } finally {
      setStoredTokens(null);
      clearOfflineDataForAllUsers();
      setUser(null);
      setUnreadNotifications(0);
    }
  }, []);

  const hasRole = useCallback(
    (...allowedRoles) => {
      if (!user?.role) return false;
      const flatRoles = allowedRoles.flat();
      if (flatRoles.length === 0) return true;
      return flatRoles.includes(user.role);
    },
    [user]
  );

  const value = {
    user,
    setUser,
    isLoading,
    loading: isLoading,
    unreadNotifications,
    setUnreadNotifications,
    refreshUser,
    login,
    register,
    logout,
    hasRole,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'super_admin',
    isSuperAdmin: user?.role === 'super_admin',
    isFaculty: user?.role === 'faculty',
    isClubLead: user?.role === 'club_lead',
    isPlacementOfficer: user?.role === 'placement_officer',
    isStaff: STAFF_ROLES.includes(user?.role),
    isStudent: user?.role === 'student',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

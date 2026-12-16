import { authApi, usersApi } from './api';

export const authService = {
  register: (payload) => authApi.register(payload),
  login: (email, password) => authApi.login({ email, password }),
  logout: () => authApi.logout(),
  getMe: () => authApi.me(),
  getDemoAccounts: () => authApi.getDemoAccounts(),
  getProfile: () => usersApi.getProfile(),
  updateMe: (payload) => usersApi.updateMe(payload),
  changePassword: (payload) => usersApi.changePassword(payload),
  updatePreferences: (payload) => usersApi.updatePreferences(payload),
};

export default authService;

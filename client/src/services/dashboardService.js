import { dashboardApi } from './api';

export const dashboardService = {
  getSummary: () => dashboardApi.getSummary(),
};

export default dashboardService;

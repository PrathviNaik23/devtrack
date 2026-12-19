import { api, cleanParams } from './api';
import type { AnalyticsOverview } from '../types';

export const analyticsApi = {
  async overview(projectId?: number | string): Promise<AnalyticsOverview> {
    const { data } = await api.get<AnalyticsOverview>('/analytics/overview', {
      params: cleanParams({ project_id: projectId }),
    });
    return data;
  },
};

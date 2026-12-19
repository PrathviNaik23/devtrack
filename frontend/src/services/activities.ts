import { api, cleanParams } from './api';
import type { Activity, ActivityFilters, Page } from '../types';

export const activitiesApi = {
  async list(filters: ActivityFilters = {}): Promise<Page<Activity>> {
    const { data } = await api.get<Page<Activity>>('/activities', {
      params: cleanParams({ ...filters }),
    });
    return data;
  },
};

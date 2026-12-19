import { api, cleanParams } from './api';
import type { Issue, IssueFilters, IssuePayload, Page } from '../types';

export const issuesApi = {
  async list(filters: IssueFilters = {}): Promise<Page<Issue>> {
    const { data } = await api.get<Page<Issue>>('/issues', { params: cleanParams({ ...filters }) });
    return data;
  },
  async get(id: number | string): Promise<Issue> {
    const { data } = await api.get<Issue>(`/issues/${id}`);
    return data;
  },
  async create(payload: IssuePayload): Promise<Issue> {
    const { data } = await api.post<Issue>('/issues', payload);
    return data;
  },
  async update(id: number | string, payload: Partial<IssuePayload>): Promise<Issue> {
    const { data } = await api.patch<Issue>(`/issues/${id}`, payload);
    return data;
  },
  async remove(id: number | string): Promise<void> {
    await api.delete(`/issues/${id}`);
  },
};

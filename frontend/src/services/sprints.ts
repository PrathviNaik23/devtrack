import { api, cleanParams } from './api';
import type { Page, Sprint, SprintDetail, SprintFilters, SprintPayload } from '../types';

export const sprintsApi = {
  async list(filters: SprintFilters = {}): Promise<Page<Sprint>> {
    const { data } = await api.get<Page<Sprint>>('/sprints', { params: cleanParams({ ...filters }) });
    return data;
  },
  async get(id: number | string): Promise<SprintDetail> {
    const { data } = await api.get<SprintDetail>(`/sprints/${id}`);
    return data;
  },
  async create(payload: SprintPayload): Promise<SprintDetail> {
    const { data } = await api.post<SprintDetail>('/sprints', payload);
    return data;
  },
  async update(id: number | string, payload: Partial<SprintPayload>): Promise<SprintDetail> {
    const { data } = await api.patch<SprintDetail>(`/sprints/${id}`, payload);
    return data;
  },
  async remove(id: number | string): Promise<void> {
    await api.delete(`/sprints/${id}`);
  },
  async start(id: number | string): Promise<SprintDetail> {
    const { data } = await api.post<SprintDetail>(`/sprints/${id}/start`);
    return data;
  },
  async complete(id: number | string): Promise<SprintDetail> {
    const { data } = await api.post<SprintDetail>(`/sprints/${id}/complete`);
    return data;
  },
  async addIssues(id: number | string, issueIds: number[]): Promise<SprintDetail> {
    const { data } = await api.post<SprintDetail>(`/sprints/${id}/issues`, { issue_ids: issueIds });
    return data;
  },
  async removeIssue(id: number | string, issueId: number): Promise<SprintDetail> {
    const { data } = await api.delete<SprintDetail>(`/sprints/${id}/issues/${issueId}`);
    return data;
  },
};

import { api, cleanParams } from './api';
import type { Page, Project, ProjectFilters, ProjectPayload } from '../types';

export const projectsApi = {
  async list(filters: ProjectFilters = {}): Promise<Page<Project>> {
    const { data } = await api.get<Page<Project>>('/projects', { params: cleanParams({ ...filters }) });
    return data;
  },
  async get(id: number | string): Promise<Project> {
    const { data } = await api.get<Project>(`/projects/${id}`);
    return data;
  },
  async create(payload: ProjectPayload): Promise<Project> {
    const { data } = await api.post<Project>('/projects', payload);
    return data;
  },
  async update(id: number | string, payload: Partial<ProjectPayload>): Promise<Project> {
    const { data } = await api.patch<Project>(`/projects/${id}`, payload);
    return data;
  },
  async updateMembers(id: number | string, userIds: number[]): Promise<Project> {
    const { data } = await api.put<Project>(`/projects/${id}/members`, { user_ids: userIds });
    return data;
  },
  async remove(id: number | string): Promise<void> {
    await api.delete(`/projects/${id}`);
  },
};

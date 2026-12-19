import { api, cleanParams } from './api';
import type {
  MemberCreatePayload,
  MemberUpdatePayload,
  Page,
  Issue,
  TeamMember,
} from '../types';

export const teamApi = {
  async list(): Promise<TeamMember[]> {
    const { data } = await api.get<TeamMember[]>('/team/members');
    return data;
  },
  async add(payload: MemberCreatePayload): Promise<TeamMember> {
    const { data } = await api.post<TeamMember>('/team/members', payload);
    return data;
  },
  async update(id: number | string, payload: MemberUpdatePayload): Promise<TeamMember> {
    const { data } = await api.patch<TeamMember>(`/team/members/${id}`, payload);
    return data;
  },
  async remove(id: number | string): Promise<void> {
    await api.delete(`/team/members/${id}`);
  },
  async tasks(id: number | string, page = 1, pageSize = 6): Promise<Page<Issue>> {
    const { data } = await api.get<Page<Issue>>(`/team/members/${id}/tasks`, {
      params: cleanParams({ page, page_size: pageSize }),
    });
    return data;
  },
};

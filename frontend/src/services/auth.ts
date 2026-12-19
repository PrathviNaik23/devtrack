import { api } from './api';
import type { CurrentUser, LoginPayload, RegisterPayload, TokenResponse } from '../types';

export const authApi = {
  async login(payload: LoginPayload): Promise<TokenResponse> {
    const { data } = await api.post<TokenResponse>('/auth/login', payload);
    return data;
  },
  async register(payload: RegisterPayload): Promise<TokenResponse> {
    const { data } = await api.post<TokenResponse>('/auth/register', payload);
    return data;
  },
  async me(): Promise<CurrentUser> {
    const { data } = await api.get<CurrentUser>('/auth/me');
    return data;
  },
};

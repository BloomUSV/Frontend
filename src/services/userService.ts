import { apiClient } from './apiClient';
import type { AuthUser } from '../types/resource';

export type UserListResponse = {
  data: AuthUser[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
};

export async function listUsers(
  params: {
    page?: number;
    pageSize?: number;
    search?: string;
  } = {},
) {
  const response = await apiClient.get<UserListResponse>('/users', { params });
  return response.data;
}

export async function updateUser(
  id: string,
  input: { role?: AuthUser['role']; isActive?: boolean },
) {
  const response = await apiClient.patch<AuthUser>(`/users/${id}`, input);
  return response.data;
}

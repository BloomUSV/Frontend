import { apiClient } from './apiClient';
import type {
  WaitlistEntry,
  WaitlistEntryInput,
  WaitlistEntryStatus,
} from '../types/resource';

export async function listWaitlist(
  filters: {
    resourceId?: string;
    status?: WaitlistEntryStatus;
  } = {},
) {
  const response = await apiClient.get<WaitlistEntry[]>('/waitlist', {
    params: filters,
  });
  return response.data;
}

export async function createWaitlistEntry(input: {
  resourceId: string;
  desiredStart: string;
  desiredEnd: string;
  requirements?: Record<string, unknown>;
}) {
  const response = await apiClient.post<WaitlistEntry>('/waitlist', input);
  return response.data;
}

export async function updateWaitlistEntry(
  id: string,
  input: WaitlistEntryInput,
) {
  const response = await apiClient.put<WaitlistEntry>(`/waitlist/${id}`, input);
  return response.data;
}

export async function removeWaitlistEntry(id: string) {
  await apiClient.delete(`/waitlist/${id}`);
}

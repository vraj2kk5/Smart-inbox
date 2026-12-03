import { API_MODE, apiClient } from './apiClient';
import { mockAccounts } from '@/services/mock/mockDb';
import { withMockLatency } from '@/services/mock/mockHelpers';
import type { ConnectedAccount } from '@/types/smartInbox';

export const accountsApi = {
  async list(): Promise<ConnectedAccount[]> {
    if (API_MODE === 'live') {
      const res = await apiClient.get<ConnectedAccount[]>('/accounts');
      return res.data;
    }
    return withMockLatency(() => [...mockAccounts]);
  },
};

import { API_MODE, apiClient } from './apiClient';
import { mockKnowledgeBase } from '@/services/mock/mockDb';
import { makeMockError, withMockLatency } from '@/services/mock/mockHelpers';
import type {
  KnowledgeBaseData,
  KnowledgeBaseEntry,
  KnowledgeBaseProfile,
} from '@/types/smartInbox';

export type CreateKbEntryInput = Omit<KnowledgeBaseEntry, 'id' | 'updatedAt'>;

export const knowledgeBaseApi = {
  async getAll(): Promise<KnowledgeBaseData> {
    if (API_MODE === 'live') {
      const res = await apiClient.get<KnowledgeBaseData>('/knowledge-base');
      return res.data;
    }
    return withMockLatency(() => structuredClone(mockKnowledgeBase));
  },

  async updateProfile(profile: KnowledgeBaseProfile): Promise<KnowledgeBaseProfile> {
    if (API_MODE === 'live') {
      const res = await apiClient.put<KnowledgeBaseProfile>('/knowledge-base/profile', profile);
      return res.data;
    }
    return withMockLatency(() => {
      mockKnowledgeBase.profile = { ...profile };
      return { ...mockKnowledgeBase.profile };
    });
  },

  async createEntry(input: CreateKbEntryInput): Promise<KnowledgeBaseEntry> {
    if (API_MODE === 'live') {
      const res = await apiClient.post<KnowledgeBaseEntry>('/knowledge-base/entries', input);
      return res.data;
    }
    return withMockLatency(() => {
      const entry: KnowledgeBaseEntry = {
        ...input,
        id: `kb-${Date.now()}`,
        updatedAt: new Date().toISOString(),
      };
      mockKnowledgeBase.entries.unshift(entry);
      return entry;
    });
  },

  async updateEntry(id: string, input: Partial<KnowledgeBaseEntry>): Promise<KnowledgeBaseEntry> {
    if (API_MODE === 'live') {
      const res = await apiClient.patch<KnowledgeBaseEntry>(`/knowledge-base/entries/${id}`, input);
      return res.data;
    }
    return withMockLatency(() => {
      const idx = mockKnowledgeBase.entries.findIndex((e) => e.id === id);
      if (idx === -1) throw makeMockError(404, 'NOT_FOUND', 'Knowledge base entry not found');
      mockKnowledgeBase.entries[idx] = {
        ...mockKnowledgeBase.entries[idx],
        ...input,
        updatedAt: new Date().toISOString(),
      };
      return mockKnowledgeBase.entries[idx];
    });
  },

  async deleteEntry(id: string): Promise<{ ok: true }> {
    if (API_MODE === 'live') {
      await apiClient.delete(`/knowledge-base/entries/${id}`);
      return { ok: true };
    }
    return withMockLatency(() => {
      mockKnowledgeBase.entries = mockKnowledgeBase.entries.filter((e) => e.id !== id);
      return { ok: true };
    });
  },
};

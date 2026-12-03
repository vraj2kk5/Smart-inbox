import { API_MODE, apiClient } from './apiClient';
import {
  mockAccounts,
  mockAgents,
  mockConversations,
  mockSettings,
} from '@/services/mock/mockDb';
import { makeMockError, withMockLatency } from '@/services/mock/mockHelpers';
import { resolveEffectiveAutomation } from '@/features/automation/utils/resolveEffectiveAutomation';
import type {
  AutomationMode,
  Conversation,
  ConversationStatus,
  PaginatedResponse,
  Platform,
} from '@/types/smartInbox';

export interface ConversationFilters {
  accountId?: string;
  platform?: Platform | 'all';
  status?: ConversationStatus | 'all';
  assignee?: 'all' | 'me' | 'unassigned' | string;
  unreadOnly?: boolean;
  q?: string;
  cursor?: string | null;
  limit?: number;
}

export interface PatchConversationInput {
  status?: ConversationStatus;
  assigneeId?: string | null;
  tags?: string[];
  notes?: string;
  unreadCount?: number;
  automationOverride?: AutomationMode | null;
  automationPaused?: boolean;
}

export const conversationsApi = {
  async list(filters: ConversationFilters = {}): Promise<PaginatedResponse<Conversation>> {
    if (API_MODE === 'live') {
      const res = await apiClient.get<PaginatedResponse<Conversation>>('/conversations', {
        params: filters,
      });
      return res.data;
    }

    return withMockLatency(() => {
      const limit = filters.limit ?? 50;
      let items = [...mockConversations];

      if (filters.accountId && filters.accountId !== 'all') {
        items = items.filter((c) => c.accountId === filters.accountId);
      }
      if (filters.platform && filters.platform !== 'all') {
        items = items.filter((c) => c.platform === filters.platform);
      }
      if (filters.status && filters.status !== 'all') {
        items = items.filter((c) => c.status === filters.status);
      }
      if (filters.unreadOnly) {
        items = items.filter((c) => c.unreadCount > 0);
      }
      if (filters.assignee && filters.assignee !== 'all') {
        if (filters.assignee === 'me') {
          items = items.filter((c) => c.assigneeId === 'agent-1');
        } else if (filters.assignee === 'unassigned') {
          items = items.filter((c) => !c.assigneeId);
        } else {
          items = items.filter((c) => c.assigneeId === filters.assignee);
        }
      }
      if (filters.q && filters.q.trim()) {
        const q = filters.q.trim().toLowerCase();
        items = items.filter(
          (c) =>
            c.contact.displayName.toLowerCase().includes(q) ||
            c.contact.handle.toLowerCase().includes(q) ||
            c.lastMessage.content.toLowerCase().includes(q),
        );
      }

      const startIndex = filters.cursor ? parseInt(filters.cursor, 10) : 0;
      const slice = items.slice(startIndex, startIndex + limit);
      const nextCursor =
        startIndex + limit < items.length ? String(startIndex + limit) : null;

      return {
        items: slice,
        nextCursor,
        totalCount: items.length,
      };
    });
  },

  async getById(id: string): Promise<Conversation> {
    if (API_MODE === 'live') {
      const res = await apiClient.get<Conversation>(`/conversations/${id}`);
      return res.data;
    }
    return withMockLatency(() => {
      const found = mockConversations.find((c) => c.id === id);
      if (!found) throw makeMockError(404, 'NOT_FOUND', 'Conversation not found');
      return { ...found };
    });
  },

  async patch(id: string, input: PatchConversationInput): Promise<Conversation> {
    if (API_MODE === 'live') {
      const res = await apiClient.patch<Conversation>(`/conversations/${id}`, input);
      return res.data;
    }
    return withMockLatency(() => {
      const idx = mockConversations.findIndex((c) => c.id === id);
      if (idx === -1) throw makeMockError(404, 'NOT_FOUND', 'Conversation not found');
      const current = mockConversations[idx];
      const account = mockAccounts.find((a) => a.id === current.accountId);

      const nextOverride =
        input.automationOverride !== undefined
          ? input.automationOverride
          : current.automation.overrideMode ?? null;
      const nextPaused =
        input.automationPaused !== undefined ? input.automationPaused : current.automation.paused;

      const resolved = resolveEffectiveAutomation({
        settings: mockSettings,
        account,
        conversationOverride: nextOverride,
        pausedByHuman: nextPaused,
      });

      const assigneeName =
        input.assigneeId === undefined
          ? current.assigneeName
          : input.assigneeId === null
            ? null
            : mockAgents.find((a) => a.id === input.assigneeId)?.name ?? 'Agent';

      const updated: Conversation = {
        ...current,
        status: input.status ?? current.status,
        assigneeId: input.assigneeId !== undefined ? input.assigneeId : current.assigneeId,
        assigneeName,
        tags: input.tags ?? current.tags,
        notes: input.notes ?? current.notes,
        unreadCount: input.unreadCount !== undefined ? input.unreadCount : current.unreadCount,
        automation: {
          effectiveMode: resolved.effectiveMode,
          source: resolved.source,
          paused: resolved.paused,
          overrideMode: nextOverride,
        },
        updatedAt: new Date().toISOString(),
      };

      mockConversations[idx] = updated;
      return { ...updated };
    });
  },
};

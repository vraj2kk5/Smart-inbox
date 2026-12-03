import { API_MODE, apiClient } from './apiClient';
import {
  mockConversations,
  mockExecutions,
  mockRules,
  mockSettings,
  updateMockSettings,
} from '@/services/mock/mockDb';
import { makeMockError, withMockLatency } from '@/services/mock/mockHelpers';
import { evaluateRulesSimulated } from '@/services/mock/mockRuleEvaluator';
import type {
  AutomationExecution,
  AutomationRule,
  AutomationSettings,
  AutomationSummary,
  ExecutionStatus,
  PaginatedResponse,
  RuleTestRequest,
  RuleTestResult,
} from '@/types/smartInbox';

export type CreateRuleInput = Omit<
  AutomationRule,
  'id' | 'runCount' | 'lastTriggeredAt' | 'createdAt' | 'updatedAt'
>;

export interface AutomationLogsFilters {
  accountId?: string;
  status?: ExecutionStatus | 'all';
  page?: number;
  pageSize?: number;
}

export const automationApi = {
  async listRules(): Promise<AutomationRule[]> {
    if (API_MODE === 'live') {
      const res = await apiClient.get<AutomationRule[]>('/automation/rules');
      return res.data;
    }
    return withMockLatency(() => [...mockRules].sort((a, b) => a.priority - b.priority));
  },

  async createRule(input: CreateRuleInput): Promise<AutomationRule> {
    if (API_MODE === 'live') {
      const res = await apiClient.post<AutomationRule>('/automation/rules', input);
      return res.data;
    }
    return withMockLatency(() => {
      const now = new Date().toISOString();
      const created: AutomationRule = {
        ...input,
        id: `rule-${Date.now()}`,
        runCount: 0,
        lastTriggeredAt: null,
        createdAt: now,
        updatedAt: now,
      };
      mockRules.push(created);
      return created;
    });
  },

  async updateRule(id: string, input: Partial<AutomationRule>): Promise<AutomationRule> {
    if (API_MODE === 'live') {
      const res = await apiClient.patch<AutomationRule>(`/automation/rules/${id}`, input);
      return res.data;
    }
    return withMockLatency(() => {
      const idx = mockRules.findIndex((r) => r.id === id);
      if (idx === -1) throw makeMockError(404, 'NOT_FOUND', 'Rule not found');
      const updated: AutomationRule = {
        ...mockRules[idx],
        ...input,
        updatedAt: new Date().toISOString(),
      };
      mockRules[idx] = updated;
      return updated;
    });
  },

  async deleteRule(id: string): Promise<{ ok: true }> {
    if (API_MODE === 'live') {
      await apiClient.delete(`/automation/rules/${id}`);
      return { ok: true };
    }
    return withMockLatency(() => {
      const idx = mockRules.findIndex((r) => r.id === id);
      if (idx !== -1) mockRules.splice(idx, 1);
      return { ok: true };
    });
  },

  async reorderRules(orderedIds: string[]): Promise<AutomationRule[]> {
    if (API_MODE === 'live') {
      const res = await apiClient.post<AutomationRule[]>('/automation/rules/reorder', {
        orderedIds,
      });
      return res.data;
    }
    return withMockLatency(() => {
      orderedIds.forEach((id, index) => {
        const rule = mockRules.find((r) => r.id === id);
        if (rule) rule.priority = index + 1;
      });
      return [...mockRules].sort((a, b) => a.priority - b.priority);
    });
  },

  async testRules(req: RuleTestRequest): Promise<RuleTestResult> {
    if (API_MODE === 'live') {
      const res = await apiClient.post<RuleTestResult>('/automation/rules/test', req);
      return res.data;
    }
    return withMockLatency(() => evaluateRulesSimulated(mockRules, req));
  },

  async getSettings(): Promise<AutomationSettings> {
    if (API_MODE === 'live') {
      const res = await apiClient.get<AutomationSettings>('/automation/settings');
      return res.data;
    }
    return withMockLatency(() => structuredClone(mockSettings));
  },

  async updateSettings(next: AutomationSettings): Promise<AutomationSettings> {
    if (API_MODE === 'live') {
      const res = await apiClient.patch<AutomationSettings>('/automation/settings', next);
      return res.data;
    }
    return withMockLatency(() => {
      updateMockSettings(next);
      return structuredClone(mockSettings);
    });
  },

  async getLogs(filters: AutomationLogsFilters = {}): Promise<PaginatedResponse<AutomationExecution>> {
    if (API_MODE === 'live') {
      const res = await apiClient.get<PaginatedResponse<AutomationExecution>>('/automation/logs', {
        params: filters,
      });
      return res.data;
    }
    return withMockLatency(() => {
      let items = [...mockExecutions];
      if (filters.accountId && filters.accountId !== 'all') {
        items = items.filter((e) => e.accountId === filters.accountId);
      }
      if (filters.status && filters.status !== 'all') {
        items = items.filter((e) => e.status === filters.status);
      }
      return {
        items,
        nextCursor: null,
        totalCount: items.length,
      };
    });
  },

  async getSummary(filters?: { accountId?: string }): Promise<AutomationSummary> {
    if (API_MODE === 'live') {
      const res = await apiClient.get<AutomationSummary>('/automation/summary', {
        params: filters,
      });
      return res.data;
    }
    return withMockLatency(() => ({
      isSimulated: true,
      totalIncomingMessages: mockConversations.length + 140,
      manualReplies: 184,
      automatedReplies: 231,
      aiGeneratedReplies: 78,
      pendingApprovals: 2,
      failedExecutions: mockExecutions.filter((e) => e.status === 'failed').length,
      activeRules: mockRules.filter((r) => r.enabled).length,
      dailySeries: [
        { date: 'Mon', manual: 22, ruleBased: 34, aiGenerated: 11 },
        { date: 'Tue', manual: 28, ruleBased: 41, aiGenerated: 14 },
        { date: 'Wed', manual: 19, ruleBased: 29, aiGenerated: 9 },
        { date: 'Thu', manual: 31, ruleBased: 48, aiGenerated: 16 },
        { date: 'Fri', manual: 27, ruleBased: 39, aiGenerated: 12 },
        { date: 'Sat', manual: 16, ruleBased: 22, aiGenerated: 8 },
        { date: 'Sun', manual: 14, ruleBased: 18, aiGenerated: 8 },
      ],
    }));
  },
};

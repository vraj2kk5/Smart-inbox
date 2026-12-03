import { API_MODE, apiClient } from './apiClient';
import {
  mockApprovals,
  mockConversations,
  mockMessagesByConversation,
} from '@/services/mock/mockDb';
import { makeMockError, withMockLatency } from '@/services/mock/mockHelpers';
import type { ApprovalRequest, ApprovalStatus } from '@/types/smartInbox';

export interface ApprovalDecisionInput {
  decision: 'approved' | 'edited_approved' | 'rejected';
  editedReply?: string;
  rejectionReason?: string;
}

export const approvalsApi = {
  async list(status?: ApprovalStatus | 'all'): Promise<ApprovalRequest[]> {
    if (API_MODE === 'live') {
      const res = await apiClient.get<ApprovalRequest[]>('/approvals', {
        params: status && status !== 'all' ? { status } : undefined,
      });
      return res.data;
    }

    return withMockLatency(() => {
      const now = Date.now();
      const normalized = mockApprovals.map((a) => {
        if (a.status === 'pending' && new Date(a.expiresAt).getTime() <= now) {
          return { ...a, status: 'expired' as const };
        }
        return a;
      });
      if (status && status !== 'all') {
        return normalized.filter((a) => a.status === status);
      }
      return normalized;
    });
  },

  async decide(id: string, input: ApprovalDecisionInput): Promise<ApprovalRequest> {
    if (API_MODE === 'live') {
      const res = await apiClient.post<ApprovalRequest>(`/approvals/${id}/decision`, input);
      return res.data;
    }

    return withMockLatency(() => {
      const idx = mockApprovals.findIndex((a) => a.id === id);
      if (idx === -1) throw makeMockError(404, 'NOT_FOUND', 'Approval request not found');
      const current = mockApprovals[idx];
      if (current.status !== 'pending') {
        throw makeMockError(409, 'ALREADY_RESOLVED', 'Approval request is already resolved.');
      }

      const finalText =
        input.decision === 'edited_approved' && input.editedReply?.trim()
          ? input.editedReply.trim()
          : current.proposedReply;

      const updated: ApprovalRequest = {
        ...current,
        status: input.decision,
        proposedReply: finalText,
        rejectionReason: input.rejectionReason,
        resolvedAt: new Date().toISOString(),
        resolvedBy: 'Alex Morgan (You)',
      };
      mockApprovals[idx] = updated;

      if (input.decision === 'approved' || input.decision === 'edited_approved') {
        const msgId = `msg-appr-${Date.now()}`;
        const list = mockMessagesByConversation[current.conversationId] ?? [];
        mockMessagesByConversation[current.conversationId] = [
          ...list,
          {
            id: msgId,
            conversationId: current.conversationId,
            direction: 'outbound',
            senderType: current.source === 'ai' ? 'AI' : 'RULE',
            content: finalText,
            status: 'delivered',
            createdAt: new Date().toISOString(),
            automation: {
              ruleName: current.ruleName,
              approvedBy: 'Alex Morgan (You)',
            },
          },
        ];
        const conv = mockConversations.find((c) => c.id === current.conversationId);
        if (conv) {
          conv.lastMessage = {
            id: msgId,
            content: finalText,
            direction: 'outbound',
            senderType: current.source === 'ai' ? 'AI' : 'RULE',
            createdAt: new Date().toISOString(),
            status: 'delivered',
          };
        }
      }

      return updated;
    });
  },

  async reassign(id: string, assigneeId: string | null): Promise<ApprovalRequest> {
    if (API_MODE === 'live') {
      const res = await apiClient.patch<ApprovalRequest>(`/approvals/${id}`, { assigneeId });
      return res.data;
    }
    return withMockLatency(() => {
      const idx = mockApprovals.findIndex((a) => a.id === id);
      if (idx === -1) throw makeMockError(404, 'NOT_FOUND', 'Approval request not found');
      mockApprovals[idx] = { ...mockApprovals[idx], assigneeId };
      return mockApprovals[idx];
    });
  },
};

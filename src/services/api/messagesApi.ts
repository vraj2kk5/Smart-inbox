import { API_MODE, apiClient } from './apiClient';
import { mockConversations, mockMessagesByConversation } from '@/services/mock/mockDb';
import {
  consumeInjectedSendFailure,
  makeMockError,
  withMockLatency,
} from '@/services/mock/mockHelpers';
import type {
  Message,
  MessageAttachment,
  PaginatedResponse,
} from '@/types/smartInbox';

export interface SendMessagePayload {
  content: string;
  attachments?: MessageAttachment[];
  useHumanAgentTag?: boolean;
  senderType?: 'HUMAN' | 'AI';
  approvedBy?: string;
  idempotencyKey?: string;
}

export const messagesApi = {
  async list(
    conversationId: string,
    cursor?: string | null,
    limit = 20,
  ): Promise<PaginatedResponse<Message>> {
    if (API_MODE === 'live') {
      const res = await apiClient.get<PaginatedResponse<Message>>(
        `/conversations/${conversationId}/messages`,
        { params: { cursor, limit } },
      );
      return res.data;
    }

    return withMockLatency(() => {
      const all = mockMessagesByConversation[conversationId] ?? [];
      // Cursor represents end index from the end (paginating backwards for older messages)
      const endIndex = cursor ? parseInt(cursor, 10) : all.length;
      const startIndex = Math.max(0, endIndex - limit);
      const items = all.slice(startIndex, endIndex);
      const nextCursor = startIndex > 0 ? String(startIndex) : null;
      return {
        items,
        nextCursor,
        totalCount: all.length,
      };
    });
  },

  async send(conversationId: string, payload: SendMessagePayload): Promise<Message> {
    const idempotencyKey = payload.idempotencyKey ?? crypto.randomUUID();
    if (API_MODE === 'live') {
      const res = await apiClient.post<Message>(
        `/conversations/${conversationId}/messages`,
        payload,
        { headers: { 'Idempotency-Key': idempotencyKey } },
      );
      return res.data;
    }

    return withMockLatency(() => {
      if (consumeInjectedSendFailure()) {
        throw makeMockError(502, 'SIMULATED_SEND_FAILED', 'Simulated network failure while sending message.');
      }

      const conv = mockConversations.find((c) => c.id === conversationId);
      if (!conv) {
        throw makeMockError(404, 'NOT_FOUND', 'Conversation not found');
      }

      if (conv.messagingWindow.state === 'closed') {
        throw makeMockError(
          400,
          'WINDOW_CLOSED',
          'Messaging window is closed. Cannot send message.',
        );
      }

      if (conv.messagingWindow.state === 'human_agent_only' && !payload.useHumanAgentTag) {
        throw makeMockError(
          400,
          'HUMAN_AGENT_TAG_REQUIRED',
          'Standard 24h window expired. Enable Human Agent tag to reply.',
        );
      }

      const msg: Message = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        conversationId,
        direction: 'outbound',
        senderType: payload.senderType ?? 'HUMAN',
        content: payload.content,
        attachments: payload.attachments,
        status: 'delivered',
        createdAt: new Date().toISOString(),
        automation:
          payload.useHumanAgentTag || payload.approvedBy
            ? {
                isHumanAgentTag: payload.useHumanAgentTag,
                approvedBy: payload.approvedBy,
              }
            : undefined,
      };

      const existing = mockMessagesByConversation[conversationId] ?? [];
      mockMessagesByConversation[conversationId] = [...existing, msg];

      conv.lastMessage = {
        id: msg.id,
        content: msg.content,
        direction: 'outbound',
        senderType: msg.senderType,
        createdAt: msg.createdAt,
        status: msg.status,
      };
      conv.updatedAt = msg.createdAt;

      return msg;
    });
  },
};

import { API_MODE, apiClient } from './apiClient';
import {
  mockConversations,
  mockKnowledgeBase,
  mockMessagesByConversation,
} from '@/services/mock/mockDb';
import { makeMockError, withMockLatency } from '@/services/mock/mockHelpers';
import type {
  SmartReplyKbSource,
  SmartReplyRequest,
  SmartReplyResponse,
  SmartReplySuggestion,
  SmartReplyTone,
} from '@/types/smartInbox';

let smartReplyCallCounter = 0;

function buildSimulatedSuggestions(
  conversationId: string,
  req: SmartReplyRequest,
): SmartReplySuggestion[] {
  const conv = mockConversations.find((c) => c.id === conversationId);
  const firstName = conv?.contact.displayName.split(' ')[0] ?? 'there';
  const msgs = mockMessagesByConversation[conversationId] ?? [];
  const lastCustomerMsg =
    [...msgs].reverse().find((m) => m.direction === 'inbound')?.content.toLowerCase() ?? '';

  const kbMatches = req.knowledgeBaseEnabled
    ? mockKnowledgeBase.entries.filter(
        (e) =>
          e.usedInAiReplies &&
          e.keywords.some((kw) => lastCustomerMsg.includes(kw.toLowerCase())),
      )
    : [];

  const kbSources: SmartReplyKbSource[] = kbMatches.map((m) => ({
    id: m.id,
    title: m.title,
    category: m.category,
  }));

  const kbHint = kbMatches[0]?.content ?? 'We offer 1–2 day shipping and 30-day returns on all orders.';

  const langPrefix =
    req.language.toLowerCase().startsWith('es')
      ? '[ES] '
      : req.language.toLowerCase().startsWith('fr')
        ? '[FR] '
        : '';

  const toneVariants: Record<SmartReplyTone, [string, string, string]> = {
    professional: [
      `${langPrefix}Hello ${firstName}, thank you for reaching out. ${kbHint} Please let us know if you need any further assistance.`,
      `${langPrefix}Hi ${firstName}, we appreciate your message. Regarding your inquiry: ${kbHint}`,
      `${langPrefix}Thank you for contacting ${mockKnowledgeBase.profile.businessName}, ${firstName}. ${kbHint} Would you like me to share a direct link?`,
    ],
    friendly: [
      `${langPrefix}Hey ${firstName}! Thanks so much for messaging us ✨ ${kbHint} Happy to help with anything else!`,
      `${langPrefix}Hi ${firstName}! Great question — ${kbHint} Let me know what you think!`,
      `${langPrefix}Hey ${firstName}, glad you reached out! ${kbHint} Want me to send over the details?`,
    ],
    formal: [
      `${langPrefix}Dear ${firstName}, thank you for your inquiry. Please note: ${kbHint} Kindly let us know how we may assist you further.`,
      `${langPrefix}Dear ${firstName}, we acknowledge your message. ${kbHint} Should you require additional information, our team remains at your disposal.`,
      `${langPrefix}Greetings ${firstName}. In response to your question: ${kbHint}`,
    ],
    conversational: [
      `${langPrefix}Hey ${firstName}! Totally get what you're asking — ${kbHint} Does that help?`,
      `${langPrefix}Hi ${firstName}, quick answer for you: ${kbHint}`,
      `${langPrefix}Sure thing, ${firstName}! ${kbHint} Let me know if you want to explore options.`,
    ],
  };

  const texts = toneVariants[req.tone];
  return texts.map((text, idx) => ({
    id: `sr-${Date.now()}-${idx + 1}`,
    text: req.instruction ? `${text} (${req.instruction})` : text,
    tone: req.tone,
    language: req.language,
    confidence: Number((0.94 - idx * 0.06).toFixed(2)),
    kbSources,
  }));
}

export const smartReplyApi = {
  async generate(
    conversationId: string,
    request: SmartReplyRequest,
  ): Promise<SmartReplyResponse> {
    if (API_MODE === 'live') {
      const res = await apiClient.post<SmartReplyResponse>(
        `/conversations/${conversationId}/smart-replies`,
        request,
      );
      return res.data;
    }

    return withMockLatency(() => {
      smartReplyCallCounter += 1;
      // Occasionally simulate a transient error (~1 in 8 calls) unless instruction asks to skip
      if (smartReplyCallCounter % 8 === 0) {
        throw makeMockError(
          503,
          'AI_SUGGESTION_TIMEOUT',
          'Simulated AI suggestion service timeout. Please retry.',
        );
      }

      return {
        requestId: `req-${Date.now()}`,
        status: 'ready',
        suggestions: buildSimulatedSuggestions(conversationId, request),
      };
    }, 250, 500);
  },

  async sendFeedback(
    conversationId: string,
    requestId: string,
    payload: { suggestionId: string; action: 'approved' | 'rejected'; reason?: string },
  ): Promise<{ ok: true }> {
    if (API_MODE === 'live') {
      await apiClient.post(
        `/conversations/${conversationId}/smart-replies/${requestId}/feedback`,
        payload,
      );
      return { ok: true };
    }
    return withMockLatency(() => ({ ok: true }), 60, 120);
  },
};

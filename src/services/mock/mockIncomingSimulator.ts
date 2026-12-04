import {
  mockAccounts,
  mockApprovals,
  mockConversations,
  mockExecutions,
  mockMessagesByConversation,
  mockRules,
  mockSettings,
} from './mockDb';
import { evaluateRulesSimulated } from './mockRuleEvaluator';
import { smartReplyApi } from '@/services/api/smartReplyApi';
import { resolveEffectiveAutomation } from '@/features/automation/utils/resolveEffectiveAutomation';
import type { Message } from '@/types/smartInbox';

export interface SimulateIncomingResult {
  customerMessage: Message;
  autoReplyMessage?: Message;
  outcome: 'manual_or_paused' | 'window_closed' | 'smart_reply_ready' | 'rule_sent' | 'ai_auto_sent' | 'approval_queued' | 'no_rule_match';
  detail: string;
}

/**
 * SIMULATED Backend Inbound Webhook + Automation Engine.
 * Used ONLY in Mock Mode so users can test AI_AUTO and RULE_BASED auto-replies
 * directly inside the Smart Inbox without a live backend or Meta webhook.
 */
export async function simulateIncomingCustomerDm(
  conversationId: string,
  text: string,
): Promise<SimulateIncomingResult> {
  const conv = mockConversations.find((c) => c.id === conversationId);
  if (!conv) {
    throw new Error('Conversation not found');
  }

  const nowIso = new Date().toISOString();
  const customerMessage: Message = {
    id: `msg-sim-in-${Date.now()}`,
    conversationId,
    direction: 'inbound',
    senderType: 'CUSTOMER',
    content: text.trim(),
    status: 'read',
    createdAt: nowIso,
  };

  // Incoming customer DM opens/resets the 24h standard messaging window
  conv.messagingWindow = {
    state: 'open',
    expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString(),
    humanAgentExpiresAt: new Date(Date.now() + 7 * 24 * 3600_000).toISOString(),
  };

  const existing = mockMessagesByConversation[conversationId] ?? [];
  mockMessagesByConversation[conversationId] = [...existing, customerMessage];
  conv.lastMessage = {
    id: customerMessage.id,
    content: customerMessage.content,
    direction: 'inbound',
    senderType: 'CUSTOMER',
    createdAt: nowIso,
    status: 'read',
  };
  conv.updatedAt = nowIso;

  const account = mockAccounts.find((a) => a.id === conv.accountId);
  const resolved = resolveEffectiveAutomation({
    settings: mockSettings,
    account,
    conversationOverride: conv.automation.overrideMode ?? null,
    pausedByHuman: conv.automation.paused,
  });

  if (resolved.effectiveMode === 'MANUAL') {
    return {
      customerMessage,
      outcome: 'manual_or_paused',
      detail: resolved.explanation,
    };
  }

  if (resolved.effectiveMode === 'SMART_REPLY') {
    return {
      customerMessage,
      outcome: 'smart_reply_ready',
      detail: 'Smart Reply mode active — AI drafts suggestions for human approval.',
    };
  }

  if (resolved.effectiveMode === 'RULE_BASED') {
    const evalResult = evaluateRulesSimulated(mockRules, {
      sampleText: customerMessage.content,
      sourceType: 'dm',
      accountId: conv.accountId,
      contactFirstName: conv.contact.displayName.split(' ')[0],
    });

    if (!evalResult.winningRule || !evalResult.renderedReply) {
      return {
        customerMessage,
        outcome: 'no_rule_match',
        detail: 'No enabled rule matched this message.',
      };
    }

    if (evalResult.winningRule.requiresApproval) {
      mockApprovals.unshift({
        id: `appr-sim-${Date.now()}`,
        conversationId,
        accountId: conv.accountId,
        accountHandle: account?.handle ?? conv.accountId,
        contact: conv.contact,
        customerMessage: customerMessage.content,
        proposedReply: evalResult.renderedReply,
        source: 'rule',
        ruleName: evalResult.winningRule.name,
        confidence: 0.9,
        flags: [],
        status: 'pending',
        assigneeId: conv.assigneeId,
        expiresAt: conv.messagingWindow.expiresAt,
        createdAt: new Date().toISOString(),
      });
      return {
        customerMessage,
        outcome: 'approval_queued',
        detail: `Rule "${evalResult.winningRule.name}" queued a reply for human approval.`,
      };
    }

    const replyText = mockSettings.global.disclosureEnabled
      ? `${evalResult.renderedReply}\n\n— ${mockSettings.global.disclosureText}`
      : evalResult.renderedReply;

    const autoReplyMessage: Message = {
      id: `msg-sim-rule-${Date.now()}`,
      conversationId,
      direction: 'outbound',
      senderType: 'RULE',
      content: replyText,
      status: 'delivered',
      createdAt: new Date().toISOString(),
      automation: {
        ruleId: evalResult.winningRule.id,
        ruleName: evalResult.winningRule.name,
        disclosureApplied: mockSettings.global.disclosureEnabled,
      },
    };
    mockMessagesByConversation[conversationId].push(autoReplyMessage);
    conv.lastMessage = {
      id: autoReplyMessage.id,
      content: autoReplyMessage.content,
      direction: 'outbound',
      senderType: 'RULE',
      createdAt: autoReplyMessage.createdAt,
      status: 'delivered',
    };
    mockExecutions.unshift({
      id: `exec-sim-${Date.now()}`,
      timestamp: autoReplyMessage.createdAt,
      accountId: conv.accountId,
      accountHandle: account?.handle ?? conv.accountId,
      platform: conv.platform,
      conversationId,
      contactName: conv.contact.displayName,
      ruleId: evalResult.winningRule.id,
      ruleName: evalResult.winningRule.name,
      triggerType: evalResult.winningRule.trigger,
      actionSummary: 'Auto-sent rule reply (Simulated)',
      status: 'success',
      durationMs: 145,
      steps: [
        { name: 'Rule Match (Simulated)', status: 'completed', durationMs: 45, detail: evalResult.winningRule.name },
        { name: 'Send Outbound DM (Simulated)', status: 'completed', durationMs: 100, detail: 'Delivered' },
      ],
    });
    return {
      customerMessage,
      autoReplyMessage,
      outcome: 'rule_sent',
      detail: `Rule "${evalResult.winningRule.name}" auto-replied.`,
    };
  }

  // AI_AUTO mode
  const aiRes = await smartReplyApi.generate(conversationId, {
    tone: 'friendly',
    language: 'en',
    knowledgeBaseEnabled: true,
  });
  const baseText = aiRes.suggestions[0]?.text ?? 'Thanks for reaching out! How can we help?';
  const replyText = mockSettings.global.disclosureEnabled
    ? `${baseText}\n\n— ${mockSettings.global.disclosureText}`
    : baseText;

  const autoReplyMessage: Message = {
    id: `msg-sim-ai-${Date.now()}`,
    conversationId,
    direction: 'outbound',
    senderType: 'AI',
    content: replyText,
    status: 'delivered',
    createdAt: new Date().toISOString(),
    automation: {
      disclosureApplied: mockSettings.global.disclosureEnabled,
    },
  };

  mockMessagesByConversation[conversationId].push(autoReplyMessage);
  conv.lastMessage = {
    id: autoReplyMessage.id,
    content: autoReplyMessage.content,
    direction: 'outbound',
    senderType: 'AI',
    createdAt: autoReplyMessage.createdAt,
    status: 'delivered',
  };

  mockExecutions.unshift({
    id: `exec-sim-ai-${Date.now()}`,
    timestamp: autoReplyMessage.createdAt,
    accountId: conv.accountId,
    accountHandle: account?.handle ?? conv.accountId,
    platform: conv.platform,
    conversationId,
    contactName: conv.contact.displayName,
    ruleName: 'AI Auto Reply',
    triggerType: 'incoming_dm',
    actionSummary: 'Generated & auto-sent AI reply (Simulated)',
    status: 'success',
    durationMs: 320,
    steps: [
      { name: 'KB Retrieval (Simulated)', status: 'completed', durationMs: 90, detail: 'Matched Knowledge Base' },
      { name: 'AI Generation (Simulated)', status: 'completed', durationMs: 150, detail: 'Generated reply' },
      { name: 'Auto-Send DM (Simulated)', status: 'completed', durationMs: 80, detail: 'Delivered without approval' },
    ],
  });

  return {
    customerMessage,
    autoReplyMessage,
    outcome: 'ai_auto_sent',
    detail: 'AI Auto Reply generated and sent automatically.',
  };
}

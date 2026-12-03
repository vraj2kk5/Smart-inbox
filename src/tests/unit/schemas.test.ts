import { describe, it, expect } from 'vitest';
import {
  approvalDecisionSchema,
  automationRuleSchema,
  knowledgeBaseEntrySchema,
  sendMessageSchema,
} from '@/schemas/smartInbox';

describe('Zod Schemas', () => {
  it('validates sendMessageSchema rejects empty and accepts valid text', () => {
    expect(sendMessageSchema.safeParse({ content: '   ' }).success).toBe(false);
    expect(sendMessageSchema.safeParse({ content: 'Hello there!' }).success).toBe(true);
  });

  it('validates automationRuleSchema requires keywords for contains_keyword', () => {
    const invalid = automationRuleSchema.safeParse({
      name: 'Pricing',
      platform: 'instagram',
      accountIds: ['acc-1'],
      trigger: 'incoming_dm',
      conditions: [{ type: 'contains_keyword', keywords: [], caseSensitive: false }],
      actions: [{ type: 'send_predefined_reply', replyTemplate: 'Hi' }],
      priority: 1,
      enabled: true,
      isDraft: false,
      requiresApproval: false,
    });
    expect(invalid.success).toBe(false);

    const valid = automationRuleSchema.safeParse({
      name: 'Pricing',
      platform: 'instagram',
      accountIds: ['acc-1'],
      trigger: 'incoming_dm',
      conditions: [{ type: 'contains_keyword', keywords: ['price'], caseSensitive: false }],
      actions: [{ type: 'send_predefined_reply', replyTemplate: 'Hi' }],
      priority: 1,
      enabled: true,
      isDraft: false,
      requiresApproval: false,
    });
    expect(valid.success).toBe(true);
  });

  it('validates knowledgeBaseEntrySchema and approvalDecisionSchema', () => {
    expect(
      knowledgeBaseEntrySchema.safeParse({
        category: 'faq',
        title: 'Returns',
        content: '30-day return window for all items.',
        keywords: ['return'],
        usedInAiReplies: true,
      }).success,
    ).toBe(true);

    expect(
      approvalDecisionSchema.safeParse({ decision: 'approved' }).success,
    ).toBe(true);
  });
});

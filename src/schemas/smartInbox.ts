import { z } from 'zod';

export const automationModeSchema = z.enum(['MANUAL', 'SMART_REPLY', 'RULE_BASED', 'AI_AUTO']);

export const sendMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(1000, 'Instagram messages must be 1000 characters or fewer'),
  useHumanAgentTag: z.boolean().optional(),
});

export const smartReplyRequestSchema = z.object({
  tone: z.enum(['professional', 'friendly', 'formal', 'conversational']),
  language: z.string().min(2).max(32),
  instruction: z.string().max(300).optional(),
  knowledgeBaseEnabled: z.boolean(),
});

export const ruleConditionSchema = z.object({
  type: z.enum(['exact_keyword', 'contains_keyword', 'faq_match', 'any_message']),
  keywords: z.array(z.string().trim().min(1)),
  caseSensitive: z.boolean(),
});

export const ruleActionSchema = z
  .object({
    type: z.enum([
      'send_predefined_reply',
      'generate_ai_reply',
      'request_human_approval',
      'assign_manual',
      'add_tag',
    ]),
    replyTemplate: z.string().max(1000).optional(),
    tagName: z.string().max(40).optional(),
    aiPromptHint: z.string().max(300).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.type === 'send_predefined_reply' && (!val.replyTemplate || !val.replyTemplate.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Predefined reply text is required',
        path: ['replyTemplate'],
      });
    }
    if (val.type === 'add_tag' && (!val.tagName || !val.tagName.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Tag name is required',
        path: ['tagName'],
      });
    }
  });

export const commentToDmSchema = z.object({
  scope: z.enum(['all_posts', 'specific_media']),
  mediaIds: z.array(z.string().trim().min(1)),
  privateReplyMessage: z
    .string()
    .trim()
    .max(1000, 'Private reply must be 1000 characters or fewer'),
  publicCommentReplyEnabled: z.boolean(),
  publicCommentReplyText: z.string().max(300).optional(),
});

export const automationRuleSchema = z
  .object({
    name: z.string().trim().min(2, 'Rule name must be at least 2 characters').max(80),
    description: z.string().max(240).optional(),
    platform: z.string().min(1),
    accountIds: z.array(z.string()).min(1, 'Select at least one account'),
    trigger: z.enum([
      'incoming_dm',
      'first_incoming_message',
      'faq_match',
      'comment_keyword',
      'fallback',
    ]),
    conditions: z.array(ruleConditionSchema).min(1),
    actions: z.array(ruleActionSchema).min(1, 'Add at least one action'),
    priority: z.number().int().min(1).max(999),
    enabled: z.boolean(),
    isDraft: z.boolean(),
    requiresApproval: z.boolean(),
    commentToDm: commentToDmSchema.optional(),
  })
  .superRefine((val, ctx) => {
    const firstCondition = val.conditions[0];
    if (
      firstCondition &&
      (firstCondition.type === 'exact_keyword' || firstCondition.type === 'contains_keyword') &&
      firstCondition.keywords.length === 0
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Add at least one keyword for keyword matching',
        path: ['conditions', 0, 'keywords'],
      });
    }
    if (val.trigger === 'comment_keyword' && (!val.commentToDm || !val.commentToDm.privateReplyMessage.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Comment-to-DM private reply message is required',
        path: ['commentToDm', 'privateReplyMessage'],
      });
    }
  });

export const knowledgeBaseProfileSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required').max(100),
  description: z.string().trim().min(10, 'Description should be at least 10 characters').max(1000),
  preferredTone: z.enum(['professional', 'friendly', 'formal', 'conversational']),
  contactEmail: z.string().email('Enter a valid email').or(z.literal('')),
  websiteUrl: z.string().url('Enter a valid URL').or(z.literal('')),
  businessHours: z.string().trim().min(2).max(200),
  timezone: z.string().trim().min(2).max(80),
});

export const knowledgeBaseEntrySchema = z.object({
  category: z.enum(['products', 'pricing', 'faq', 'policies', 'custom']),
  title: z.string().trim().min(2, 'Title is required').max(120),
  content: z.string().trim().min(5, 'Content is required').max(2000),
  keywords: z.array(z.string().trim().min(1)),
  usedInAiReplies: z.boolean(),
});

export const approvalDecisionSchema = z.object({
  decision: z.enum(['approved', 'edited_approved', 'rejected']),
  editedReply: z.string().trim().max(1000).optional(),
  rejectionReason: z.string().trim().max(300).optional(),
});

export type SendMessageFormValues = z.infer<typeof sendMessageSchema>;
export type AutomationRuleFormValues = z.infer<typeof automationRuleSchema>;
export type KnowledgeBaseProfileFormValues = z.infer<typeof knowledgeBaseProfileSchema>;
export type KnowledgeBaseEntryFormValues = z.infer<typeof knowledgeBaseEntrySchema>;

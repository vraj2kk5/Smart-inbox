/**
 * Module 6: Smart Inbox & Audience Engagement Automation
 * Canonical TypeScript contracts (PROPOSED — for coordination with backend).
 */

export type Platform = 'instagram' | (string & {});

export type AutomationMode = 'MANUAL' | 'SMART_REPLY' | 'RULE_BASED' | 'AI_AUTO';

export type AccountStatus = 'connected' | 'reauth_required' | 'disconnected';

export interface AccountCapabilities {
  supportsDm: boolean;
  supportsCommentToDm: boolean;
  supportsAttachments: boolean;
  humanAgentTag: boolean;
}

export interface ConnectedAccount {
  id: string;
  platform: Platform;
  handle: string;
  displayName: string;
  avatarUrl?: string;
  status: AccountStatus;
  capabilities: AccountCapabilities;
  automationMode: AutomationMode;
}

export interface Contact {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl?: string;
  followerCount?: number;
  isVerified?: boolean;
  locale?: string;
}

export type MessagingWindowState = 'open' | 'human_agent_only' | 'closed';

export interface MessagingWindow {
  state: MessagingWindowState;
  expiresAt: string; // ISO timestamp for 24h standard window
  humanAgentExpiresAt?: string; // ISO timestamp for 7-day human agent window
}

export type AutomationModeSource =
  | 'global_master_off'
  | 'human_paused'
  | 'conversation_override'
  | 'account_setting'
  | 'global_default';

export interface ConversationAutomationState {
  effectiveMode: AutomationMode;
  source: AutomationModeSource;
  paused: boolean;
  overrideMode?: AutomationMode | null;
}

export type ConversationStatus = 'open' | 'resolved';
export type ConversationFolder = 'primary' | 'general' | 'requests';

export type MessageDirection = 'inbound' | 'outbound';
export type MessageSenderType = 'HUMAN' | 'RULE' | 'AI' | 'CUSTOMER';
export type MessageDeliveryStatus = 'queued' | 'sent' | 'delivered' | 'read' | 'failed';

export interface MessageAttachment {
  id: string;
  type: 'image' | 'video' | 'file';
  name: string;
  sizeBytes: number;
  mimeType: string;
  previewUrl?: string;
  /** SIMULATED: Mock upload indicator */
  simulated?: boolean;
}

export interface MessageAutomationMeta {
  ruleId?: string;
  ruleName?: string;
  executionId?: string;
  approvedBy?: string;
  isHumanAgentTag?: boolean;
  disclosureApplied?: boolean;
}

export interface Message {
  id: string;
  conversationId: string;
  direction: MessageDirection;
  senderType: MessageSenderType;
  content: string;
  attachments?: MessageAttachment[];
  status: MessageDeliveryStatus;
  createdAt: string;
  automation?: MessageAutomationMeta;
  errorMessage?: string;
}

export interface Conversation {
  id: string;
  accountId: string;
  platform: Platform;
  contact: Contact;
  status: ConversationStatus;
  folder: ConversationFolder;
  assigneeId: string | null;
  assigneeName: string | null;
  unreadCount: number;
  lastMessage: Pick<Message, 'id' | 'content' | 'direction' | 'senderType' | 'createdAt' | 'status'>;
  tags: string[];
  notes: string;
  messagingWindow: MessagingWindow;
  automation: ConversationAutomationState;
  updatedAt: string;
}

// --- Smart Reply ---

export type SmartReplyTone = 'professional' | 'friendly' | 'formal' | 'conversational';

export interface SmartReplyRequest {
  tone: SmartReplyTone;
  language: string;
  instruction?: string;
  knowledgeBaseEnabled: boolean;
}

export interface SmartReplyKbSource {
  id: string;
  title: string;
  category: KnowledgeBaseCategory;
}

export interface SmartReplySuggestion {
  id: string;
  text: string;
  tone: SmartReplyTone;
  language: string;
  /** SIMULATED confidence score (0-1) */
  confidence: number;
  kbSources: SmartReplyKbSource[];
}

export interface SmartReplyResponse {
  requestId: string;
  status: 'ready' | 'pending';
  suggestions: SmartReplySuggestion[];
}

// --- Automation Rules & Settings ---

export type RuleTriggerType =
  | 'incoming_dm'
  | 'first_incoming_message'
  | 'faq_match'
  | 'comment_keyword'
  | 'fallback';

export type RuleConditionType = 'exact_keyword' | 'contains_keyword' | 'faq_match' | 'any_message';

export type RuleActionType =
  | 'send_predefined_reply'
  | 'generate_ai_reply'
  | 'request_human_approval'
  | 'assign_manual'
  | 'add_tag';

export interface RuleCondition {
  type: RuleConditionType;
  keywords: string[];
  caseSensitive: boolean;
}

export interface RuleAction {
  type: RuleActionType;
  replyTemplate?: string;
  tagName?: string;
  aiPromptHint?: string;
}

export interface CommentToDmConfig {
  scope: 'all_posts' | 'specific_media';
  mediaIds: string[];
  privateReplyMessage: string;
  /** PROPOSED / subject to platform support */
  publicCommentReplyEnabled: boolean;
  publicCommentReplyText?: string;
}

export interface AutomationRule {
  id: string;
  name: string;
  description?: string;
  platform: Platform;
  accountIds: string[];
  trigger: RuleTriggerType;
  conditions: RuleCondition[];
  actions: RuleAction[];
  priority: number;
  enabled: boolean;
  isDraft: boolean;
  requiresApproval: boolean;
  commentToDm?: CommentToDmConfig;
  lastTriggeredAt?: string | null;
  runCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface RuleTestRequest {
  sampleText: string;
  sourceType: 'dm' | 'comment';
  accountId: string;
  contactFirstName?: string;
}

export interface RuleMatchEvaluation {
  ruleId: string;
  ruleName: string;
  priority: number;
  matched: boolean;
  reason: string;
}

export interface RuleTestResult {
  simulated: true;
  winningRule: AutomationRule | null;
  renderedReply: string | null;
  actionsToRun: RuleActionType[];
  evaluations: RuleMatchEvaluation[];
}

export interface AccountAutomationSetting {
  mode: AutomationMode;
  enabled: boolean;
}

export interface AutomationSettings {
  global: {
    masterEnabled: boolean;
    defaultMode: AutomationMode;
    disclosureEnabled: boolean;
    disclosureText: string;
    aiAutoConfirmed: boolean;
  };
  accounts: Record<string, AccountAutomationSetting>;
}

// --- Knowledge Base ---

export type KnowledgeBaseCategory =
  | 'products'
  | 'pricing'
  | 'faq'
  | 'policies'
  | 'custom';

export interface KnowledgeBaseProfile {
  businessName: string;
  description: string;
  preferredTone: SmartReplyTone;
  contactEmail: string;
  websiteUrl: string;
  businessHours: string;
  timezone: string;
}

export interface KnowledgeBaseEntry {
  id: string;
  category: KnowledgeBaseCategory;
  title: string;
  content: string;
  keywords: string[];
  usedInAiReplies: boolean;
  updatedAt: string;
}

export interface KnowledgeBaseData {
  profile: KnowledgeBaseProfile;
  entries: KnowledgeBaseEntry[];
}

// --- Execution History & Summary ---

export type ExecutionStatus = 'success' | 'failed' | 'pending_approval' | 'skipped';

export interface ExecutionStep {
  name: string;
  status: 'completed' | 'failed' | 'skipped';
  durationMs: number;
  detail: string;
}

export interface AutomationExecution {
  id: string;
  timestamp: string;
  accountId: string;
  accountHandle: string;
  platform: Platform;
  conversationId: string;
  contactName: string;
  ruleId?: string;
  ruleName: string;
  triggerType: RuleTriggerType | 'smart_reply';
  actionSummary: string;
  status: ExecutionStatus;
  durationMs: number;
  errorMessage?: string;
  steps: ExecutionStep[];
}

export interface AutomationSummary {
  /** Real vs simulated marker for transparency */
  isSimulated: boolean;
  totalIncomingMessages: number;
  manualReplies: number;
  automatedReplies: number;
  aiGeneratedReplies: number;
  pendingApprovals: number;
  failedExecutions: number;
  activeRules: number;
  dailySeries: Array<{
    date: string;
    manual: number;
    ruleBased: number;
    aiGenerated: number;
  }>;
}

// --- Human Approvals ---

export type ApprovalStatus =
  | 'pending'
  | 'approved'
  | 'edited_approved'
  | 'rejected'
  | 'expired';

export interface ApprovalRequest {
  id: string;
  conversationId: string;
  accountId: string;
  accountHandle: string;
  contact: Contact;
  customerMessage: string;
  proposedReply: string;
  source: 'rule' | 'ai';
  ruleName?: string;
  /** SIMULATED confidence & safety flags */
  confidence: number;
  flags: string[];
  status: ApprovalStatus;
  assigneeId: string | null;
  expiresAt: string;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  rejectionReason?: string;
}

// --- Pagination & Errors ---

export interface PaginatedResponse<T> {
  items: T[];
  nextCursor: string | null;
  totalCount?: number;
}

export interface ApiError {
  status: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

// --- Realtime Events ---

export type RealtimeEvent =
  | { type: 'message.created'; payload: { conversationId: string; message: Message } }
  | {
      type: 'message.status_changed';
      payload: { conversationId: string; messageId: string; status: MessageDeliveryStatus; errorMessage?: string };
    }
  | { type: 'conversation.updated'; payload: { conversation: Partial<Conversation> & { id: string } } }
  | {
      type: 'suggestion.ready';
      payload: { conversationId: string; requestId: string; suggestions: SmartReplySuggestion[] };
    }
  | { type: 'approval.created'; payload: { approval: ApprovalRequest } }
  | { type: 'approval.resolved'; payload: { approvalId: string; status: ApprovalStatus; conversationId: string } }
  | { type: 'automation.executed'; payload: { execution: AutomationExecution } }
  | { type: 'account.status_changed'; payload: { accountId: string; status: AccountStatus } };

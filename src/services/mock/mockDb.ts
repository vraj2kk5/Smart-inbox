import type {
  ApprovalRequest,
  AutomationExecution,
  AutomationRule,
  AutomationSettings,
  ConnectedAccount,
  Conversation,
  KnowledgeBaseData,
  Message,
} from '@/types/smartInbox';
import { resolveEffectiveAutomation } from '@/features/automation/utils/resolveEffectiveAutomation';

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();
const hoursFromNow = (h: number) => new Date(now + h * 3600_000).toISOString();

export const mockAgents = [
  { id: 'agent-1', name: 'Alex Morgan (You)' },
  { id: 'agent-2', name: 'Priya Nair' },
  { id: 'agent-3', name: 'Marcus Chen' },
];

export const mockAccounts: ConnectedAccount[] = [
  {
    id: 'acc-ig-main',
    platform: 'instagram',
    handle: '@lumina.skincare',
    displayName: 'Lumina Skincare Official',
    status: 'connected',
    capabilities: {
      supportsDm: true,
      supportsCommentToDm: true,
      supportsAttachments: true,
      humanAgentTag: true,
    },
    automationMode: 'SMART_REPLY',
  },
  {
    id: 'acc-ig-eu',
    platform: 'instagram',
    handle: '@lumina.europe',
    displayName: 'Lumina Europe',
    status: 'connected',
    capabilities: {
      supportsDm: true,
      supportsCommentToDm: true,
      supportsAttachments: true,
      humanAgentTag: false,
    },
    automationMode: 'RULE_BASED',
  },
  {
    id: 'acc-ig-creator',
    platform: 'instagram',
    handle: '@studio.by.lumina',
    displayName: 'Studio by Lumina',
    status: 'reauth_required',
    capabilities: {
      supportsDm: true,
      supportsCommentToDm: false,
      supportsAttachments: false,
      humanAgentTag: false,
    },
    automationMode: 'MANUAL',
  },
];

export let mockSettings: AutomationSettings = {
  global: {
    masterEnabled: true,
    defaultMode: 'SMART_REPLY',
    disclosureEnabled: true,
    disclosureText: 'Automated assistant reply — type "human" anytime to reach our team.',
    aiAutoConfirmed: false,
  },
  accounts: {
    'acc-ig-main': { mode: 'SMART_REPLY', enabled: true },
    'acc-ig-eu': { mode: 'RULE_BASED', enabled: true },
    'acc-ig-creator': { mode: 'MANUAL', enabled: true },
  },
};

export const mockKnowledgeBase: KnowledgeBaseData = {
  profile: {
    businessName: 'Lumina Skincare',
    description:
      'Clean, dermatologist-tested botanical skincare crafted for sensitive and combination skin. Free shipping on orders over $60.',
    preferredTone: 'friendly',
    contactEmail: 'care@luminaskincare.demo',
    websiteUrl: 'https://luminaskincare.demo',
    businessHours: 'Mon–Fri 9:00 AM – 6:00 PM EST',
    timezone: 'America/New_York',
  },
  entries: [
    {
      id: 'kb-1',
      category: 'pricing',
      title: 'Hydra-Barrier Serum Pricing',
      content:
        'Hydra-Barrier Serum (30ml) is $48 USD. Our 3-step Sensitive Skin Bundle is $112 USD (saves 18%).',
      keywords: ['price', 'cost', 'pricing', 'bundle', 'how much'],
      usedInAiReplies: true,
      updatedAt: minsAgo(240),
    },
    {
      id: 'kb-2',
      category: 'policies',
      title: 'Shipping & 30-Day Returns',
      content:
        'Orders ship within 1–2 business days. Free US & EU shipping over $60. Unopened or gently used items can be returned within 30 days for a full refund.',
      keywords: ['shipping', 'delivery', 'return', 'refund', 'track'],
      usedInAiReplies: true,
      updatedAt: minsAgo(1440),
    },
    {
      id: 'kb-3',
      category: 'faq',
      title: 'Pregnancy & Sensitive Skin Safety',
      content:
        'Our Hydra-Barrier Serum and Oat Cleanser are fragrance-free and formulated without retinoids or essential oils, making them suitable for sensitive skin.',
      keywords: ['sensitive', 'pregnancy', 'fragrance', 'ingredients', 'safe'],
      usedInAiReplies: true,
      updatedAt: minsAgo(2880),
    },
    {
      id: 'kb-4',
      category: 'products',
      title: 'Restock & Wholesale Inquiries',
      content:
        'Sold-out items restock every Tuesday at 10 AM EST. For wholesale or salon partnerships, email partners@luminaskincare.demo.',
      keywords: ['restock', 'wholesale', 'stock', 'partner'],
      usedInAiReplies: false,
      updatedAt: minsAgo(4320),
    },
    {
      id: 'kb-5',
      category: 'faq',
      title: 'SPF Layering & Routine Order',
      content:
        'Yes! Apply Oat Cleanser first, then 2–3 drops of Hydra-Barrier Serum on damp skin, wait 30 seconds, and follow with moisturizer and daily SPF (no pilling).',
      keywords: ['spf', 'sunscreen', 'layer', 'routine', 'morning', 'night', 'order'],
      usedInAiReplies: true,
      updatedAt: minsAgo(900),
    },
    {
      id: 'kb-6',
      category: 'faq',
      title: 'Vegan & Cruelty-Free Certification',
      content:
        'Yes, 100% of Lumina Skincare products are vegan, cruelty-free (Leaping Bunny certified), and formulated without parabens, sulfates, or synthetic dyes.',
      keywords: ['vegan', 'cruelty', 'animal', 'testing', 'paraben', 'clean'],
      usedInAiReplies: true,
      updatedAt: minsAgo(1100),
    },
    {
      id: 'kb-7',
      category: 'pricing',
      title: 'First-Order Discount & Promo Codes',
      content:
        'Yes! Use code GLOW15 at checkout for 15% off your first order, or subscribe to auto-refill every 60 days to save 20% on every delivery.',
      keywords: ['discount', 'promo', 'code', 'coupon', 'off', 'subscribe', 'refill'],
      usedInAiReplies: true,
      updatedAt: minsAgo(600),
    },
    {
      id: 'kb-8',
      category: 'faq',
      title: 'Acne-Prone, Rosacea & Patch Testing',
      content:
        'Our formulas are non-comedogenic and safe for acne-prone or rosacea-prone skin. We recommend a 24-hour patch test on your inner forearm before full use.',
      keywords: ['acne', 'rosacea', 'breakout', 'clog', 'patch', 'eczema'],
      usedInAiReplies: true,
      updatedAt: minsAgo(1800),
    },
    {
      id: 'kb-9',
      category: 'policies',
      title: 'Express Shipping & Customs Duties',
      content:
        'Express 1–2 day air shipping is $14 USD. All EU & UK orders ship DDP (Delivered Duty Paid), so there are no surprise customs fees at delivery.',
      keywords: ['express', 'customs', 'duty', 'duties', 'tax', 'fast'],
      usedInAiReplies: true,
      updatedAt: minsAgo(2100),
    },
    {
      id: 'kb-10',
      category: 'products',
      title: 'Gift Cards & Gift Wrapping',
      content:
        'Yes! Digital gift cards ($25–$200) are delivered instantly via email, and complimentary botanical gift wrapping can be selected at checkout.',
      keywords: ['gift', 'card', 'wrap', 'present', 'birthday'],
      usedInAiReplies: true,
      updatedAt: minsAgo(2500),
    },
  ],
};

export const mockRules: AutomationRule[] = [
  {
    id: 'rule-1',
    name: 'Pricing & Bundle Inquiry',
    description: 'Replies with Hydra-Barrier Serum and bundle pricing.',
    platform: 'instagram',
    accountIds: ['acc-ig-main', 'acc-ig-eu'],
    trigger: 'incoming_dm',
    conditions: [
      {
        type: 'contains_keyword',
        keywords: ['price', 'pricing', 'cost', 'how much'],
        caseSensitive: false,
      },
    ],
    actions: [
      {
        type: 'send_predefined_reply',
        replyTemplate:
          'Hi {{contact.firstName}}! Our Hydra-Barrier Serum is $48, and the 3-step Sensitive Skin Bundle is $112 (18% off). Want a link to check it out?',
      },
      { type: 'add_tag', tagName: 'pricing-lead' },
    ],
    priority: 1,
    enabled: true,
    isDraft: false,
    requiresApproval: false,
    lastTriggeredAt: minsAgo(18),
    runCount: 142,
    createdAt: minsAgo(10080),
    updatedAt: minsAgo(120),
  },
  {
    id: 'rule-2',
    name: 'Reel Comment-to-DM: GLOWGUIDE',
    description: 'Sends private routine guide when users comment GLOW or GUIDE.',
    platform: 'instagram',
    accountIds: ['acc-ig-main'],
    trigger: 'comment_keyword',
    conditions: [
      {
        type: 'contains_keyword',
        keywords: ['GLOW', 'GUIDE'],
        caseSensitive: false,
      },
    ],
    actions: [{ type: 'send_predefined_reply', replyTemplate: '' }],
    commentToDm: {
      scope: 'all_posts',
      mediaIds: [],
      privateReplyMessage:
        'Hey {{contact.firstName}}! Here is the 3-step sensitive skin routine guide you asked for. Reply "ROUTINE" if you want personalized product picks!',
      publicCommentReplyEnabled: true,
      publicCommentReplyText: 'Just sent the guide to your DMs!',
    },
    priority: 2,
    enabled: true,
    isDraft: false,
    requiresApproval: false,
    lastTriggeredAt: minsAgo(45),
    runCount: 89,
    createdAt: minsAgo(8000),
    updatedAt: minsAgo(300),
  },
  {
    id: 'rule-3',
    name: 'Shipping & Return FAQ (Approval Required)',
    description: 'Drafts an AI reply for shipping/return questions and queues for human approval.',
    platform: 'instagram',
    accountIds: ['acc-ig-main', 'acc-ig-eu'],
    trigger: 'faq_match',
    conditions: [
      {
        type: 'contains_keyword',
        keywords: ['shipping', 'return', 'refund', 'order', 'tracking'],
        caseSensitive: false,
      },
    ],
    actions: [
      { type: 'generate_ai_reply', aiPromptHint: 'Reference 30-day return policy and 1-2 day shipping.' },
      { type: 'request_human_approval' },
    ],
    priority: 3,
    enabled: true,
    isDraft: false,
    requiresApproval: true,
    lastTriggeredAt: minsAgo(75),
    runCount: 34,
    createdAt: minsAgo(5000),
    updatedAt: minsAgo(90),
  },
  {
    id: 'rule-4',
    name: 'After-Hours Fallback',
    description: 'Polite fallback when no other rule matches.',
    platform: 'instagram',
    accountIds: ['acc-ig-eu'],
    trigger: 'fallback',
    conditions: [{ type: 'any_message', keywords: [], caseSensitive: false }],
    actions: [
      {
        type: 'send_predefined_reply',
        replyTemplate:
          'Thanks for messaging {{business.name}}, {{contact.firstName}}! A team member will reply shortly.',
      },
    ],
    priority: 99,
    enabled: false,
    isDraft: false,
    requiresApproval: false,
    lastTriggeredAt: null,
    runCount: 0,
    createdAt: minsAgo(2000),
    updatedAt: minsAgo(2000),
  },
];

const SAMPLE_FIRST_NAMES = [
  'Maya',
  'Liam',
  'Sofia',
  'Noah',
  'Aisha',
  'Lucas',
  'Chloe',
  'Ethan',
  'Zara',
  'Mateo',
  'Hana',
  'Oliver',
  'Nadia',
  'Julian',
  'Elena',
];

const SAMPLE_LAST_NAMES = [
  'Patel',
  'Kim',
  'Rossi',
  'Alvarez',
  'Nguyen',
  'Brooks',
  'Sato',
  'Muller',
  'Okafor',
  'Silva',
];

const SAMPLE_SNIPPETS = [
  'Hi! How much is the Hydra-Barrier Serum?',
  'Can I return an opened bottle if my skin reacts?',
  'Do you ship to Germany and how long does it take?',
  'Loved your latest Reel! Is it safe for sensitive skin?',
  'My order #LM-4821 hasn’t updated tracking in 3 days.',
  'Are you restocking the Oat Cleanser this week?',
  'Thanks so much, that worked!',
  'Can I speak to a human representative please?',
  'Are your products vegan and cruelty-free?',
  'Do you have any first-order discount or promo code?',
  'Can I use the serum with acne-prone or rosacea skin?',
  'Do you offer gift cards or gift wrapping?',
  'Are there extra customs duties for EU orders?',
  'What is the morning routine order with SPF?',
];

export const mockMessagesByConversation: Record<string, Message[]> = {};

function buildInitialConversations(): Conversation[] {
  const list: Conversation[] = [];
  const total = 210;

  for (let i = 0; i < total; i++) {
    const id = `conv-${i + 1}`;
    const first = SAMPLE_FIRST_NAMES[i % SAMPLE_FIRST_NAMES.length];
    const last = SAMPLE_LAST_NAMES[Math.floor(i / SAMPLE_FIRST_NAMES.length) % SAMPLE_LAST_NAMES.length];
    const handle = `@${first.toLowerCase()}.${last.toLowerCase()}${i > 14 ? i : ''}`;
    const account = mockAccounts[i % mockAccounts.length];
    const snippet = SAMPLE_SNIPPETS[i % SAMPLE_SNIPPETS.length];
    let minutes = i * 11 + 2;

    // Varied messaging windows for realistic Meta policy states
    let windowState: 'open' | 'human_agent_only' | 'closed' = 'open';
    let expiresAt = hoursFromNow(22 - (i % 20));
    let humanAgentExpiresAt: string | undefined = hoursFromNow(160);

    if (i === 2) {
      // 24h expired (last customer message 26h ago), within 7-day human agent window
      windowState = 'human_agent_only';
      minutes = 60 * 26;
      expiresAt = minsAgo(120);
      humanAgentExpiresAt = hoursFromNow(96);
    } else if (i === 4 || i % 25 === 24) {
      // Completely closed (last customer message >7 days ago)
      windowState = 'closed';
      minutes = 60 * 24 * 8;
      expiresAt = minsAgo(60 * 24 * 7);
      humanAgentExpiresAt = minsAgo(60 * 24);
    }

    const paused = i === 3;
    const overrideMode = i === 1 ? 'MANUAL' : null;
    const effective = resolveEffectiveAutomation({
      settings: mockSettings,
      account,
      conversationOverride: overrideMode,
      pausedByHuman: paused,
    });

    const conv: Conversation = {
      id,
      accountId: account.id,
      platform: 'instagram',
      contact: {
        id: `contact-${i + 1}`,
        handle,
        displayName: `${first} ${last}`,
        followerCount: 400 + (i * 137) % 18500,
        isVerified: i % 19 === 0,
        locale: 'en',
      },
      status: i % 7 === 6 ? 'resolved' : 'open',
      folder: i % 15 === 14 ? 'requests' : 'primary',
      assigneeId: i % 4 === 0 ? 'agent-1' : i % 4 === 1 ? 'agent-2' : null,
      assigneeName: i % 4 === 0 ? 'Alex Morgan (You)' : i % 4 === 1 ? 'Priya Nair' : null,
      unreadCount: i < 5 ? (i % 3) + 1 : i % 9 === 0 ? 1 : 0,
      lastMessage: {
        id: `msg-${id}-last`,
        content: snippet,
        direction: 'inbound',
        senderType: 'CUSTOMER',
        createdAt: minsAgo(minutes),
        status: 'read',
      },
      tags: i === 0 ? ['vip', 'skincare'] : i % 3 === 0 ? ['pricing-lead'] : [],
      notes: i === 0 ? 'Returning customer — prefers fragrance-free samples.' : '',
      messagingWindow: {
        state: windowState,
        expiresAt,
        humanAgentExpiresAt,
      },
      automation: {
        effectiveMode: effective.effectiveMode,
        source: effective.source,
        paused: effective.paused,
        overrideMode,
      },
      updatedAt: minsAgo(minutes),
    };

    list.push(conv);

    // Populate deep message history for conversation 1 (for cursor pagination testing)
    if (i === 0) {
      const msgs: Message[] = [];
      for (let m = 0; m < 36; m++) {
        const isCustomer = m % 2 === 0;
        const msgTime = minsAgo(1500 - m * 40);
        msgs.push({
          id: `msg-conv-1-${m + 1}`,
          conversationId: id,
          direction: isCustomer ? 'inbound' : 'outbound',
          senderType: isCustomer ? 'CUSTOMER' : m === 33 ? 'RULE' : m === 31 ? 'AI' : 'HUMAN',
          content: isCustomer
            ? m === 34
              ? snippet
              : `Customer question #${m + 1}: Does the Hydra-Barrier Serum work under SPF?`
            : m === 33
              ? 'Hi Maya! Our Hydra-Barrier Serum is $48, and the 3-step Sensitive Skin Bundle is $112 (18% off).'
              : m === 31
                ? 'Yes! Apply 2–3 drops on damp skin before your moisturizer and mineral SPF.'
                : 'Thanks for checking in — happy to help!',
          status: 'read',
          createdAt: msgTime,
          automation:
            m === 33
              ? { ruleId: 'rule-1', ruleName: 'Pricing & Bundle Inquiry' }
              : m === 31
                ? { approvedBy: 'Alex Morgan (You)' }
                : undefined,
        });
      }
      mockMessagesByConversation[id] = msgs;
    } else {
      mockMessagesByConversation[id] = [
        {
          id: `msg-${id}-1`,
          conversationId: id,
          direction: 'inbound',
          senderType: 'CUSTOMER',
          content: snippet,
          status: 'read',
          createdAt: minsAgo(minutes),
        },
      ];
    }
  }

  return list;
}

export const mockConversations: Conversation[] = buildInitialConversations();

export const mockApprovals: ApprovalRequest[] = [
  {
    id: 'appr-1',
    conversationId: 'conv-1',
    accountId: 'acc-ig-main',
    accountHandle: '@lumina.skincare',
    contact: mockConversations[0].contact,
    customerMessage: 'Hi! How much is the Hydra-Barrier Serum?',
    proposedReply:
      'Hi Maya! Our Hydra-Barrier Serum (30ml) is $48 USD, and our 3-step Sensitive Skin Bundle is $112 USD (18% savings). Free shipping applies over $60!',
    source: 'ai',
    ruleName: 'Smart Knowledge Assistant',
    confidence: 0.92,
    flags: ['mentions_pricing'],
    status: 'pending',
    assigneeId: 'agent-1',
    expiresAt: hoursFromNow(20),
    createdAt: minsAgo(4),
  },
  {
    id: 'appr-2',
    conversationId: 'conv-2',
    accountId: 'acc-ig-eu',
    accountHandle: '@lumina.europe',
    contact: mockConversations[1].contact,
    customerMessage: 'Can I return an opened bottle if my skin reacts?',
    proposedReply:
      'Hi Liam! Yes — unopened or gently used items can be returned within 30 days for a full refund. Just share your order number and we will email a prepaid label.',
    source: 'rule',
    ruleName: 'Shipping & Return FAQ (Approval Required)',
    confidence: 0.88,
    flags: ['return_policy'],
    status: 'pending',
    assigneeId: null,
    expiresAt: hoursFromNow(14),
    createdAt: minsAgo(15),
  },
  {
    id: 'appr-3',
    conversationId: 'conv-6',
    accountId: 'acc-ig-main',
    accountHandle: '@lumina.skincare',
    contact: mockConversations[5].contact,
    customerMessage: 'Are you restocking the Oat Cleanser this week?',
    proposedReply:
      'Hi Lucas! Sold-out items restock every Tuesday at 10 AM EST. Would you like me to notify you when the Oat Cleanser is live?',
    source: 'ai',
    confidence: 0.81,
    flags: [],
    status: 'approved',
    assigneeId: 'agent-1',
    expiresAt: hoursFromNow(10),
    createdAt: minsAgo(180),
    resolvedAt: minsAgo(160),
    resolvedBy: 'Alex Morgan (You)',
  },
];

export const mockExecutions: AutomationExecution[] = [
  {
    id: 'exec-1',
    timestamp: minsAgo(18),
    accountId: 'acc-ig-main',
    accountHandle: '@lumina.skincare',
    platform: 'instagram',
    conversationId: 'conv-1',
    contactName: 'Maya Patel',
    ruleId: 'rule-1',
    ruleName: 'Pricing & Bundle Inquiry',
    triggerType: 'incoming_dm',
    actionSummary: 'Sent predefined reply + added tag pricing-lead',
    status: 'success',
    durationMs: 312,
    steps: [
      { name: 'Webhook Ingest & Normalize', status: 'completed', durationMs: 42, detail: 'Instagram DM normalized' },
      { name: 'Window & Pause Check', status: 'completed', durationMs: 18, detail: '24h window open; not paused' },
      { name: 'Rule Evaluation', status: 'completed', durationMs: 65, detail: 'Matched rule-1 (priority 1)' },
      { name: 'Send Outbound DM', status: 'completed', durationMs: 187, detail: 'Delivered via simulated API' },
    ],
  },
  {
    id: 'exec-2',
    timestamp: minsAgo(45),
    accountId: 'acc-ig-main',
    accountHandle: '@lumina.skincare',
    platform: 'instagram',
    conversationId: 'conv-2',
    contactName: 'Liam Kim',
    ruleId: 'rule-3',
    ruleName: 'Shipping & Return FAQ (Approval Required)',
    triggerType: 'faq_match',
    actionSummary: 'Generated AI draft & queued approval',
    status: 'pending_approval',
    durationMs: 840,
    steps: [
      { name: 'Webhook Ingest & Normalize', status: 'completed', durationMs: 35, detail: 'Instagram DM normalized' },
      { name: 'KB Retrieval', status: 'completed', durationMs: 190, detail: 'Matched kb-2 (Shipping & 30-Day Returns)' },
      { name: 'AI Draft Generation', status: 'completed', durationMs: 580, detail: 'Drafted 162 chars (confidence 0.88)' },
      { name: 'Queue Human Approval', status: 'completed', durationMs: 35, detail: 'Created approval appr-2' },
    ],
  },
  {
    id: 'exec-3',
    timestamp: minsAgo(110),
    accountId: 'acc-ig-creator',
    accountHandle: '@studio.by.lumina',
    platform: 'instagram',
    conversationId: 'conv-3',
    contactName: 'Sofia Rossi',
    ruleId: 'rule-1',
    ruleName: 'Pricing & Bundle Inquiry',
    triggerType: 'incoming_dm',
    actionSummary: 'Blocked — account requires re-authentication',
    status: 'failed',
    durationMs: 95,
    errorMessage: 'IG_TOKEN_EXPIRED: Account @studio.by.lumina requires re-authentication.',
    steps: [
      { name: 'Webhook Ingest & Normalize', status: 'completed', durationMs: 30, detail: 'Normalized' },
      { name: 'Account Capability Check', status: 'failed', durationMs: 65, detail: 'Account status is reauth_required' },
    ],
  },
];

export function updateMockSettings(next: AutomationSettings) {
  mockSettings = next;
  // Recompute effective modes across conversations
  for (const conv of mockConversations) {
    const acc = mockAccounts.find((a) => a.id === conv.accountId);
    const resolved = resolveEffectiveAutomation({
      settings: mockSettings,
      account: acc,
      conversationOverride: conv.automation.overrideMode ?? null,
      pausedByHuman: conv.automation.paused,
    });
    conv.automation = {
      ...conv.automation,
      effectiveMode: resolved.effectiveMode,
      source: resolved.source,
      paused: resolved.paused,
    };
  }
}

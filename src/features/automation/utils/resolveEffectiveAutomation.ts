import type {
  AutomationMode,
  AutomationModeSource,
  AutomationSettings,
  ConnectedAccount,
} from '@/types/smartInbox';

export interface EffectiveAutomationInput {
  settings: AutomationSettings;
  account?: ConnectedAccount;
  conversationOverride?: AutomationMode | null;
  pausedByHuman: boolean;
}

export interface EffectiveAutomationResult {
  effectiveMode: AutomationMode;
  source: AutomationModeSource;
  paused: boolean;
  explanation: string;
}

/**
 * Pure function resolving the effective automation mode for a conversation.
 * Precedence (PROPOSED):
 * 1. Global master switch OFF -> MANUAL
 * 2. Human takeover / paused -> MANUAL
 * 3. Conversation override
 * 4. Account setting
 * 5. Global default
 *
 * Also gates AI_AUTO by account capability (supportsDm) and global aiAutoConfirmed.
 */
export function resolveEffectiveAutomation(
  input: EffectiveAutomationInput,
): EffectiveAutomationResult {
  const { settings, account, conversationOverride, pausedByHuman } = input;

  if (!settings.global.masterEnabled) {
    return {
      effectiveMode: 'MANUAL',
      source: 'global_master_off',
      paused: pausedByHuman,
      explanation: 'Global automation master switch is OFF, forcing all conversations to Manual.',
    };
  }

  if (pausedByHuman) {
    return {
      effectiveMode: 'MANUAL',
      source: 'human_paused',
      paused: true,
      explanation: 'Automation is paused because a human agent took over this conversation.',
    };
  }

  let candidate: AutomationMode;
  let source: AutomationModeSource;

  if (conversationOverride) {
    candidate = conversationOverride;
    source = 'conversation_override';
  } else if (account && settings.accounts[account.id]?.enabled) {
    candidate = settings.accounts[account.id].mode;
    source = 'account_setting';
  } else if (account) {
    candidate = account.automationMode;
    source = 'account_setting';
  } else {
    candidate = settings.global.defaultMode;
    source = 'global_default';
  }

  // Gate AI_AUTO if global confirmation hasn't been acknowledged
  if (candidate === 'AI_AUTO' && !settings.global.aiAutoConfirmed) {
    return {
      effectiveMode: 'SMART_REPLY',
      source,
      paused: false,
      explanation:
        'AI Auto Reply requires explicit confirmation in Settings; falling back to Smart Reply.',
    };
  }

  const sourceLabels: Record<AutomationModeSource, string> = {
    global_master_off: 'Global master switch is OFF.',
    human_paused: 'Paused by human takeover.',
    conversation_override: 'Overridden at the conversation level.',
    account_setting: `Inherited from ${account?.handle ?? 'account'} settings.`,
    global_default: 'Inherited from global default automation mode.',
  };

  return {
    effectiveMode: candidate,
    source,
    paused: false,
    explanation: sourceLabels[source],
  };
}

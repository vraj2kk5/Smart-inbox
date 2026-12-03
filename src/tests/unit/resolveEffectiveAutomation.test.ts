import { describe, it, expect } from 'vitest';
import { resolveEffectiveAutomation } from '@/features/automation/utils/resolveEffectiveAutomation';
import type { AutomationSettings, ConnectedAccount } from '@/types/smartInbox';

const baseSettings: AutomationSettings = {
  global: {
    masterEnabled: true,
    defaultMode: 'SMART_REPLY',
    disclosureEnabled: true,
    disclosureText: 'Automated',
    aiAutoConfirmed: true,
  },
  accounts: {
    'acc-1': { mode: 'RULE_BASED', enabled: true },
  },
};

const baseAccount: ConnectedAccount = {
  id: 'acc-1',
  platform: 'instagram',
  handle: '@brand',
  displayName: 'Brand',
  status: 'connected',
  capabilities: {
    supportsDm: true,
    supportsCommentToDm: true,
    supportsAttachments: true,
    humanAgentTag: true,
  },
  automationMode: 'RULE_BASED',
};

describe('resolveEffectiveAutomation', () => {
  it('forces MANUAL when global master switch is OFF', () => {
    const res = resolveEffectiveAutomation({
      settings: { ...baseSettings, global: { ...baseSettings.global, masterEnabled: false } },
      account: baseAccount,
      conversationOverride: 'AI_AUTO',
      pausedByHuman: false,
    });
    expect(res.effectiveMode).toBe('MANUAL');
    expect(res.source).toBe('global_master_off');
  });

  it('forces MANUAL when paused by human takeover', () => {
    const res = resolveEffectiveAutomation({
      settings: baseSettings,
      account: baseAccount,
      conversationOverride: 'RULE_BASED',
      pausedByHuman: true,
    });
    expect(res.effectiveMode).toBe('MANUAL');
    expect(res.source).toBe('human_paused');
    expect(res.paused).toBe(true);
  });

  it('uses conversation override over account and global settings', () => {
    const res = resolveEffectiveAutomation({
      settings: baseSettings,
      account: baseAccount,
      conversationOverride: 'AI_AUTO',
      pausedByHuman: false,
    });
    expect(res.effectiveMode).toBe('AI_AUTO');
    expect(res.source).toBe('conversation_override');
  });

  it('falls back to SMART_REPLY if AI_AUTO is selected without global confirmation', () => {
    const res = resolveEffectiveAutomation({
      settings: { ...baseSettings, global: { ...baseSettings.global, aiAutoConfirmed: false } },
      account: baseAccount,
      conversationOverride: 'AI_AUTO',
      pausedByHuman: false,
    });
    expect(res.effectiveMode).toBe('SMART_REPLY');
  });

  it('inherits account setting when no conversation override exists', () => {
    const res = resolveEffectiveAutomation({
      settings: baseSettings,
      account: baseAccount,
      conversationOverride: null,
      pausedByHuman: false,
    });
    expect(res.effectiveMode).toBe('RULE_BASED');
    expect(res.source).toBe('account_setting');
  });

  it('falls back to global default when no account is provided', () => {
    const res = resolveEffectiveAutomation({
      settings: baseSettings,
      account: undefined,
      conversationOverride: null,
      pausedByHuman: false,
    });
    expect(res.effectiveMode).toBe('SMART_REPLY');
    expect(res.source).toBe('global_default');
  });
});

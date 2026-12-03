import { describe, it, expect } from 'vitest';
import { evaluateRulesSimulated } from '@/services/mock/mockRuleEvaluator';
import { mockRules } from '@/services/mock/mockDb';

describe('evaluateRulesSimulated', () => {
  it('matches highest-priority DM keyword rule and substitutes variables', () => {
    const result = evaluateRulesSimulated(mockRules, {
      sampleText: 'What is the price of the serum?',
      sourceType: 'dm',
      accountId: 'acc-ig-main',
      contactFirstName: 'Maya',
    });

    expect(result.simulated).toBe(true);
    expect(result.winningRule?.id).toBe('rule-1');
    expect(result.renderedReply).toContain('Hi Maya!');
  });

  it('matches comment-to-DM rule only when sourceType is comment', () => {
    const result = evaluateRulesSimulated(mockRules, {
      sampleText: 'GLOW please!',
      sourceType: 'comment',
      accountId: 'acc-ig-main',
      contactFirstName: 'Liam',
    });

    expect(result.winningRule?.id).toBe('rule-2');
    expect(result.renderedReply).toContain('Hey Liam!');
  });

  it('returns null winningRule when no active rule matches', () => {
    const result = evaluateRulesSimulated(mockRules, {
      sampleText: 'Random unrelated hello',
      sourceType: 'dm',
      accountId: 'acc-ig-main',
    });

    expect(result.winningRule).toBeNull();
    expect(result.renderedReply).toBeNull();
  });
});

import type {
  AutomationRule,
  RuleMatchEvaluation,
  RuleTestRequest,
  RuleTestResult,
} from '@/types/smartInbox';

/**
 * SIMULATED Backend Rule Evaluator.
 * Lives ONLY in the mock layer to simulate how the backend automation engine
 * evaluates rules in priority order (lower priority number = evaluated first, first match wins).
 */
export function evaluateRulesSimulated(
  rules: AutomationRule[],
  req: RuleTestRequest,
): RuleTestResult {
  const sorted = [...rules]
    .filter((r) => !r.isDraft)
    .sort((a, b) => a.priority - b.priority);

  const evaluations: RuleMatchEvaluation[] = [];
  let winningRule: AutomationRule | null = null;

  for (const rule of sorted) {
    if (!rule.enabled) {
      evaluations.push({
        ruleId: rule.id,
        ruleName: rule.name,
        priority: rule.priority,
        matched: false,
        reason: 'Rule is disabled',
      });
      continue;
    }

    if (!rule.accountIds.includes(req.accountId)) {
      evaluations.push({
        ruleId: rule.id,
        ruleName: rule.name,
        priority: rule.priority,
        matched: false,
        reason: 'Rule does not apply to selected account',
      });
      continue;
    }

    if (req.sourceType === 'comment' && rule.trigger !== 'comment_keyword') {
      evaluations.push({
        ruleId: rule.id,
        ruleName: rule.name,
        priority: rule.priority,
        matched: false,
        reason: 'Trigger is for DMs, not comments',
      });
      continue;
    }

    if (req.sourceType === 'dm' && rule.trigger === 'comment_keyword') {
      evaluations.push({
        ruleId: rule.id,
        ruleName: rule.name,
        priority: rule.priority,
        matched: false,
        reason: 'Trigger is for Comment-to-DM only',
      });
      continue;
    }

    const cond = rule.conditions[0];
    let matched = false;
    let reason = 'No condition matched';

    if (rule.trigger === 'fallback' || cond?.type === 'any_message') {
      matched = true;
      reason = rule.trigger === 'fallback' ? 'Fallback rule matched' : 'Any message matched';
    } else if (cond && cond.keywords.length > 0) {
      const text = cond.caseSensitive ? req.sampleText : req.sampleText.toLowerCase();
      const hit = cond.keywords.find((kw) => {
        const needle = cond.caseSensitive ? kw : kw.toLowerCase();
        return cond.type === 'exact_keyword' ? text.trim() === needle.trim() : text.includes(needle);
      });
      if (hit) {
        matched = true;
        reason = `Matched keyword "${hit}" (${cond.type})`;
      } else {
        reason = `None of [${cond.keywords.join(', ')}] matched`;
      }
    }

    evaluations.push({
      ruleId: rule.id,
      ruleName: rule.name,
      priority: rule.priority,
      matched,
      reason,
    });

    if (matched && !winningRule) {
      winningRule = rule;
    }
  }

  let renderedReply: string | null = null;
  if (winningRule) {
    const replyAction = winningRule.actions.find((a) => a.type === 'send_predefined_reply');
    const rawTemplate =
      winningRule.trigger === 'comment_keyword'
        ? winningRule.commentToDm?.privateReplyMessage
        : replyAction?.replyTemplate;

    if (rawTemplate) {
      renderedReply = rawTemplate
        .replace(/\{\{contact\.firstName\}\}/g, req.contactFirstName || 'there')
        .replace(/\{\{business\.name\}\}/g, 'Lumina Skincare');
    } else if (winningRule.actions.some((a) => a.type === 'generate_ai_reply')) {
      renderedReply = `[Simulated AI Reply for "${req.sampleText.slice(0, 40)}"] Hi ${
        req.contactFirstName || 'there'
      }! Thanks for reaching out — happy to help with that.`;
    }
  }

  return {
    simulated: true,
    winningRule,
    renderedReply,
    actionsToRun: winningRule ? winningRule.actions.map((a) => a.type) : [],
    evaluations,
  };
}

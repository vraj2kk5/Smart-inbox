import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowLeft,
  FlaskConical,
  Info,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { automationApi } from '@/services/api/automationApi';
import { accountsApi } from '@/services/api/accountsApi';
import { queryKeys } from '@/services/api/queryClient';
import {
  automationRuleSchema,
  type AutomationRuleFormValues,
} from '@/schemas/smartInbox';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { Label } from '@/shared/ui/label';
import { Switch } from '@/shared/ui/switch';
import { Checkbox } from '@/shared/ui/checkbox';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import type {
  ApiError,
  RuleActionType,
  RuleConditionType,
  RuleTestResult,
  RuleTriggerType,
} from '@/types/smartInbox';

export function RuleBuilderPage() {
  const { ruleId } = useParams<{ ruleId: string }>();
  const isEdit = Boolean(ruleId);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: rules = [] } = useQuery({
    queryKey: queryKeys.rules,
    queryFn: () => automationApi.listRules(),
  });

  const { data: accounts = [] } = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => accountsApi.list(),
  });

  const existingRule = useMemo(
    () => rules.find((r) => r.id === ruleId),
    [rules, ruleId],
  );

  const [keywordInput, setKeywordInput] = useState('');
  const [testSample, setTestSample] = useState('Hi, how much is the Hydra-Barrier Serum?');
  const [testSource, setTestSource] = useState<'dm' | 'comment'>('dm');
  const [testAccountId, setTestAccountId] = useState('acc-ig-main');
  const [testResult, setTestResult] = useState<RuleTestResult | null>(null);

  const form = useForm<AutomationRuleFormValues>({
    resolver: zodResolver(automationRuleSchema),
    defaultValues: {
      name: '',
      description: '',
      platform: 'instagram',
      accountIds: ['acc-ig-main'],
      trigger: 'incoming_dm',
      conditions: [{ type: 'contains_keyword', keywords: [], caseSensitive: false }],
      actions: [{ type: 'send_predefined_reply', replyTemplate: '' }],
      priority: rules.length + 1,
      enabled: true,
      isDraft: false,
      requiresApproval: false,
      commentToDm: {
        scope: 'all_posts',
        mediaIds: [],
        privateReplyMessage: '',
        publicCommentReplyEnabled: false,
        publicCommentReplyText: '',
      },
    },
  });

  useEffect(() => {
    if (existingRule) {
      form.reset({
        name: existingRule.name,
        description: existingRule.description ?? '',
        platform: existingRule.platform,
        accountIds: existingRule.accountIds,
        trigger: existingRule.trigger,
        conditions: existingRule.conditions,
        actions: existingRule.actions,
        priority: existingRule.priority,
        enabled: existingRule.enabled,
        isDraft: existingRule.isDraft,
        requiresApproval: existingRule.requiresApproval,
        commentToDm: existingRule.commentToDm ?? {
          scope: 'all_posts',
          mediaIds: [],
          privateReplyMessage: '',
          publicCommentReplyEnabled: false,
          publicCommentReplyText: '',
        },
      });
    }
  }, [existingRule, form]);

  const { fields: actionFields, append: appendAction, remove: removeAction } = useFieldArray({
    control: form.control,
    name: 'actions',
  });

  const watched = form.watch();
  const keywords = useMemo(
    () => watched.conditions?.[0]?.keywords ?? [],
    [watched.conditions],
  );

  // Overlapping keyword warning across other rules
  const overlappingRules = useMemo(() => {
    if (keywords.length === 0) return [];
    const lowerSet = new Set(keywords.map((k) => k.toLowerCase()));
    return rules.filter(
      (r) =>
        r.id !== ruleId &&
        r.enabled &&
        r.conditions.some((c) => c.keywords.some((k) => lowerSet.has(k.toLowerCase()))),
    );
  }, [keywords, ruleId, rules]);

  const hasAiActionWithoutApproval =
    watched.actions?.some((a) => a.type === 'generate_ai_reply') && !watched.requiresApproval;

  const saveMutation = useMutation({
    mutationFn: async (values: AutomationRuleFormValues) => {
      // Unique name check
      const duplicate = rules.find(
        (r) => r.id !== ruleId && r.name.trim().toLowerCase() === values.name.trim().toLowerCase(),
      );
      if (duplicate) {
        throw new Error(`A rule named "${values.name}" already exists.`);
      }
      if (isEdit && ruleId) {
        return automationApi.updateRule(ruleId, values);
      }
      return automationApi.createRule(values);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.rules });
      toast.success(isEdit ? 'Rule updated' : 'Rule created');
      navigate('/inbox/automation/rules');
    },
    onError: (err: Error | ApiError) => {
      toast.error(err.message);
    },
  });

  const testMutation = useMutation({
    mutationFn: () =>
      automationApi.testRules({
        sampleText: testSample,
        sourceType: testSource,
        accountId: testAccountId,
        contactFirstName: 'Maya',
      }),
    onSuccess: (res) => setTestResult(res),
  });

  const addKeyword = () => {
    const clean = keywordInput.trim();
    if (!clean || keywords.includes(clean)) return;
    form.setValue('conditions.0.keywords', [...keywords, clean], { shouldValidate: true });
    setKeywordInput('');
  };

  const removeKeyword = (kw: string) => {
    form.setValue(
      'conditions.0.keywords',
      keywords.filter((k) => k !== kw),
      { shouldValidate: true },
    );
  };

  const toggleAccount = (accId: string) => {
    const cur = watched.accountIds ?? [];
    const next = cur.includes(accId) ? cur.filter((id) => id !== accId) : [...cur, accId];
    form.setValue('accountIds', next, { shouldValidate: true });
  };

  const plainLanguageSummary = useMemo(() => {
    const accNames = (watched.accountIds ?? [])
      .map((id) => accounts.find((a) => a.id === id)?.handle ?? id)
      .join(', ');
    const triggerText =
      watched.trigger === 'comment_keyword'
        ? 'an Instagram comment'
        : watched.trigger === 'first_incoming_message'
          ? 'a first-time Instagram DM'
          : watched.trigger === 'fallback'
            ? 'an unmatched Instagram DM'
            : 'an Instagram DM';
    const kwText = keywords.length > 0 ? ` containing [${keywords.join(', ')}]` : '';
    const actionText = (watched.actions ?? []).map((a) => a.type.replace(/_/g, ' ')).join(' + ');
    return `When ${triggerText} to ${accNames || 'selected accounts'}${kwText}, run: ${actionText || 'no action'}${
      watched.requiresApproval ? ' (with Human Approval)' : ''
    }.`;
  }, [accounts, keywords, watched.accountIds, watched.actions, watched.requiresApproval, watched.trigger]);

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/inbox/automation/rules')} aria-label="Back to rules">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold">
              {isEdit ? `Edit Rule: ${existingRule?.name ?? ''}` : 'Create Automation Rule'}
            </h1>
            <p className="text-xs text-muted-foreground">{plainLanguageSummary}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Left: Form */}
        <form
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate({ ...vals, isDraft: false }))}
          className="space-y-5"
        >
          <Card>
            <CardHeader>
              <CardTitle className="text-base">1. Basics &amp; Accounts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="rule-name">Rule Name</Label>
                  <Input id="rule-name" {...form.register('name')} data-testid="rule-name-input" />
                  {form.formState.errors.name && (
                    <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rule-priority">Priority (1 = highest)</Label>
                  <Input
                    id="rule-priority"
                    type="number"
                    min={1}
                    max={999}
                    {...form.register('priority', { valueAsNumber: true })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Target Instagram Accounts</Label>
                <div className="flex flex-wrap gap-3">
                  {accounts.map((acc) => {
                    const disabledForComment =
                      watched.trigger === 'comment_keyword' && !acc.capabilities.supportsCommentToDm;
                    return (
                      <Tooltip key={acc.id}>
                        <TooltipTrigger asChild>
                          <label
                            className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs ${
                              disabledForComment ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                            }`}
                          >
                            <Checkbox
                              checked={(watched.accountIds ?? []).includes(acc.id)}
                              disabled={disabledForComment}
                              onCheckedChange={() => toggleAccount(acc.id)}
                            />
                            <span>{acc.handle}</span>
                          </label>
                        </TooltipTrigger>
                        {disabledForComment && (
                          <TooltipContent>
                            Account {acc.handle} does not support Comment-to-DM.
                          </TooltipContent>
                        )}
                      </Tooltip>
                    );
                  })}
                </div>
                {form.formState.errors.accountIds && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.accountIds.message}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">2. Trigger &amp; Conditions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Trigger</Label>
                  <Select
                    value={watched.trigger}
                    onValueChange={(v) => form.setValue('trigger', v as RuleTriggerType)}
                  >
                    <SelectTrigger data-testid="rule-trigger-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="incoming_dm">Incoming DM</SelectItem>
                      <SelectItem value="first_incoming_message">First Incoming Message</SelectItem>
                      <SelectItem value="faq_match">FAQ Match</SelectItem>
                      <SelectItem value="comment_keyword">Comment Containing Keyword (Comment-to-DM)</SelectItem>
                      <SelectItem value="fallback">Fallback (No Rule Matched)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Condition Match Mode</Label>
                  <Select
                    value={watched.conditions?.[0]?.type ?? 'contains_keyword'}
                    onValueChange={(v) =>
                      form.setValue('conditions.0.type', v as RuleConditionType)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="contains_keyword">Contains Keyword</SelectItem>
                      <SelectItem value="exact_keyword">Exact Keyword</SelectItem>
                      <SelectItem value="faq_match">FAQ Match</SelectItem>
                      <SelectItem value="any_message">Any Message</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {watched.conditions?.[0]?.type !== 'any_message' && (
                <div className="space-y-2">
                  <Label>Keywords</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {keywords.map((kw) => (
                      <Badge key={kw} variant="secondary" className="gap-1">
                        <span>{kw}</span>
                        <button type="button" onClick={() => removeKeyword(kw)} aria-label={`Remove ${kw}`}>
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={keywordInput}
                      onChange={(e) => setKeywordInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addKeyword();
                        }
                      }}
                      placeholder="Add keyword and press Enter..."
                      data-testid="rule-keyword-input"
                    />
                    <Button type="button" variant="outline" onClick={addKeyword} data-testid="add-keyword-btn">
                      Add
                    </Button>
                  </div>
                  {overlappingRules.length > 0 && (
                    <p className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Overlapping keywords with: {overlappingRules.map((r) => r.name).join(', ')}
                    </p>
                  )}
                </div>
              )}

              {/* Comment-to-DM Configuration */}
              {watched.trigger === 'comment_keyword' && (
                <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
                  <div className="flex items-start gap-2 rounded-md border border-sky-500/30 bg-sky-500/10 p-2.5 text-xs text-sky-800 dark:text-sky-200">
                    <Info className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <strong>Meta Private Replies Constraints:</strong> Limited to 1 private DM per
                      comment within 7 days. May land in the Requests folder. Follow-up messages are
                      only permitted after the user replies (opening a 24h window).
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Post Scope</Label>
                    <Select
                      value={watched.commentToDm?.scope ?? 'all_posts'}
                      onValueChange={(v) =>
                        form.setValue('commentToDm.scope', v as 'all_posts' | 'specific_media')
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all_posts">All Posts &amp; Reels</SelectItem>
                        <SelectItem value="specific_media">Specific Media IDs</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Private Reply DM Message</Label>
                    <Textarea
                      {...form.register('commentToDm.privateReplyMessage')}
                      placeholder="Hey {{contact.firstName}}! Here is the link..."
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <Checkbox
                      checked={Boolean(watched.commentToDm?.publicCommentReplyEnabled)}
                      onCheckedChange={(c) =>
                        form.setValue('commentToDm.publicCommentReplyEnabled', Boolean(c))
                      }
                    />
                    <span>
                      Also post a public comment reply (PROPOSED / subject to platform support)
                    </span>
                  </label>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">3. Actions &amp; Approval</CardTitle>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => appendAction({ type: 'add_tag', tagName: '' })}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Action
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {actionFields.map((field, idx) => {
                const actionType = watched.actions?.[idx]?.type;
                const template = watched.actions?.[idx]?.replyTemplate ?? '';
                return (
                  <div key={field.id} className="rounded-lg border p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Select
                        value={actionType}
                        onValueChange={(v) =>
                          form.setValue(`actions.${idx}.type`, v as RuleActionType)
                        }
                      >
                        <SelectTrigger className="w-64">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="send_predefined_reply">Send Predefined Reply</SelectItem>
                          <SelectItem value="generate_ai_reply">Generate AI Reply</SelectItem>
                          <SelectItem value="request_human_approval">Request Human Approval</SelectItem>
                          <SelectItem value="assign_manual">Assign to Manual Handling</SelectItem>
                          <SelectItem value="add_tag">Add Customer Tag</SelectItem>
                        </SelectContent>
                      </Select>
                      {actionFields.length > 1 && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => removeAction(idx)}
                          aria-label="Remove action"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>

                    {actionType === 'send_predefined_reply' && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>Variables: {'{{contact.firstName}}'}, {'{{business.name}}'}</span>
                          <span>{template.length}/1000</span>
                        </div>
                        <Textarea
                          {...form.register(`actions.${idx}.replyTemplate`)}
                          placeholder="Hi {{contact.firstName}}! ..."
                          data-testid="rule-reply-textarea"
                        />
                      </div>
                    )}

                    {actionType === 'add_tag' && (
                      <Input
                        {...form.register(`actions.${idx}.tagName`)}
                        placeholder="Tag name (e.g. pricing-lead)"
                      />
                    )}
                  </div>
                );
              })}

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <div className="text-sm font-medium">Require Human Approval</div>
                  <div className="text-xs text-muted-foreground">
                    Queue outbound reply in Approvals instead of sending immediately.
                  </div>
                </div>
                <Switch
                  checked={watched.requiresApproval}
                  onCheckedChange={(c) => form.setValue('requiresApproval', c)}
                />
              </div>

              {hasAiActionWithoutApproval && (
                <div className="flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    Warning: AI reply action is enabled with Human Approval OFF. Replies will send
                    automatically where permitted.
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={saveMutation.isPending} data-testid="save-rule-btn">
              Save &amp; Enable
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saveMutation.isPending}
              onClick={form.handleSubmit((vals) =>
                saveMutation.mutate({ ...vals, isDraft: true, enabled: false }),
              )}
            >
              Save as Draft
            </Button>
          </div>
        </form>

        {/* Right: Simulated Rule Tester */}
        <Card className="h-fit">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-1.5">
                <FlaskConical className="h-4 w-4 text-amber-500" />
                Test Rules
              </CardTitle>
              <Badge variant="warning" className="text-[10px]">
                Simulated
              </Badge>
            </div>
            <CardDescription>
              Simulates backend priority evaluation against active saved rules.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Account</Label>
              <Select value={testAccountId} onValueChange={setTestAccountId}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.handle}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Source</Label>
              <Select value={testSource} onValueChange={(v) => setTestSource(v as 'dm' | 'comment')}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dm">Incoming DM</SelectItem>
                  <SelectItem value="comment">Public Comment</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Sample Message</Label>
              <Textarea
                value={testSample}
                onChange={(e) => setTestSample(e.target.value)}
                className="min-h-[70px] text-xs"
                data-testid="rule-test-input"
              />
            </div>

            <Button
              type="button"
              className="w-full"
              size="sm"
              onClick={() => testMutation.mutate()}
              disabled={testMutation.isPending}
              data-testid="run-rule-test-btn"
            >
              <Play className="h-3.5 w-3.5" />
              Run Rule Test (Simulated)
            </Button>

            {testResult && (
              <div className="rounded-lg border bg-muted/40 p-3 space-y-2 text-xs" data-testid="rule-test-result">
                <div className="font-semibold">
                  Winning rule:{' '}
                  {testResult.winningRule ? testResult.winningRule.name : 'No rule matched'}
                </div>
                {testResult.renderedReply && (
                  <div className="rounded bg-background p-2 border">
                    {testResult.renderedReply}
                  </div>
                )}
                <div className="space-y-1">
                  {testResult.evaluations.map((ev) => (
                    <div key={ev.ruleId} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate">
                        #{ev.priority} {ev.ruleName}
                      </span>
                      <Badge variant={ev.matched ? 'success' : 'outline'} className="text-[10px]">
                        {ev.matched ? 'Match' : 'Skip'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

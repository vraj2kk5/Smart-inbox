import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Bot, Lock, Plus, Tag, X } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { formatRelativeTime } from '@/shared/utils/formatTime';
import { automationApi } from '@/services/api/automationApi';
import { queryKeys } from '@/services/api/queryClient';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { Switch } from '@/shared/ui/switch';
import { Separator } from '@/shared/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { AutomationModeBadge } from '@/features/automation/components/AutomationModeBadge';
import { resolveEffectiveAutomation } from '@/features/automation/utils/resolveEffectiveAutomation';
import { useInboxUiStore } from '../store/useInboxUiStore';
import { useAccounts, useConversation, usePatchConversation } from '../hooks/useInboxQueries';
import type { AutomationMode } from '@/types/smartInbox';

const SUGGESTED_TAGS = ['vip', 'pricing-lead', 'shipping', 'support', 'refund', 'influencer'];

export function ContactContextPanel() {
  const { t } = useTranslation('smartInbox');
  const { selectedConversationId, setMobileView } = useInboxUiStore();
  const { data: conversation } = useConversation(selectedConversationId);
  const { data: accounts = [] } = useAccounts();
  const patchConv = usePatchConversation();

  const { data: settings } = useQuery({
    queryKey: queryKeys.automationSettings,
    queryFn: () => automationApi.getSettings(),
  });

  const { data: logsData } = useQuery({
    queryKey: queryKeys.automationLogs({ conversationId: selectedConversationId }),
    queryFn: () => automationApi.getLogs({}),
    enabled: Boolean(selectedConversationId),
  });

  const [tagInput, setTagInput] = useState('');
  const [notesDraft, setNotesDraft] = useState('');

  useEffect(() => {
    setNotesDraft(conversation?.notes ?? '');
  }, [conversation?.id, conversation?.notes]);

  // Debounced internal notes autosave
  useEffect(() => {
    if (!conversation || notesDraft === conversation.notes) return;
    const timer = setTimeout(() => {
      patchConv.mutate({ id: conversation.id, input: { notes: notesDraft } });
    }, 600);
    return () => clearTimeout(timer);
  }, [notesDraft, conversation, patchConv]);

  if (!conversation) return null;

  const account = accounts.find((a) => a.id === conversation.accountId);
  const effectiveInfo = settings
    ? resolveEffectiveAutomation({
        settings,
        account,
        conversationOverride: conversation.automation.overrideMode ?? null,
        pausedByHuman: conversation.automation.paused,
      })
    : null;

  const convLogs = (logsData?.items ?? []).filter(
    (l) => l.conversationId === conversation.id,
  );

  const handleAddTag = (raw: string) => {
    const clean = raw.trim().toLowerCase();
    if (!clean || conversation.tags.includes(clean)) return;
    patchConv.mutate({
      id: conversation.id,
      input: { tags: [...conversation.tags, clean] },
    });
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    patchConv.mutate({
      id: conversation.id,
      input: { tags: conversation.tags.filter((tg) => tg !== tag) },
    });
  };

  const matchingSuggestions = SUGGESTED_TAGS.filter(
    (tg) =>
      !conversation.tags.includes(tg) &&
      (!tagInput.trim() || tg.includes(tagInput.trim().toLowerCase())),
  );

  return (
    <aside
      aria-label={t('inbox.context.customerInfo')}
      className="flex h-full flex-col overflow-y-auto border-l bg-card p-4 space-y-5"
      data-testid="contact-context-panel"
    >
      <div className="flex items-center justify-between xl:hidden">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMobileView('chat')}
          className="gap-1.5"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to chat</span>
        </Button>
      </div>

      {/* Customer Info */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t('inbox.context.customerInfo')}
        </h3>
        <div className="rounded-lg border bg-background p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sm">{conversation.contact.displayName}</span>
            <Badge variant="outline" className="text-[10px] capitalize">
              {conversation.folder}
            </Badge>
          </div>
          <div className="text-xs text-muted-foreground">{conversation.contact.handle}</div>
          {conversation.contact.followerCount !== undefined && (
            <div className="text-xs text-muted-foreground">
              {conversation.contact.followerCount.toLocaleString()} followers
            </div>
          )}
        </div>
      </div>

      {/* Tags */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Tag className="h-3.5 w-3.5" />
          {t('inbox.context.tags')}
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {conversation.tags.map((tag) => (
            <Badge key={tag} variant="secondary" className="gap-1">
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => handleRemoveTag(tag)}
                aria-label={`Remove tag ${tag}`}
                className="hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
        <div className="flex gap-1.5">
          <Input
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddTag(tagInput);
              }
            }}
            placeholder={t('inbox.context.addTag')}
            className="h-8 text-xs"
          />
          <Button
            size="icon"
            variant="outline"
            className="h-8 w-8 shrink-0"
            onClick={() => handleAddTag(tagInput)}
            aria-label="Add tag"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>
        {matchingSuggestions.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {matchingSuggestions.slice(0, 4).map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => handleAddTag(sug)}
                className="rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              >
                + {sug}
              </button>
            ))}
          </div>
        )}
      </div>

      <Separator />

      {/* Internal Notes */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('inbox.context.internalNotes')}
          </h3>
          <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400">
            <Lock className="h-2.5 w-2.5" />
            Internal only
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground">
          {t('inbox.context.internalOnlyNotice')}
        </p>
        <Textarea
          value={notesDraft}
          onChange={(e) => setNotesDraft(e.target.value)}
          placeholder={t('inbox.context.notesPlaceholder')}
          className="min-h-[84px] text-xs"
          aria-label={t('inbox.context.internalNotes')}
        />
      </div>

      <Separator />

      {/* Automation Control */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Bot className="h-3.5 w-3.5" />
          {t('inbox.context.automationControl')}
        </h3>

        <div className="rounded-lg border bg-background p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Effective mode</span>
            <AutomationModeBadge mode={conversation.automation.effectiveMode} />
          </div>

          <div className="text-[11px] text-muted-foreground">
            <span className="font-medium text-foreground">{t('inbox.context.whyThisMode')}: </span>
            {effectiveInfo?.explanation ?? conversation.automation.source}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium">Conversation Override</label>
            <Select
              value={conversation.automation.overrideMode ?? 'inherit'}
              onValueChange={(val) => {
                if (val === 'AI_AUTO' && !settings?.global.aiAutoConfirmed) {
                  toast.warning(
                    'Enable the "AI Auto Reply Safety Confirmation" checkbox in Settings first, otherwise it falls back to Smart Reply.',
                  );
                }
                patchConv.mutate({
                  id: conversation.id,
                  input: {
                    automationOverride: val === 'inherit' ? null : (val as AutomationMode),
                  },
                });
              }}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="inherit">Inherit from account</SelectItem>
                <SelectItem value="MANUAL">{t('modes.MANUAL.label')}</SelectItem>
                <SelectItem value="SMART_REPLY">{t('modes.SMART_REPLY.label')}</SelectItem>
                <SelectItem value="RULE_BASED">{t('modes.RULE_BASED.label')}</SelectItem>
                <SelectItem value="AI_AUTO">{t('modes.AI_AUTO.label')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs">Pause automation</span>
            <Switch
              checked={conversation.automation.paused}
              onCheckedChange={(checked) =>
                patchConv.mutate({
                  id: conversation.id,
                  input: { automationPaused: checked },
                })
              }
              aria-label={t('inbox.pauseAutomation')}
            />
          </div>
        </div>
      </div>

      {/* Recent Automation Activity */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t('inbox.context.recentActivity')}
        </h3>
        {convLogs.length === 0 ? (
          <p className="text-xs text-muted-foreground">No automation runs for this thread yet.</p>
        ) : (
          <div className="space-y-2">
            {convLogs.map((log) => (
              <div key={log.id} className="rounded-md border bg-background p-2 text-xs space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-medium truncate">{log.ruleName}</span>
                  <Badge
                    variant={
                      log.status === 'success'
                        ? 'success'
                        : log.status === 'failed'
                          ? 'destructive'
                          : 'warning'
                    }
                    className={cn('text-[10px] px-1.5 py-0')}
                  >
                    {log.status}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground">{log.actionSummary}</p>
                <span className="text-[10px] text-muted-foreground">
                  {formatRelativeTime(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

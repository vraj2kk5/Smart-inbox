import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  Bot,
  Check,
  CheckCheck,
  Clock,
  FlaskConical,
  Hand,
  Info,
  Loader2,
  Paperclip,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  User,
  Workflow,
  X,
} from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import {
  formatDaySeparator,
  formatMessageTime,
  formatRemainingTime,
} from '@/shared/utils/formatTime';
import { API_MODE } from '@/services/api/apiClient';
import { mockAgents } from '@/services/mock/mockDb';
import { simulateIncomingCustomerDm } from '@/services/mock/mockIncomingSimulator';
import { approvalsApi } from '@/services/api/approvalsApi';
import { queryKeys } from '@/services/api/queryClient';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { Skeleton } from '@/shared/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { AutomationModeBadge } from '@/features/automation/components/AutomationModeBadge';
import { SmartReplyPanel } from '@/features/smart-reply/components/SmartReplyPanel';
import { useInboxUiStore } from '../store/useInboxUiStore';
import {
  useAccounts,
  useConversation,
  useMessagesInfinite,
  usePatchConversation,
  useSendMessage,
} from '../hooks/useInboxQueries';
import type { Message, MessageAttachment } from '@/types/smartInbox';

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME_PREFIXES = ['image/', 'video/', 'application/pdf'];

export function ChatThreadPanel() {
  const { t } = useTranslation('smartInbox');
  const qc = useQueryClient();
  const {
    selectedConversationId,
    composerDrafts,
    setComposerDraft,
    clearComposerDraft,
    smartReplyOpen,
    setSmartReplyOpen,
    setMobileView,
  } = useInboxUiStore();

  const { data: accounts = [] } = useAccounts();
  const { data: conversation, isLoading: convLoading } = useConversation(selectedConversationId);
  const {
    data: msgPages,
    isLoading: msgsLoading,
    fetchPreviousPage,
    hasPreviousPage,
    isFetchingPreviousPage,
  } = useMessagesInfinite(selectedConversationId);

  const patchConv = usePatchConversation();
  const sendMsg = useSendMessage(selectedConversationId ?? '');

  const { data: pendingApprovals = [] } = useQuery({
    queryKey: queryKeys.approvals('pending'),
    queryFn: () => approvalsApi.list('pending'),
  });

  const decideApproval = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approved' | 'rejected' }) =>
      approvalsApi.decide(id, { decision }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['approvals'] });
      void qc.invalidateQueries({ queryKey: queryKeys.messages(selectedConversationId ?? '') });
      toast.success('Approval decision recorded');
    },
  });

  const [useHumanAgentTag, setUseHumanAgentTag] = useState(false);
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [hasNewUnreadBelow, setHasNewUnreadBelow] = useState(false);
  const [simBarOpen, setSimBarOpen] = useState(false);
  const [simCustomerText, setSimCustomerText] = useState('Hi! How much is the Hydra-Barrier Serum?');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const simulateIncomingMutation = useMutation({
    mutationFn: (text: string) => simulateIncomingCustomerDm(selectedConversationId!, text),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: queryKeys.messages(selectedConversationId ?? '') });
      void qc.invalidateQueries({ queryKey: queryKeys.conversation(selectedConversationId ?? '') });
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      void qc.invalidateQueries({ queryKey: ['approvals'] });
      void qc.invalidateQueries({ queryKey: ['automation'] });
      if (res.outcome === 'smart_reply_ready') {
        setSmartReplyOpen(true);
      }
      toast.info(res.detail);
      setSimBarOpen(false);
    },
  });

  const messages = useMemo<Message[]>(() => {
    if (!msgPages) return [];
    // pages are ordered oldest -> newest when prepending previous pages
    return msgPages.pages.flatMap((p) => p.items);
  }, [msgPages]);

  const lastInboundMessage = useMemo(
    () => [...messages].reverse().find((m) => m.direction === 'inbound'),
    [messages],
  );

  const account = useMemo(
    () => accounts.find((a) => a.id === conversation?.accountId),
    [accounts, conversation?.accountId],
  );

  const inlineApproval = useMemo(
    () => pendingApprovals.find((a) => a.conversationId === selectedConversationId),
    [pendingApprovals, selectedConversationId],
  );

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => 84,
    overscan: 8,
  });

  // Auto-scroll to bottom on conversation change or new message when already at bottom
  const prevMsgCountRef = useRef(0);
  useEffect(() => {
    setUseHumanAgentTag(false);
    setAttachments([]);
    prevMsgCountRef.current = 0;
    setIsAtBottom(true);
    setHasNewUnreadBelow(false);
  }, [selectedConversationId]);

  useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      if (isAtBottom && messages.length > 0) {
        requestAnimationFrame(() => {
          virtualizer.scrollToIndex(messages.length - 1, { align: 'end' });
        });
      } else if (prevMsgCountRef.current > 0) {
        setHasNewUnreadBelow(true);
      }
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length, isAtBottom, virtualizer]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const atBottom = distanceFromBottom < 80;
    setIsAtBottom(atBottom);
    if (atBottom) setHasNewUnreadBelow(false);
  };

  const handleLoadOlder = async () => {
    const el = scrollContainerRef.current;
    const prevHeight = el?.scrollHeight ?? 0;
    await fetchPreviousPage();
    requestAnimationFrame(() => {
      if (el) {
        el.scrollTop += el.scrollHeight - prevHeight;
      }
    });
  };

  if (!selectedConversationId) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-sm text-muted-foreground">
        {t('inbox.selectConversation')}
      </div>
    );
  }

  if (convLoading || !conversation) {
    return (
      <div className="flex h-full flex-col p-4 space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="flex-1 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  const draft = composerDrafts[selectedConversationId] ?? '';
  const windowState = conversation.messagingWindow.state;
  const canUseHumanAgent = Boolean(account?.capabilities.humanAgentTag);
  const composerBlocked =
    windowState === 'closed' || (windowState === 'human_agent_only' && !useHumanAgentTag);

  const handleSend = (overrideText?: string, senderType: 'HUMAN' | 'AI' = 'HUMAN') => {
    const text = (overrideText ?? draft).trim();
    if (!text || composerBlocked) return;

    sendMsg.mutate(
      {
        content: text,
        attachments: attachments.length > 0 ? attachments : undefined,
        useHumanAgentTag: windowState === 'human_agent_only' ? useHumanAgentTag : false,
        senderType,
        approvedBy: senderType === 'AI' ? 'Alex Morgan (You)' : undefined,
      },
      {
        onSuccess: () => {
          setAttachments([]);
          if (!overrideText) {
            clearComposerDraft(selectedConversationId);
          }
        },
      },
    );
  };

  const handleRetryMessage = (msg: Message) => {
    sendMsg.mutate({
      content: msg.content,
      attachments: msg.attachments,
      useHumanAgentTag: msg.automation?.isHumanAgentTag,
      senderType: msg.senderType === 'AI' ? 'AI' : 'HUMAN',
    });
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_MIME_PREFIXES.some((p) => file.type.startsWith(p))) {
      toast.error('Unsupported file type. Use image, video, or PDF.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error('File exceeds 8 MB limit.');
      return;
    }
    const type: MessageAttachment['type'] = file.type.startsWith('image/')
      ? 'image'
      : file.type.startsWith('video/')
        ? 'video'
        : 'file';
    setAttachments((prev) => [
      ...prev,
      {
        id: `att-${Date.now()}`,
        type,
        name: file.name,
        sizeBytes: file.size,
        mimeType: file.type,
        previewUrl: URL.createObjectURL(file),
        simulated: true,
      },
    ]);
  };

  return (
    <section
      aria-label="Chat thread"
      className="flex h-full flex-col bg-background min-w-0"
      data-testid="chat-thread-panel"
    >
      {/* Conversation Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-card px-4 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMobileView('list')}
            aria-label="Back to conversations"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-semibold">
                {conversation.contact.displayName}
              </h2>
              <span className="text-xs text-muted-foreground truncate">
                {conversation.contact.handle}
              </span>
              <AutomationModeBadge mode={conversation.automation.effectiveMode} compact />
            </div>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span>{account?.handle ?? conversation.accountId}</span>
              <span>·</span>
              {windowState === 'open' ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <Clock className="h-3 w-3" />
                  {t('inbox.window.open', {
                    time: formatRemainingTime(conversation.messagingWindow.expiresAt),
                  })}
                </span>
              ) : windowState === 'human_agent_only' ? (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  <Clock className="h-3 w-3" />
                  24h window closed · Human Agent 7d available
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-destructive">
                  <AlertCircle className="h-3 w-3" />
                  {t('inbox.window.closed')}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Select
            value={conversation.assigneeId ?? 'unassigned'}
            onValueChange={(val) =>
              patchConv.mutate({
                id: conversation.id,
                input: { assigneeId: val === 'unassigned' ? null : val },
              })
            }
          >
            <SelectTrigger className="h-8 w-36 text-xs" aria-label="Assign conversation">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unassigned">{t('inbox.filters.unassigned')}</SelectItem>
              {mockAgents.map((ag) => (
                <SelectItem key={ag.id} value={ag.id}>
                  {ag.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            size="sm"
            variant={conversation.automation.paused ? 'default' : 'outline'}
            className="h-8 text-xs"
            onClick={() =>
              patchConv.mutate({
                id: conversation.id,
                input: { automationPaused: !conversation.automation.paused },
              })
            }
            data-testid="handoff-pause-btn"
          >
            {conversation.automation.paused ? (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>{t('inbox.resumeAutomation')}</span>
              </>
            ) : (
              <>
                <Hand className="h-3.5 w-3.5" />
                <span>{t('inbox.handOffToHuman')}</span>
              </>
            )}
          </Button>

          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs"
            onClick={() =>
              patchConv.mutate({
                id: conversation.id,
                input: {
                  status: conversation.status === 'open' ? 'resolved' : 'open',
                },
              })
            }
            data-testid="resolve-toggle-btn"
          >
            {conversation.status === 'open' ? t('inbox.resolve') : t('inbox.reopen')}
          </Button>

          <Button
            size="sm"
            variant="ghost"
            className="h-8 text-xs xl:hidden"
            onClick={() => setMobileView('context')}
            aria-label="Open customer details"
          >
            <Info className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {conversation.automation.paused && (
        <div className="flex items-center justify-between bg-amber-500/10 border-b border-amber-500/30 px-4 py-1.5 text-xs text-amber-800 dark:text-amber-200">
          <span>{t('inbox.automationPausedBanner')}</span>
        </div>
      )}

      {/* Messages Area */}
      <div className="relative flex-1 min-h-0">
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="h-full overflow-y-auto px-4 py-3"
          aria-live="polite"
        >
          {hasPreviousPage && (
            <div className="mb-3 flex justify-center">
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleLoadOlder()}
                disabled={isFetchingPreviousPage}
                data-testid="load-older-btn"
              >
                {isFetchingPreviousPage && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t('inbox.loadOlder')}</span>
              </Button>
            </div>
          )}

          {msgsLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-2/3" />
              <Skeleton className="h-12 w-1/2 ml-auto" />
              <Skeleton className="h-12 w-2/3" />
            </div>
          ) : (
            <div
              style={{
                height: `${virtualizer.getTotalSize()}px`,
                width: '100%',
                position: 'relative',
              }}
            >
              {virtualizer.getVirtualItems().map((row) => {
                const msg = messages[row.index];
                const prev = row.index > 0 ? messages[row.index - 1] : null;
                const showDay =
                  !prev ||
                  new Date(prev.createdAt).toDateString() !==
                    new Date(msg.createdAt).toDateString();
                const isOutbound = msg.direction === 'outbound';

                return (
                  <div
                    key={msg.id}
                    data-index={row.index}
                    ref={virtualizer.measureElement}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      transform: `translateY(${row.start}px)`,
                    }}
                    className="pb-3"
                  >
                    {showDay && (
                      <div className="my-2 flex justify-center">
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] text-muted-foreground">
                          {formatDaySeparator(msg.createdAt)}
                        </span>
                      </div>
                    )}

                    <div
                      className={cn(
                        'flex flex-col max-w-[78%] space-y-1',
                        isOutbound ? 'ml-auto items-end' : 'mr-auto items-start',
                      )}
                    >
                      {/* Sender Type Badge */}
                      {isOutbound && (
                        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                          {msg.senderType === 'HUMAN' && (
                            <span className="inline-flex items-center gap-1">
                              <User className="h-2.5 w-2.5" />
                              {t('inbox.senderType.HUMAN')}
                            </span>
                          )}
                          {msg.senderType === 'RULE' && (
                            <Badge variant="purple" className="px-1.5 py-0 text-[10px] gap-1">
                              <Workflow className="h-2.5 w-2.5" />
                              {msg.automation?.ruleName ?? t('inbox.senderType.RULE')}
                            </Badge>
                          )}
                          {msg.senderType === 'AI' && (
                            <Badge variant="info" className="px-1.5 py-0 text-[10px] gap-1">
                              <Bot className="h-2.5 w-2.5" />
                              {t('inbox.senderType.AI')}
                              {msg.automation?.approvedBy &&
                                ` · approved by ${msg.automation.approvedBy}`}
                            </Badge>
                          )}
                          {msg.automation?.isHumanAgentTag && (
                            <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                              HUMAN_AGENT
                            </Badge>
                          )}
                        </div>
                      )}

                      {/* Plain-text Message Bubble (XSS safe) */}
                      <div
                        className={cn(
                          'rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap break-words',
                          isOutbound
                            ? 'bg-primary text-primary-foreground rounded-br-xs'
                            : 'bg-muted text-foreground rounded-bl-xs',
                          msg.status === 'failed' && 'border border-destructive bg-destructive/15 text-foreground',
                        )}
                      >
                        {msg.content}
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {msg.attachments.map((att) =>
                              att.previewUrl ? (
                                <a
                                  key={att.id}
                                  href={att.previewUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded bg-black/20 hover:bg-black/30 px-2 py-0.5 text-xs underline underline-offset-2 transition-colors"
                                >
                                  <Paperclip className="h-3 w-3" />
                                  {att.name}
                                </a>
                              ) : (
                                <span
                                  key={att.id}
                                  className="inline-flex items-center gap-1 rounded bg-black/15 px-2 py-0.5 text-xs"
                                >
                                  <Paperclip className="h-3 w-3" />
                                  {att.name}
                                </span>
                              ),
                            )}
                          </div>
                        )}
                      </div>

                      {/* Timestamp & Delivery Status */}
                      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                        <span>{formatMessageTime(msg.createdAt)}</span>
                        {isOutbound && (
                          <>
                            {msg.status === 'queued' && <Clock className="h-3 w-3" />}
                            {msg.status === 'sent' && <Check className="h-3 w-3" />}
                            {(msg.status === 'delivered' || msg.status === 'read') && (
                              <CheckCheck
                                className={cn(
                                  'h-3 w-3',
                                  msg.status === 'read' && 'text-sky-500',
                                )}
                              />
                            )}
                            {msg.status === 'failed' && (
                              <button
                                type="button"
                                onClick={() => handleRetryMessage(msg)}
                                className="inline-flex items-center gap-1 text-destructive hover:underline font-medium"
                                data-testid="retry-send-btn"
                              >
                                <RotateCcw className="h-3 w-3" />
                                {t('inbox.composer.failedRetry')}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Inline Approval Card when pending */}
          {inlineApproval && (
            <div
              className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-2"
              data-testid="inline-approval-card"
            >
              <div className="flex items-center justify-between text-xs font-medium">
                <span>
                  Pending Approval ({inlineApproval.source === 'ai' ? 'AI Draft' : inlineApproval.ruleName})
                </span>
                <Badge variant="warning" className="text-[10px]">
                  {t('approvals.expiresIn', {
                    time: formatRemainingTime(inlineApproval.expiresAt),
                  })}
                </Badge>
              </div>
              <p className="text-xs bg-background rounded p-2 border whitespace-pre-wrap">
                {inlineApproval.proposedReply}
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() =>
                    decideApproval.mutate({ id: inlineApproval.id, decision: 'approved' })
                  }
                >
                  {t('approvals.approveAndSend')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() =>
                    decideApproval.mutate({ id: inlineApproval.id, decision: 'rejected' })
                  }
                >
                  {t('approvals.reject')}
                </Button>
              </div>
            </div>
          )}
        </div>

        {hasNewUnreadBelow && (
          <Button
            size="sm"
            className="absolute bottom-3 left-1/2 -translate-x-1/2 shadow-md"
            onClick={() => {
              virtualizer.scrollToIndex(messages.length - 1, { align: 'end' });
              setHasNewUnreadBelow(false);
              setIsAtBottom(true);
            }}
          >
            <ArrowDown className="h-3.5 w-3.5" />
            <span>{t('inbox.newMessagesJump')}</span>
          </Button>
        )}
      </div>

      {/* Smart Reply Drawer (Phase 4) */}
      {smartReplyOpen && (
        <SmartReplyPanel
          conversationId={conversation.id}
          lastInboundMessageId={lastInboundMessage?.id}
          disabledSend={composerBlocked || sendMsg.isPending}
          onUseInComposer={(text) => {
            setComposerDraft(conversation.id, text);
            setSmartReplyOpen(false);
          }}
          onApproveAndSend={(text) => {
            handleSend(text, 'AI');
            setSmartReplyOpen(false);
          }}
          onClose={() => setSmartReplyOpen(false)}
        />
      )}

      {/* Composer */}
      <div className="border-t bg-card p-3 space-y-2">
        {windowState !== 'open' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/50 px-3 py-2 text-xs">
            <span className="text-muted-foreground">
              {windowState === 'closed'
                ? '7-day Meta API window has expired. Instagram blocks all API replies (even manual admin messages) after 7 days — reply directly in Instagram / Meta Business Suite if needed.'
                : t('inbox.window.closedExplanation')}
            </span>
            {windowState === 'human_agent_only' && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useHumanAgentTag}
                      disabled={!canUseHumanAgent}
                      onChange={(e) => setUseHumanAgentTag(e.target.checked)}
                    />
                    <span className={!canUseHumanAgent ? 'opacity-50' : ''}>
                      {t('inbox.window.humanAgentAvailable')}
                    </span>
                  </label>
                </TooltipTrigger>
                {!canUseHumanAgent && (
                  <TooltipContent>
                    This account does not have Meta Human Agent tag approval.
                  </TooltipContent>
                )}
              </Tooltip>
            )}
          </div>
        )}

        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {attachments.map((att) => (
              <Badge key={att.id} variant="secondary" className="gap-1.5">
                <Paperclip className="h-3 w-3" />
                <span>{att.name} (Simulated)</span>
                <button
                  type="button"
                  onClick={() => setAttachments((p) => p.filter((a) => a.id !== att.id))}
                  aria-label="Remove attachment"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}

        <Textarea
          value={draft}
          onChange={(e) => setComposerDraft(conversation.id, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          disabled={composerBlocked}
          placeholder={
            composerBlocked ? t('inbox.window.closed') : t('inbox.composer.placeholder')
          }
          className="min-h-[64px] resize-none"
          aria-label="Reply message"
          data-testid="message-composer"
        />

        {API_MODE === 'mock' && simBarOpen && (
          <div className="flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-2">
            <Input
              value={simCustomerText}
              onChange={(e) => setSimCustomerText(e.target.value)}
              placeholder="Type a simulated incoming customer DM..."
              className="h-8 text-xs bg-background"
              data-testid="simulate-dm-input"
            />
            <Button
              type="button"
              size="sm"
              className="h-8 text-xs shrink-0"
              disabled={!simCustomerText.trim() || simulateIncomingMutation.isPending}
              onClick={() => simulateIncomingMutation.mutate(simCustomerText)}
              data-testid="simulate-dm-send-btn"
            >
              {simulateIncomingMutation.isPending ? 'Running...' : 'Receive DM (Simulated)'}
            </Button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*,application/pdf"
              className="hidden"
              onChange={handleFilePick}
            />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!account?.capabilities.supportsAttachments || composerBlocked}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t('inbox.composer.attachSimulated')}</span>
                </Button>
              </TooltipTrigger>
              {!account?.capabilities.supportsAttachments && (
                <TooltipContent>
                  Attachments are not supported on {account?.handle ?? 'this account'}.
                </TooltipContent>
              )}
            </Tooltip>

            <Button
              type="button"
              size="sm"
              variant={smartReplyOpen ? 'secondary' : 'outline'}
              onClick={() => setSmartReplyOpen(!smartReplyOpen)}
              data-testid="toggle-smart-reply-btn"
            >
              <Sparkles className="h-3.5 w-3.5 text-sky-500" />
              <span>{t('inbox.composer.aiSmartReply')}</span>
            </Button>

            {API_MODE === 'mock' && (
              <Button
                type="button"
                size="sm"
                variant={simBarOpen ? 'secondary' : 'outline'}
                onClick={() => setSimBarOpen(!simBarOpen)}
                data-testid="toggle-simulate-dm-btn"
              >
                <FlaskConical className="h-3.5 w-3.5 text-amber-500" />
                <span className="hidden sm:inline">Simulate Customer DM</span>
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {draft && (
              <span className="text-[11px] text-muted-foreground">
                {t('inbox.composer.draftSaved')}
              </span>
            )}
            <Button
              type="button"
              size="sm"
              disabled={composerBlocked || !draft.trim() || sendMsg.isPending}
              onClick={() => handleSend()}
              data-testid="send-message-btn"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{t('inbox.composer.send')}</span>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

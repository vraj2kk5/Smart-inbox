import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  RefreshCw,
  Send,
  Sparkles,
  ThumbsDown,
  X,
} from 'lucide-react';
import { smartReplyApi } from '@/services/api/smartReplyApi';
import { queryKeys } from '@/services/api/queryClient';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { Skeleton } from '@/shared/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import type {
  ApiError,
  SmartReplyResponse,
  SmartReplySuggestion,
  SmartReplyTone,
} from '@/types/smartInbox';

interface SmartReplyPanelProps {
  conversationId: string;
  lastInboundMessageId?: string;
  disabledSend?: boolean;
  onUseInComposer: (text: string) => void;
  onApproveAndSend: (text: string) => void;
  onClose: () => void;
}

export function SmartReplyPanel({
  conversationId,
  lastInboundMessageId,
  disabledSend,
  onUseInComposer,
  onApproveAndSend,
  onClose,
}: SmartReplyPanelProps) {
  const { t } = useTranslation('smartInbox');
  const qc = useQueryClient();

  const [tone, setTone] = useState<SmartReplyTone>('friendly');
  const [language, setLanguage] = useState('en');
  const [kbEnabled, setKbEnabled] = useState(true);
  const [suggestions, setSuggestions] = useState<SmartReplySuggestion[]>([]);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [editedTexts, setEditedTexts] = useState<Record<string, string>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [generatedForMsgId, setGeneratedForMsgId] = useState<string | undefined>(undefined);

  // Reset local state when conversation changes
  const prevConvRef = useRef(conversationId);
  useEffect(() => {
    if (prevConvRef.current !== conversationId) {
      prevConvRef.current = conversationId;
      setSuggestions([]);
      setRequestId(null);
      setEditedTexts({});
      setRejectingId(null);
      setGeneratedForMsgId(undefined);
    }
  }, [conversationId]);

  const generateMutation = useMutation({
    mutationFn: () =>
      smartReplyApi.generate(conversationId, {
        tone,
        language,
        knowledgeBaseEnabled: kbEnabled,
      }),
    onSuccess: (res: SmartReplyResponse) => {
      setRequestId(res.requestId);
      setSuggestions(res.suggestions);
      setGeneratedForMsgId(lastInboundMessageId);
      const map: Record<string, string> = {};
      res.suggestions.forEach((s) => {
        map[s.id] = s.text;
      });
      setEditedTexts(map);
      qc.setQueryData(queryKeys.smartReplies(conversationId), res);
    },
  });

  // Auto-generate suggestions when panel opens or conversation changes
  const autoGenConvRef = useRef<string | null>(null);
  useEffect(() => {
    if (autoGenConvRef.current !== conversationId) {
      autoGenConvRef.current = conversationId;
      generateMutation.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const feedbackMutation = useMutation({
    mutationFn: (payload: { suggestionId: string; action: 'approved' | 'rejected'; reason?: string }) =>
      smartReplyApi.sendFeedback(conversationId, requestId ?? 'req-local', payload),
  });

  const regenerateSingle = async (idx: number) => {
    try {
      const res = await smartReplyApi.generate(conversationId, {
        tone,
        language,
        knowledgeBaseEnabled: kbEnabled,
      });
      if (res.suggestions[idx]) {
        const replacement = res.suggestions[idx];
        setSuggestions((prev) => prev.map((s, i) => (i === idx ? replacement : s)));
        setEditedTexts((prev) => ({ ...prev, [replacement.id]: replacement.text }));
      }
    } catch (err) {
      toast.error((err as ApiError)?.message ?? 'Failed to regenerate suggestion');
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success(t('smartReply.copied'));
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error('Clipboard access denied');
    }
  };

  const handleReject = (id: string) => {
    feedbackMutation.mutate({ suggestionId: id, action: 'rejected', reason: rejectReason });
    setSuggestions((prev) => prev.filter((s) => s.id !== id));
    setRejectingId(null);
    setRejectReason('');
    toast.info('Suggestion feedback recorded');
  };

  const isStale =
    suggestions.length > 0 &&
    generatedForMsgId !== undefined &&
    lastInboundMessageId !== undefined &&
    generatedForMsgId !== lastInboundMessageId;

  return (
    <div
      className="border-t bg-muted/30 p-3 space-y-3 max-h-[340px] overflow-y-auto"
      data-testid="smart-reply-panel"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-sky-500" />
          <span className="text-sm font-semibold">{t('smartReply.title')}</span>
          <Badge variant="info" className="text-[10px]">
            AI-generated · {t('common.simulated')}
          </Badge>
          {kbEnabled && (
            <Badge variant="outline" className="text-[10px] gap-1">
              <BookOpen className="h-3 w-3" />
              {t('smartReply.usesKnowledgeBase')}
            </Badge>
          )}
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label={t('common.close')}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={tone} onValueChange={(v) => setTone(v as SmartReplyTone)}>
          <SelectTrigger className="h-8 w-36 text-xs" aria-label={t('smartReply.tone')} data-testid="smart-reply-tone">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="professional">{t('smartReply.tones.professional')}</SelectItem>
            <SelectItem value="friendly">{t('smartReply.tones.friendly')}</SelectItem>
            <SelectItem value="formal">{t('smartReply.tones.formal')}</SelectItem>
            <SelectItem value="conversational">{t('smartReply.tones.conversational')}</SelectItem>
          </SelectContent>
        </Select>

        <Select value={language} onValueChange={setLanguage}>
          <SelectTrigger className="h-8 w-32 text-xs" aria-label={t('smartReply.language')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="en">English</SelectItem>
            <SelectItem value="es">Spanish</SelectItem>
            <SelectItem value="fr">French</SelectItem>
            <SelectItem value="de">German</SelectItem>
          </SelectContent>
        </Select>

        <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={kbEnabled}
            onChange={(e) => setKbEnabled(e.target.checked)}
          />
          <span>Use KB</span>
        </label>

        <Button
          size="sm"
          onClick={() => generateMutation.mutate()}
          disabled={generateMutation.isPending}
          data-testid="smart-reply-generate"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${generateMutation.isPending ? 'animate-spin' : ''}`} />
          <span>
            {suggestions.length > 0 ? t('smartReply.regenerateAll') : t('smartReply.generate')}
          </span>
        </Button>
      </div>

      {disabledSend && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs text-destructive">
          Sending is disabled because the 24h messaging window is closed on this conversation.
          Select an open conversation (e.g., Maya Patel or Liam Kim) to send.
        </div>
      )}

      {isStale && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-200">
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {t('smartReply.staleWarning')}
          </span>
          <Button size="sm" variant="outline" className="h-6 text-xs" onClick={() => generateMutation.mutate()}>
            Refresh
          </Button>
        </div>
      )}

      {/* Content States */}
      {generateMutation.isPending ? (
        <div className="grid gap-2 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-lg border bg-card p-3 space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ))}
        </div>
      ) : generateMutation.isError ? (
        <div className="flex items-center justify-between rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs">
          <span>{(generateMutation.error as unknown as ApiError)?.message ?? 'Failed to generate suggestions.'}</span>
          <Button size="sm" variant="outline" onClick={() => generateMutation.mutate()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : suggestions.length === 0 ? (
        <p className="text-xs text-muted-foreground py-2">{t('smartReply.emptyState')}</p>
      ) : (
        <div className="grid gap-2.5 md:grid-cols-3">
          {suggestions.map((s, idx) => {
            const currentText = editedTexts[s.id] ?? s.text;
            return (
              <div
                key={s.id}
                className="flex flex-col justify-between rounded-lg border bg-card p-2.5 space-y-2"
                data-testid={`smart-reply-card-${idx}`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1 text-[11px] text-muted-foreground">
                    <span>Option {idx + 1} · {Math.round(s.confidence * 100)}%</span>
                    <button
                      type="button"
                      onClick={() => void regenerateSingle(idx)}
                      className="hover:text-foreground inline-flex items-center gap-1"
                      title={t('smartReply.regenerateOne')}
                    >
                      <RefreshCw className="h-3 w-3" />
                    </button>
                  </div>

                  <Textarea
                    value={currentText}
                    onChange={(e) =>
                      setEditedTexts((prev) => ({ ...prev, [s.id]: e.target.value }))
                    }
                    className="min-h-[68px] text-xs"
                    aria-label={`Edit suggestion ${idx + 1}`}
                  />

                  {s.kbSources.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {s.kbSources.map((src) => (
                        <Badge key={src.id} variant="outline" className="text-[10px] px-1.5 py-0">
                          KB: {src.title}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                {rejectingId === s.id ? (
                  <div className="space-y-1.5">
                    <Input
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder={t('smartReply.rejectPlaceholder')}
                      className="h-7 text-xs"
                    />
                    <div className="flex gap-1">
                      <Button size="sm" variant="destructive" className="h-7 text-xs flex-1" onClick={() => handleReject(s.id)}>
                        Submit
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setRejectingId(null)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-1">
                    <Button
                      size="sm"
                      className="h-7 text-xs flex-1"
                      disabled={disabledSend || !currentText.trim()}
                      onClick={() => {
                        feedbackMutation.mutate({ suggestionId: s.id, action: 'approved' });
                        onApproveAndSend(currentText);
                      }}
                      data-testid={`smart-reply-approve-${idx}`}
                    >
                      <Send className="h-3 w-3" />
                      <span>{t('smartReply.approveAndSend')}</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => onUseInComposer(currentText)}
                    >
                      {t('smartReply.useSuggestion')}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      onClick={() => void handleCopy(s.id, currentText)}
                      aria-label={t('smartReply.copy')}
                    >
                      {copiedId === s.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => setRejectingId(s.id)}
                      aria-label={t('smartReply.reject')}
                    >
                      <ThumbsDown className="h-3 w-3" />
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

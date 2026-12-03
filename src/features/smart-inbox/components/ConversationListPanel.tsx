import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useVirtualizer } from '@tanstack/react-virtual';
import { AlertCircle, Instagram, Loader2, Search, X } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { formatRelativeTime } from '@/shared/utils/formatTime';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Skeleton } from '@/shared/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { AutomationModeBadge } from '@/features/automation/components/AutomationModeBadge';
import { useInboxUiStore } from '../store/useInboxUiStore';
import { useAccounts, useConversationsInfinite, usePatchConversation } from '../hooks/useInboxQueries';

export function ConversationListPanel() {
  const { t } = useTranslation('smartInbox');
  const {
    selectedConversationId,
    setSelectedConversationId,
    filters,
    setFilter,
    resetFilters,
  } = useInboxUiStore();

  const debouncedSearch = useDebounce(filters.search, 250);
  const { data: accounts = [] } = useAccounts();
  const patchConv = usePatchConversation();

  const queryFilters = useMemo(
    () => ({
      accountId: filters.accountId,
      platform: filters.platform,
      status: filters.status,
      assignee: filters.assignee,
      unreadOnly: filters.unreadOnly,
      q: debouncedSearch,
    }),
    [filters.accountId, filters.platform, filters.status, filters.assignee, filters.unreadOnly, debouncedSearch],
  );

  const {
    data,
    status,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useConversationsInfinite(queryFilters);

  const conversations = useMemo(
    () => data?.pages.flatMap((p) => p.items) ?? [],
    [data],
  );

  const parentRef = useRef<HTMLDivElement>(null);
  const rowVirtualizer = useVirtualizer({
    count: hasNextPage ? conversations.length + 1 : conversations.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 86,
    overscan: 8,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();

  useEffect(() => {
    const last = virtualItems[virtualItems.length - 1];
    if (!last) return;
    if (last.index >= conversations.length - 1 && hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [virtualItems, conversations.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleSelect = (convId: string, unreadCount: number) => {
    setSelectedConversationId(convId);
    if (unreadCount > 0) {
      patchConv.mutate({ id: convId, input: { unreadCount: 0 } });
    }
  };

  return (
    <section
      aria-label={t('inbox.title')}
      className="flex h-full flex-col border-r bg-card"
      data-testid="conversation-list-panel"
    >
      {/* Header & Account Selector */}
      <div className="space-y-2.5 border-b p-3">
        <div className="flex items-center justify-between">
          <h1 className="text-sm font-semibold">{t('inbox.title')}</h1>
          <span className="text-xs text-muted-foreground">
            {data?.pages[0]?.totalCount ?? conversations.length}
          </span>
        </div>

        <Select
          value={filters.accountId}
          onValueChange={(val) => setFilter('accountId', val)}
        >
          <SelectTrigger aria-label="Account filter" data-testid="account-filter">
            <SelectValue placeholder={t('inbox.allAccounts')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('inbox.allAccounts')}</SelectItem>
            {accounts.map((acc) => (
              <SelectItem key={acc.id} value={acc.id}>
                {acc.handle} {acc.status !== 'connected' ? `(${acc.status})` : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            placeholder={t('inbox.searchPlaceholder')}
            className="pl-8 pr-8"
            aria-label={t('inbox.searchPlaceholder')}
            data-testid="conversation-search"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => setFilter('search', '')}
              aria-label="Clear search"
              className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Filter Row */}
        <div className="grid grid-cols-2 gap-1.5">
          <Select
            value={filters.status}
            onValueChange={(val) => setFilter('status', val as 'open' | 'resolved' | 'all')}
          >
            <SelectTrigger className="h-8 text-xs" aria-label={t('inbox.filters.status')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="open">{t('inbox.filters.open')}</SelectItem>
              <SelectItem value="resolved">{t('inbox.filters.resolved')}</SelectItem>
              <SelectItem value="all">{t('common.all')}</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filters.assignee}
            onValueChange={(val) => setFilter('assignee', val)}
          >
            <SelectTrigger className="h-8 text-xs" aria-label={t('inbox.filters.assignee')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('common.all')}</SelectItem>
              <SelectItem value="me">{t('inbox.filters.assignedToMe')}</SelectItem>
              <SelectItem value="unassigned">{t('inbox.filters.unassigned')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={filters.unreadOnly}
              onChange={(e) => setFilter('unreadOnly', e.target.checked)}
              className="rounded border-input"
            />
            <span>{t('inbox.filters.unreadOnly')}</span>
          </label>
          {(filters.accountId !== 'all' ||
            filters.status !== 'open' ||
            filters.assignee !== 'all' ||
            filters.unreadOnly ||
            filters.search) && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-primary hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Virtualized List */}
      <div ref={parentRef} className="flex-1 overflow-y-auto" role="listbox" aria-label="Conversations">
        {status === 'pending' ? (
          <div className="space-y-3 p-3">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="flex items-start gap-3">
                <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : status === 'error' ? (
          <div className="flex flex-col items-center justify-center p-6 text-center gap-2">
            <AlertCircle className="h-6 w-6 text-destructive" />
            <p className="text-sm text-muted-foreground">
              {(error as { message?: string })?.message ?? 'Failed to load conversations.'}
            </p>
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center gap-2">
            <p className="text-sm text-muted-foreground">{t('inbox.emptyList')}</p>
            <Button size="sm" variant="outline" onClick={resetFilters}>
              Reset filters
            </Button>
          </div>
        ) : (
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualItems.map((virtualRow) => {
              const isLoader = virtualRow.index >= conversations.length;
              const conv = conversations[virtualRow.index];

              return (
                <div
                  key={virtualRow.key}
                  data-index={virtualRow.index}
                  ref={rowVirtualizer.measureElement}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  {isLoader ? (
                    <div className="flex items-center justify-center py-4 text-xs text-muted-foreground gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>{t('common.loading')}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      role="option"
                      aria-selected={conv.id === selectedConversationId}
                      data-testid={`conversation-item-${conv.id}`}
                      onClick={() => handleSelect(conv.id, conv.unreadCount)}
                      className={cn(
                        'flex w-full items-start gap-2.5 border-b px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer',
                        conv.id === selectedConversationId
                          ? 'bg-accent'
                          : 'hover:bg-accent/50',
                      )}
                    >
                      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                        {conv.contact.displayName
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)}
                        <span
                          className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-card border"
                          title="Instagram"
                        >
                          <Instagram className="h-2.5 w-2.5 text-pink-500" />
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-sm font-medium">
                            {conv.contact.displayName}
                          </span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">
                            {formatRelativeTime(conv.lastMessage.createdAt)}
                          </span>
                        </div>

                        <p className="truncate text-xs text-muted-foreground">
                          {conv.lastMessage.direction === 'outbound' ? 'You: ' : ''}
                          {conv.lastMessage.content}
                        </p>

                        <div className="flex items-center justify-between gap-1">
                          <AutomationModeBadge mode={conv.automation.effectiveMode} compact />
                          {conv.unreadCount > 0 && (
                            <Badge variant="default" className="h-4 px-1.5 text-[10px]">
                              {conv.unreadCount}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
